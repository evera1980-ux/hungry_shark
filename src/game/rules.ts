import worldAndProgressionJson from '../../shared/configs/world_and_progression_config.json';
import economyPredationJson from '../../shared/configs/economy_predation_config.json';
import preyEcologyJson from '../../shared/configs/prey_ecology_config.json';
import {
  FactionId,
  GAME_CONFIG,
  OceanZoneConfig,
  PreyTierConfig,
} from './config';
import type { PreyMutationVariant } from './infiniteProgressionManager';
import { getSharkFormById, type SharkMetaSaveData } from './sharkEvolutionConfig';
import { getLocalDateKey } from './retentionSystem';

export interface ComputedSharkStats {
  level: number;
  scale: number;
  /** True world-space body scale (scale / cameraZoom): 1.00x at 0.8m -> 5.82x at 45m */
  worldScale?: number;
  relativePreyScale: number;
  cameraZoom: number;
  maxHp: number;
  maxEnergy: number;
  moveSpeed: number;
  boostSpeed: number;
  biteTier: number;
  normalBiteTier?: number;
  hpDrainPerSec: number;
  boostDrainPerSec: number;
  magnetRadius: number;
  activeSynergy: FactionId | null;
  devourHealMultiplier: number;
  frenzyDurationBonus: number;
  totalOrganStars: number;
  /** Current active shark biological body length in meters (0.8m ~ 45.0m, growing with inRunLevel) */
  realBodyLengthM?: number;
  /** Real cruising swim speed in m/s */
  cruiseSpeedMps?: number;
  /** Real burst boost swim speed in m/s */
  boostSpeedMps?: number;
  /** World-to-screen pixel ratio k (px/m) = S_ref / realBodyLengthM */
  viewportScale?: number;
  /** Minimum body length (m) for prey to spawn in ecosystem spawner for this shark */
  minSpawnablePreyLengthM?: number;
  sharkFormId?: string;
  upgradeLevel?: number;
  scoreMultiplier?: number;
  rewardMultiplier?: number;
  coinYieldMultiplier?: number;
  geneYieldMultiplier?: number;
  jawSuctionMultiplier?: number;
  damageTakenMultiplier?: number;
  mineDamageTakenMultiplier?: number;
  knockbackMultiplier?: number;
  boostRegenMultiplier?: number;
  killEnergyBonus?: number;
  maxComboBonus?: number;
  goldenMutantReduction?: number;
  specialPreyScoreMultiplier?: number;
  bossRewardMultiplier?: number;
  canEatMines?: boolean;
}

const XP_CFG = worldAndProgressionJson.inRunLevelProgression.xpCurve;
const OVERDRIVE_CFG = economyPredationJson.activeSkills.goldOverdrive;
const SURGE_CFG = economyPredationJson.activeSkills.geneSurge;

export function getXpRequiredForLevel(level: number): number {
  if (level <= 1) return XP_CFG.base;
  return Math.round(
    XP_CFG.base +
      (level - 1) * XP_CFG.linearStep +
      Math.pow(level - 1, XP_CFG.exponent) * XP_CFG.powerStep
  );
}

/**
 * Dynamic In-Run Economy Costs loaded from shared/configs/economy_predation_config.json
 */
export function getGoldOverdriveCost(
  useCount: number,
  generationRow: number = 0
): number {
  const n = Math.max(0, useCount);
  const rowMult = 1 + Math.max(0, generationRow) * OVERDRIVE_CFG.rowScale;
  return Math.round(
    (OVERDRIVE_CFG.baseCost +
      n * OVERDRIVE_CFG.useLinear +
      n * n * OVERDRIVE_CFG.useQuad) *
      rowMult
  );
}

export type GoldOverdriveMode = 'COIN' | 'AD_QUALIFIED' | 'AD_REQUIRED';

export interface GoldOverdriveAvailability {
  mode: GoldOverdriveMode;
  coinLimitPerDay: number;
  coinUsedToday: number;
  remainingCoinUsesToday: number;
  adQualified: boolean;
  requiresAd: boolean;
  coinCost: number;
  canAffordCoin: boolean;
  canTriggerNow: boolean;
}

export function getGoldOverdriveAvailability(
  save: Pick<
    SharkMetaSaveData,
    | 'bankedCoins'
    | 'goldOverdriveCoinDateKey'
    | 'goldOverdriveCoinCountToday'
    | 'goldOverdriveAdQualified'
  >,
  useCount: number,
  generationRow: number = 0,
  todayDateKey: string = getLocalDateKey(),
  isFrenzyActive: boolean = false
): GoldOverdriveAvailability {
  const coinLimitPerDay = Math.max(0, OVERDRIVE_CFG.dailyCoinLimit ?? 1);
  const coinUsedToday =
    save.goldOverdriveCoinDateKey === todayDateKey
      ? Math.max(0, save.goldOverdriveCoinCountToday ?? 0)
      : 0;
  const remainingCoinUsesToday = Math.max(0, coinLimitPerDay - coinUsedToday);
  const adQualified = Boolean(save.goldOverdriveAdQualified);
  const coinCost = getGoldOverdriveCost(useCount, generationRow);
  const canAffordCoin = save.bankedCoins >= coinCost;
  const blockedByFrenzy = Boolean(OVERDRIVE_CFG.blockWhileFrenzy) && isFrenzyActive;

  let mode: GoldOverdriveMode;
  if (adQualified) {
    mode = 'AD_QUALIFIED';
  } else if (
    remainingCoinUsesToday > 0 ||
    !(OVERDRIVE_CFG.requireAdAfterDailyCoinLimit ?? true)
  ) {
    mode = 'COIN';
  } else {
    mode = 'AD_REQUIRED';
  }

  const canTriggerNow =
    !blockedByFrenzy && (mode === 'COIN' ? canAffordCoin : true);

  return {
    mode,
    coinLimitPerDay,
    coinUsedToday,
    remainingCoinUsesToday,
    adQualified,
    requiresAd: mode === 'AD_REQUIRED',
    coinCost,
    canAffordCoin,
    canTriggerNow,
  };
}

export function consumeGoldOverdriveActivation(
  save: SharkMetaSaveData,
  mode: GoldOverdriveMode,
  coinCost: number,
  todayDateKey: string = getLocalDateKey()
): SharkMetaSaveData {
  if (mode === 'AD_QUALIFIED') {
    return {
      ...save,
      goldOverdriveAdQualified: false,
    };
  }
  if (mode === 'COIN') {
    const prevCount =
      save.goldOverdriveCoinDateKey === todayDateKey
        ? Math.max(0, save.goldOverdriveCoinCountToday ?? 0)
        : 0;
    return {
      ...save,
      bankedCoins: Math.max(0, save.bankedCoins - coinCost),
      goldOverdriveCoinDateKey: todayDateKey,
      goldOverdriveCoinCountToday: prevCount + 1,
    };
  }
  return save;
}

export function getGeneSurgeCost(
  level: number,
  useCount: number,
  generationRow: number = 0
): number {
  const lv = Math.max(1, level);
  const n = Math.max(0, useCount);
  const rowMult = 1 + Math.max(0, generationRow) * SURGE_CFG.rowScale;
  return Math.round(
    (SURGE_CFG.baseCost +
      (lv - 1) * SURGE_CFG.levelLinear +
      n * SURGE_CFG.useLinear +
      n * n * SURGE_CFG.useQuad) *
      rowMult
  );
}

export const SHARK_BASE_DRAW_SIZE =
  worldAndProgressionJson.world.sharkBaseDrawSizeWeb;
export const PREY_RADIUS_TO_DRAW_SIZE =
  worldAndProgressionJson.world.preyRadiusToDrawSize;
export const SHARK_EQUIVALENT_RADIUS =
  SHARK_BASE_DRAW_SIZE / PREY_RADIUS_TO_DRAW_SIZE;

/** Lower bound for native 2D camera zoom at maximum leviathan body length (45m+) */
export const CAMERA_ZOOM_MIN = worldAndProgressionJson.world.cameraZoomMin;
/** Render zoom safety floor accommodating portrait aspect scaling */
export const MIN_RENDER_ZOOM_FLOOR =
  worldAndProgressionJson.world.minRenderZoomFloor;

/**
 * Computes the true native 2D camera zoom for a shark of biological length `realBodyLengthM` (0.8m -> 45.0m+).
 * Smooth monotonic logarithmic curve: 1.000 at 0.8m starter fry -> 0.220 floor at 45.0m+ cosmic leviathan.
 */
export function computeTrueCameraZoom(realBodyLengthM: number): number {
  const safeLen = Number.isFinite(realBodyLengthM)
    ? Math.max(0.8, realBodyLengthM)
    : 0.8;
  const t = Math.max(
    0,
    Math.min(1, Math.log(safeLen / 0.8) / Math.log(45.0 / 0.8))
  );
  return Number(
    (CAMERA_ZOOM_MIN + (1.0 - CAMERA_ZOOM_MIN) * Math.pow(1 - t, 1.35)).toFixed(
      3
    )
  );
}

export type NemesisPursuitState =
  | 'NONE'
  | 'WARNING_LOCK'
  | 'PURSUING'
  | 'DISENGAGING';

export function getEffectivePreyTier(
  prey: PreyTierConfig,
  mutationVariant: PreyMutationVariant = 'NONE',
  isNemesis: boolean = false,
  nemesisTierOverride?: number
): number {
  if (isNemesis) {
    if (typeof nemesisTierOverride === 'number' && nemesisTierOverride > 0) {
      return Math.min(54, Math.round(nemesisTierOverride));
    }
    return Math.min(
      54,
      prey.tier + economyPredationJson.nemesisPursuit.nemesisTierOffset
    );
  }
  if (mutationVariant === 'ABYSS_BEHEMOTH') {
    return Math.min(
      50,
      prey.tier + economyPredationJson.mutations.abyssBehemoth.effectiveTierOffset
    );
  }
  return prey.tier;
}

export function getEffectiveSharkBiteTierAgainstPrey(
  sharkStats: Pick<ComputedSharkStats, 'biteTier'> &
    Partial<Pick<ComputedSharkStats, 'normalBiteTier'>>,
  frenzyActive: boolean,
  isNemesis: boolean = false
): number {
  if (!isNemesis) {
    return frenzyActive
      ? worldAndProgressionJson.upgradeProgression.maxBiteTier
      : sharkStats.biteTier;
  }
  const normalTier = sharkStats.normalBiteTier ?? sharkStats.biteTier;
  if (frenzyActive) {
    return Math.min(
      worldAndProgressionJson.upgradeProgression.maxBiteTier,
      normalTier + economyPredationJson.nemesisPursuit.frenzyBiteTierBonus
    );
  }
  return normalTier;
}

export function isLethalNemesisEncounter(
  sharkStats: Pick<ComputedSharkStats, 'biteTier'> &
    Partial<Pick<ComputedSharkStats, 'normalBiteTier'>>,
  prey: PreyTierConfig,
  frenzyActive: boolean = false,
  mutationVariant: PreyMutationVariant = 'NONE',
  isNemesis: boolean = false,
  nemesisTierOverride?: number
): boolean {
  if (!isNemesis || prey.isHazard) return false;
  const effectivePreyTier = getEffectivePreyTier(
    prey,
    mutationVariant,
    true,
    nemesisTierOverride
  );
  const effectiveSharkTier = getEffectiveSharkBiteTierAgainstPrey(
    sharkStats,
    frenzyActive,
    true
  );
  return (
    effectivePreyTier - effectiveSharkTier >=
    economyPredationJson.nemesisPursuit.lethalTierDelta
  );
}

export function getRequiredArmorHits(
  prey: Pick<PreyTierConfig, 'isBoss'>,
  mutationVariant: PreyMutationVariant = 'NONE'
): number {
  const cfg = economyPredationJson.armorCrush;
  if (prey.isBoss || mutationVariant === 'ABYSS_BEHEMOTH') {
    return cfg.bossOrBehemothHitsRequired;
  }
  return cfg.normalHitsRequired;
}

export const ECONOMY_PREDATION_CONFIG = economyPredationJson;
export const WORLD_CONFIG = worldAndProgressionJson;

let debugPreySizeMultiplier = 1.0;

export function getDebugPreySizeMultiplier(): number {
  return debugPreySizeMultiplier;
}

export function setDebugPreySizeMultiplier(multiplier: number): void {
  if (!Number.isFinite(multiplier)) return;
  debugPreySizeMultiplier = Number(
    Math.max(0.25, Math.min(3.5, multiplier)).toFixed(2)
  );
}

