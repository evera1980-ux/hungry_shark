import preyEcologyJson from '../../shared/configs/prey_ecology_config.json';
import sharkEvolutionJson from '../../shared/configs/shark_evolution_config.json';
import type { PreyBehavior, PreyTierConfig } from './config';
import type { SpriteFrameKey } from './spriteSheetManager';
import {
  getPermanentProgressEligibility,
  type PermanentProgressRunContext,
  type SharkMetaSaveData,
} from './sharkEvolutionConfig';
import { hintNextEconomyAuditAction } from './devEconomyAuditLogger';

export type Prey140SizeClass = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '巨型';
export type Prey140Category =
  | '普通鱼类'
  | '大型海洋生物'
  | '巨型海洋生物'
  | '机械障碍';

export interface Prey140RawRecord {
  id: string;
  nameZh: string;
  nameEn: string;
  category: Prey140Category;
  realMinDepth: number;
  realMaxDepth: number;
  minLengthCm: number;
  maxLengthCm: number;
  bodyLengthCm: number;
  sizeClass: Prey140SizeClass;
  baseSpeed: number;
  /** Real-world schooling group size (0 = solitary, n = typical group/school count) */
  schoolingGroupSize: number;
  descKey: string;
}

export interface PreyConfigEntry extends PreyTierConfig {
  nameZh: string;
  nameEn: string;
  category: Prey140Category;
  realMinDepth: number;
  realMaxDepth: number;
  sizeClass: Prey140SizeClass;
  gaitHint: string;
  schoolingGroupSize: number;
  descKey: string;
}

export const PREY_ECOLOGY_CONFIG = preyEcologyJson;
export const PREY_SPAWNER_RULES = preyEcologyJson.spawnerRules;

const ALL_SPECIES: PreyConfigEntry[] = preyEcologyJson.species as PreyConfigEntry[];
const ACTIVE_MARINE_SPECIES: PreyConfigEntry[] = ALL_SPECIES.filter(
  (p) => !p.isHazard
);

export const PREY_140_RECORDS: Prey140RawRecord[] = ACTIVE_MARINE_SPECIES.map(
  (entry) => ({
    id: entry.id,
    nameZh: entry.nameZh,
    nameEn: entry.nameEn,
    category: entry.category,
    realMinDepth: entry.realMinDepth,
    realMaxDepth: entry.realMaxDepth,
    minLengthCm: entry.minLengthCm ?? entry.bodyLengthCm,
    maxLengthCm: entry.maxLengthCm ?? entry.bodyLengthCm,
    bodyLengthCm: entry.bodyLengthCm,
    sizeClass: entry.sizeClass,
    baseSpeed: entry.baseSpeed,
    schoolingGroupSize: entry.schoolingGroupSize ?? 0,
    descKey: entry.descKey ?? `prey_140_desc_${entry.id}`,
  })
);

export const PREY_140_RECORD_BY_ID: Record<string, Prey140RawRecord> =
  Object.fromEntries(PREY_140_RECORDS.map((r) => [r.id, r]));

export const PREY_140_I18N_ZH: Record<string, string> = Object.fromEntries(
  PREY_140_RECORDS.map((r) => [`prey_140_${r.id}`, r.nameZh])
);

export const PREY_140_I18N_EN: Record<string, string> = Object.fromEntries(
  PREY_140_RECORDS.map((r) => [`prey_140_${r.id}`, r.nameEn])
);

export function getPrey140ImageUrl(id: string): string {
  return `/assets/prey_140/${id}@3x.webp`;
}

export const PREY_140_SHARK_LIKE_IDS = new Set<string>(
  ACTIVE_MARINE_SPECIES.filter((p) => p.gaitHint === 'shark').map((p) => p.id)
);

export const PREY_140_ELONGATED_IDS = new Set<string>(
  ACTIVE_MARINE_SPECIES.filter((p) => p.gaitHint === 'elongated').map((p) => p.id)
);

export const PREY_140_RIGID_IDS = new Set<string>(
  ACTIVE_MARINE_SPECIES.filter((p) => p.gaitHint === 'rigid').map((p) => p.id)
);

