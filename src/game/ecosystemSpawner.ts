/**
 * 模块 B：生态鱼群智能刷新与回收池 (EcosystemSpawner.ts)
 * 解决“深海鱼吃完不刷新”的问题。利用对象池与视口裁剪，鱼被吃掉或游出屏幕后会自动回收，
 * 并在视野外随机重生，且随着游戏时间推移，鱼群会自动变强（Infinite Scaling: scaleMultiplier = 1.0 + gameTime * 0.01）。
 */

import { GAME_CONFIG, PreyTierConfig, WORLD_AND_PROGRESSION_CONFIG } from './config';
import { PREY_SPAWNER_RULES } from './preyDatabase140';
import economyPredationJson from '../../shared/configs/economy_predation_config.json';
import { PreyEntity } from './canvasRenderer';
import {
  CAMERA_ZOOM_MIN,
  canSpawnSchoolCandidate,
  computePreyMotionZoomScaleFromInvZoom,
  getEffectiveSchoolSpawnCount,
  rollIndividualPreyKinematics,
} from './rules';
import { infiniteWorldManager } from './infiniteWorldManager';
import { infiniteProgressionManager } from './infiniteProgressionManager';
import { proceduralOceanWorld, getFloorDepthAt, worldYToMeterDepth } from './worldGenerationSystem';

export interface ViewportSpawnBounds {
  halfW: number;
  halfH: number;
  cameraX: number;
  cameraY: number;
  sharkVx?: number;
  /** 当前真相机综合变焦倍率 (camera.zoom * aspectZoomFactor)，用于缩放视口外刷怪边距与集群间距 */
  renderZoom?: number;
}

export class EcosystemSpawner {
  /**
   * 同屏最大鱼数量（控制生态密度，避免浅海视野内鱼群过度拥挤）
   */
  public maxActivePreys: number = 20;

  /**
   * 在距离玩家多远的外围生成 (minSpawnRadius ~ spawnRadius)
   */
  public spawnRadius: number = 1650;

  /**
   * 视野外生成的内圈最小半径（严格大于屏幕半宽，防止在身边刷出）
   */
  public minSpawnRadius: number = 880;

  /**
   * 累计游戏时长（秒），驱动无限数值膨胀 (Infinite Scaling)
   */
  public gameTime: number = 0;

  /**
   * 平滑随机刷新计时器（消除一波一波出怪的卡顿波次感，0.35s ~ 0.9s 随机单条涌入）
   */
  public spawnTimer: number = 0;

  /**
   * 猎物对象回收池（避免频繁 GC 分配）
   */
  private pool: PreyEntity[] = [];
  private nextUid: number = 1;
  private nextSchoolId: number = 1;
  private megaSchoolCooldownTimer: number = 0;
  private ecoSlotSchoolCounts = new Map<number, number>();

  /**
   * 聚集式生态群落锚点 (Poisson Disk Sampling + Cluster)：
   * 围绕群落中心按 Poisson 最小间距约束生成伴游鱼，避免纯随机重叠
   */
  private schoolClusterAnchor: {
    config: PreyTierConfig;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    remainingMates: number;
    poissonPoints?: Array<{ x: number; y: number }>;
  } | null = null;

  constructor(
    maxActivePreys: number = PREY_SPAWNER_RULES.maxActivePreys,
    spawnRadius: number = PREY_SPAWNER_RULES.spawnRadius,
    minSpawnRadius: number = PREY_SPAWNER_RULES.minSpawnRadius
  ) {
    this.maxActivePreys = maxActivePreys;
    this.spawnRadius = spawnRadius;
    this.minSpawnRadius = Math.max(PREY_SPAWNER_RULES.minSpawnRadius, minSpawnRadius);
  }

  /**
   * 重置生态计时器并回收现有鱼群至对象池
   */
  public reset(activePreys?: PreyEntity[]): void {
    this.gameTime = 0;
    this.spawnTimer = 0;
    this.megaSchoolCooldownTimer = 0;
    this.schoolClusterAnchor = null;
    if (activePreys) {
      while (activePreys.length > 0) {
        const p = activePreys.pop();
        if (p) this.pool.push(p);
      }
    }
  }

  public getPoolSize(): number {
    return this.pool.length;
  }

  /**
   * 【核心创新】计算当前游戏时长对应的无限变强倍率（前 50s 线性成长，50s 后平滑收敛至 1.65x 软上限，防止小鱼视觉体型超过高阶巨鲨）
   */
  public getScaleMultiplier(): number {
    if (this.gameTime <= PREY_SPAWNER_RULES.infiniteScaleEarlySec) {
      return Number(
        (1.0 + this.gameTime * PREY_SPAWNER_RULES.infiniteScaleEarlyRate).toFixed(4)
      );
    }
    const base =
      1.0 +
      PREY_SPAWNER_RULES.infiniteScaleEarlySec *
        PREY_SPAWNER_RULES.infiniteScaleEarlyRate;
    const extra = Math.min(
      PREY_SPAWNER_RULES.infiniteScaleLateCapExtra,
      (this.gameTime - PREY_SPAWNER_RULES.infiniteScaleEarlySec) *
        PREY_SPAWNER_RULES.infiniteScaleLateRate
    );
    return Number((base + extra).toFixed(4));
  }

  /**
   * 将被吞噬或销毁的鱼回收到对象池，并立即在视野外补充一条新鱼
   */
  public recycleAndRespawn(
    activePreys: PreyEntity[],
    index: number,
    sharkX: number,
    sharkY: number,
    rng: () => number = Math.random,
    currentScore: number = 0,
    currentSharkLengthM?: number,
    viewportBounds?: ViewportSpawnBounds
  ): PreyEntity | null {
    const [removed] = activePreys.splice(index, 1);
    if (removed) {
      removed.devoured = true;
      this.pool.push(removed);
    }
    return this.spawnPreyOffScreen(
      activePreys,
      sharkX,
      sharkY,
      rng,
      undefined,
      currentScore,
      currentSharkLengthM,
      viewportBounds
    );
  }