/**
 * Computes the visual & hitbox scale of a prey entity relative to the shark's current on-screen size.
 * 100% 按照真实尺寸显示：
 * 任何生物在屏幕上的绘制尺寸与玩家鲨鱼严格保持真实物理比例 (preyLengthM / sharkLengthM)，
 * 绝不进行人工尺寸扭曲或伪造放大/缩小。
 */
export function getPreyRelativeVisualScale(
  prey: PreyTierConfig,
  sharkStats: Pick<ComputedSharkStats, 'biteTier' | 'relativePreyScale'> &
    Partial<
      Pick<
        ComputedSharkStats,
        'scale' | 'worldScale' | 'canEatMines' | 'normalBiteTier' | 'realBodyLengthM'
      >
    >,
  mutationVariant: PreyMutationVariant = 'NONE',
  _frenzyActive: boolean = false,
  isNemesis: boolean = false
): number {
  // Single-scale world space: anchor prey directly to shark's worldScale (falling back to scale for legacy partial inputs)
  const sharkWorldScale = sharkStats.worldScale ?? sharkStats.scale ?? 1.0;
  // Scale factor at which `prey.radius * visualScale * 2.25 === 96 * sharkWorldScale` (exact 1:1 world & screen parity)
  const sharkParityScale =
    (SHARK_EQUIVALENT_RADIUS * sharkWorldScale) / Math.max(1, prey.radius);

  const sharkLengthM = Math.max(0.6, sharkStats.realBodyLengthM ?? 1.5);
  const preyLengthM = (prey.bodyLengthCm ?? prey.radius * 2.5) / 100.0;
  // 100% 真实生物体长比例 (preyLengthM / sharkLengthM)
  const realRatio = preyLengthM / sharkLengthM;

  const behemothMult =
    mutationVariant === 'ABYSS_BEHEMOTH'
      ? economyPredationJson.mutations.abyssBehemoth.visualScaleMult
      : 1.0;
  const bossMult = prey.isBoss ? 1.2 : 1.0;
  const nemesisMult = isNemesis
    ? economyPredationJson.nemesisPursuit.nemesisVisualScaleMult
    : 1.0;
  // 100% 真实生物体长比例：世界空间与屏幕空间绘制尺寸比例严格由 (preyLengthM / sharkLengthM) 决定
  const targetRatio = realRatio * behemothMult * bossMult * nemesisMult;

  return Number(
    (sharkParityScale * targetRatio * debugPreySizeMultiplier).toFixed(3)
  );
}

export interface ParallaxLayerGrowthScales {
  /** Normalized growth shrink progress in [0, 1] (0 at starter Lv.1 fry, 1 at max leviathan growth where relativePreyScale = 0.40) */
  growthProgress: number;
  /** Layer 0: Sea surface sunbeam canopy scale (1.000 -> 0.910, shrinks by up to 9%) */
  waterScale: number;
  /** Layer 1: Distant seamounts / Atlantean ruins / volcanic ridge scale (1.000 -> 0.868, shrinks by up to 13.2%) */
  farScale: number;
  /** Layer 2A: Mid-distance coral cliffs / whale ribcage / black smokers scale (1.000 -> 0.730, shrinks by up to 27%) */
  midScale: number;
  /** Layer 2B: Ambient marine life schools / manta rays / jellyfish scale (1.000 -> 0.670, shrinks by up to 33%) */
  ambientScale: number;
  /** Layer 3: Immediate foreground seabed (anchors, clams, amphorae, tube worms, bubbles) scale (1.000 -> 0.580, shrinks by up to 42%) */
  nearScale: number;
  /** Layer 4: Water column floating bubble / spore particle scale (1.000 -> 0.730, shrinks by up to 27%) */
  particleScale: number;
}

/**
 * Computes optically depth-attenuated background layer shrink ratios coupled to the shark's growth (`relativePreyScale`: 1.00 -> 0.40).
 *
 * Optical Perspective Principle (`Shrink Weight: Near 0.70 > Ambient 0.55 > Mid 0.45 > Far 0.22 > Water 0.15`):
 * - As the shark grows larger and the virtual underwater camera pulls back, objects closest to the shark's swimming plane
 *   (`Near` seabed anchors, giant clams, amphorae, hydrothermal tube worms) shrink the most (`1.00x -> 0.58x`, -42%),
 *   making the shark visibly tower over the immediate seabed.
 * - Mid-distance terrain (`Mid` coral terraces, whale ribcages, black smokers) shrinks moderately (`1.00x -> 0.73x`, -27%),
 *   and ambient background fish schools shrink to `0.67x` (-33%).
 * - Distant horizon mountains and ruins (`Far`, kilometres away) shrink the least (`1.00x -> 0.868x`, -13.2%),
 *   preserving grand macro-scale depth and naturally revealing more of the midground and distant scenery behind the receding foreground.
 */
export function getParallaxLayerGrowthScales(
  relativePreyScale: number = 1.0
): ParallaxLayerGrowthScales {
  const clampedRel = Number.isFinite(relativePreyScale)
    ? Math.max(0.015, Math.min(1.0, relativePreyScale))
    : 1.0;
  // 归一化成长微缩进度：初始幼鲨 (relativePreyScale = 1.00) 为 0，满阶终焉巨兽 (<= 0.018) 为 1.00
  const growthProgress = Number(
    Math.min(1, Math.max(0, (1.0 - clampedRel) / (1.0 - 0.015))).toFixed(3)
  );

  return {
    growthProgress,
    waterScale: Number((1.0 - growthProgress * 0.09).toFixed(3)),
    farScale: Number((1.0 - growthProgress * 0.132).toFixed(3)),
    midScale: Number((1.0 - growthProgress * 0.27).toFixed(3)),
    ambientScale: Number((1.0 - growthProgress * 0.33).toFixed(3)),
    nearScale: Number((1.0 - growthProgress * 0.42).toFixed(3)),
    particleScale: Number((1.0 - growthProgress * 0.27).toFixed(3)),
  };
}

/**
 * Computes optical parallax layer shrink ratios directly from the true native camera zoom (`[CAMERA_ZOOM_MIN, 1.0]`).
 */
export function getParallaxLayerGrowthScalesFromZoom(
  cameraZoom: number = 1.0
): ParallaxLayerGrowthScales {
  const clampedZoom = Number.isFinite(cameraZoom)
    ? Math.max(CAMERA_ZOOM_MIN, Math.min(1.0, cameraZoom))
    : 1.0;
  const growthProgress = Number(
    Math.min(
      1,
      Math.max(0, (1.0 - clampedZoom) / (1.0 - CAMERA_ZOOM_MIN))
    ).toFixed(3)
  );

  return {
    growthProgress,
    waterScale: Number((1.0 - growthProgress * 0.09).toFixed(3)),
    farScale: Number((1.0 - growthProgress * 0.132).toFixed(3)),
    midScale: Number((1.0 - growthProgress * 0.27).toFixed(3)),
    ambientScale: Number((1.0 - growthProgress * 0.33).toFixed(3)),
    nearScale: Number((1.0 - growthProgress * 0.42).toFixed(3)),
    particleScale: Number((1.0 - growthProgress * 0.27).toFixed(3)),
  };
}

export interface BiomePlaneTransitionMetrics {
  /** Compensated opacity [0..1] for Layer 0 Water backdrop / veil */
  waterAlpha: number;
  /** Compensated opacity [0..1] for Layer 1 Far horizon */
  farAlpha: number;
  /** Compensated opacity [0..1] for Layer 2 Mid cliffs */
  midAlpha: number;
  /** Compensated opacity [0..1] for Layer 3 Near seabed */
  nearAlpha: number;
  /** Raw uncompensated weight [0..1] for Far (used for underwater atmospheric fog tint & emergence) */
  farWeight: number;
  /** Raw uncompensated weight [0..1] for Mid */
  midWeight: number;
  /** Raw uncompensated weight [0..1] for Near */
  nearWeight: number;
  /** Vertical spatial emergence/subduction offset (px >= 0, positive = shifted down into seabed) for Far */
  farTransitionOffsetY: number;
  /** Vertical spatial emergence/subduction offset (px >= 0, positive = shifted down into seabed) for Mid */
  midTransitionOffsetY: number;
  /** Vertical spatial emergence/subduction offset (px >= 0, positive = shifted down into seabed) for Near */
  nearTransitionOffsetY: number;
}

export interface ParallaxBiomeTransitionState {
  shallow: BiomePlaneTransitionMetrics;
  twilight: BiomePlaneTransitionMetrics;
  abyss: BiomePlaneTransitionMetrics;
  /** Continuous [0..1] particle & ambient school blending weights (always sum to 1.0) */
  particleShallowWeight: number;
  particleTwilightWeight: number;
  particleAbyssWeight: number;
}

/**
 * C2-continuous 5th-order Perlin smoothstep `6t^5 - 15t^4 + 10t^3` with zero 1st and 2nd derivatives at both endpoints.
 * Eliminates the visual "start/stop snap" of linear depth crossfades.
 */
