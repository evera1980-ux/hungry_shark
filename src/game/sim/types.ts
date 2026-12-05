import type React from 'react';
import { FactionId, GAME_CONFIG, PreyTierConfig } from '../config';
import {
  ComputedSharkStats,
  computeEvolvedSharkStats,
  ECONOMY_PREDATION_CONFIG,
  getGeneSurgeCost,
  getGoldOverdriveAvailability,
  GoldOverdriveMode,
  getXpRequiredForLevel,
  rollIndividualPreyKinematics,
} from '../rules';
import {
  evaluateSharkUnlock,
  getNextEvolutionTarget,
  getSharkFormById,
  getSharkUpgradeCost,
  getSharkUpgradeGeneCost,
  SharkMetaSaveData,
} from '../sharkEvolutionConfig';
import {
  getUnclaimedRetentionBadgeCount,
  RetentionToastNotification,
  RunRetentionDelta,
} from '../retentionSystem';
import { AdPlacement } from '../adManager';
import { PreyEntity } from '../canvasRenderer';
import { infiniteWorldManager } from '../infiniteWorldManager';
import { Lang } from '../i18n';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type TutorialStep =
  | 'EAT_SMALL_FISH'
  | 'HOLD_BOOST'
  | 'HANDS_ON_UPGRADE'
  | 'CELEBRATE'
  | 'DONE';

export const TUTORIAL_STORAGE_KEY = 'hungry_shark_tutorial_done_v1';

export const MAX_PARTICLES = 220;
export const MAX_PICKUPS = 120;
export const MAX_FLOAT_TEXTS = 64;
export const TARGET_PREY_COUNT = 54;

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'BUBBLE' | 'SLIME' | 'DNA' | 'SPARK';
  phase: number;
}

export interface PooledPickup {
  active: boolean;
  collected?: boolean;
  id?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'COIN' | 'DNA_CRYSTAL' | 'SUPPLY_CHEST';
  value: number;
  phase: number;
  life: number;
}

export interface PooledFloatText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  textKey: string;
  bonusText: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  mergedValue?: number;
}

export interface SimulatedAdState {
  active: boolean;
  placement: AdPlacement;
  secondsLeft: number;
  onReward: () => void;
  onCancel?: () => void;
}

export interface RunSummarySnapshot {
  score: number;
  maxDepth: number;
  preyEaten: number;
  level: number;
  coinsEarned: number;
  genesEarned: number;
  unlockedFormsCount: number;
  activeSharkId: string;
  personalBestScore: number;
  isNewRecord: boolean;
  masteryCoinsBonus: number;
  masteryGenesBonus: number;
  masteryCrownTier: number;
}

export interface EconomyUsesState {
  goldOverdriveCount: number;
  geneSurgeCount: number;
  runStartCoins: number;
  runStartGenes: number;
  runStartBestScore: number;
  runMasteryCoinsAwarded: number;
  runMasteryGenesAwarded: number;
  runCoinsEarned: number;
  runGenesEarned: number;
  settlementDoubled: boolean;
  announcedCrownTier: number;
  pendingRetentionDelta: RunRetentionDelta;
  activeRetentionToast: {
    notification: RetentionToastNotification;
    expiresAtMs: number;
  } | null;
}

export interface HudStateSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  xpToNext: number;
  score: number;
  genes: number;
  coins: number;
  depth: number;
  zoneKey: string;
  biteTier: number;
  frenzyTimer: number;
  trialActive: boolean;
  activeSynergy: FactionId | null;
  goldOverdriveCost: number;
  goldOverdriveMode: GoldOverdriveMode;
  geneSurgeCost: number;
  comboCount: number;
  comboMultiplier: number;
  goldenMutantCharge: number;
  goldenMutantRequired: number;
  frenzyCooldown: number;
  activeSharkId: string;
  activeUpgradeLevel: number;
  unlockedFormsCount: number;
  nextEvoTargetId: string | null;
  canBreakthroughNow: boolean;
  canUpgradeBodyNow: boolean;
  bodyUpgradeCost: number;
  bodyUpgradeGeneCost: number;
  heatLevel: number;
  masteryCrownTier: number;
  deepDivePromptMeters: number | null;
  unclaimedRetentionCount: number;
  retentionToast: RetentionToastNotification | null;
}