  /**
   * 实时同步当前同屏猎物数量至 maxActivePreys（用于 Debug 调节器或局内动态密度调整）：
   * - 当同屏鱼数超出 maxActivePreys 时，优先从距离玩家最远的鱼开始回收到对象池
   * - 当同屏鱼数少于 maxActivePreys 时，立即补充新鱼
   */
  public syncPreyCountImmediate(
    activePreys: PreyEntity[],
    sharkX: number,
    sharkY: number,
    rng: () => number = Math.random,
    currentScore: number = 0,
    customDistanceRange?: [number, number],
    currentSharkLengthM?: number,
    viewportBounds?: ViewportSpawnBounds
  ): void {
    const targetCount = Math.max(0, Math.round(this.maxActivePreys));
    while (activePreys.length > targetCount) {
      let farthestIdx = -1;
      let maxDistSq = -1;
      for (let i = 0; i < activePreys.length; i++) {
        const p = activePreys[i];
        if (p.isNemesis && p.nemesisState !== 'DISENGAGING') {
          continue;
        }
        const dx = infiniteWorldManager.getShortestDeltaX(sharkX, p.x);
        const dy = p.y - sharkY;
        const dSq = dx * dx + dy * dy;
        if (dSq > maxDistSq) {
          maxDistSq = dSq;
          farthestIdx = i;
        }
      }
      if (farthestIdx < 0) {
        break;
      }
      const [removed] = activePreys.splice(farthestIdx, 1);
      if (removed) {
        this.pool.push(removed);
      }
    }

    while (activePreys.length < targetCount) {
      const spawned = this.spawnPreyOffScreen(
        activePreys,
        sharkX,
        sharkY,
        rng,
        customDistanceRange,
        currentScore,
        currentSharkLengthM,
        viewportBounds,
        targetCount
      );
      if (!spawned) {
        break;
      }
    }
  }

  /**
   * 每帧更新：
   * 1. 累加 gameTime
   * 2. 清理距离玩家过远（distance > spawnRadius * 1.5）的鱼并回收到对象池
   * 3. 实时裁剪或补齐同屏鱼群数量至 maxActivePreys
   */
  private computeEcoSlotStats(activePreys: PreyEntity[]): {
    ecoSlots: number;
    activeSchoolCount: number;
    activeMegaSchoolCount: number;
  } {
    this.ecoSlotSchoolCounts.clear();
    let solitaryCount = 0;
    for (let i = 0; i < activePreys.length; i++) {
      const p = activePreys[i];
      if (p.isNemesis && p.nemesisState !== 'DISENGAGING') continue;
      const sid = p.schoolId ?? 0;
      if (sid <= 0) {
        solitaryCount += 1;
      } else {
        this.ecoSlotSchoolCounts.set(sid, (this.ecoSlotSchoolCounts.get(sid) ?? 0) + 1);
      }
    }
    let activeSchoolCount = 0;
    let activeMegaSchoolCount = 0;
    let schoolSlotWeight = 0;
    for (const count of this.ecoSlotSchoolCounts.values()) {
      activeSchoolCount += 1;
      if (count >= PREY_SPAWNER_RULES.megaSchoolThreshold) {
        activeMegaSchoolCount += 1;
        schoolSlotWeight += 6;
      } else {
        schoolSlotWeight += 2;
      }
    }
    return {
      ecoSlots: solitaryCount + schoolSlotWeight,
      activeSchoolCount,
      activeMegaSchoolCount,
    };
  }

  public update(
    deltaTime: number,
    activePreys: PreyEntity[],
    sharkX: number,
    sharkY: number,
    rng: () => number = Math.random,
    currentScore: number = 0,
    currentSharkLengthM?: number,
    viewportBounds?: ViewportSpawnBounds
  ): void {
    const dt = Math.max(0, deltaTime);
    this.gameTime += dt;
    if (this.megaSchoolCooldownTimer > 0) {
      this.megaSchoolCooldownTimer = Math.max(0, this.megaSchoolCooldownTimer - dt);
    }

    // 1. 清理距离玩家过远的鱼并回收重置：
    // 在真相机变焦（如 45m 巨鲨 zoom = 0.22，视口半宽 ~2900px）下，回收半径必须同步大于真实视口对角线半长，杜绝刚在屏幕外刷出就被立即误杀！
    const cullThreshold = viewportBounds
      ? Math.max(
          this.spawnRadius * PREY_SPAWNER_RULES.cullRadiusMultiplier,
          Math.hypot(viewportBounds.halfW, viewportBounds.halfH) * 1.55
        )
      : this.spawnRadius * PREY_SPAWNER_RULES.cullRadiusMultiplier;
    for (let i = activePreys.length - 1; i >= 0; i--) {
      const prey = activePreys[i];
      if (prey.isNemesis && prey.nemesisState !== 'DISENGAGING') {
        continue;
      }
      const dx = infiniteWorldManager.getShortestDeltaX(sharkX, prey.x);
      const dy = prey.y - sharkY;
      const dist = Math.hypot(dx, dy);

      if (dist > cullThreshold) {
        activePreys.splice(i, 1);
        this.pool.push(prey);
      }
    }

    // 2. 生态槽位（按群计费，1 整群鱼只占 1 个槽位）与实体安全上限平衡控制
    const hardEntityCap = Math.max(
      PREY_SPAWNER_RULES.maxTotalEntities,
      this.maxActivePreys + PREY_SPAWNER_RULES.maxSchoolSpawnSize
    );
    let slotStats = this.computeEcoSlotStats(activePreys);
    if (slotStats.ecoSlots > this.maxActivePreys || activePreys.length > hardEntityCap) {
      while (slotStats.ecoSlots > this.maxActivePreys || activePreys.length > hardEntityCap) {
        let farthestIdx = -1;
        let maxDistSq = -1;
        for (let i = 0; i < activePreys.length; i++) {
          const p = activePreys[i];
          if (p.isNemesis && p.nemesisState !== 'DISENGAGING') {
            continue;
          }
          const dx = infiniteWorldManager.getShortestDeltaX(sharkX, p.x);
          const dy = p.y - sharkY;
          const dSq = dx * dx + dy * dy;
          if (dSq > maxDistSq) {
            maxDistSq = dSq;
            farthestIdx = i;
          }
        }
        if (farthestIdx < 0) break;
        const [removed] = activePreys.splice(farthestIdx, 1);
        if (removed) {
          this.pool.push(removed);
        }
        slotStats = this.computeEcoSlotStats(activePreys);
      }
    } else if (slotStats.ecoSlots < this.maxActivePreys && activePreys.length < hardEntityCap) {
      this.spawnTimer -= deltaTime;
      while (
        this.spawnTimer <= 0 &&
        slotStats.ecoSlots < this.maxActivePreys &&
        activePreys.length < hardEntityCap
      ) {
        const spawned = this.spawnPreyOffScreen(
          activePreys,
          sharkX,
          sharkY,
          rng,
          undefined,
          currentScore,
          currentSharkLengthM,
          viewportBounds
        );
        this.spawnTimer +=
          PREY_SPAWNER_RULES.spawnIntervalMinSec +
          rng() * PREY_SPAWNER_RULES.spawnIntervalRangeSec;
        if (!spawned) break;
        slotStats = this.computeEcoSlotStats(activePreys);
      }
    }
  }