export function quinticSmoothstep(
  edge0: number,
  edge1: number,
  x: number
): number {
  if (!Number.isFinite(x)) return 0;
  const span = Math.max(1e-6, edge1 - edge0);
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Porter-Duff `source-over` under-layer holdout compensation:
 * Prevents the 25% mid-transition transparency dip (`1 - (1 - 0.5)*(1 - 0.5) = 0.75`) when crossfading two terrain layers,
 * while preserving C1 zero-derivative smoothness at `w -> 0` (`3 * 0.62 = 1.86 > 1`).
 */
function compensateUnderLayerAlpha(rawWeight: number): number {
  if (rawWeight <= 0.0001) return 0;
  if (rawWeight >= 0.9999) return 1;
  return Math.min(1, Math.pow(rawWeight, 0.62));
}

/**
 * Computes staggered per-plane C2-smooth biome transition metrics across all 3 depth zones (Shallow -> Twilight -> Abyss):
 * 1. Staggered Optical Lead (`Water` leads -> `Far` horizon -> `Mid` cliffs -> `Near` seabed completes):
 *    Distant horizon silhouettes begin emerging through the deep haze long before the immediate foreground seabed switches,
 *    preventing the entire screen from dissolving like a flat 2D wallpaper slide.
 * 2. Vertical Spatial Emergence & Subduction (`*TransitionOffsetY >= 0`):
 *    Incoming deeper biomes rise smoothly upward from below the bottom border as the shark dives down, while outgoing upper biomes
 *    gently subduct downward into the floor (never lifting any bottom edge above `viewH`).
 * 3. Continuous Particle & Ambient Weights (`particleShallowWeight + particleTwilightWeight + particleAbyssWeight === 1`):
 *    Eliminates single-frame particle color/direction snaps at 520m and 1150m.
 */
export function computeParallaxBiomeTransitionState(
  depthMeters: number
): ParallaxBiomeTransitionState {
  const d = Number.isFinite(depthMeters) ? Math.max(0, depthMeters) : 0;

  // Boundary 1: Shallow Reef (0~520m) <-> Twilight Canyon (520~1150m) staggered by optical plane
  const t01Water = quinticSmoothstep(280, 760, d);
  const t01Far = quinticSmoothstep(330, 740, d);
  const t01Mid = quinticSmoothstep(390, 720, d);
  const t01Near = quinticSmoothstep(440, 700, d);

  // Boundary 2: Twilight Canyon (520~1150m) <-> Abyssal Trench (1150m+) staggered by optical plane
  const t12Water = quinticSmoothstep(880, 1420, d);
  const t12Far = quinticSmoothstep(930, 1400, d);
  const t12Mid = quinticSmoothstep(990, 1380, d);
  const t12Near = quinticSmoothstep(1040, 1360, d);

  // Biome 0: Sunlit Shallow Reef (under-layer during Shallow->Twilight transition)
  const w0Far = 1 - t01Far;
  const w0Mid = 1 - t01Mid;
  const w0Near = 1 - t01Near;

  // Biome 1: Twilight Sunken Ruins (over-layer during Shallow->Twilight, under-layer during Twilight->Abyss)
  const w1Far = t01Far * (1 - t12Far);
  const w1Mid = t01Mid * (1 - t12Mid);
  const w1Near = t01Near * (1 - t12Near);

  const alpha1Far =
    t12Far > 0.0001 ? t01Far * compensateUnderLayerAlpha(1 - t12Far) : t01Far;
  const alpha1Mid =
    t12Mid > 0.0001 ? t01Mid * compensateUnderLayerAlpha(1 - t12Mid) : t01Mid;
  const alpha1Near =
    t12Near > 0.0001
      ? t01Near * compensateUnderLayerAlpha(1 - t12Near)
      : t01Near;

  // Biome 2: Abyssal Volcanic Trench (over-layer during Twilight->Abyss transition)
  const w2Far = t12Far;
  const w2Mid = t12Mid;
  const w2Near = t12Near;

  // Continuous particle & ambient school blending weights
  const p01 = quinticSmoothstep(360, 680, d);
  const p12 = quinticSmoothstep(980, 1320, d);
  const particleShallowWeight = 1 - p01;
  const particleTwilightWeight = p01 * (1 - p12);
  const particleAbyssWeight = p12;

  return {
    shallow: {
      waterAlpha: (1 - t01Water) * 0.92,
      farAlpha: compensateUnderLayerAlpha(w0Far) * 0.94,
      midAlpha: compensateUnderLayerAlpha(w0Mid),
      nearAlpha: compensateUnderLayerAlpha(w0Near),
      farWeight: w0Far,
      midWeight: w0Mid,
      nearWeight: w0Near,
      farTransitionOffsetY: t01Far * 14,
      midTransitionOffsetY: t01Mid * 24,
      nearTransitionOffsetY: t01Near * 36,
    },
    twilight: {
      waterAlpha: t01Water * (1 - t12Water) * 0.46,
      farAlpha: alpha1Far * 0.94,
      midAlpha: alpha1Mid,
      nearAlpha: alpha1Near,
      farWeight: w1Far,
      midWeight: w1Mid,
      nearWeight: w1Near,
      farTransitionOffsetY: (1 - t01Far) * 18 + t12Far * 14,
      midTransitionOffsetY: (1 - t01Mid) * 32 + t12Mid * 24,
      nearTransitionOffsetY: (1 - t01Near) * 48 + t12Near * 36,
    },
    abyss: {
      waterAlpha: t12Water * 0.52,
      farAlpha: w2Far * 0.94,
      midAlpha: w2Mid,
      nearAlpha: w2Near,
      farWeight: w2Far,
      midWeight: w2Mid,
      nearWeight: w2Near,
      farTransitionOffsetY: (1 - t12Far) * 20,
      midTransitionOffsetY: (1 - t12Mid) * 36,
      nearTransitionOffsetY: (1 - t12Near) * 54,
    },
    particleShallowWeight,
    particleTwilightWeight,
    particleAbyssWeight,
  };
}

/**
 * Computes stats for the 48-Form Shark Evolution System (combining Shark Form Generation,
 * Persistent Coin Upgrade Level 1..10, In-Run Level, and Global Atlas Collection Bonuses).
 */
export function computeEvolvedSharkStats(
  inRunLevel: number,
  sharkFormId: string,
  upgradeLevel: number = 1,
  frenzyActive: boolean = false,
  globalDifficultyMultiplier: number = 1.0,
  unlockedCount: number = 1,
  totalCrownCount: number = 0
): ComputedSharkStats {
  const form = getSharkFormById(sharkFormId);
  const upgCfg = worldAndProgressionJson.upgradeProgression;
  const lvlCfg = worldAndProgressionJson.inRunLevelProgression;
  const atlasCfg = worldAndProgressionJson.atlasPassives;
  const linCfg = worldAndProgressionJson.lineagePassives;
  const diffCfg = worldAndProgressionJson.timeDifficulty;
  const frenzyCfg = economyPredationJson.frenzy;

  const upLv = Math.max(1, Math.min(upgCfg.maxUpgradeLevel, upgradeLevel));
  const extraUnlocked = Math.max(0, unlockedCount - 1);
  const cleanCrowns = Math.max(0, totalCrownCount);

  // Global Atlas collection + Crown passives (D3-A: Score +0.35%, HP +0.20%, 0% coin mult from crowns)
  const collectionHpMult =
    1 +
    extraUnlocked * atlasCfg.extraSharkHpBonusPerShark +
    cleanCrowns * atlasCfg.crownHpBonusPerCrown;
  const collectionSpeedBonus =
    extraUnlocked * atlasCfg.extraSharkSpeedBonusPerShark;
  const collectionScoreMult =
    1 + cleanCrowns * atlasCfg.crownScoreBonusPerCrown;
  const collectionRewardMult =
    1 +
    extraUnlocked * atlasCfg.extraSharkRewardBonusPerShark +
    cleanCrowns * atlasCfg.crownRewardBonusPerCrown;

  // Upgrade level (1..10) bonuses on the current shark form
  const upgradeHpMult = 1 + (upLv - 1) * upgCfg.hpMultPerUpgradeLevel;
  const upgradeSpeedBonus = (upLv - 1) * upgCfg.speedPerUpgradeLevel;
  const upgradeDrainRed = (upLv - 1) * upgCfg.hpDrainReductionPerUpgradeLevel;
  const upgradeBoostRed =
    (upLv - 1) * upgCfg.boostCostReductionPerUpgradeLevel;

  // Body upgrade Bite Tier nodes from shared config (D7-1 U-B: Lv.5 -> +1T & +6% HP, Lv.10 -> +2T & +12% HP)
  let upgradeBiteBonus = 0;
  let hpBreakthroughBonusPct = 0;
  for (const node of upgCfg.biteTierNodes) {
    if (upLv >= node.minUpgradeLevel) {
      upgradeBiteBonus = Math.max(upgradeBiteBonus, node.bonusTier);
      hpBreakthroughBonusPct = Math.max(
        hpBreakthroughBonusPct,
        node.hpBreakthroughBonusPct
      );
    }
  }

  // In-run level Bite Tier nodes from shared config (D7-1 U-B: Lv.2/+1T, Lv.5/+2T, Lv.8/+3T, Lv.12/+4T)
  let inRunBiteBonus = 0;
  for (const node of lvlCfg.biteTierNodes) {
    if (inRunLevel >= node.minLevel) {
      inRunBiteBonus = Math.max(inRunBiteBonus, node.bonusTier);
    }
  }

  const genMaxBiteTier = Math.min(
    upgCfg.maxBiteTier,
    form.baseBiteTier + upgCfg.maxBiteTierBonusOverBase
  );
  const rawBiteTier = Math.min(
    genMaxBiteTier,
    form.baseBiteTier + upgradeBiteBonus + inRunBiteBonus
  );
  const normalBiteTier = Math.min(upgCfg.maxBiteTier, rawBiteTier);
  const biteTier = frenzyActive ? upgCfg.maxBiteTier : normalBiteTier;

  // Non-obstructive shark scale (1.0 -> 1.28)
  const scale = Number(
    Math.min(
      1.28,
      1.0 +
        (inRunLevel - 1) * lvlCfg.scalePerLevel +
        form.row * 0.025 +
        (upLv - 1) * 0.006
    ).toFixed(3)
  );
  const realBodyLengthM = Number(
    (form.realBodyLengthM * (1.0 + (inRunLevel - 1) * 0.025)).toFixed(2)
  );
  const relativePreyScale = Number(
    Math.max(0.015, Math.min(1.0, 0.8 / realBodyLengthM)).toFixed(3)
  );
  const cameraZoom = computeTrueCameraZoom(realBodyLengthM);
  const worldScale = Number((scale / cameraZoom).toFixed(3));

  const hpDrainReduction = Math.min(
    0.58,
    form.hpDrainReduction + upgradeDrainRed
  );
  const boostCostReduction = Math.min(
    0.68,
    form.boostCostReduction + upgradeBoostRed
  );

  const totalSpeedBonus =
    form.speedBonus +
    upgradeSpeedBonus +
    collectionSpeedBonus +
    (inRunLevel - 1) * lvlCfg.speedPerLevel;
  const lengthGrowthFactor = Math.pow(realBodyLengthM / 0.8, 0.08);
  const baseSpeed =
    GAME_CONFIG.world.baseSharkSpeed * lengthGrowthFactor * (1 + totalSpeedBonus);
  const moveSpeed = Math.round(
    frenzyActive ? baseSpeed * 1.35 : baseSpeed
  );
  const boostSpeed = Math.round(
    moveSpeed * GAME_CONFIG.world.boostSpeedMultiplier
  );

  const metabolicBaseDrain =
    (GAME_CONFIG.world.baseHpDrainPerSec + (inRunLevel - 1) * lvlCfg.hpDrainGrowthPerLevel) *
    (1 +
      Math.max(0, globalDifficultyMultiplier - 1.0) *
        diffCfg.hpDrainScalingFactor);
  const hpDrainPerSec = frenzyActive
    ? 0
    : Number((metabolicBaseDrain * (1 - hpDrainReduction)).toFixed(2));

  const boostDrainPerSec = frenzyActive
    ? 0
    : Number(
        (
          GAME_CONFIG.world.baseBoostDrainPerSec *
          (1 - boostCostReduction)
        ).toFixed(2)
      );

  const magnetRadius = Math.round(
    (GAME_CONFIG.world.baseMagnetRadius +
      form.magnetBonus +
      (upLv - 1) * upgCfg.magnetPerUpgradeLevel +
      (inRunLevel - 1) * lvlCfg.magnetPerLevel) *
      (frenzyActive ? frenzyCfg.magnetMultiplier : 1.0)
  );

  const maxHp = Math.round(
    (form.baseHp + (inRunLevel - 1) * lvlCfg.hpPerLevelFlat) *
      upgradeHpMult *
      collectionHpMult *
      (1 + hpBreakthroughBonusPct)
  );
  const maxEnergy = Math.round(
    form.baseEnergy +
      (upLv - 1) * upgCfg.energyFlatPerUpgradeLevel +
      (inRunLevel - 1) * lvlCfg.energyPerLevelFlat
  );

  const linPassive = linCfg[form.lineage];
  const traits = form.traits;

  const activeSynergy: FactionId | null =
    (linPassive.synergyTag as FactionId | null) ?? null;

  const frenzyDurationBonus =
    linPassive.frenzyDurationBonus + traits.frenzyDurationBonus;

  const jawSuctionMultiplier = Math.max(
    linPassive.jawSuctionMult,
    traits.jawSuctionMult
  );

  const baseRewardMult =
    1 +
    extraUnlocked * atlasCfg.extraSharkRewardBonusPerShark +
    cleanCrowns * atlasCfg.crownRewardBonusPerCrown +
    form.row * upgCfg.rowYieldCoinBaseStep;

  const coinYieldMultiplier = Number(
    Math.min(2.4, baseRewardMult * traits.coinYieldTraitMult).toFixed(2)
  );
  const geneYieldMultiplier = Number(
    Math.min(
      2.4,
      baseRewardMult *
        linPassive.geneYieldMult *
        traits.geneYieldTraitMult
    ).toFixed(2)
  );
  const rewardMultiplier = Number(
    Math.min(
      2.4,
      baseRewardMult *
        Math.max(traits.coinYieldTraitMult, traits.geneYieldTraitMult)
    ).toFixed(2)
  );

  const scoreMultiplier = Number(
    (form.scoreMult * collectionScoreMult).toFixed(3)
  );

  return {
    level: inRunLevel,
    scale,
    worldScale,
    relativePreyScale,
    cameraZoom,
    maxHp,
    maxEnergy,
    moveSpeed,
    boostSpeed,
    biteTier,
    normalBiteTier,
    hpDrainPerSec,
    boostDrainPerSec,
    magnetRadius,
    activeSynergy,
    devourHealMultiplier: form.devourHealMult,
    frenzyDurationBonus,
    totalOrganStars: upLv,
    sharkFormId: form.id,
    upgradeLevel: upLv,
    scoreMultiplier,
    rewardMultiplier,
    coinYieldMultiplier,
    geneYieldMultiplier,
    jawSuctionMultiplier,
    damageTakenMultiplier: traits.damageTakenMult,
    mineDamageTakenMultiplier: traits.mineDamageTakenMult,
    knockbackMultiplier: traits.knockbackMult,
    boostRegenMultiplier: traits.boostRegenMult,
    killEnergyBonus: traits.killEnergyBonus,
    maxComboBonus: traits.maxComboBonus,
    goldenMutantReduction: traits.goldenMutantReduction,
    specialPreyScoreMultiplier: traits.specialPreyScoreMult,
    bossRewardMultiplier: traits.bossRewardMult,
    canEatMines: traits.canEatMines,
    realBodyLengthM,
    cruiseSpeedMps: Number(
      (form.cruiseSpeedMps * (1 + totalSpeedBonus)).toFixed(2)
    ),
    boostSpeedMps: Number(
      (
        form.cruiseSpeedMps *
        (1 + totalSpeedBonus) *
        (frenzyActive ? 2.6 : 2.2)
      ).toFixed(2)
    ),
    viewportScale: Number(((120 * scale) / realBodyLengthM).toFixed(3)),
    minSpawnablePreyLengthM: Number(
      (
        realBodyLengthM *
        worldAndProgressionJson.world.minSpawnablePreyLengthRatio
      ).toFixed(2)
    ),
  };
}

export interface EncounterOutcome {
  canDevour: boolean;
  isArmorCrush?: boolean;
  isLethalNemesisKill?: boolean;
  encounterState?:
    | 'DEVOUR'
    | 'ARMOR_CRUSH'
    | 'NEED_BOOST'
    | 'DEADLY_PREDATOR'
    | 'LETHAL_NEMESIS';
  hpDelta: number;
  xpGain: number;
  scoreGain: number;
  geneGain: number;
  coinGain: number;
  knockbackForce: number;
  floatTextKey: string;
  isCrit: boolean;
}

export function resolvePreyEncounter(
  sharkStats: ComputedSharkStats,
  prey: PreyTierConfig,
  frenzyActive: boolean,
  isBoosting: boolean,
  mutationVariant: PreyMutationVariant = 'NONE',
  globalDifficultyMultiplier: number = 1.0,
  isNemesis: boolean = false,
  nemesisTierOverride?: number
): EncounterOutcome {
  const effectiveTier = getEffectivePreyTier(
    prey,
    mutationVariant,
    isNemesis,
    nemesisTierOverride
  );
  const effectiveSharkBiteTier = getEffectiveSharkBiteTierAgainstPrey(
    sharkStats,
    frenzyActive,
    isNemesis
  );
  const tierDiff = effectiveTier - effectiveSharkBiteTier;
  const crushCfg = economyPredationJson.armorCrush;
  const frenzyCfg = economyPredationJson.frenzy;
  const mutCfg = economyPredationJson.mutations;
  const xpCfg = economyPredationJson.xpMultipliers;
  const combatCfg = economyPredationJson.combat;
  const nemesisCfg = economyPredationJson.nemesisPursuit;

  // Dynamic Tier-Delta Instant-Kill Rule for Pursuing Apex Nemesis (effectivePreyTier - effectiveSharkBiteTier >= 6)
  if (isNemesis && !prey.isHazard && tierDiff >= nemesisCfg.lethalTierDelta) {
    return {
      canDevour: false,
      isArmorCrush: false,
      isLethalNemesisKill: true,
      encounterState: 'LETHAL_NEMESIS',
      hpDelta: -Math.max(999999, Math.round(sharkStats.maxHp * 2)),
      xpGain: 0,
      scoreGain: 0,
      geneGain: 0,
      coinGain: 0,
      knockbackForce: Math.round(combatCfg.predatorKnockbackForce * 1.5),
      floatTextKey: 'float_nemesis_instant_kill',
      isCrit: false,
    };
  }

  const isArmorCrushBand =
    !prey.isHazard &&
    tierDiff >= crushCfg.armorBandMinDelta &&
    tierDiff <= crushCfg.armorBandMaxDelta;

  let predatorGate = false;
  let isArmorCrush = false;
  if (tierDiff <= 0) {
    predatorGate = true;
  } else if (isArmorCrushBand && isBoosting) {
    predatorGate = true;
    isArmorCrush = true;
  }

  const canDevour = prey.isHazard
    ? frenzyActive || Boolean(sharkStats.canEatMines)
    : isNemesis
    ? predatorGate
    : frenzyActive || predatorGate;

  if (canDevour) {
    const isCrit =
      isNemesis ||
      frenzyActive ||
      isBoosting ||
      isArmorCrush ||
      prey.tier >= 10 ||
      mutationVariant !== 'NONE';

    const frenzyCoinMult = frenzyActive ? frenzyCfg.coinMultiplier : 1.0;
    const frenzyGeneMult = frenzyActive ? frenzyCfg.geneMultiplier : 1.0;
    const frenzyScoreMult = frenzyActive ? frenzyCfg.scoreMultiplier : 1.0;

    const crushCoinMult = isArmorCrush && !frenzyActive ? crushCfg.coinMult : 1.0;
    const crushGeneMult = isArmorCrush && !frenzyActive ? crushCfg.geneMult : 1.0;
    const crushScoreMult = isArmorCrush && !frenzyActive ? crushCfg.scoreMult : 1.0;

    const mutCoinMult =
      mutationVariant === 'GOLDEN_MUTANT'
        ? mutCfg.golden.coinMult
        : mutationVariant === 'ABYSS_BEHEMOTH'
        ? mutCfg.abyssBehemoth.coinMult
        : 1.0;
    const mutGeneMult =
      mutationVariant === 'ABYSS_BEHEMOTH'
        ? mutCfg.abyssBehemoth.geneMult
        : mutationVariant === 'GOLDEN_MUTANT'
        ? mutCfg.golden.geneMult
        : 1.0;
    const mutScoreMult =
      mutationVariant === 'GOLDEN_MUTANT'
        ? mutCfg.golden.scoreMult
        : mutationVariant === 'ABYSS_BEHEMOTH'
        ? mutCfg.abyssBehemoth.scoreMult
        : 1.0;

    const nemesisCoinMult = isNemesis ? nemesisCfg.counterKillCoinMult : 1.0;
    const nemesisGeneMult = isNemesis ? nemesisCfg.counterKillGeneMult : 1.0;
    const nemesisScoreMult = isNemesis ? nemesisCfg.counterKillScoreMult : 1.0;

    let floatTextKey = 'float_devour';
    if (isNemesis) floatTextKey = 'float_nemesis_counter_kill';
    else if (prey.isBoss) floatTextKey = 'float_boss_kill';
    else if (prey.isHazard) floatTextKey = 'float_mine_crunch';
    else if (isArmorCrush) floatTextKey = 'float_armor_crush';
    else if (frenzyActive || mutationVariant === 'GOLDEN_MUTANT')
      floatTextKey = 'float_gold_rush';
    else if (isCrit) floatTextKey = 'float_crit';

    const healMult = sharkStats.devourHealMultiplier ?? 1.0;
    const xpMult = frenzyActive
      ? xpCfg.frenzy
      : mutationVariant === 'GOLDEN_MUTANT'
      ? xpCfg.golden
      : isArmorCrush
      ? xpCfg.armorCrush
      : mutationVariant === 'ABYSS_BEHEMOTH' || isNemesis
      ? xpCfg.behemoth
      : xpCfg.normal;
    const dampedXpGain =
      prey.xpValue > 0 ? Math.max(1, Math.round(prey.xpValue * xpMult * (isNemesis ? 1.5 : 1.0))) : 0;

    const scoreMult = sharkStats.scoreMultiplier ?? 1.0;
    const bossBonus = prey.isBoss ? sharkStats.bossRewardMultiplier ?? 1.0 : 1.0;
    const goldenSpecialBonus =
      mutationVariant === 'GOLDEN_MUTANT'
        ? sharkStats.specialPreyScoreMultiplier ?? 1.0
        : 1.0;

    return {
      canDevour: true,
      isArmorCrush,
      isLethalNemesisKill: false,
      encounterState: isArmorCrush ? 'ARMOR_CRUSH' : 'DEVOUR',
      hpDelta: Math.round(prey.hpRestore * healMult * (isNemesis ? 1.5 : 1.0)),
      xpGain: dampedXpGain,
      scoreGain: Math.round(
        prey.scoreValue *
          frenzyScoreMult *
          crushScoreMult *
          mutScoreMult *
          nemesisScoreMult *
          scoreMult *
          bossBonus *
          goldenSpecialBonus
      ),
      geneGain: Math.round(
        prey.geneValue *
          frenzyGeneMult *
          crushGeneMult *
          mutGeneMult *
          nemesisGeneMult *
          bossBonus
      ),
      coinGain: Math.round(
        prey.coinValue *
          frenzyCoinMult *
          crushCoinMult *
          mutCoinMult *
          nemesisCoinMult *
          bossBonus
      ),
      knockbackForce: 0,
      floatTextKey,
      isCrit,
    };
  }

  const behemothDamageMult =
    mutationVariant === 'ABYSS_BEHEMOTH' || isNemesis
      ? mutCfg.abyssBehemoth.failDamageMult
      : 1.0;
  const maxHpPercentPenalty = prey.isHazard
    ? Math.round(sharkStats.maxHp * 0.14)
    : prey.tier >= 30 || mutationVariant === 'ABYSS_BEHEMOTH' || isNemesis
    ? Math.round(sharkStats.maxHp * 0.08)
    : 0;
  const needBoostDamping = isArmorCrushBand ? combatCfg.armorFailDamageFactor : 1.0;
  const mineExtraMult = prey.isHazard ? 1.4 : 1.0;
  const rawFailDamage =
    Math.round(
      prey.damageOnFail *
        needBoostDamping *
        mineExtraMult *
        behemothDamageMult *
        Math.max(1.0, globalDifficultyMultiplier)
    ) + maxHpPercentPenalty;
  const armorMitigation =
    (sharkStats.damageTakenMultiplier ?? 1.0) *
    (prey.isHazard ? sharkStats.mineDamageTakenMultiplier ?? 1.0 : 1.0);
  const scaledFailDamage = Math.max(
    1,
    Math.round(rawFailDamage * armorMitigation)
  );
  const knockbackForce = Math.round(
    (prey.isHazard
      ? combatCfg.mineKnockbackForce
      : isArmorCrushBand
      ? 260
      : combatCfg.predatorKnockbackForce) *
      (sharkStats.knockbackMultiplier ?? 1.0)
  );

  return {
    canDevour: false,
    isArmorCrush: false,
    isLethalNemesisKill: false,
    encounterState: isArmorCrushBand ? 'NEED_BOOST' : 'DEADLY_PREDATOR',
    hpDelta: -scaledFailDamage,
    xpGain: 0,
    scoreGain: 0,
    geneGain: 0,
    coinGain: 0,
    knockbackForce,
    floatTextKey: prey.isHazard
      ? 'float_mine_hit'
      : isArmorCrushBand
      ? 'float_need_boost'
      : 'float_too_big',
    isCrit: false,
  };
}

export interface LevelProgressResult {
  level: number;
  xp: number;
  xpToNext: number;
  leveledUpCount: number;
}

export function addEvolutionProgress(
  currentLevel: number,
  currentXp: number,
  xpGain: number
): LevelProgressResult {
  let level = currentLevel;
  let xp = currentXp + xpGain;
  let leveledUpCount = 0;
  let xpToNext = getXpRequiredForLevel(level);

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    leveledUpCount += 1;
    xpToNext = getXpRequiredForLevel(level);
  }

  return {
    level,
    xp,
    xpToNext,
    leveledUpCount,
  };
}