export interface SharkSimState {
  shark: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    targetAngle: number;
    swimPhase: number;
    biteAnim: number;
    hp: number;
    ghostHp: number;
    energy: number;
    level: number;
    xp: number;
    score: number;
    genes: number;
    coins: number;
    maxDepthReached: number;
    preyEatenCount: number;
    frenzyTimer: number;
    hitFlashTimer: number;
    hitstopTimer: number;
    invulnerableTimer: number;
    cameraShakeTrauma: number;
    trialActive: boolean;
    comboCount: number;
    comboTimer: number;
    reachedTwilight: boolean;
    reachedAbyss: boolean;
    sharkFormId: string;
    morphFlashTimer: number;
    turnRate: number;
    facingDir: number;
    facingScaleX: number;
    stats: ComputedSharkStats;
  };
  camera: {
    x: number;
    y: number;
    zoom: number;
  };
  input: {
    keys: Set<string>;
    joyActive: boolean;
    joyPointerId: number | null;
    joyOriginX: number;
    joyOriginY: number;
    joyDx: number;
    joyDy: number;
    boostPointerHeld: boolean;
    boostPointerId: number | null;
    canvasPointerActive: boolean;
    canvasPointerId: number | null;
    canvasPointerX: number;
    canvasPointerY: number;
    rightMouseBoostHeld: boolean;
  };
  preyList: PreyEntity[];
  nextPreyUid: number;
  schoolStatsPool?: Map<
    number,
    {
      count: number;
      refX: number;
      sumX: number;
      sumY: number;
      sumVx: number;
      sumVy: number;
    }
  >;
  particles: PooledParticle[];
  particleCursor: number;
  pickups: PooledPickup[];
  pickupCursor: number;
  nextPickupId: number;
  settledPreyUids: Set<number>;
  genePityState: { pityMissStreak: number };
  floatTexts: PooledFloatText[];
  floatCursor: number;
  lastHudSyncTime: number;
  /** 本局已被巨鲨撞碎的上层阶梯海床局部单元集合 (`${tierIndex}:${cellIndex}`) */
  breachedTerraceCells: Set<string>;
  /** 巨鲨滞留在无适口猎物的浅海区域的累计时长 (s) */
  shallowDepletionTimer: number;
  /** 浅海空海时向 HUD 展示的建议下潜目标深度 (m)，有猎物时为 null */
  deepDiveTargetMeters: number | null;
  /** 天敌追击威胁热度值 (0..100，满 100 召唤当前水深层巨物天敌) */
  nemesisThreatHeat: number;
  /** 在同一水深层持续停留累计时长 (s) */
  nemesisSameLayerDwellSec: number;
  /** 上一帧所在水深层索引 (0..5) */
  nemesisCurrentLayerIndex: number;
  /** 天敌脱战或被反杀后的冷却保护计时器 (s) */
  nemesisCooldownTimer: number;
  /** 近身擦肩慢镜头闪避计时器 (s) */
  nemesisBulletTimeTimer: number;
}

export interface HudDomBarRefs {
  hpBarFillRef: { current: HTMLDivElement | null };
  hpGhostFillRef: { current: HTMLDivElement | null };
  energyBarFillRef: { current: HTMLDivElement | null };
  xpBarFillRef: { current: HTMLDivElement | null };
}