  /**
   * 屏幕边缘游入刷新系统 (Screen-Edge Inward-Swimming Spawn System)
   * 绝不在玩家身边瞬移出现，严禁在视口内生成，严格从左边缘或右边缘平滑游入！
   */
  public spawnPreyOffScreen(
    activePreys: PreyEntity[],
    sharkX: number,
    sharkY: number,
    rng: () => number = Math.random,
    customDistanceRange?: [number, number],
    currentScore: number = 0,
    currentSharkLengthM?: number,
    viewportBounds?: ViewportSpawnBounds,
    maxTotalOverride?: number
  ): PreyEntity | null {
    const scaleMultiplier = this.getScaleMultiplier();
    const spawnInvZoom =
      1 / Math.max(CAMERA_ZOOM_MIN, viewportBounds?.renderZoom ?? 1.0);
    const spawnMotionZoom = computePreyMotionZoomScaleFromInvZoom(spawnInvZoom);
    // 若玩家已快速潜入/上浮离开该鱼群锚点所在水深带，立即清空旧鱼群锚点，防止跨生态层生成伴游鱼
    if (
      this.schoolClusterAnchor &&
      (Math.abs(sharkY - this.schoolClusterAnchor.y) > 320 ||
        sharkY < this.schoolClusterAnchor.config.minDepth - 120 ||
        sharkY > this.schoolClusterAnchor.config.maxDepth + 120)
    ) {
      this.schoolClusterAnchor = null;
    }

    // 若当前存在未生成的同伴鱼群锚点，从 Poisson Disk 采样点中取出与领头鱼保持最小距离 (`>= 56px`) 的伴游坐标
    // 伴游鱼生成在领头鱼后方（屏幕外侧），保持相同游动方向
    if (this.schoolClusterAnchor && this.schoolClusterAnchor.remainingMates > 0) {
      const anchor = this.schoolClusterAnchor;
      anchor.remainingMates -= 1;
      const poissonPt = anchor.poissonPoints?.pop();
      if (anchor.remainingMates <= 0) {
        this.schoolClusterAnchor = null;
      }

      const mateOffsetX = anchor.vx > 0 ? -(50 + rng() * 60) : (50 + rng() * 60);
      const rawMateX = poissonPt ? poissonPt.x : anchor.x + mateOffsetX;
      const rawMateY = poissonPt ? poissonPt.y : anchor.y + (rng() - 0.5) * 36;
      const mateX = infiniteWorldManager.wrapEntityX(rawMateX);
      const shallowMateCap = sharkY <= 430 ? 515 : anchor.config.maxDepth;
      const mateY = Math.max(
        Math.max(25, anchor.config.minDepth),
        Math.min(Math.min(anchor.config.maxDepth, shallowMateCap), rawMateY)
      );

      const mateKinematics = rollIndividualPreyKinematics(
        rng,
        anchor.vx >= 0 ? 1 : -1
      );
      const mateSpeed =
        anchor.config.baseSpeed * mateKinematics.speedMultiplier * spawnMotionZoom;
      const entity = this.pool.pop() ?? ({} as PreyEntity);
      entity.uid = this.nextUid++;
      entity.config = anchor.config;
      entity.x = mateX;
      entity.y = mateY;
      entity.vx = Math.cos(mateKinematics.roamAngle) * mateSpeed;
      entity.vy = Math.sin(mateKinematics.roamAngle) * mateSpeed;
      entity.angle = mateKinematics.roamAngle;
      entity.phase = rng() * Math.PI * 2;
      entity.telegraphTimer = 0;
      entity.isInflated = false;
      entity.scaleMultiplier = scaleMultiplier;
      entity.mutationVariant = 'NONE';
      entity.devoured = false;
      entity.isNemesis = false;
      entity.nemesisState = 'NONE';
      entity.nemesisEffectiveTier = undefined;
      entity.nemesisPursuitTimer = 0;
      entity.nemesisOffScreenTimer = 0;
      entity.nemesisHasEnteredScreen = false;
      entity.nemesisBulletTimeTriggered = false;
      entity.speedMultiplier = mateKinematics.speedMultiplier;
      entity.roamAngle = mateKinematics.roamAngle;
      entity.roamTurnTimer = mateKinematics.roamTurnTimer;
      entity.burstCadenceFreq = mateKinematics.burstCadenceFreq;
      entity.evadeJukeSign = mateKinematics.evadeJukeSign;
      entity.attackCooldownTimer = 0;
      entity.evadeBurstTimer = 0;
      entity.reactiveIntent = 'ROAM';
      entity.visualFacingDir = entity.vx >= 0 ? 1 : -1;
      entity.visualPitch = Math.max(-0.36, Math.min(0.36, Math.sin(mateKinematics.roamAngle) * 0.32));

      activePreys.push(entity);
      return entity;
    }

    let spawnX: number;
    let spawnY: number;
    let moveDir: number;
    let headingAngle: number;

    if (customDistanceRange) {
      const angle = rng() * Math.PI * 2;
      const minD = customDistanceRange[0];
      const maxD = customDistanceRange[1];
      const distance = minD + rng() * Math.max(1, maxD - minD);
      const rawX = sharkX + Math.cos(angle) * distance;
      spawnX = infiniteWorldManager.wrapEntityX(rawX);
      spawnY = sharkY + Math.sin(angle) * distance;
      moveDir = Math.cos(angle) < 0 ? 1 : -1;
      headingAngle = moveDir > 0 ? 0 : Math.PI;
    } else {
      // 屏幕边缘游入刷新：绝对不在玩家身边瞬移出现，严格从屏幕左/右边缘外侧游入
      const halfW = Math.max(760, viewportBounds?.halfW ?? 860);
      const halfH = Math.max(420, viewportBounds?.halfH ?? 480);
      const camX = viewportBounds?.cameraX ?? sharkX;
      const camY = viewportBounds?.cameraY ?? sharkY;
      const sVx = viewportBounds?.sharkVx ?? 0;
      const effZoom = Math.max(0.14, viewportBounds?.renderZoom ?? 1.0);

      let spawnOnLeft: boolean;
      if (sVx > 45) {
        // 鲨鱼快速向右游时，65% 在前方屏幕右边缘迎面游来，35% 在后方左边缘游入
        spawnOnLeft = rng() < 0.35;
      } else if (sVx < -45) {
        // 鲨鱼快速向左游时，65% 在前方屏幕左边缘迎面游来，35% 在后方右边缘游入
        spawnOnLeft = rng() < 0.65;
      } else {
        spawnOnLeft = rng() < 0.5;
      }

      // 将屏幕外侧刷怪边距换算为真世界距离，分散刷在屏外 80~280 屏幕像素处
      const spawnMarginX = (80 + rng() * 200) / effZoom;
      const rawX = spawnOnLeft ? camX - halfW - spawnMarginX : camX + halfW + spawnMarginX;
      spawnX = infiniteWorldManager.wrapEntityX(rawX);

      // 屏幕边缘游入刷新：80% 偏向朝向屏幕内游入，避免刚在视口外生成就背离画面游走
      const inwardDir = spawnOnLeft ? 1 : -1;
      moveDir = rng() < 0.8 ? inwardDir : -inwardDir;
      headingAngle = moveDir > 0 ? 0 : Math.PI;

      // 垂直高度在视口水深范围内自然分布
      spawnY = camY + (rng() - 0.5) * (halfH * 1.64);
    }

    if (spawnY < 35) {
      spawnY = 35 + rng() * 180;
    }
    // 浅海生态保护：当玩家在阳光珊瑚浅海上中层 (sharkY <= 430m) 活动时，防止下方视野外刷怪半径直接伸入 520m+ 暮光带刷出鳗鱼等主动攻击掠食者
    if (sharkY <= 430) {
      const maxShallowSpawnY =
        this.tutorialProtectionActive ||
        (this.activeSharkBiteTier <= 1 && this.gameTime < 20)
          ? PREY_SPAWNER_RULES.tutorialShallowMaxY
          : PREY_SPAWNER_RULES.shallowProtectMaxY;
      spawnY = Math.min(maxShallowSpawnY, spawnY);
    }

    const slotStatsBeforeSpawn = this.computeEcoSlotStats(activePreys);
    // 根据猎物实际生成的目标水深 spawnY 严格匹配对应生态层的鱼种，并将生成坐标钳制在该物种真实栖息水深内
    const chosenTier = this.pickPreyConfigForDepth(
      spawnY,
      rng,
      currentSharkLengthM,
      slotStatsBeforeSpawn.activeSchoolCount,
      slotStatsBeforeSpawn.activeMegaSchoolCount
    );
    if (!chosenTier) {
      return null;
    }
    spawnY = Math.max(
      Math.max(25, chosenTier.minDepth),
      Math.min(chosenTier.maxDepth, spawnY)
    );

    // 确保绝不刷入海床岩体内
    const floorY = getFloorDepthAt(spawnX);
    if (spawnY > floorY - chosenTier.radius - 28) {
      spawnY = Math.max(chosenTier.minDepth, floorY - chosenTier.radius - 28);
    }

    const rolledMutation = infiniteProgressionManager.rollPreyMutation(
      currentScore,
      rng,
      chosenTier.tier,
      worldYToMeterDepth(spawnY)
    );
    // 水雷/核废料等危险物不生成黄金变异，且浅海前 N 秒保护期不生成黄金变异
    const mutationVariant =
      chosenTier.isHazard && rolledMutation === 'GOLDEN_MUTANT'
        ? 'NONE'
        : rolledMutation;

    const kinematics = rollIndividualPreyKinematics(rng, moveDir);
    const speedBoost =
      (mutationVariant === 'ABYSS_BEHEMOTH'
        ? economyPredationJson.mutations.abyssBehemoth.speedBoostMult
        : 1.0) *
      Math.min(
        WORLD_AND_PROGRESSION_CONFIG.timeDifficulty.spawnScoreScalingCap,
        infiniteProgressionManager.globalDifficultyMultiplier
      );
    const initialSpeed =
      chosenTier.baseSpeed *
      kinematics.speedMultiplier *
      speedBoost *
      spawnMotionZoom;
    headingAngle = kinematics.roamAngle;
    const vx = Math.cos(headingAngle) * initialSpeed;
    const vy = Math.sin(headingAngle) * initialSpeed;

    const desiredSchoolCount =
      !chosenTier.isHazard && !customDistanceRange
        ? getEffectiveSchoolSpawnCount(
            chosenTier.schoolingGroupSize ?? 0,
            chosenTier.bodyLengthCm,
            chosenTier.tier
          )
        : 1;
    const hardEntityCap =
      maxTotalOverride ??
      Math.max(
        PREY_SPAWNER_RULES.maxTotalEntities,
        this.maxActivePreys + PREY_SPAWNER_RULES.maxSchoolSpawnSize
      );
    const allowedSchoolCount = Math.max(
      1,
      Math.min(desiredSchoolCount, Math.max(1, hardEntityCap - activePreys.length))
    );
    const assignedSchoolId = allowedSchoolCount > 1 ? this.nextSchoolId++ : 0;
    if (allowedSchoolCount >= PREY_SPAWNER_RULES.megaSchoolThreshold && !maxTotalOverride) {
      this.megaSchoolCooldownTimer = PREY_SPAWNER_RULES.megaSchoolCooldownSec;
    }

    const entity = this.pool.pop() ?? ({} as PreyEntity);
    entity.uid = this.nextUid++;
    entity.config = chosenTier;
    entity.x = spawnX;
    entity.y = spawnY;
    entity.vx = vx;
    entity.vy = vy;
    entity.angle = headingAngle;
    entity.phase = rng() * Math.PI * 2;
    entity.telegraphTimer = 0;
    entity.isInflated = false;
    entity.scaleMultiplier = scaleMultiplier;
    const armorHits =
      mutationVariant === 'ABYSS_BEHEMOTH' || chosenTier.isBoss
        ? economyPredationJson.armorCrush.bossOrBehemothHitsRequired
        : economyPredationJson.armorCrush.normalHitsRequired;
    entity.mutationVariant = mutationVariant;
    entity.armorHp = armorHits;
    entity.devoured = false;
    entity.isNemesis = false;
    entity.nemesisState = 'NONE';
    entity.nemesisEffectiveTier = undefined;
    entity.nemesisPursuitTimer = 0;
    entity.nemesisOffScreenTimer = 0;
    entity.nemesisHasEnteredScreen = false;
    entity.nemesisBulletTimeTriggered = false;
    entity.speedMultiplier = kinematics.speedMultiplier;
    entity.roamAngle = kinematics.roamAngle;
    entity.roamTurnTimer = kinematics.roamTurnTimer;
    entity.burstCadenceFreq = kinematics.burstCadenceFreq;
    entity.evadeJukeSign = kinematics.evadeJukeSign;
    entity.attackCooldownTimer = 0;
    entity.evadeBurstTimer = 0;
    entity.reactiveIntent = 'ROAM';
    entity.visualFacingDir = vx >= 0 ? 1 : -1;
    entity.visualPitch = Math.max(-0.36, Math.min(0.36, Math.sin(headingAngle) * 0.32));
    entity.schoolId = assignedSchoolId;

    activePreys.push(entity);

    // Spawn remaining schoolmates in a cohesive formation around the anchor fish
    if (allowedSchoolCount > 1) {
      const isMegaSchool = allowedSchoolCount >= PREY_SPAWNER_RULES.megaSchoolThreshold;
      const spacingBase =
        Math.max(isMegaSchool ? 13 : 24, chosenTier.radius * (isMegaSchool ? 1.25 : 2.1)) *
        spawnInvZoom;
      const shallowMateCap = sharkY <= 430 ? 515 : chosenTier.maxDepth;
      for (let m = 1; m < allowedSchoolCount; m++) {
        const ringAngle = m * 2.399963 + rng() * 0.35; // golden-angle spiral distribution
        const ringDist = isMegaSchool
          ? spacingBase * (0.45 + Math.sqrt(m) * 0.52)
          : spacingBase * (0.65 + Math.sqrt(m) * 0.62);
        const offsetX = Math.cos(ringAngle) * ringDist * (isMegaSchool ? 1.05 : 1.25);
        const offsetY = Math.sin(ringAngle) * ringDist * (isMegaSchool ? 0.92 : 0.72);
        const mateX = infiniteWorldManager.wrapEntityX(spawnX + offsetX);
        const mateFloorY = getFloorDepthAt(mateX);
        const mateMaxY = Math.min(
          chosenTier.maxDepth,
          shallowMateCap,
          mateFloorY - chosenTier.radius - 30
        );
        const mateMinY = Math.min(Math.max(25, chosenTier.minDepth), mateMaxY);
        const mateY = Math.max(mateMinY, Math.min(mateMaxY, spawnY + offsetY));

        const mateAngle = headingAngle + (rng() - 0.5) * 0.22;
        const mateSpeedMult = Math.max(
          0.58,
          Math.min(1.52, kinematics.speedMultiplier * (0.92 + rng() * 0.16))
        );
        const mateSpeed = chosenTier.baseSpeed * mateSpeedMult * speedBoost * spawnMotionZoom;
        const mate = this.pool.pop() ?? ({} as PreyEntity);
        mate.uid = this.nextUid++;
        mate.config = chosenTier;
        mate.x = mateX;
        mate.y = mateY;
        mate.vx = Math.cos(mateAngle) * mateSpeed;
        mate.vy = Math.sin(mateAngle) * mateSpeed;
        mate.angle = mateAngle;
        mate.phase = rng() * Math.PI * 2;
        mate.telegraphTimer = 0;
        mate.isInflated = false;
        mate.scaleMultiplier = scaleMultiplier;
        mate.mutationVariant = mutationVariant;
        mate.armorHp = armorHits;
        mate.devoured = false;
        mate.isNemesis = false;
        mate.nemesisState = 'NONE';
        mate.nemesisEffectiveTier = undefined;
        mate.nemesisPursuitTimer = 0;
        mate.nemesisOffScreenTimer = 0;
        mate.nemesisHasEnteredScreen = false;
        mate.nemesisBulletTimeTriggered = false;
        mate.speedMultiplier = mateSpeedMult;
        mate.roamAngle = mateAngle;
        mate.roamTurnTimer = kinematics.roamTurnTimer + rng() * 0.8;
        mate.burstCadenceFreq = kinematics.burstCadenceFreq;
        mate.evadeJukeSign = m % 2 === 0 ? 1 : -1;
        mate.attackCooldownTimer = 0;
        mate.evadeBurstTimer = 0;
        mate.reactiveIntent = 'ROAM';
        mate.visualFacingDir = mate.vx >= 0 ? 1 : -1;
        mate.visualPitch = Math.max(-0.36, Math.min(0.36, Math.sin(mateAngle) * 0.32));
        mate.schoolId = assignedSchoolId;
        activePreys.push(mate);
      }
    }

    return entity;
  }