export {
  DEPTH_MAPPING_STOPS,
  meterDepthToWorldY,
  worldYToMeterDepth,
} from './depthScale';
export type { DepthMappingStop } from './depthScale';
import { worldYToMeterDepth } from './depthScale';

export function getDepthZone(depthMeters: number): OceanZoneConfig {
  const depth = Math.max(0, depthMeters);
  for (const zone of GAME_CONFIG.zones) {
    const cap = zone.maxDepth ?? Infinity;
    if (depth >= zone.minDepth && depth <= cap) {
      return zone;
    }
  }
  return GAME_CONFIG.zones[GAME_CONFIG.zones.length - 1];
}

export interface HuntingHeatBuff {
  heatLevel: number;
  scoreMultiplier: number;
  magnetRadiusBonus: number;
  energyRegenBonus: number;
}

/**
 * Maps current in-run score into a passive Hunting Heat level (Lv.0 .. Lv.5)
 * scaled by the active shark's generation row (0..5).
 * Provides wider pickup magnet radius and faster boost energy recovery without
 * polluting the pickup pool or creating suicide-farming incentives.
 */
export {
  evaluateSharkUnlockForRun,
  getPermanentProgressEligibility,
  isEligibleForPermanentProgress,
  type PermanentProgressEligibility,
  type PermanentProgressRunContext,
} from './sharkEvolutionConfig';

export interface PredationPickupDrop {
  kind: 'COIN' | 'DNA_CRYSTAL';
  value: number;
}

export interface PredationRewardPlan {
  settled: boolean;
  totalCoins: number;
  totalGenes: number;
  scoreGain: number;
  xpGain: number;
  hpDelta: number;
  pickups: PredationPickupDrop[];
}