export interface SimEngineHost {
  simRef: { current: SharkSimState };
  langRef: { current: Lang };
  gameStateRef: { current: GameState };
  metaSaveRef: { current: SharkMetaSaveData };
  showAtlasModalRef: { current: boolean };
  showMissionsModalRef?: { current: boolean };
  simAdRef: { current: SimulatedAdState | null };
  tutorialStepRef: { current: TutorialStep };
  tutorialBoostAccumRef: { current: number };
  economyUsesRef: { current: EconomyUsesState };
  hudDomRefs: HudDomBarRefs;
  setGameState: (next: GameState) => void;
  setMetaSave: (next: SharkMetaSaveData) => void;
  setRunSnapshot: (next: RunSummarySnapshot) => void;
  setLiveActivePreyCount: (count: number) => void;
  setTutorialStep: (step: TutorialStep) => void;
  setTutorialEatProgress: (progress: number) => void;
  setHudState: (next: HudStateSnapshot) => void;
  spawnParticle: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    maxLife: number,
    color: string,
    kind: PooledParticle['kind']
  ) => void;
  spawnPickup: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: PooledPickup['kind'],
    value: number
  ) => void;
  spawnFloatText: (
    x: number,
    y: number,
    textKey: string,
    bonusText: string,
    color: string,
    scale?: number
  ) => void;
  createPreyEntity: (nearSharkX?: number, nearSharkY?: number) => PreyEntity;
  recomputeSharkStats: (
    inRunLevel: number,
    frenzyActive: boolean,
    sharkFormIdOverride?: string,
    saveOverride?: SharkMetaSaveData
  ) => ComputedSharkStats;
  clearAllInputs: () => void;
}

export type BindMultiTouchFn = (
  action: () => void,
  isDisabled?: boolean
) => {
  onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onTouchStart: (e: React.TouchEvent<HTMLButtonElement>) => void;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
};

export function createInitialHudState(initialSave: SharkMetaSaveData): HudStateSnapshot {
  const activeForm = getSharkFormById(initialSave.selectedSharkId);
  const activeUpg = initialSave.sharkUpgradeLevels[activeForm.id] ?? 1;
  const nextEvo = getNextEvolutionTarget(activeForm.id, initialSave);
  const nextEval = nextEvo
    ? evaluateSharkUnlock(
        nextEvo,
        initialSave,
        0,
        0,
        initialSave.bestInRunLevel,
        initialSave.bestDepthReached
      )
    : null;
  const upgCost = getSharkUpgradeCost(activeForm, activeUpg);
  const upgGeneCost = getSharkUpgradeGeneCost(activeForm, activeUpg);

  return {
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    level: 1,
    xp: 0,
    xpToNext: getXpRequiredForLevel(1),
    score: 0,
    genes: initialSave.bankedGenes,
    coins: initialSave.bankedCoins,
    depth: 12,
    zoneKey: 'zone_shallow',
    biteTier: activeForm.baseBiteTier,
    frenzyTimer: 0,
    trialActive: false,
    activeSynergy: null,
    goldOverdriveCost: getGoldOverdriveAvailability(initialSave, 0, activeForm.row).coinCost,
    goldOverdriveMode: getGoldOverdriveAvailability(initialSave, 0, activeForm.row).mode,
    geneSurgeCost: getGeneSurgeCost(1, 0, activeForm.row),
    comboCount: 0,
    comboMultiplier: 1.0,
    goldenMutantCharge: 0,
    goldenMutantRequired: ECONOMY_PREDATION_CONFIG.frenzy.goldenChargeRequired,
    frenzyCooldown: ECONOMY_PREDATION_CONFIG.frenzy.initProtectionSec,
    activeSharkId: activeForm.id,
    activeUpgradeLevel: activeUpg,
    unlockedFormsCount: initialSave.unlockedSharkIds.length,
    nextEvoTargetId: nextEvo?.id ?? null,
    canBreakthroughNow: Boolean(nextEval?.canUnlockNow),
    canUpgradeBodyNow:
      activeUpg < 10 &&
      initialSave.bankedCoins >= upgCost &&
      initialSave.bankedGenes >= upgGeneCost,
    bodyUpgradeCost: upgCost,
    bodyUpgradeGeneCost: upgGeneCost,
    heatLevel: 0,
    masteryCrownTier: initialSave.sharkMasteryTiers?.[activeForm.id] ?? 0,
    deepDivePromptMeters: null,
    unclaimedRetentionCount: getUnclaimedRetentionBadgeCount(initialSave).totalReady,
    retentionToast: null,
  };
}