  /**
   * 在当前水深层视口边缘生成一只巨物天敌 (Apex Nemesis)：
   * - 严禁在 0~520m 阳光浅滩安全区生成
   * - 优先选取当前水深栖息带内的高阶掠食者/巨兽物种，赋予 `nemesisEffectiveTier = targetNemesisTier`
   * - 初始状态为 `WARNING_LOCK` (1.0s 锁定咆哮期)，随后转入 `PURSUING`
   */
  public spawnNemesisOffScreen(
    activePreys: PreyEntity[],
    sharkX: number,
    sharkY: number,
    targetNemesisTier: number,
    viewportBounds?: ViewportSpawnBounds,
    rng: () => number = Math.random
  ): PreyEntity | null {
    if (sharkY <= economyPredationJson.nemesisPursuit.shallowSanctuaryMaxY) {
      return null;
    }

    const allPreys = GAME_CONFIG.preyTiers.filter(
      (p) => !p.isHazard && Boolean(p.externalPngUrl)
    );
    if (allPreys.length === 0) return null;

    const depth = Math.max(540, sharkY);
    const habitatCandidates = allPreys.filter(
      (p) =>
        depth >= p.minDepth - 450 &&
        depth <= p.maxDepth + 450 &&
        p.tier >= Math.max(10, targetNemesisTier - 10)
    );
    const poolCandidates =
      habitatCandidates.length > 0
        ? habitatCandidates
        : allPreys.filter((p) => p.tier >= Math.max(10, targetNemesisTier - 10));
    const finalCandidates =
      poolCandidates.length > 0 ? poolCandidates : allPreys;

    // Sort candidates by closeness to targetNemesisTier and pick among top apex predators
    const sorted = [...finalCandidates].sort((a, b) => {
      const aApexBonus =
        a.isBoss ||
        a.behavior === 'HEAVY_CRUISER' ||
        a.behavior === 'KRAKEN_BOSS' ||
        a.behavior === 'EEL_CHARGER'
          ? -2.5
          : 0;
      const bApexBonus =
        b.isBoss ||
        b.behavior === 'HEAVY_CRUISER' ||
        b.behavior === 'KRAKEN_BOSS' ||
        b.behavior === 'EEL_CHARGER'
          ? -2.5
          : 0;
      return (
        Math.abs(a.tier - targetNemesisTier) +
        aApexBonus -
        (Math.abs(b.tier - targetNemesisTier) + bApexBonus)
      );
    });
    const topCount = Math.min(4, sorted.length);
    const chosenConfig =
      sorted[Math.min(topCount - 1, Math.floor(rng() * topCount))];
    if (!chosenConfig) return null;

    const halfW = Math.max(760, viewportBounds?.halfW ?? 860);
    const halfH = Math.max(420, viewportBounds?.halfH ?? 480);
    const camX = viewportBounds?.cameraX ?? sharkX;
    const camY = viewportBounds?.cameraY ?? sharkY;
    const sVx = viewportBounds?.sharkVx ?? 0;
    const effZoom = Math.max(0.14, viewportBounds?.renderZoom ?? 1.0);

    const spawnOnLeft = sVx > 35 ? false : sVx < -35 ? true : rng() < 0.5;
    const edgeMargin = (75 + rng() * 55) / effZoom;
    const rawX = spawnOnLeft
      ? camX - halfW - edgeMargin
      : camX + halfW + edgeMargin;
    const spawnX = infiniteWorldManager.wrapEntityX(rawX);

    let spawnY = Math.max(545, camY + (rng() - 0.35) * (halfH * 0.95));
    const floorY = getFloorDepthAt(spawnX);
    if (spawnY > floorY - chosenConfig.radius - 45) {
      spawnY = Math.max(545, floorY - chosenConfig.radius - 45);
    }

    const toSharkAngle = Math.atan2(
      sharkY - spawnY,
      infiniteWorldManager.getShortestDeltaX(spawnX, sharkX)
    );
    const initialSpeed = Math.max(220, chosenConfig.baseSpeed * 1.15);

    const entity = this.pool.pop() ?? ({} as PreyEntity);
    entity.uid = this.nextUid++;
    entity.config = chosenConfig;
    entity.x = spawnX;
    entity.y = spawnY;
    entity.vx = Math.cos(toSharkAngle) * initialSpeed;
    entity.vy = Math.sin(toSharkAngle) * initialSpeed;
    entity.angle = toSharkAngle;
    entity.phase = rng() * Math.PI * 2;
    entity.telegraphTimer = economyPredationJson.nemesisPursuit.warningDurationSec;
    entity.isInflated = false;
    entity.scaleMultiplier = this.getScaleMultiplier();
    entity.mutationVariant = 'ABYSS_BEHEMOTH';
    entity.armorHp = economyPredationJson.armorCrush.bossOrBehemothHitsRequired;
    entity.devoured = false;
    entity.isNemesis = true;
    entity.nemesisState = 'WARNING_LOCK';
    entity.nemesisEffectiveTier = Math.max(
      chosenConfig.tier,
      Math.round(targetNemesisTier)
    );
    entity.nemesisPursuitTimer = 0;
    entity.nemesisOffScreenTimer = 0;
    entity.nemesisHasEnteredScreen = false;
    entity.nemesisBulletTimeTriggered = false;

    activePreys.push(entity);
    return entity;
  }