export interface SettleablePreyInput {
  uid: number;
  devoured?: boolean;
  config: PreyTierConfig;
  mutationVariant?: PreyMutationVariant;
  scaleMultiplier?: number;
}

export interface GeneDropRollContext {
  pityMissStreak: number;
  rng?: () => number;
}

/**
 * Single-source predation reward builder (D6-X stratified gene drop + pity counter, shared with iOS):
 * - Prevents duplicate settlement for the same prey entity (`prey.devoured` / `settledPreyUids`).
 * - Never credits currencies directly on devour: all coin/gene rewards are packaged
 *   deterministically into spawned physical pickups so sum(pickups) === totalCoins / totalGenes.
 * - Ordinary kills use stratified chance + pity (T1~17: 30%/3-miss pity; T18+: 45%/2-miss pity);
 *   Golden, Abyss Behemoth, Armor Crush & Boss kills guarantee DNA drop (100%).
 */
export function buildPredationRewardPlan(
  prey: SettleablePreyInput,
  encounter: EncounterOutcome,
  multipliers: {
    effectiveCoinMult: number;
    effectiveGeneMult: number;
    finalScoreGain: number;
  },
  settledPreyUids?: Set<number>,
  geneRollContext?: GeneDropRollContext
): PredationRewardPlan {
  if (
    !encounter.canDevour ||
    prey.devoured ||
    (settledPreyUids && settledPreyUids.has(prey.uid))
  ) {
    return {
      settled: false,
      totalCoins: 0,
      totalGenes: 0,
      scoreGain: 0,
      xpGain: 0,
      hpDelta: 0,
      pickups: [],
    };
  }

  prey.devoured = true;
  if (settledPreyUids) {
    settledPreyUids.add(prey.uid);
  }

  const pickupCfg = economyPredationJson.pickups;
  const geneDropCfg = economyPredationJson.predationGeneDrop;
  const variant = prey.mutationVariant ?? 'NONE';

  const totalCoins =
    encounter.coinGain > 0
      ? Math.max(
          1,
          Math.round(encounter.coinGain * multipliers.effectiveCoinMult)
        )
      : 0;

  let totalGenes = 0;
  if (encounter.geneGain > 0 && prey.config.geneValue > 0) {
    const isSpecial =
      Boolean(prey.config.isBoss) ||
      Boolean(encounter.isArmorCrush) ||
      encounter.floatTextKey === 'float_nemesis_counter_kill' ||
      variant === 'GOLDEN_MUTANT' ||
      variant === 'ABYSS_BEHEMOTH';
    if (isSpecial && geneDropCfg.specialGuaranteed) {
      if (geneRollContext) {
        geneRollContext.pityMissStreak = 0;
      }
      const specialRatio =
        encounter.geneGain / Math.max(1, prey.config.geneValue);
      const dampedBaseGene = Math.sqrt(Math.max(1, prey.config.geneValue));
      totalGenes = Math.max(
        geneDropCfg.minGenesWhenGuaranteed,
        Math.round(
          dampedBaseGene * specialRatio * multipliers.effectiveGeneMult
        )
      );
    } else {
      const isLowTier = prey.config.tier <= geneDropCfg.lowTierMaxTier;
      const baseChance = isLowTier
        ? geneDropCfg.lowTierChance
        : geneDropCfg.highTierChance;
      const pityLimit = isLowTier
        ? geneDropCfg.lowTierPityMissLimit
        : geneDropCfg.highTierPityMissLimit;
      const missStreak = geneRollContext?.pityMissStreak ?? 0;
      const rollFn = geneRollContext?.rng ?? Math.random;
      const pityTriggered = missStreak >= pityLimit;
      if (pityTriggered || rollFn() < baseChance) {
        if (geneRollContext) {
          geneRollContext.pityMissStreak = 0;
        }
        const ordinaryCap = isLowTier ? 1 : 2;
        totalGenes = Math.min(
          ordinaryCap,
          Math.max(
            geneDropCfg.minGenesWhenGuaranteed,
            Math.round(multipliers.effectiveGeneMult)
          )
        );
      } else if (geneRollContext) {
        geneRollContext.pityMissStreak = missStreak + 1;
      }
    }
  }

  const pickups: PredationPickupDrop[] = [];
  if (totalCoins > 0) {
    const maxSplit = pickupCfg.maxCoinsPerPredation;
    const coinCount = Math.min(
      maxSplit,
      Math.max(1, Math.floor((totalCoins + maxSplit - 1) / maxSplit))
    );
    const baseCoinVal = Math.max(1, Math.floor(totalCoins / coinCount));
    for (let d = 0; d < coinCount; d++) {
      const val =
        d === coinCount - 1
          ? Math.max(1, totalCoins - baseCoinVal * (coinCount - 1))
          : baseCoinVal;
      pickups.push({ kind: 'COIN', value: val });
    }
  }
  if (totalGenes > 0) {
    pickups.push({ kind: 'DNA_CRYSTAL', value: totalGenes });
  }

  return {
    settled: true,
    totalCoins,
    totalGenes,
    scoreGain: multipliers.finalScoreGain,
    xpGain: encounter.xpGain,
    hpDelta: Math.round(encounter.hpDelta * (prey.scaleMultiplier ?? 1.0)),
    pickups,
  };
}

export interface CollectiblePickupLike {
  active: boolean;
  collected?: boolean;
  kind: 'COIN' | 'DNA_CRYSTAL' | 'SUPPLY_CHEST';
  value: number;
}

export interface PickupCollectionTarget {
  coins: number;
  genes: number;
  score: number;
  runCoinsEarned: number;
  runGenesEarned: number;
}

export interface PickupCollectionResult {
  collected: boolean;
  coinsAdded: number;
  genesAdded: number;
  scoreAdded: number;
}

/**
 * Idempotent single-settlement pickup collector.
 * Guarantees duplicate collisions with the same pickup never credit currency twice.
 */
const PICKUP_CFG = economyPredationJson.pickups;

export function collectPickupEntity(
  pickup: CollectiblePickupLike,
  target: PickupCollectionTarget
): PickupCollectionResult {
  if (!pickup.active || pickup.collected || pickup.value <= 0) {
    return {
      collected: false,
      coinsAdded: 0,
      genesAdded: 0,
      scoreAdded: 0,
    };
  }

  pickup.active = false;
  pickup.collected = true;

  const val = Math.max(0, Math.round(pickup.value));
  if (val <= 0) {
    return {
      collected: false,
      coinsAdded: 0,
      genesAdded: 0,
      scoreAdded: 0,
    };
  }

  if (pickup.kind === 'COIN') {
    const scoreAdded = val * PICKUP_CFG.coinScorePerUnit;
    target.coins += val;
    target.runCoinsEarned += val;
    target.score += scoreAdded;
    return {
      collected: true,
      coinsAdded: val,
      genesAdded: 0,
      scoreAdded,
    };
  }

  if (pickup.kind === 'DNA_CRYSTAL') {
    const scoreAdded = val * PICKUP_CFG.geneScorePerUnit;
    target.genes += val;
    target.runGenesEarned += val;
    target.score += scoreAdded;
    return {
      collected: true,
      coinsAdded: 0,
      genesAdded: val,
      scoreAdded,
    };
  }

  return {
    collected: false,
    coinsAdded: 0,
    genesAdded: 0,
    scoreAdded: 0,
  };
}

/**
 * Unified Combo-Driven Hunting Heat Buff (D5-A: 100% Parity across Web & iOS, read from shared config).
 */
export function computeHuntingHeatBuff(
  comboCount: number,
  _legacyRowOrUnused: number = 0
): HuntingHeatBuff {
  const cleanCombo = Math.max(0, Math.floor(comboCount));
  const tiers = economyPredationJson.huntingHeatTiers.tiers;
  let active = tiers[0];
  for (const tier of tiers) {
    if (cleanCombo >= tier.minCombo) {
      active = tier;
    }
  }
  return {
    heatLevel: active.level,
    scoreMultiplier: active.scoreMult,
    magnetRadiusBonus: active.magnetBonus,
    energyRegenBonus: active.energyRegenPerSec,
  };
}

/**
 * Returns the 5-layer bathymetric depth layer index (0 = Shallow Sanctuary <=520px, 1..5 = 5 deep hunting zones).
 */
export function getOceanDepthLayerIndex(worldY: number): number {
  const y = Math.max(0, worldY);
  if (y <= economyPredationJson.nemesisPursuit.shallowSanctuaryMaxY) return 0;
  if (y <= 2000) return 1;
  if (y <= 6000) return 2;
  if (y <= 10000) return 3;
  if (y <= 16000) return 4;
  return 5;
}

/**
 * Computes the continuous baseline prey tier for a given worldY coordinate (25..20000px).
 */
export function computeTargetDepthBaseTier(worldY: number): number {
  const y = Math.max(25, worldY);
  if (y <= 520) {
    return 1.0 + ((y - 25) / 495) * 8.5;
  }
  if (y <= 2000) {
    return 9.5 + ((y - 520) / 1480) * 6.5;
  }
  if (y <= 6000) {
    return 16.0 + ((y - 2000) / 4000) * 10.0;
  }
  if (y <= 10000) {
    return 26.0 + ((y - 6000) / 4000) * 10.0;
  }
  if (y <= 16000) {
    return 36.0 + ((y - 10000) / 6000) * 7.0;
  }
  return 43.0 + Math.min(1.0, (y - 16000) / 4000) * 5.0;
}

/**
 * Computes the effective tier of an Apex Nemesis spawned at `worldY`.
 * Capped per depth layer (`layerMaxNemesisTier`: Layer 1 -> T18, Layer 2 -> T28, Layer 3 -> T38, Layer 4 -> T46, Layer 5 -> T54)
 * so a player shark that is still in or below that layer's standard tier faces a >= +6T instant-kill megafauna,
 * while a player who grows/evolves sufficiently can return to that layer and counter-kill it!
 */
export function computeNemesisTargetTierForDepth(worldY: number): number {
  const cfg = economyPredationJson.nemesisPursuit;
  const layerIdx = getOceanDepthLayerIndex(worldY);
  if (layerIdx <= 0) return 0;
  const baseTier = computeTargetDepthBaseTier(worldY);
  const layerCap = cfg.layerMaxNemesisTier[layerIdx] ?? 54;
  const layerMinFloor =
    layerIdx === 1
      ? 14
      : layerIdx === 2
      ? 22
      : layerIdx === 3
      ? 32
      : layerIdx === 4
      ? 41
      : 48;
  return Math.min(
    layerCap,
    Math.max(layerMinFloor, Math.round(baseTier + cfg.nemesisTierOffset))
  );
}

export interface NemesisThreatHeatInput {
  currentHeat?: number;
  prevThreatHeat?: number;
  sameLayerDwellSec?: number;
  prevSameLayerDwellSec?: number;
  prevLayerIndex: number;
  worldY: number;
  sharkNormalBiteTier?: number;
  sharkBiteTier?: number;
  comboCount: number;
  cooldownTimer: number;
  hasActiveNemesis: boolean;
  dt: number;
}

export interface NemesisThreatHeatStepResult {
  nextHeat: number;
  threatHeat: number;
  nextSameLayerDwellSec: number;
  sameLayerDwellSec: number;
  nextLayerIndex: number;
  currentLayerIndex: number;
  nextCooldownTimer: number;
  cooldownTimer: number;
  shouldSpawnNemesis: boolean;
  targetNemesisTier: number;
}

/**
 * Pure deterministic step for Combo-Heat + Layer-Dwell driven Apex Nemesis spawning.
 */