export function createInitialSimState(metaSave: SharkMetaSaveData): SharkSimState {
  return {
    shark: {
      x: 0,
      y: 220,
      vx: 180,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      swimPhase: 0,
      biteAnim: 0,
      hp: 100,
      ghostHp: 100,
      energy: 100,
      level: 1,
      xp: 0,
      score: 0,
      genes: metaSave.bankedGenes,
      coins: metaSave.bankedCoins,
      maxDepthReached: 22,
      preyEatenCount: 0,
      frenzyTimer: 0,
      hitFlashTimer: 0,
      hitstopTimer: 0,
      invulnerableTimer: 0,
      cameraShakeTrauma: 0,
      trialActive: false,
      comboCount: 0,
      comboTimer: 0,
      reachedTwilight: false,
      reachedAbyss: false,
      sharkFormId: metaSave.selectedSharkId,
      morphFlashTimer: 0,
      turnRate: 0,
      facingDir: 1,
      facingScaleX: 1,
      stats: computeEvolvedSharkStats(
        1,
        metaSave.selectedSharkId,
        metaSave.sharkUpgradeLevels[metaSave.selectedSharkId] ?? 1,
        false,
        1.0,
        metaSave.unlockedSharkIds.length
      ),
    },
    camera: {
      x: 0,
      y: 220,
      zoom: 1.0,
    },
    input: {
      keys: new Set(),
      joyActive: false,
      joyPointerId: null,
      joyOriginX: 0,
      joyOriginY: 0,
      joyDx: 0,
      joyDy: 0,
      boostPointerHeld: false,
      boostPointerId: null,
      canvasPointerActive: false,
      canvasPointerId: null,
      canvasPointerX: 0,
      canvasPointerY: 0,
      rightMouseBoostHeld: false,
    },
    preyList: [],
    nextPreyUid: 1,
    particles: Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 4,
      life: 0,
      maxLife: 1,
      color: '#4ade80',
      kind: 'BUBBLE',
      phase: 0,
    })),
    particleCursor: 0,
    pickups: Array.from({ length: MAX_PICKUPS }, () => ({
      active: false,
      collected: false,
      id: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      kind: 'COIN',
      value: 1,
      phase: 0,
      life: 0,
    })),
    pickupCursor: 0,
    nextPickupId: 1,
    settledPreyUids: new Set<number>(),
    genePityState: { pityMissStreak: 0 },
    floatTexts: Array.from({ length: MAX_FLOAT_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      textKey: 'float_devour',
      bonusText: '',
      color: '#4ade80',
      life: 0,
      maxLife: 1,
      scale: 1,
    })),
    floatCursor: 0,
    lastHudSyncTime: 0,
    breachedTerraceCells: new Set<string>(),
    shallowDepletionTimer: 0,
    deepDiveTargetMeters: null,
    nemesisThreatHeat: 0,
    nemesisSameLayerDwellSec: 0,
    nemesisCurrentLayerIndex: 0,
    nemesisCooldownTimer: 10,
    nemesisBulletTimeTimer: 0,
  };
}

export function spawnPooledParticle(
  sim: SharkSimState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  maxLife: number,
  color: string,
  kind: PooledParticle['kind']
): void {
  const p = sim.particles[sim.particleCursor];
  sim.particleCursor = (sim.particleCursor + 1) % MAX_PARTICLES;
  p.active = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.radius = radius;
  p.life = maxLife;
  p.maxLife = maxLife;
  p.color = color;
  p.kind = kind;
  p.phase = Math.random() * Math.PI * 2;
}