export const PREY_140_PUFFER_IDS = new Set<string>(
  ACTIVE_MARINE_SPECIES.filter((p) => p.gaitHint === 'puffer').map((p) => p.id)
);

/**
 * Computes Tier (T1~T48) strictly by biological body length against the 48-shark table loaded from shared config.
 */
export function getTierForPreyBodyLengthCm(bodyLengthCm: number): number {
  const sharks = sharkEvolutionJson.sharks;
  for (let i = 0; i < sharks.length; i++) {
    const form = sharks[i];
    const sharkLengthCm = Math.round(form.realBodyLengthM * 100);
    if (bodyLengthCm <= sharkLengthCm) {
      return form.baseBiteTier;
    }
  }
  return sharks[sharks.length - 1]?.baseBiteTier ?? 48;
}

export const PREY_140_TIER_BY_ID: Record<string, number> = Object.fromEntries(
  ACTIVE_MARINE_SPECIES.map((entry) => [entry.id, entry.tier])
);

export const PREY_140_TIER_GROUPS: string[][] = (() => {
  const groups: string[][] = Array.from({ length: 48 }, () => []);
  for (const entry of ACTIVE_MARINE_SPECIES) {
    const tier = Math.max(1, Math.min(48, entry.tier));
    groups[tier - 1].push(entry.id);
  }
  return groups;
})();

const SPECIES_BY_ID: Record<string, PreyConfigEntry> = Object.fromEntries(
  ALL_SPECIES.map((s) => [s.id, s])
);

function toPreyTierConfig(entry: PreyConfigEntry): PreyTierConfig {
  return {
    tier: entry.tier,
    id: entry.id,
    nameKey: entry.nameKey,
    spriteKey: entry.spriteKey as SpriteFrameKey | undefined,
    minDepth: entry.minDepth,
    maxDepth: entry.maxDepth,
    radius: entry.radius,
    baseSpeed: entry.baseSpeed,
    bodyLengthCm: entry.bodyLengthCm,
    minLengthCm: entry.minLengthCm,
    maxLengthCm: entry.maxLengthCm,
    hpRestore: entry.hpRestore,
    xpValue: entry.xpValue,
    scoreValue: entry.scoreValue,
    geneValue: entry.geneValue,
    coinValue: entry.coinValue,
    damageOnFail: entry.damageOnFail,
    behavior: entry.behavior as PreyBehavior,
    schoolingGroupSize: entry.schoolingGroupSize ?? 0,
    descKey: entry.descKey ?? `prey_140_desc_${entry.id}`,
    primaryColor: entry.primaryColor,
    secondaryColor: entry.secondaryColor,
    glowColor: entry.glowColor,
    isHazard: Boolean(entry.isHazard),
    isBoss: Boolean(entry.isBoss),
    externalPngUrl: entry.externalPngUrl,
  };
}

export const PREY_CONFIG_BY_ID: Record<string, PreyConfigEntry> = SPECIES_BY_ID;

export function getPreyConfigById(id: string): PreyConfigEntry | undefined {
  return SPECIES_BY_ID[id];
}

export const PREY_ATLAS_MASTERY_CONFIG = preyEcologyJson.atlasMasteryConfig ?? {
  stageThresholds: {
    stage1ImageAndDesc: 10,
    stage2SilverFrame: 99,
    stage3GoldFrame: 199,
  },
  goldGeneBaseByTierBand: [
    { minTier: 1, maxTier: 8, minBase: 8, maxBase: 15 },
    { minTier: 9, maxTier: 16, minBase: 16, maxBase: 26 },
    { minTier: 17, maxTier: 24, minBase: 28, maxBase: 42 },
    { minTier: 25, maxTier: 36, minBase: 45, maxBase: 70 },
    { minTier: 37, maxTier: 48, minBase: 75, maxBase: 120 },
  ],
  schoolingDifficultyMultipliers: {
    megaSchoolMinSize: 30,
    megaSchoolMult: 1.0,
    mediumSchoolMinSize: 12,
    mediumSchoolMult: 1.2,
    smallGroupMinSize: 2,
    smallGroupMult: 1.45,
    solitaryMult: 1.85,
    solitaryApexMult: 2.2,
  },
};