export function computeNemesisThreatHeatStep(
  input: NemesisThreatHeatInput
): NemesisThreatHeatStepResult {
  const cfg = economyPredationJson.nemesisPursuit;
  const dt = Math.max(0, input.dt);
  const currentHeat = input.currentHeat ?? input.prevThreatHeat ?? 0;
  const sameLayerDwellSec =
    input.sameLayerDwellSec ?? input.prevSameLayerDwellSec ?? 0;
  const sharkNormalBiteTier =
    input.sharkNormalBiteTier ?? input.sharkBiteTier ?? 1;
  const nextCooldown = Math.max(0, input.cooldownTimer - dt);
  const layerIdx = getOceanDepthLayerIndex(input.worldY);

  if (!cfg.enabled || input.hasActiveNemesis) {
    const targetTier = computeNemesisTargetTierForDepth(input.worldY);
    return {
      nextHeat: 0,
      threatHeat: 0,
      nextSameLayerDwellSec: sameLayerDwellSec,
      sameLayerDwellSec,
      nextLayerIndex: layerIdx,
      currentLayerIndex: layerIdx,
      nextCooldownTimer: nextCooldown,
      cooldownTimer: nextCooldown,
      shouldSpawnNemesis: false,
      targetNemesisTier: targetTier,
    };
  }

  // Shallow sanctuary (<= 520m) rapidly decays threat heat and never spawns a Nemesis
  if (layerIdx === 0) {
    const decayed = Number(
      Math.max(0, currentHeat - cfg.heatGain.shallowDecayPerSec * dt).toFixed(2)
    );
    return {
      nextHeat: decayed,
      threatHeat: decayed,
      nextSameLayerDwellSec: 0,
      sameLayerDwellSec: 0,
      nextLayerIndex: 0,
      currentLayerIndex: 0,
      nextCooldownTimer: nextCooldown,
      cooldownTimer: nextCooldown,
      shouldSpawnNemesis: false,
      targetNemesisTier: 0,
    };
  }

  const nextDwellSec =
    layerIdx === input.prevLayerIndex ? sameLayerDwellSec + dt : dt;

  if (nextCooldown > 0) {
    const targetTier = computeNemesisTargetTierForDepth(input.worldY);
    return {
      nextHeat: currentHeat,
      threatHeat: currentHeat,
      nextSameLayerDwellSec: nextDwellSec,
      sameLayerDwellSec: nextDwellSec,
      nextLayerIndex: layerIdx,
      currentLayerIndex: layerIdx,
      nextCooldownTimer: nextCooldown,
      cooldownTimer: nextCooldown,
      shouldSpawnNemesis: false,
      targetNemesisTier: targetTier,
    };
  }

  const heatLevel = computeHuntingHeatBuff(input.comboCount).heatLevel;
  const comboRate =
    cfg.heatGain.basePerSec + heatLevel * cfg.heatGain.perHeatLevelPerSec;
  const dwellOverflow = Math.max(
    0,
    nextDwellSec - cfg.heatGain.sameLayerDwellGraceSec
  );
  const dwellRate =
    dwellOverflow > 0
      ? cfg.heatGain.sameLayerDwellBonusPerSec *
        Math.min(2.4, 1 + dwellOverflow / 14)
      : 0;

  const depthBaseTier = computeTargetDepthBaseTier(input.worldY);
  const isOverDepth =
    depthBaseTier - sharkNormalBiteTier >=
    cfg.heatGain.overDepthTierDeltaThreshold;
  const overDepthMult = isOverDepth ? cfg.heatGain.overDepthRateMultiplier : 1.0;

  const rawNextHeat =
    currentHeat + (comboRate + dwellRate) * overDepthMult * dt;
  const targetNemesisTier = computeNemesisTargetTierForDepth(input.worldY);

  if (rawNextHeat >= cfg.triggerThreshold) {
    return {
      nextHeat: 0,
      threatHeat: 0,
      nextSameLayerDwellSec: 0,
      sameLayerDwellSec: 0,
      nextLayerIndex: layerIdx,
      currentLayerIndex: layerIdx,
      nextCooldownTimer: cfg.baseCooldownSec,
      cooldownTimer: cfg.baseCooldownSec,
      shouldSpawnNemesis: true,
      targetNemesisTier,
    };
  }

  const roundedHeat = Number(rawNextHeat.toFixed(2));
  const roundedDwell = Number(nextDwellSec.toFixed(2));
  return {
    nextHeat: roundedHeat,
    threatHeat: roundedHeat,
    nextSameLayerDwellSec: roundedDwell,
    sameLayerDwellSec: roundedDwell,
    nextLayerIndex: layerIdx,
    currentLayerIndex: layerIdx,
    nextCooldownTimer: 0,
    cooldownTimer: 0,
    shouldSpawnNemesis: false,
    targetNemesisTier,
  };
}

export type PreyReactiveIntent =
  | 'ROAM'
  | 'EVADE_DODGE'
  | 'ACTIVE_ATTACK'
  | 'HAZARD_DRIFT';

export interface IndividualPreyKinematicsState {
  speedMultiplier: number;
  roamAngle: number;
  roamTurnTimer: number;
  burstCadenceFreq: number;
  evadeJukeSign: number;
  attackCooldownTimer: number;
  evadeBurstTimer: number;
}

/**
 * Scales world-space prey perception range and swimming speed smoothly with camera zoom
 * (`max(1, invZoom * 0.85)`) so prey maintain lively screen-space speed and never appear frozen at zoomed-out giant scales.
 */
export function computePreyMotionZoomScaleFromInvZoom(
  invZoom: number = 1.0
): number {
  const safeInv = Number.isFinite(invZoom) ? invZoom : 1.0;
  return Math.max(1, safeInv * 0.85);
}

/**
 * Rolls randomized individual swimming speed, 2D heading angle, autonomous turn timer,
 * and burst-glide rhythm for a newly spawned prey entity so fish never move at uniform speed/direction.
 */
export function rollIndividualPreyKinematics(
  rng: () => number = Math.random,
  preferredHorizontalDir?: number
): IndividualPreyKinematicsState {
  // Wide individual speed spread [0.58, 1.52] so even same-species fish swim at distinct speeds
  const u = rng();
  const speedMultiplier = Number((0.58 + u * 0.94).toFixed(3));

  const horizDir =
    typeof preferredHorizontalDir === 'number' && preferredHorizontalDir !== 0
      ? preferredHorizontalDir > 0
        ? 1
        : -1
      : rng() < 0.5
      ? 1
      : -1;
  const baseHorizAngle = horizDir > 0 ? 0 : Math.PI;
  // Randomize vertical/diagonal pitch in [-0.78, +0.78] rad (±45 deg)
  const pitchOffset = (rng() - 0.5) * 1.56;
  const roamAngle = Math.atan2(
    Math.sin(baseHorizAngle + pitchOffset),
    Math.cos(baseHorizAngle + pitchOffset)
  );

  const roamTurnTimer = Number((1.2 + rng() * 2.6).toFixed(3));
  const burstCadenceFreq = Number((0.48 + rng() * 0.88).toFixed(3));
  const evadeJukeSign = rng() < 0.5 ? -1 : 1;

  return {
    speedMultiplier,
    roamAngle,
    roamTurnTimer,
    burstCadenceFreq,
    evadeJukeSign,
    attackCooldownTimer: 0,
    evadeBurstTimer: 0,
  };
}

export interface PreyReactiveKinematicsInput {
  dt: number;
  preyX: number;
  preyY: number;
  preyVx: number;
  preyVy: number;
  preyPhase: number;
  baseSpeed: number;
  behavior: string;
  isHazard?: boolean;
  isBoss?: boolean;
  minDepth: number;
  maxDepth: number;
  effectivePreyTier: number;
  effectiveSharkBiteTier: number;
  sharkX: number;
  sharkY: number;
  sharkVx?: number;
  sharkVy?: number;
  deltaXToShark: number;
  distToShark: number;
  invZoom?: number;
  frenzyActive?: boolean;
  isBoosting?: boolean;
  inJawSuctionZone?: boolean;
  isTutorialGentle?: boolean;
  speedMultiplier?: number;
  roamAngle?: number;
  roamTurnTimer?: number;
  burstCadenceFreq?: number;
  evadeJukeSign?: number;
  attackCooldownTimer?: number;
  evadeBurstTimer?: number;
  telegraphTimer?: number;
  prevIntent?: PreyReactiveIntent;
  uidSeed?: number;
  rng?: () => number;
}

export interface PreyReactiveKinematicsResult extends IndividualPreyKinematicsState {
  vx: number;
  vy: number;
  angle: number;
  intent: PreyReactiveIntent;
  isInflated: boolean;
  telegraphTimer: number;
}

/**
 * Softly flattens desired vertical heading near [minDepth, maxDepth] walls
 * so fleeing or pursuing prey glide horizontally along the surface/floor rather than bouncing up and down.
 */
function applySoftHabitatBoundarySteer(
  rawAngle: number,
  preyY: number,
  minDepth: number,
  maxDepth: number,
  margin: number = 80
): number {
  let dx = Math.cos(rawAngle);
  let dy = Math.sin(rawAngle);

  if (preyY < minDepth + margin && dy < 0) {
    const clearance = Math.max(0, Math.min(1, (preyY - minDepth) / margin));
    dy *= clearance;
    if (Math.abs(dx) < 0.25) {
      dx = (dx >= 0 ? 1 : -1) * 0.25;
    }
  } else if (preyY > maxDepth - margin && dy > 0) {
    const clearance = Math.max(0, Math.min(1, (maxDepth - preyY) / margin));
    dy *= clearance;
    if (Math.abs(dx) < 0.25) {
      dx = (dx >= 0 ? 1 : -1) * 0.25;
    }
  }

  return Math.atan2(dy, dx || 1);
}

/**
 * Steers velocity smoothly along a curved turning arc + gradual scalar speed adjustment,
 * eliminating Cartesian cross-zero snaps and vertical direction jitter during turns.
 */
function steerVelocityAlongSmoothArc(
  curVx: number,
  curVy: number,
  fallbackAngle: number,
  targetAngle: number,
  targetSpeed: number,
  dt: number,
  turnAgility: number,
  maxTurnRadPerSec: number,
  speedAgility: number
): { vx: number; vy: number; angle: number } {
  const curSpeed = Math.hypot(curVx, curVy);
  const curAngle = curSpeed > 2 ? Math.atan2(curVy, curVx) : fallbackAngle;
  let angleDiff = targetAngle - curAngle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  const maxStep = maxTurnRadPerSec * dt;
  const rawStep = angleDiff * Math.min(1, dt * turnAgility);
  const clampedStep = Math.max(-maxStep, Math.min(maxStep, rawStep));
  const nextAngle = Math.atan2(
    Math.sin(curAngle + clampedStep),
    Math.cos(curAngle + clampedStep)
  );
  const nextSpeed =
    curSpeed > 0.5
      ? curSpeed + (targetSpeed - curSpeed) * Math.min(1, dt * speedAgility)
      : targetSpeed;

  return {
    vx: Math.cos(nextAngle) * nextSpeed,
    vy: Math.sin(nextAngle) * nextSpeed,
    angle: nextAngle,
  };
}

export function getEffectiveSchoolSpawnCount(
  schoolingGroupSize: number,
  bodyLengthCm: number = 20,
  tier: number = 1
): number {
  const n = Math.floor(schoolingGroupSize);
  if (!Number.isFinite(n) || n <= 0) return 1;
  const rules = preyEcologyJson.spawnerRules;
  const maxAllowed = rules.maxSchoolSpawnSize;
  if (
    bodyLengthCm > rules.baitBallMaxBodyLengthCm ||
    tier > rules.baitBallMaxTier
  ) {
    return Math.max(1, Math.min(n, rules.predatorPackMaxCount, maxAllowed));
  }
  return Math.max(1, Math.min(n, maxAllowed));
}

export function canSpawnSchoolCandidate(
  schoolingGroupSize: number,
  activeSchoolCount: number,
  activeMegaSchoolCount: number,
  megaSchoolCooldownTimer: number,
  bodyLengthCm: number = 20,
  tier: number = 1
): boolean {
  const count = getEffectiveSchoolSpawnCount(schoolingGroupSize, bodyLengthCm, tier);
  if (count <= 1) return true;
  const rules = preyEcologyJson.spawnerRules;
  if (activeSchoolCount >= rules.maxActiveSchools) return false;
  if (count >= rules.megaSchoolThreshold) {
    return (
      activeMegaSchoolCount < rules.maxActiveMegaSchools &&
      megaSchoolCooldownTimer <= 0
    );
  }
  return true;
}

/**
 * Pure config-driven school mutation sanitizer:
 * - Prevents multi-fish schools (`schoolSize > 1`) from spawning as 2-hit armored `ABYSS_BEHEMOTH` when `allowBehemothInSchool === false`.
 * - Prevents 300-fish bait balls from inheriting 100% `GOLDEN_MUTANT` from the anchor fish; mates roll independently with `schoolMateGoldenMutationProb` up to `maxGoldenMatesPerSchool`.
 */