export function spawnPooledPickup(
  sim: SharkSimState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  kind: PooledPickup['kind'],
  value: number
): void {
  const pickupCfg = ECONOMY_PREDATION_CONFIG.pickups;
  let activeCount = 0;
  let inactiveIdx = -1;
  for (let offset = 0; offset < MAX_PICKUPS; offset++) {
    const probe = (sim.pickupCursor + offset) % MAX_PICKUPS;
    const item = sim.pickups[probe];
    if (item.active && !item.collected) {
      activeCount += 1;
    } else if (inactiveIdx < 0) {
      inactiveIdx = probe;
    }
  }

  const occupancyRatio = activeCount / MAX_PICKUPS;
  const coalesceRadius =
    occupancyRatio >= pickupCfg.coalescePoolOccupancyRatio
      ? pickupCfg.coalesceRadiusWorldPx * 2.2
      : pickupCfg.coalesceRadiusWorldPx;
  const coalesceRadiusSq = coalesceRadius * coalesceRadius;

  // Coalesce into a nearby active uncollected pickup of the same kind so 300-fish bait balls never flood or evict the pickup pool
  let mergeTarget: PooledPickup | null = null;
  let bestDistSq = coalesceRadiusSq;
  for (let i = 0; i < MAX_PICKUPS; i++) {
    const item = sim.pickups[i];
    if (!item.active || item.collected || item.kind !== kind) continue;
    const dx = infiniteWorldManager.getShortestDeltaX(item.x, x);
    const dy = y - item.y;
    const dSq = dx * dx + dy * dy;
    if (dSq <= bestDistSq) {
      bestDistSq = dSq;
      mergeTarget = item;
    }
  }
  if (mergeTarget) {
    mergeTarget.value += value;
    mergeTarget.life = pickupCfg.lifetimeSec;
    return;
  }

  let chosenIdx = inactiveIdx;
  if (chosenIdx < 0) {
    // Pool is 100% full: prefer evicting an old COIN pickup so high-value DNA_CRYSTAL drops are never lost
    chosenIdx = sim.pickupCursor;
    for (let offset = 0; offset < MAX_PICKUPS; offset++) {
      const probe = (sim.pickupCursor + offset) % MAX_PICKUPS;
      if (sim.pickups[probe].kind === 'COIN') {
        chosenIdx = probe;
        break;
      }
    }
  }

  const pk = sim.pickups[chosenIdx];
  sim.pickupCursor = (chosenIdx + 1) % MAX_PICKUPS;
  pk.active = true;
  pk.collected = false;
  pk.id = sim.nextPickupId++;
  pk.x = x;
  pk.y = y;
  pk.vx = vx;
  pk.vy = vy;
  pk.kind = kind;
  pk.value = value;
  pk.phase = Math.random() * Math.PI * 2;
  pk.life = pickupCfg.lifetimeSec;
}

export function spawnPooledFloatText(
  sim: SharkSimState,
  x: number,
  y: number,
  textKey: string,
  bonusText: string,
  color: string,
  scale: number = 1.0
): void {
  const mergeWindow = ECONOMY_PREDATION_CONFIG.pickups.floatTextMergeWindowSec;
  const numMatch = bonusText.match(/^\+(\d+)(.*)$/);
  const parsedAmount = numMatch ? Number.parseInt(numMatch[1], 10) : 0;
  const suffix = numMatch ? numMatch[2] : '';

  if (parsedAmount > 0 && mergeWindow > 0) {
    for (let i = 0; i < MAX_FLOAT_TEXTS; i++) {
      const existing = sim.floatTexts[i];
      if (
        existing.active &&
        existing.textKey === textKey &&
        existing.life >= existing.maxLife - mergeWindow &&
        (existing.mergedValue ?? 0) > 0 &&
        existing.bonusText.endsWith(
          suffix.includes('🪙') ? '🪙' : suffix.includes('🧬') ? '🧬' : ''
        )
      ) {
        const nextVal = (existing.mergedValue ?? 0) + parsedAmount;
        existing.mergedValue = nextVal;
        existing.bonusText = `+${nextVal}${suffix}`;
        existing.x = x;
        existing.y = y;
        existing.vy = -52;
        existing.color = color;
        existing.life = existing.maxLife;
        existing.scale = Math.max(existing.scale, scale);
        return;
      }
    }
  }

  const ft = sim.floatTexts[sim.floatCursor];
  sim.floatCursor = (sim.floatCursor + 1) % MAX_FLOAT_TEXTS;
  ft.active = true;
  ft.x = x;
  ft.y = y;
  ft.vy = -52;
  ft.textKey = textKey;
  ft.bonusText = bonusText;
  ft.color = color;
  ft.life = 1.15;
  ft.maxLife = 1.15;
  ft.scale = scale;
  ft.mergedValue = parsedAmount > 0 ? parsedAmount : 0;
}