export const PREY_ATLAS_STAGE_1_THRESHOLD =
  PREY_ATLAS_MASTERY_CONFIG.stageThresholds.stage1ImageAndDesc;
export const PREY_ATLAS_STAGE_2_THRESHOLD =
  PREY_ATLAS_MASTERY_CONFIG.stageThresholds.stage2SilverFrame;
export const PREY_ATLAS_STAGE_3_THRESHOLD =
  PREY_ATLAS_MASTERY_CONFIG.stageThresholds.stage3GoldFrame;
/** Stage 1 (10 devoured) unlocks vibrant specimen image & full ecological dossier */
export const PREY_ATLAS_UNLOCK_THRESHOLD = PREY_ATLAS_STAGE_1_THRESHOLD;

export type PreyAtlasStage = 0 | 1 | 2 | 3;

export type PreySchoolingHabitTier =
  | 'MEGA_SCHOOL'
  | 'MEDIUM_SCHOOL'
  | 'SMALL_GROUP'
  | 'SOLITARY'
  | 'SOLITARY_APEX';

export function getPreySpeciesEatenCount(
  preyId: string,
  preyEatenCounts?: Record<string, number>
): number {
  return Math.max(0, Math.floor(preyEatenCounts?.[preyId] ?? 0));
}

export function getPreyAtlasStage(
  preyId: string,
  preyEatenCounts?: Record<string, number>
): PreyAtlasStage {
  const count = getPreySpeciesEatenCount(preyId, preyEatenCounts);
  if (count >= PREY_ATLAS_STAGE_3_THRESHOLD) return 3;
  if (count >= PREY_ATLAS_STAGE_2_THRESHOLD) return 2;
  if (count >= PREY_ATLAS_STAGE_1_THRESHOLD) return 1;
  return 0;
}

export function isPreySpeciesUnlocked(
  preyId: string,
  preyEatenCounts?: Record<string, number>
): boolean {
  return getPreyAtlasStage(preyId, preyEatenCounts) >= 1;
}

export function getUnlockedPreySpeciesCount(
  preyEatenCounts?: Record<string, number>
): number {
  if (!preyEatenCounts) return 0;
  let count = 0;
  for (let i = 0; i < PREY_140_RECORDS.length; i++) {
    if (getPreyAtlasStage(PREY_140_RECORDS[i].id, preyEatenCounts) >= 1) {
      count += 1;
    }
  }
  return count;
}

export function getPreyAtlasStageCounts(
  preyEatenCounts?: Record<string, number>
): {
  stage1PlusCount: number;
  stage2PlusCount: number;
  stage3GoldCount: number;
} {
  let stage1PlusCount = 0;
  let stage2PlusCount = 0;
  let stage3GoldCount = 0;
  for (let i = 0; i < PREY_140_RECORDS.length; i++) {
    const st = getPreyAtlasStage(PREY_140_RECORDS[i].id, preyEatenCounts);
    if (st >= 1) stage1PlusCount += 1;
    if (st >= 2) stage2PlusCount += 1;
    if (st >= 3) stage3GoldCount += 1;
  }
  return { stage1PlusCount, stage2PlusCount, stage3GoldCount };
}