export function resolveSchoolMemberMutation(
  anchorRolledMutation: PreyMutationVariant,
  schoolSize: number,
  memberIndex: number,
  currentGoldenCountInSchool: number,
  rng: () => number = Math.random
): PreyMutationVariant {
  const rules = preyEcologyJson.spawnerRules;
  if (schoolSize <= 1) {
    return anchorRolledMutation;
  }
  const sanitizedAnchor: PreyMutationVariant =
    !rules.allowBehemothInSchool && anchorRolledMutation === 'ABYSS_BEHEMOTH'
      ? 'NONE'
      : anchorRolledMutation;
  if (memberIndex <= 0) {
    if (
      sanitizedAnchor === 'GOLDEN_MUTANT' &&
      currentGoldenCountInSchool >= rules.maxGoldenMatesPerSchool
    ) {
      return 'NONE';
    }
    return sanitizedAnchor;
  }
  if (
    currentGoldenCountInSchool < rules.maxGoldenMatesPerSchool &&
    rng() < rules.schoolMateGoldenMutationProb
  ) {
    return 'GOLDEN_MUTANT';
  }
  return 'NONE';
}

export interface SchoolFlockingInput {
  dt: number;
  preyX: number;
  preyY: number;
  preyVx: number;
  preyVy: number;
  centroidX: number;
  centroidY: number;
  /** Optional wrap-aware shortest delta X from preyX to centroidX (`centroidX - preyX` in toroidal space) */
  dxToCentroid?: number;
  avgVx: number;
  avgVy: number;
  memberCount: number;
  sepDx: number;
  sepDy: number;
  bodyRadius: number;
  baseSpeed: number;
  motionZoom: number;
  isFleeing: boolean;
}

export interface SchoolFlockingResult {
  vx: number;
  vy: number;
  roamAngle: number;
}

/**
 * Zero-GC Boids-lite collective school steering (Alignment + Cohesion + Separation),
 * with all rates and speed bounds driven by `prey_ecology_config.json`.
 */
export function computeSchoolFlockingVelocity(
  input: SchoolFlockingInput
): SchoolFlockingResult {
  const dt = Math.max(0.001, Math.min(0.05, input.dt));
  if (input.memberCount <= 1) {
    return {
      vx: input.preyVx,
      vy: input.preyVy,
      roamAngle: Math.atan2(input.preyVy, input.preyVx || 1),
    };
  }

  const rules = preyEcologyJson.spawnerRules;
  let vx = input.preyVx;
  let vy = input.preyVy;

  const isMegaSchool = input.memberCount >= rules.megaSchoolThreshold;
  const alignRate = Math.min(
    1,
    dt *
      (input.isFleeing
        ? rules.flockingAlignRateFleeing
        : isMegaSchool
        ? rules.flockingAlignRateMega
        : rules.flockingAlignRateNormal)
  );
  vx += (input.avgVx - vx) * alignRate;
  vy += (input.avgVy - vy) * alignRate;

  const dxCenter =
    typeof input.dxToCentroid === 'number'
      ? input.dxToCentroid
      : input.centroidX - input.preyX;
  const dyCenter = input.centroidY - input.preyY;
  const distCenter = Math.hypot(dxCenter, dyCenter);
  const idealSpread = isMegaSchool
    ? Math.max(28, input.bodyRadius * 1.35 * Math.sqrt(input.memberCount))
    : Math.max(24, input.bodyRadius * 2.1 * (1 + Math.sqrt(input.memberCount) * 0.28));
  const scaledBaseSpeed = Math.max(18, input.baseSpeed * Math.max(1, input.motionZoom));
  if (distCenter > idealSpread && distCenter > 0.001) {
    const excessRatio = Math.min(2.2, (distCenter - idealSpread) / idealSpread);
    const cohRate = input.isFleeing
      ? rules.flockingCohesionRateFleeing
      : isMegaSchool
      ? rules.flockingCohesionRateMega
      : rules.flockingCohesionRateNormal;
    const cohStrength = scaledBaseSpeed * cohRate * excessRatio * dt * 2.6;
    vx += (dxCenter / distCenter) * cohStrength;
    vy += (dyCenter / distCenter) * cohStrength;
  }

  // Swirling Bait-Ball Vortex: tangential orbit around school centroid for mega-schools
  if (isMegaSchool && !input.isFleeing && distCenter > 6) {
    const invD = 1 / distCenter;
    const tangX = -dyCenter * invD;
    const tangY = dxCenter * invD;
    const swirlWeight =
      Math.min(1, dt * 2.2) * scaledBaseSpeed * rules.flockingSwirlRate;
    vx += tangX * swirlWeight;
    vy += tangY * swirlWeight;
  }

  if (input.sepDx !== 0 || input.sepDy !== 0) {
    const sepStrength =
      scaledBaseSpeed * rules.flockingSeparationStrength * dt * 3.0;
    vx += input.sepDx * sepStrength;
    vy += input.sepDy * sepStrength;
  }

  const speed = Math.hypot(vx, vy);
  const minSpd = scaledBaseSpeed * rules.flockingMinSpeedRatio;
  const maxSpd =
    scaledBaseSpeed *
    (input.isFleeing
      ? rules.flockingMaxSpeedRatioFleeing
      : rules.flockingMaxSpeedRatioNormal);
  if (speed > 0.001) {
    const clamped = Math.max(minSpd, Math.min(maxSpd, speed));
    const scale = clamped / speed;
    vx *= scale;
    vy *= scale;
  }

  return {
    vx,
    vy,
    roamAngle: Math.atan2(vy, Math.abs(vx) > 0.001 ? vx : 1),
  };
}

/**
 * Smooths sprite horizontal flip (deadzone hysteresis around vx=0) and body pitch
 * so vertical pursuits/evasions never trigger rapid mirror-flipping or nose shaking.
 * When `isPursuing` is true (Boss / Nemesis / ACTIVE_ATTACK), smoothly points the fish head
 * directly toward the shark (`targetDx`, `targetDy` / pursuit velocity) up to ±73° pitch
 * while holding horizontal flip inside a narrow vertical deadband to eliminate jitter.
 */
export function computeSmoothedPreyVisualOrientation(
  curFacingDir: number | undefined,
  curPitch: number | undefined,
  vx: number,
  vy: number,
  fallbackAngle: number,
  motionZoom: number,
  dt: number,
  isPursuing: boolean = false,
  targetDx?: number,
  targetDy?: number
): { visualFacingDir: number; visualPitch: number } {
  const speed = Math.hypot(vx, vy);
  let nextFacingDir =
    typeof curFacingDir === 'number' && curFacingDir !== 0
      ? curFacingDir > 0
        ? 1
        : -1
      : vx < -0.5 || (Math.abs(vx) <= 0.5 && Math.cos(fallbackAngle) < 0)
      ? -1
      : 1;

  if (isPursuing) {
    const hasTargetVec =
      typeof targetDx === 'number' &&
      typeof targetDy === 'number' &&
      Number.isFinite(targetDx) &&
      Number.isFinite(targetDy) &&
      Math.hypot(targetDx, targetDy) > 1;
    // Blend direct vector to shark with instantaneous velocity so head points smoothly toward the shark
    // without contradicting actual horizontal translation direction.
    const aimX = hasTargetVec ? targetDx! : vx;
    const aimY = hasTargetVec ? targetDy! : vy;
    const aimMag = Math.max(1, Math.hypot(aimX, aimY));

    // Narrow vertical deadband (~5 deg cone or 10px scaled) prevents left/right mirror jitter when shark is directly above/below,
    // while flipping cleanly whenever the shark or pursuit velocity is on the opposite horizontal side.
    const pursuitFlipDeadzone = Math.max(10 * motionZoom, aimMag * 0.085);
    const velFlipDeadzone = Math.max(10 * motionZoom, speed * 0.12);
    // Avoid flipping opposite to strong active horizontal velocity during the first ~2 braking frames of a U-turn
    const isMovingStronglyOpposite =
      aimX * vx < 0 && Math.abs(vx) > Math.max(22 * motionZoom, speed * 0.35);

    if (!isMovingStronglyOpposite && Math.abs(aimX) > pursuitFlipDeadzone) {
      nextFacingDir = aimX >= 0 ? 1 : -1;
    } else if (Math.abs(vx) > velFlipDeadzone) {
      nextFacingDir = vx >= 0 ? 1 : -1;
    }

    // Full dorsal-upright pursuit pitch (±1.28 rad ≈ ±73.3°) so the fish head points directly toward the shark.
    // Denominator uses symmetric |aimX| with a soft positive floor so crossing aimX=0 vertically is 100% continuous (zero pitch jump).
    const rawPursuitPitch = Math.atan2(
      aimY,
      Math.max(Math.abs(aimX), aimMag * 0.14 + 8 * motionZoom)
    );
    const targetPitch = Math.max(-1.28, Math.min(1.28, rawPursuitPitch));
    const prevPitch =
      typeof curPitch === 'number' && Number.isFinite(curPitch)
        ? curPitch
        : targetPitch;
    const nextPitch =
      prevPitch +
      (targetPitch - prevPitch) * Math.min(1, Math.max(0, dt) * 10.5);

    return {
      visualFacingDir: nextFacingDir,
      visualPitch: nextPitch,
    };
  }

  const flipDeadzone = Math.max(14 * motionZoom, speed * 0.22);
  if (Math.abs(vx) > flipDeadzone) {
    nextFacingDir = vx >= 0 ? 1 : -1;
  }

  const targetPitch = Math.max(
    -0.36,
    Math.min(
      0.36,
      Math.atan2(vy, Math.max(Math.abs(vx), speed * 0.45) + 28 * motionZoom) *
        0.56
    )
  );
  const prevPitch =
    typeof curPitch === 'number' && Number.isFinite(curPitch)
      ? curPitch
      : targetPitch;
  const nextPitch =
    prevPitch + (targetPitch - prevPitch) * Math.min(1, Math.max(0, dt) * 7.5);

  return {
    visualFacingDir: nextFacingDir,
    visualPitch: nextPitch,
  };
}

/**
 * Pure per-frame prey movement & tier-reactive AI solver:
 * 1. Randomized roaming speed (`speedMultiplier` in `[0.58, 1.52]` + gentle burst-glide cadence) & smooth curved steering.
 * 2. Higher-tier active attack (`effectivePreyTier > effectiveSharkBiteTier`): locks onto the player shark with curved pursuit & close-strike telegraph.
 * 3. Lower-tier danger evasion (`effectivePreyTier <= effectiveSharkBiteTier` or boost crush threat): smooth committed lateral escape arc away from the shark.
 */