export function createPreyEntityForSim(
  sim: SharkSimState,
  nearSharkX?: number,
  nearSharkY?: number
): PreyEntity {
  const halfW = infiniteWorldManager.worldWidth / 2;
  const refDepth = typeof nearSharkY === 'number' ? Math.max(0, nearSharkY) : 220;

  const realPreyOnly = GAME_CONFIG.preyTiers.filter(
    (p) => !p.isHazard && Boolean(p.externalPngUrl)
  );
  const depthMatched = realPreyOnly.filter(
    (p) =>
      refDepth >= p.minDepth - 140 &&
      refDepth <= p.maxDepth + 140 &&
      (refDepth > 520 ||
        (p.behavior !== 'EEL_CHARGER' && p.behavior !== 'SUB_PATROL'))
  );
  const pool = depthMatched.length > 0 ? depthMatched : realPreyOnly;
  const chosenTier: PreyTierConfig =
    pool[Math.floor(Math.random() * pool.length)];

  let y =
    chosenTier.minDepth +
    Math.random() * Math.max(40, chosenTier.maxDepth - chosenTier.minDepth);
  if (refDepth > 1400) {
    y = Math.max(
      Math.max(1150, chosenTier.minDepth),
      Math.min(chosenTier.maxDepth, refDepth + (Math.random() - 0.45) * 900)
    );
  }

  let x = (Math.random() - 0.5) * (infiniteWorldManager.worldWidth - 100);
  if (typeof nearSharkX === 'number') {
    const dir = Math.random() < 0.5 ? -1 : 1;
    x = infiniteWorldManager.wrapEntityX(
      nearSharkX + dir * (480 + Math.random() * 750)
    );
  } else {
    x = Math.max(-halfW + 50, Math.min(halfW - 50, x));
  }

  const moveDir = Math.random() < 0.5 ? -1 : 1;
  const kinematics = rollIndividualPreyKinematics(Math.random, moveDir);
  const initialSpeed = chosenTier.baseSpeed * kinematics.speedMultiplier;
  return {
    uid: sim.nextPreyUid++,
    config: chosenTier,
    x,
    y,
    vx: Math.cos(kinematics.roamAngle) * initialSpeed,
    vy: Math.sin(kinematics.roamAngle) * initialSpeed,
    angle: kinematics.roamAngle,
    phase: Math.random() * Math.PI * 2,
    telegraphTimer: 0,
    isInflated: false,
    devoured: false,
    speedMultiplier: kinematics.speedMultiplier,
    roamAngle: kinematics.roamAngle,
    roamTurnTimer: kinematics.roamTurnTimer,
    burstCadenceFreq: kinematics.burstCadenceFreq,
    evadeJukeSign: kinematics.evadeJukeSign,
    attackCooldownTimer: 0,
    evadeBurstTimer: 0,
    reactiveIntent: 'ROAM',
    visualFacingDir: Math.cos(kinematics.roamAngle) >= 0 ? 1 : -1,
    visualPitch: Math.max(-0.36, Math.min(0.36, Math.sin(kinematics.roamAngle) * 0.32)),
  };
}