export function getPreySchoolingHabitInfo(preyId: string): {
  habitTier: PreySchoolingHabitTier;
  multiplier: number;
  schoolingGroupSize: number;
  i18nTagKey: string;
} {
  const cfg = SPECIES_BY_ID[preyId];
  const mults = PREY_ATLAS_MASTERY_CONFIG.schoolingDifficultyMultipliers;
  const schoolSize = Math.max(0, Math.floor(cfg?.schoolingGroupSize ?? 0));
  const isApex =
    Boolean(cfg?.isBoss) ||
    cfg?.category === '巨型海洋生物' ||
    (cfg?.bodyLengthCm ?? 0) >= 350;

  if (schoolSize >= mults.megaSchoolMinSize) {
    return {
      habitTier: 'MEGA_SCHOOL',
      multiplier: mults.megaSchoolMult,
      schoolingGroupSize: schoolSize,
      i18nTagKey: 'prey_atlas_habit_mega_school',
    };
  }
  if (schoolSize >= mults.mediumSchoolMinSize) {
    return {
      habitTier: 'MEDIUM_SCHOOL',
      multiplier: mults.mediumSchoolMult,
      schoolingGroupSize: schoolSize,
      i18nTagKey: 'prey_atlas_habit_medium_school',
    };
  }
  if (schoolSize >= mults.smallGroupMinSize) {
    return {
      habitTier: 'SMALL_GROUP',
      multiplier: mults.smallGroupMult,
      schoolingGroupSize: schoolSize,
      i18nTagKey: 'prey_atlas_habit_small_group',
    };
  }
  if (isApex) {
    return {
      habitTier: 'SOLITARY_APEX',
      multiplier: mults.solitaryApexMult,
      schoolingGroupSize: schoolSize,
      i18nTagKey: 'prey_atlas_habit_solitary_apex',
    };
  }
  return {
    habitTier: 'SOLITARY',
    multiplier: mults.solitaryMult,
    schoolingGroupSize: schoolSize,
    i18nTagKey: 'prey_atlas_habit_solitary',
  };
}

export function computePreyGoldBaseByTier(tier: number): number {
  const cleanTier = Math.max(1, Math.min(48, Math.floor(tier)));
  const bands = PREY_ATLAS_MASTERY_CONFIG.goldGeneBaseByTierBand;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    if (cleanTier >= b.minTier && cleanTier <= b.maxTier) {
      const span = Math.max(1, b.maxTier - b.minTier);
      const t = (cleanTier - b.minTier) / span;
      return b.minBase + t * (b.maxBase - b.minBase);
    }
  }
  return 10;
}

export interface PreyGoldGeneRewardSpec {
  totalGenes: number;
  baseGenes: number;
  multiplier: number;
  tier: number;
  habitTier: PreySchoolingHabitTier;
  schoolingGroupSize: number;
  i18nTagKey: string;
}

const preyGoldGeneRewardCache = new Map<string, PreyGoldGeneRewardSpec>();

/**
 * Computes the one-time Gold Frame (Stage 3: >= 199 devoured) gene exchange reward
 * combining Ecological Bite Tier (T1~T48) and Schooling Habit Difficulty (schoolingGroupSize & apex status).
 */
export function computePreyGoldGeneReward(preyId: string): PreyGoldGeneRewardSpec {
  const cached = preyGoldGeneRewardCache.get(preyId);
  if (cached) return cached;
  const cfg = SPECIES_BY_ID[preyId];
  const tier = Math.max(1, Math.min(48, cfg?.tier ?? 1));
  const rawBase = computePreyGoldBaseByTier(tier);
  const baseGenes = Math.round(rawBase);
  const habit = getPreySchoolingHabitInfo(preyId);
  const totalGenes = Math.max(1, Math.round(rawBase * habit.multiplier));
  const result: PreyGoldGeneRewardSpec = {
    totalGenes,
    baseGenes,
    multiplier: habit.multiplier,
    tier,
    habitTier: habit.habitTier,
    schoolingGroupSize: habit.schoolingGroupSize,
    i18nTagKey: habit.i18nTagKey,
  };
  preyGoldGeneRewardCache.set(preyId, result);
  return result;
}

export function isPreyGoldGeneClaimed(
  preyId: string,
  claimedPreyGoldGeneIds?: string[]
): boolean {
  return Boolean(claimedPreyGoldGeneIds?.includes(preyId));
}

export function canClaimPreyGoldGene(
  preyId: string,
  preyEatenCounts?: Record<string, number>,
  claimedPreyGoldGeneIds?: string[]
): boolean {
  if (!PREY_140_RECORD_BY_ID[preyId]) return false;
  if (isPreyGoldGeneClaimed(preyId, claimedPreyGoldGeneIds)) return false;
  return getPreyAtlasStage(preyId, preyEatenCounts) >= 3;
}