  /**
   * 当前玩家鲨鱼的实时常态咬合阶位（保留字段兼容外部引用，但刷新权重纯按水深固定分配）
   */
  public activeSharkBiteTier: number = 1;

  /**
   * 首局新手引导保护开关（开启时浅海前 3 条引导鱼仅刷 T1~T2 温顺小鱼）
   */
  public tutorialProtectionActive: boolean = false;

  /**
   * 查询指定世界水深 `depthY` 是否存在满足当前鲨鱼体长感知门槛 (`bodyLengthCm >= sharkLengthM * 13.3`) 的适口物种。
   * 供浅海空海深潜引导与悬赏切换复用，与 `pickPreyConfigForDepth` 保持 100% 同源判定。
   */
  public hasViablePreyAtDepth(
    depthY: number,
    currentSharkLengthM?: number
  ): boolean {
    const allPreys = GAME_CONFIG.preyTiers.filter(
      (p) => !p.isHazard && Boolean(p.externalPngUrl)
    );
    if (allPreys.length === 0) return false;

    const depth = Math.max(25, depthY);
    const isShallowZone = depth <= 520;
    const habitatPool = allPreys.filter(
      (p) => depth >= p.minDepth && depth <= p.maxDepth
    );
    const rawActivePool =
      habitatPool.length > 0
        ? habitatPool
        : isShallowZone
        ? allPreys.filter((p) => p.minDepth <= 520)
        : depth > 1150
        ? allPreys.filter((p) => p.maxDepth >= 1150)
        : allPreys.filter((p) => p.minDepth >= 500 || p.maxDepth >= 800);

    const sanctuaryFilteredPool = isShallowZone
      ? rawActivePool.filter(
          (p) =>
            !p.isHazard &&
            p.behavior !== 'EEL_CHARGER' &&
            p.behavior !== 'SUB_PATROL' &&
            p.behavior !== 'MINE_HAZARD' &&
            p.behavior !== 'HEAVY_CRUISER' &&
            p.behavior !== 'KRAKEN_BOSS'
        )
      : rawActivePool;
    const baseActivePool =
      sanctuaryFilteredPool.length > 0 ? sanctuaryFilteredPool : rawActivePool;

    const minPreyLengthCm =
      typeof currentSharkLengthM === 'number' && currentSharkLengthM > 0
        ? currentSharkLengthM * 13.3
        : 0;
    if (minPreyLengthCm <= 0) {
      return baseActivePool.length > 0;
    }
    return baseActivePool.some(
      (p) => (p.bodyLengthCm ?? p.radius * 2.5) >= minPreyLengthCm
    );
  }