export function stepPreyReactiveKinematics(
  input: PreyReactiveKinematicsInput
): PreyReactiveKinematicsResult {
  const dt = Math.max(0, input.dt);
  const rng = input.rng ?? Math.random;
  const motionZoom = computePreyMotionZoomScaleFromInvZoom(input.invZoom ?? 1);
  const uidSeed = input.uidSeed ?? 0;

  let speedMultiplier =
    typeof input.speedMultiplier === 'number' && input.speedMultiplier > 0
      ? input.speedMultiplier
      : 1.0;
  let roamAngle =
    typeof input.roamAngle === 'number'
      ? input.roamAngle
      : Math.atan2(input.preyVy, input.preyVx || 1);
  let roamTurnTimer =
    typeof input.roamTurnTimer === 'number' ? input.roamTurnTimer : 1.8;
  const burstCadenceFreq =
    typeof input.burstCadenceFreq === 'number' && input.burstCadenceFreq > 0
      ? input.burstCadenceFreq
      : 0.75;
  let evadeJukeSign = input.evadeJukeSign === -1 ? -1 : 1;
  const attackCooldownTimer = Math.max(
    0,
    (input.attackCooldownTimer ?? 0) - dt
  );
  let evadeBurstTimer = Math.max(0, (input.evadeBurstTimer ?? 0) - dt);
  let telegraphTimer = Math.max(0, (input.telegraphTimer ?? 0) - dt);

  // 1. Naval mines / static hazards: subtle underwater bobbing & proximity telegraph
  if (input.isHazard || input.behavior === 'MINE_HAZARD') {
    const vx = Math.sin(input.preyPhase * 0.6 + uidSeed) * 10 * motionZoom;
    const vy = Math.cos(input.preyPhase * 0.9 + uidSeed) * 10 * motionZoom;
    if (input.distToShark < 155 * motionZoom) {
      telegraphTimer = 0.4;
    }
    return {
      vx,
      vy,
      angle: Math.atan2(vy, vx || 1),
      intent: 'HAZARD_DRIFT',
      isInflated: false,
      telegraphTimer,
      speedMultiplier,
      roamAngle,
      roamTurnTimer,
      burstCadenceFreq,
      evadeJukeSign,
      attackCooldownTimer,
      evadeBurstTimer,
    };
  }

  const tierDelta = input.effectivePreyTier - input.effectiveSharkBiteTier;
  const individualBaseSpeed = Math.max(
    18 * motionZoom,
    input.baseSpeed * speedMultiplier * motionZoom
  );
  const isPuffer = input.behavior === 'PUFFER_INFLATE';
  const isInflated = isPuffer && input.distToShark < 210 * motionZoom;

  // Check if the shark is actively moving toward this prey
  const toPreyX = -input.deltaXToShark;
  const toPreyY = input.preyY - input.sharkY;
  const sharkVx = input.sharkVx ?? 0;
  const sharkVy = input.sharkVy ?? 0;
  const sharkSpeed = Math.hypot(sharkVx, sharkVy);
  const approachDot =
    sharkSpeed > 15 && input.distToShark > 1
      ? (sharkVx * toPreyX + sharkVy * toPreyY) /
        (sharkSpeed * input.distToShark)
      : 0;
  const isSharkApproaching = approachDot > 0.25;

  // 2. HIGHER-TIER ACTIVE ATTACK:
  // Any non-hazard marine creature with effectivePreyTier > effectiveSharkBiteTier actively locks onto
  // and attacks the shark within aggro range — except when threatened by a boosting shark in Armor-Crush range (ΔT <= 3).
  const isArmorCrushThreat = Boolean(input.isBoosting) && tierDelta <= 3;
  const canActivelyAttack =
    tierDelta >= 1 &&
    !input.frenzyActive &&
    !input.isTutorialGentle &&
    !isArmorCrushThreat &&
    attackCooldownTimer <= 0;
  const aggroRange =
    (270 +
      Math.min(240, tierDelta * 26) +
      (input.isBoss ||
      input.behavior === 'EEL_CHARGER' ||
      input.behavior === 'HEAVY_CRUISER' ||
      input.behavior === 'KRAKEN_BOSS'
        ? 75
        : 0)) *
    motionZoom;
  const effectiveAggroRange =
    aggroRange * (input.prevIntent === 'ACTIVE_ATTACK' ? 1.18 : 1.0);

  if (canActivelyAttack && input.distToShark < effectiveAggroRange) {
    // Softly damped intercept lead so player start/stop never causes sudden predator target snaps
    const leadFactor = Math.min(1, input.distToShark / (140 * motionZoom));
    const leadSec =
      leadFactor *
      Math.min(
        0.18,
        input.distToShark / Math.max(220 * motionZoom, individualBaseSpeed * 2.0)
      );
    const targetDx = input.deltaXToShark + sharkVx * leadSec;
    const targetDy = input.sharkY - input.preyY + sharkVy * leadSec;
    const rawAttackAngle = Math.atan2(targetDy, targetDx || 1);
    const attackAngle = applySoftHabitatBoundarySteer(
      rawAttackAngle,
      input.preyY,
      input.minDepth,
      input.maxDepth,
      70
    );

    const isCloseStrike = input.distToShark < aggroRange * 0.62;
    const archetypeLungeBonus =
      input.behavior === 'EEL_CHARGER'
        ? 0.35
        : input.behavior === 'HEAVY_CRUISER' ||
          input.behavior === 'KRAKEN_BOSS' ||
          input.isBoss
        ? 0.24
        : 0.14;
    const attackSpeedMult =
      1.28 +
      Math.min(0.38, tierDelta * 0.05) +
      (isCloseStrike ? archetypeLungeBonus : 0);
    const fullAttackSpeed = Math.max(
      110 * motionZoom,
      individualBaseSpeed * attackSpeedMult
    );

    // Compute current heading misalignment so reversing predators brake old backward drift and pivot rapidly toward the shark
    const curSpeed = Math.hypot(input.preyVx, input.preyVy);
    const curHeading =
      curSpeed > 2 ? Math.atan2(input.preyVy, input.preyVx) : roamAngle;
    let headingDiff = attackAngle - curHeading;
    while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
    while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;
    const absHeadingDiff = Math.abs(headingDiff);
    const turnBoost = 1 + 0.9 * (absHeadingDiff / Math.PI);
    const alignFactor =
      absHeadingDiff > Math.PI * 0.42
        ? Math.max(0.22, 0.55 + 0.45 * Math.cos(headingDiff))
        : 1.0;
    const effectiveAttackSpeed = fullAttackSpeed * alignFactor;

    const steered = steerVelocityAlongSmoothArc(
      input.preyVx,
      input.preyVy,
      roamAngle,
      attackAngle,
      effectiveAttackSpeed,
      dt,
      (isCloseStrike ? 6.2 : 4.8) * turnBoost,
      (isCloseStrike ? 5.6 : 4.5) * turnBoost,
      absHeadingDiff > Math.PI * 0.42 ? 8.5 : 5.5
    );
    if (isCloseStrike && telegraphTimer <= 0) {
      telegraphTimer = 0.35;
    }

    return {
      vx: steered.vx,
      vy: steered.vy,
      angle: steered.angle,
      intent: 'ACTIVE_ATTACK',
      isInflated,
      telegraphTimer,
      speedMultiplier,
      roamAngle: steered.angle,
      roamTurnTimer: 1.2,
      burstCadenceFreq,
      evadeJukeSign,
      attackCooldownTimer,
      evadeBurstTimer: 0,
    };
  }

  // 3. LOWER-TIER EVASIVE DODGE IN DANGER:
  // When effectivePreyTier <= effectiveSharkBiteTier (or threatened by boost armor-crush / golden frenzy),
  // prey detects danger and swims along a smooth committed escape arc away from the shark.
  const isVulnerableToShark =
    tierDelta <= 0 ||
    Boolean(input.frenzyActive) ||
    isArmorCrushThreat;
  const baseDangerRange =
    (input.isBoosting || input.frenzyActive ? 315 : 245) *
    (isSharkApproaching ? 1.24 : 1.0) *
    motionZoom;
  const effectiveDangerRange =
    baseDangerRange * (input.prevIntent === 'EVADE_DODGE' ? 1.2 : 1.0);

  if (
    isVulnerableToShark &&
    !input.inJawSuctionZone &&
    input.distToShark < effectiveDangerRange
  ) {
    if (evadeBurstTimer <= 0) {
      evadeBurstTimer = Number((1.15 + rng() * 0.8).toFixed(3));
      // Pick lateral evasion side once per burst (or keep same side cleanly) without high-freq up/down oscillation
      if (input.prevIntent !== 'EVADE_DODGE') {
        const curSide = Math.sin(Math.atan2(input.preyVy, input.preyVx || 1));
        if (Math.abs(curSide) > 0.2) {
          evadeJukeSign = curSide >= 0 ? 1 : -1;
        } else {
          evadeJukeSign = rng() < 0.5 ? -1 : 1;
        }
      }
    }

    const awayFromSharkAngle = Math.atan2(
      input.preyY - input.sharkY,
      -input.deltaXToShark || 1
    );
    // Steady gentle lateral arc (~16°) instead of high-frequency vertical zigzagging
    const jukeOffset = evadeJukeSign * 0.28;
    const evadeAngle = applySoftHabitatBoundarySteer(
      awayFromSharkAngle + jukeOffset,
      input.preyY,
      input.minDepth,
      input.maxDepth,
      85
    );

    const panicProximity = Math.max(
      0,
      Math.min(1, 1 - input.distToShark / Math.max(1, baseDangerRange))
    );
    const dodgeSpeedMult = input.isTutorialGentle
      ? 0.65
      : (evadeBurstTimer > 0.2 ? 1.5 : 1.32) + panicProximity * 0.28;
    const dodgeSpeed = Math.max(
      (input.isTutorialGentle ? 38 : 95) * motionZoom,
      individualBaseSpeed * dodgeSpeedMult
    );

    const steered = steerVelocityAlongSmoothArc(
      input.preyVx,
      input.preyVy,
      roamAngle,
      evadeAngle,
      dodgeSpeed,
      dt,
      5.0,
      4.4,
      5.5
    );

    return {
      vx: steered.vx,
      vy: steered.vy,
      angle: steered.angle,
      intent: 'EVADE_DODGE',
      isInflated: isPuffer ? true : isInflated,
      telegraphTimer,
      speedMultiplier,
      roamAngle: steered.angle,
      roamTurnTimer: Number((1.1 + rng() * 1.4).toFixed(3)),
      burstCadenceFreq,
      evadeJukeSign,
      attackCooldownTimer,
      evadeBurstTimer,
    };
  }

  // 4. FREE RANDOMIZED ROAMING (Varied speeds, diagonal angles, gentle burst-glide & curved autonomous steering):
  roamTurnTimer -= dt;
  if (roamTurnTimer <= 0) {
    roamTurnTimer = Number((1.5 + rng() * 2.8).toFixed(3));
    const speedDelta = (rng() - 0.5) * 0.32;
    speedMultiplier = Number(
      Math.max(0.58, Math.min(1.52, speedMultiplier + speedDelta)).toFixed(3)
    );

    // 25% chance to cruise to the opposite horizontal side, 75% to veer gently into a new diagonal depth path
    const currentHorizDir = Math.cos(roamAngle) >= 0 ? 1 : -1;
    const nextHorizDir = rng() < 0.25 ? -currentHorizDir : currentHorizDir;
    const baseHoriz = nextHorizDir > 0 ? 0 : Math.PI;
    let nextPitch = (rng() - 0.5) * 1.16; // ±33° natural diagonal cruise

    const depthSpan = Math.max(80, input.maxDepth - input.minDepth);
    const depthNorm = (input.preyY - input.minDepth) / depthSpan;
    if (depthNorm < 0.18) {
      nextPitch = Math.abs(nextPitch) * 0.8 + 0.12;
    } else if (depthNorm > 0.82) {
      nextPitch = -Math.abs(nextPitch) * 0.8 - 0.12;
    }

    roamAngle = Math.atan2(
      Math.sin(baseHoriz + nextPitch),
      Math.cos(baseHoriz + nextPitch)
    );
  }

  // Gentle burst-and-glide cadence + subtle vertical glide undulation (±3.7°)
  const cadenceWave = Math.sin(
    input.preyPhase * burstCadenceFreq + uidSeed * 1.7
  );
  const weaveAngleOffset = Math.sin(input.preyPhase * 0.38 + uidSeed) * 0.065;
  const targetRoamHeading = applySoftHabitatBoundarySteer(
    roamAngle + weaveAngleOffset,
    input.preyY,
    input.minDepth,
    input.maxDepth,
    65
  );
  const targetRoamSpeed =
    individualBaseSpeed * (1.0 + 0.22 * cadenceWave);

  const steered = steerVelocityAlongSmoothArc(
    input.preyVx,
    input.preyVy,
    roamAngle,
    targetRoamHeading,
    targetRoamSpeed,
    dt,
    2.6,
    2.4,
    3.2
  );

  return {
    vx: steered.vx,
    vy: steered.vy,
    angle: steered.angle,
    intent: 'ROAM',
    isInflated,
    telegraphTimer,
    speedMultiplier,
    roamAngle,
    roamTurnTimer,
    burstCadenceFreq,
    evadeJukeSign,
    attackCooldownTimer,
    evadeBurstTimer,
  };
}

const METRIC_UNITS: ReadonlyArray<{ threshold: number; suffix: string }> = [
  { threshold: 1e12, suffix: 'T' },
  { threshold: 1e9, suffix: 'G' },
  { threshold: 1e6, suffix: 'M' },
  { threshold: 1e3, suffix: 'K' },
];

/**
 * Formats any numeric value into compact Metric Notation (K / M / G / T).
 * Examples: 950 -> "950", 18000 -> "18K", 43200 -> "43.2K", 1500000 -> "1.5M", 2400000000 -> "2.4G".
 */
export function formatMetricNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 1000) {
    const rounded = Math.round(abs);
    if (rounded >= 1000) return `${sign}1K`;
    return `${sign}${rounded}`;
  }
  for (let i = 0; i < METRIC_UNITS.length; i++) {
    const { threshold, suffix } = METRIC_UNITS[i];
    if (abs >= threshold) {
      const scaled = Math.round((abs / threshold) * 10) / 10;
      if (scaled >= 1000 && i > 0) {
        return `${sign}1${METRIC_UNITS[i - 1].suffix}`;
      }
      const formatted =
        Math.abs(scaled - Math.round(scaled)) < 1e-9
          ? String(Math.round(scaled))
          : scaled.toFixed(1);
      return `${sign}${formatted}${suffix}`;
    }
  }
  return `${sign}${Math.round(abs)}`;
}