export function getUnclaimedPreyGoldGeneSummary(
  preyEatenCounts?: Record<string, number>,
  claimedPreyGoldGeneIds?: string[]
): {
  unclaimedCount: number;
  totalClaimableGenes: number;
  claimablePreyIds: string[];
} {
  const claimedSet = new Set(claimedPreyGoldGeneIds ?? []);
  const claimablePreyIds: string[] = [];
  let totalClaimableGenes = 0;
  for (let i = 0; i < PREY_140_RECORDS.length; i++) {
    const id = PREY_140_RECORDS[i].id;
    if (!claimedSet.has(id) && getPreyAtlasStage(id, preyEatenCounts) >= 3) {
      claimablePreyIds.push(id);
      totalClaimableGenes += computePreyGoldGeneReward(id).totalGenes;
    }
  }
  return {
    unclaimedCount: claimablePreyIds.length,
    totalClaimableGenes,
    claimablePreyIds,
  };
}

export function claimPreyGoldGeneReward(
  save: SharkMetaSaveData,
  preyId: string,
  runContext: PermanentProgressRunContext = { trialActive: false }
): {
  updatedSave: SharkMetaSaveData;
  claimed: boolean;
  genesAwarded: number;
} {
  const eligibility = getPermanentProgressEligibility(runContext);
  if (!eligibility.allowEncyclopediaDiscovery) {
    return { updatedSave: save, claimed: false, genesAwarded: 0 };
  }
  if (
    !canClaimPreyGoldGene(
      preyId,
      save.preyEatenCounts,
      save.claimedPreyGoldGeneIds
    )
  ) {
    return { updatedSave: save, claimed: false, genesAwarded: 0 };
  }
  const reward = computePreyGoldGeneReward(preyId);
  const nextClaimed = Array.from(
    new Set([...(save.claimedPreyGoldGeneIds ?? []), preyId])
  );
  hintNextEconomyAuditAction(
    'CLAIM_PREY_ATLAS_GOLD_GENE',
    `${preyId} (T${reward.tier} x${reward.multiplier} -> +${reward.totalGenes} genes)`
  );
  return {
    claimed: true,
    genesAwarded: reward.totalGenes,
    updatedSave: {
      ...save,
      bankedGenes: save.bankedGenes + reward.totalGenes,
      claimedPreyGoldGeneIds: nextClaimed,
    },
  };
}

export function claimAllPreyGoldGeneRewards(
  save: SharkMetaSaveData,
  runContext: PermanentProgressRunContext = { trialActive: false }
): {
  updatedSave: SharkMetaSaveData;
  claimedCount: number;
  genesAwarded: number;
  claimedIds: string[];
} {
  const eligibility = getPermanentProgressEligibility(runContext);
  if (!eligibility.allowEncyclopediaDiscovery) {
    return {
      updatedSave: save,
      claimedCount: 0,
      genesAwarded: 0,
      claimedIds: [],
    };
  }
  const summary = getUnclaimedPreyGoldGeneSummary(
    save.preyEatenCounts,
    save.claimedPreyGoldGeneIds
  );
  if (summary.unclaimedCount <= 0) {
    return {
      updatedSave: save,
      claimedCount: 0,
      genesAwarded: 0,
      claimedIds: [],
    };
  }
  const nextClaimed = Array.from(
    new Set([
      ...(save.claimedPreyGoldGeneIds ?? []),
      ...summary.claimablePreyIds,
    ])
  );
  hintNextEconomyAuditAction(
    'CLAIM_PREY_ATLAS_GOLD_GENE_BATCH',
    `count=${summary.unclaimedCount} (+${summary.totalClaimableGenes} genes)`
  );
  return {
    claimedCount: summary.unclaimedCount,
    genesAwarded: summary.totalClaimableGenes,
    claimedIds: summary.claimablePreyIds,
    updatedSave: {
      ...save,
      bankedGenes: save.bankedGenes + summary.totalClaimableGenes,
      claimedPreyGoldGeneIds: nextClaimed,
    },
  };
}

export function computeMappedPrey140Config(
  rec: Prey140RawRecord
): PreyTierConfig {
  const existing = SPECIES_BY_ID[rec.id];
  if (existing) {
    return toPreyTierConfig(existing);
  }
  throw new Error(`Unknown prey record id in prey_ecology_config.json: ${rec.id}`);
}

export function buildPrey140TiersWithMines(): PreyTierConfig[] {
  return ALL_SPECIES.map(toPreyTierConfig);
}