  /**
   * 返回当前体长鲨鱼最早能遇到适口猎物的最小世界水深 `worldY`（若全库无匹配则返回 null）。
   */
  public getMinViableWorldYForShark(
    currentSharkLengthM?: number
  ): number | null {
    const minPreyLengthCm =
      typeof currentSharkLengthM === 'number' && currentSharkLengthM > 0
        ? currentSharkLengthM * 13.3
        : 0;
    let minWorldY = Infinity;
    for (const p of GAME_CONFIG.preyTiers) {
      if (p.isHazard || !p.externalPngUrl) continue;
      if ((p.bodyLengthCm ?? p.radius * 2.5) < minPreyLengthCm) continue;
      if (p.minDepth < minWorldY) {
        minWorldY = p.minDepth;
      }
    }
    return Number.isFinite(minWorldY) ? minWorldY : null;
  }

  private pickPreyConfigForDepth(
    targetDepthY: number,
    rng: () => number,
    currentSharkLengthM?: number,
    activeSchoolCount: number = 0,
    activeMegaSchoolCount: number = 0
  ): PreyTierConfig | null {
    // 100% 仅使用 134 种独立 @3x 真实海洋生物（剔除旧图集猎物与水雷）
    const allPreys = GAME_CONFIG.preyTiers.filter(
      (p) => !p.isHazard && Boolean(p.externalPngUrl)
    );
    if (allPreys.length === 0) {
      throw new Error('GAME_CONFIG.preyTiers has no @3x marine species');
    }

    const depth = Math.max(25, targetDepthY);
    const isShallowZone = depth <= 520;

    // 严格筛选当前水深落在该鱼种真实自然栖息带 [minDepth, maxDepth] 内的物种（绝不让浅水鱼刷到深海，也绝不让深水鱼刷到浅海）
    const habitatPool = allPreys.filter(
      (p) => depth >= p.minDepth && depth <= p.maxDepth
    );
    const rawActivePool =
      habitatPool.length > 0
        ? habitatPool
        : isShallowZone
        ? allPreys.filter((p) => p.minDepth <= 520)
        : depth > 1150
        ? allPreys.filter((p) => p.maxDepth >= 1150)
        : allPreys.filter((p) => p.minDepth >= 500 || p.maxDepth >= 800);

    // 整个阳光珊瑚浅水区 (0m ~ 520m) 全程永久禁止刷出鳗鱼等主动冲刺攻击型掠食者（EEL_CHARGER / SUB_PATROL / HEAVY_CRUISER / KRAKEN_BOSS）
    const sanctuaryFilteredPool = isShallowZone
      ? rawActivePool.filter(
          (p) =>
            !p.isHazard &&
            p.behavior !== 'EEL_CHARGER' &&
            p.behavior !== 'SUB_PATROL' &&
            p.behavior !== 'MINE_HAZARD' &&
            p.behavior !== 'HEAVY_CRUISER' &&
            p.behavior !== 'KRAKEN_BOSS'
        )
      : rawActivePool;
    const baseActivePool =
      sanctuaryFilteredPool.length > 0 ? sanctuaryFilteredPool : rawActivePool;

    // 巨型鲨鱼物理感知过滤门限：若出战鲨鱼体长过大，导致微型小鱼在屏幕上过小（< 16px），则不刷新小鱼
    // 浅水区对巨齿鲨/利维坦成为无微型猎物的纯净大洋，巨兽必须游向深水
    const minPreyLengthCm =
      typeof currentSharkLengthM === 'number' && currentSharkLengthM > 0
        ? currentSharkLengthM * PREY_SPAWNER_RULES.minPreyLengthRatio
        : 0;
    const lengthFilteredPool =
      minPreyLengthCm > 0
        ? baseActivePool.filter(
            (p) => (p.bodyLengthCm ?? p.radius * 2.5) >= minPreyLengthCm
          )
        : baseActivePool;

    const schoolQuotaPool = lengthFilteredPool.filter((p) =>
      canSpawnSchoolCandidate(
        p.schoolingGroupSize ?? 0,
        activeSchoolCount,
        activeMegaSchoolCount,
        this.megaSchoolCooldownTimer,
        p.bodyLengthCm,
        p.tier
      )
    );
    const activePool =
      schoolQuotaPool.length > 0 ? schoolQuotaPool : lengthFilteredPool;

    if (activePool.length === 0) {
      return null;
    }

    // 新手教学第1步保护：确保前3条教学引导鱼是 T1~T2 可直吞小鱼
    if (isShallowZone && this.tutorialProtectionActive) {
      const tutorialPool = activePool.filter((p) => p.tier <= 2);
      if (tutorialPool.length > 0) {
        const idx = Math.min(
          tutorialPool.length - 1,
          Math.floor(rng() * tutorialPool.length)
        );
        return tutorialPool[idx];
      }
    }

    // 深海发光伴生口粮鱼保障
    if (!isShallowZone && rng() < PREY_SPAWNER_RULES.deepCompanionSpawnProb) {
      const companionPool = activePool.filter(
        (p) => p.tier <= PREY_SPAWNER_RULES.deepCompanionMaxTier
      );
      if (companionPool.length > 0) {
        const idx = Math.min(
          companionPool.length - 1,
          Math.floor(rng() * companionPool.length)
        );
        return companionPool[idx];
      }
    }

    // 纯按水深 (worldY 0 ~ 20,000px <-> 真实水深 0m ~ 11,000m) 对齐 depthScale 分段固定计算生态目标阶位 T_center(depth)
    let targetTier = 2;
    if (depth <= PREY_SPAWNER_RULES.shallowSanctuaryY) {
      // 0 ~ 52m 阳光珊瑚浅滩：自然分布 T1 ~ T9.5
      targetTier = 1 + ((depth - 25) / 495) * 8.5;
    } else if (depth <= 2000) {
      // 52m ~ 200m 表层近海外缘：自然分布 T9.5 ~ T16
      targetTier = 9.5 + ((depth - 520) / 1480) * 6.5;
    } else if (depth <= 6000) {
      // 200m ~ 1,000m 暮光中层带：自然分布 T16 ~ T26
      targetTier = 16 + ((depth - 2000) / 4000) * 10;
    } else if (depth <= 10000) {
      // 1,000m ~ 4,000m 半深海巨鲸带：自然分布 T26 ~ T36
      targetTier = 26 + ((depth - 6000) / 4000) * 10;
    } else if (depth <= 16000) {
      // 4,000m ~ 6,000m 深渊巨兽带：自然分布 T36 ~ T43
      targetTier = 36 + ((depth - 10000) / 6000) * 7;
    } else {
      // 6,000m ~ 11,000m 超深渊海沟带：自然分布 T43 ~ T48
      targetTier = 43 + Math.min(1, (depth - 16000) / 4000) * 5;
    }

    const predatorRoll = rng();
    if (predatorRoll < PREY_SPAWNER_RULES.predatorRollProb) {
      targetTier = Math.min(
        48,
        targetTier + PREY_SPAWNER_RULES.predatorTierOffset
      );
    } else if (predatorRoll < PREY_SPAWNER_RULES.armorBandRollThreshold) {
      targetTier = Math.min(
        48,
        targetTier + PREY_SPAWNER_RULES.armorBandTierOffset
      );
    }

    const weights = activePool.map((p) => {
      const diff = (p.tier - targetTier) / 3.0;
      return 1 / (1 + diff * diff);
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * totalWeight;
    for (let i = 0; i < activePool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        return activePool[i];
      }
    }
    return activePool[activePool.length - 1] ?? null;
  }
}

export const ecosystemSpawner = new EcosystemSpawner(
  PREY_SPAWNER_RULES.maxActivePreys,
  PREY_SPAWNER_RULES.spawnRadius,
  PREY_SPAWNER_RULES.minSpawnRadius
);



