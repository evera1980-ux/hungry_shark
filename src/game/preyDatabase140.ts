import preyEcologyJson from '../../shared/configs/prey_ecology_config.json';
import sharkEvolutionJson from '../../shared/configs/shark_evolution_config.json';
import type { PreyBehavior, PreyTierConfig } from './config';
import type { SpriteFrameKey } from './spriteSheetManager';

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

export const PREY_ATLAS_UNLOCK_THRESHOLD = 99;

export function isPreySpeciesUnlocked(
  preyId: string,
  preyEatenCounts?: Record<string, number>
): boolean {
  return (preyEatenCounts?.[preyId] ?? 0) >= PREY_ATLAS_UNLOCK_THRESHOLD;
}

export function getPreySpeciesEatenCount(
  preyId: string,
  preyEatenCounts?: Record<string, number>
): number {
  return Math.max(0, Math.floor(preyEatenCounts?.[preyId] ?? 0));
}

export function getUnlockedPreySpeciesCount(
  preyEatenCounts?: Record<string, number>
): number {
  if (!preyEatenCounts) return 0;
  let count = 0;
  for (let i = 0; i < PREY_140_RECORDS.length; i++) {
    if (
      (preyEatenCounts[PREY_140_RECORDS[i].id] ?? 0) >=
      PREY_ATLAS_UNLOCK_THRESHOLD
    ) {
      count += 1;
    }
  }
  return count;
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
