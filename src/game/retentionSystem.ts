import retentionJson from '../../shared/configs/retention_missions_achievements_config.json';
import {
  getPermanentProgressEligibility,
  SHARK_EVOLUTION_FORMS,
  type PermanentProgressRunContext,
  type SharkMetaSaveData,
} from './sharkEvolutionConfig';

export type DailyMissionMetric =
  | 'DEVOUR_COUNT'
  | 'RUN_DEPTH_M'
  | 'RUN_LEVEL'
  | 'BOUNTY_COMPLETED'
  | 'ARMOR_CRUSH_COUNT'
  | 'GOLDEN_EATEN_COUNT'
  | 'FRENZY_TRIGGERED_COUNT'
  | 'RUN_MAX_COMBO'
  | 'BEHEMOTH_EATEN_COUNT'
  | 'TERRACE_SHATTER_COUNT';

export type DailyMissionMode = 'ACCUMULATE' | 'HIGH_WATERMARK';

export interface DailyMissionTemplateConfig {
  id: string;
  slotTier: 1 | 2 | 3;
  metric: DailyMissionMetric;
  mode: DailyMissionMode;
  minRequiredGen: number;
  minRequiredBodyLengthM: number;
  iconKey: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  targetsByGen: [number, number, number, number, number, number];
}

export interface DailyMissionGenerationRewards {
  generation: number;
  slot1: { diamonds: number; coins: number; genes: number };
  slot2: { diamonds: number; coins: number; genes: number };
  slot3: { diamonds: number; coins: number; genes: number };
  bonusChest: { diamonds: number; coins: number; genes: number };
}

export interface DailyMissionSlotState {
  slotIndex: 0 | 1 | 2;
  slotTier: 1 | 2 | 3;
  templateId: string;
  progress: number;
  target: number;
  rewardDiamonds: number;
  rewardCoins: number;
  rewardGenes: number;
  claimed: boolean;
  notified?: boolean;
}

export interface DailyMissionsSaveState {
  dateKey: string;
  generationSnapshot: number;
  freeRefreshesUsed: number;
  adRefreshesUsed: number;
  bonusChestClaimed: boolean;
  slots: [DailyMissionSlotState, DailyMissionSlotState, DailyMissionSlotState];
}

export type AchievementCategory =
  | 'COLLECTION'
  | 'PREDATION'
  | 'COMBAT'
  | 'EXPLORATION';

export type AchievementMetric =
  | 'UNLOCKED_SHARKS_COUNT'
  | 'TOTAL_UPGRADE_LEVELS'
  | 'TOTAL_MASTERY_CROWNS'
  | 'LIFETIME_PREY_EATEN'
  | 'LIFETIME_BOUNTIES_COMPLETED'
  | 'LIFETIME_GOLDEN_EATEN'
  | 'LIFETIME_ARMOR_CRUSHED'
  | 'LIFETIME_BEHEMOTHS_EATEN'
  | 'LIFETIME_FRENZIES_TRIGGERED'
  | 'BEST_DEPTH_REACHED_M'
  | 'BEST_COMBO_REACHED'
  | 'LIFETIME_TERRACES_SHATTERED';

export interface AchievementTierConfig {
  tier: 1 | 2 | 3 | 4 | 5;
  badgeIcon: string;
  titleZh: string;
  titleEn: string;
  target: number;
  diamondReward: number;
  coinReward: number;
  geneReward: number;
}

export interface AchievementConfig {
  id: string;
  category: AchievementCategory;
  metric: AchievementMetric;
  iconKey: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  tiers: [
    AchievementTierConfig,
    AchievementTierConfig,
    AchievementTierConfig,
    AchievementTierConfig,
    AchievementTierConfig,
  ];
}

export interface LifetimeRetentionStats {
  totalPreyEaten: number;
  totalBountiesCompleted: number;
  totalGoldenEaten: number;
  totalArmorCrushed: number;
  totalBehemothsEaten: number;
  totalFrenziesTriggered: number;
  bestComboReached: number;
  totalTerracesShattered: number;
}

export interface AchievementProgressMap {
  [achievementId: string]: {
    claimedTier: number; // 0..5
    notifiedTier?: number; // 0..5
  };
}

export interface RunRetentionDelta {
  preyEatenDelta?: number;
  bountiesCompletedDelta?: number;
  goldenEatenDelta?: number;
  armorCrushedDelta?: number;
  behemothsEatenDelta?: number;
  frenziesTriggeredDelta?: number;
  terracesShatteredDelta?: number;
  currentRunDepthM?: number;
  currentRunLevel?: number;
  currentRunCombo?: number;
  preySpeciesEatenDelta?: Record<string, number>;
}

export interface RetentionToastNotification {
  id: string;
  kind: 'DAILY_MISSION_READY' | 'ACHIEVEMENT_TIER_READY';
  templateId?: string;
  achievementId?: string;
  tier?: number;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  badgeIcon: string;
  rewardDiamonds: number;
  rewardCoins: number;
  rewardGenes: number;
}

export const RETENTION_CONFIG = retentionJson as {
  schemaVersion: number;
  dailyMissions: {
    freeRefreshesPerDay: number;
    adRefreshesPerDay: number;
    rewardsByGeneration: DailyMissionGenerationRewards[];
    templates: DailyMissionTemplateConfig[];
  };
  achievements: AchievementConfig[];
};

const TEMPLATE_BY_ID: Record<string, DailyMissionTemplateConfig> = Object.fromEntries(
  RETENTION_CONFIG.dailyMissions.templates.map((t) => [t.id, t])
);

const ACHIEVEMENT_BY_ID: Record<string, AchievementConfig> = Object.fromEntries(
  RETENTION_CONFIG.achievements.map((a) => [a.id, a])
);

export function getMissionTemplateById(id: string): DailyMissionTemplateConfig {
  return TEMPLATE_BY_ID[id] ?? RETENTION_CONFIG.dailyMissions.templates[0];
}

export function getAchievementConfigById(id: string): AchievementConfig {
  return ACHIEVEMENT_BY_ID[id] ?? RETENTION_CONFIG.achievements[0];
}

/**
 * Formats a timestamp (or current local date) into a stable `YYYY-MM-DD` local date key.
 */
export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultLifetimeStats(): LifetimeRetentionStats {
  return {
    totalPreyEaten: 0,
    totalBountiesCompleted: 0,
    totalGoldenEaten: 0,
    totalArmorCrushed: 0,
    totalBehemothsEaten: 0,
    totalFrenziesTriggered: 0,
    bestComboReached: 0,
    totalTerracesShattered: 0,
  };
}

/**
 * Computes player's highest unlocked Shark Generation (1..6), Row (0..5), and adult Body Length (m).
 */
export function getMaxUnlockedGenerationAndLength(save: SharkMetaSaveData): {
  maxGen: number;
  maxRow: number;
  maxBodyLengthM: number;
} {
  const unlockedSet = new Set(save.unlockedSharkIds);
  let maxRow = 0;
  let maxBodyLengthM = 0.8;
  for (const shark of SHARK_EVOLUTION_FORMS) {
    if (unlockedSet.has(shark.id)) {
      if (shark.row > maxRow) maxRow = shark.row;
      if (shark.realBodyLengthM > maxBodyLengthM) {
        maxBodyLengthM = shark.realBodyLengthM;
      }
    }
  }
  const maxGen = Math.max(1, Math.min(6, maxRow + 1));
  return { maxGen, maxRow, maxBodyLengthM };
}

export function getDailyRewardsForGeneration(
  generation: number
): DailyMissionGenerationRewards {
  const table = RETENTION_CONFIG.dailyMissions.rewardsByGeneration;
  const idx = Math.max(0, Math.min(table.length - 1, generation - 1));
  return table[idx];
}

function hashDateSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function buildSlotFromTemplate(
  slotIndex: 0 | 1 | 2,
  template: DailyMissionTemplateConfig,
  maxGen: number
): DailyMissionSlotState {
  const genIdx = Math.max(0, Math.min(5, maxGen - 1));
  const target = Math.max(1, template.targetsByGen[genIdx] ?? template.targetsByGen[0]);
  const rewards = getDailyRewardsForGeneration(maxGen);
  const slotReward =
    slotIndex === 0
      ? rewards.slot1
      : slotIndex === 1
      ? rewards.slot2
      : rewards.slot3;
  return {
    slotIndex,
    slotTier: template.slotTier,
    templateId: template.id,
    progress: 0,
    target,
    rewardDiamonds: slotReward.diamonds,
    rewardCoins: 0,
    rewardGenes: 0,
    claimed: false,
    notified: false,
  };
}

/**
 * Deterministically generates 3 non-overlapping daily mission slots (Slot 1 Easy, Slot 2 Medium, Slot 3 Hard)
 * filtered by player's current unlocked generation and max shark body length.
 */
export function generateDailyMissionsForDate(
  save: SharkMetaSaveData,
  dateKey: string = getLocalDateKey()
): DailyMissionsSaveState {
  const { maxGen, maxBodyLengthM } = getMaxUnlockedGenerationAndLength(save);
  const allTemplates = RETENTION_CONFIG.dailyMissions.templates;

  const pickTemplateForTier = (
    tier: 1 | 2 | 3,
    usedIds: Set<string>,
    salt: string
  ): DailyMissionTemplateConfig => {
    const eligible = allTemplates.filter(
      (t) =>
        t.slotTier === tier &&
        !usedIds.has(t.id) &&
        maxGen >= t.minRequiredGen &&
        maxBodyLengthM >= t.minRequiredBodyLengthM
    );
    const pool =
      eligible.length > 0
        ? eligible
        : allTemplates.filter(
            (t) =>
              !usedIds.has(t.id) &&
              maxGen >= t.minRequiredGen &&
              maxBodyLengthM >= t.minRequiredBodyLengthM
          );
    const seed = hashDateSeed(`${dateKey}:${salt}:tier${tier}:gen${maxGen}`);
    const picked = pool[seed % pool.length] ?? allTemplates[0];
    usedIds.add(picked.id);
    return picked;
  };

  const usedIds = new Set<string>();
  const t1 = pickTemplateForTier(1, usedIds, 'slot0');
  const t2 = pickTemplateForTier(2, usedIds, 'slot1');
  const t3 = pickTemplateForTier(3, usedIds, 'slot2');

  return {
    dateKey,
    generationSnapshot: maxGen,
    freeRefreshesUsed: 0,
    adRefreshesUsed: 0,
    bonusChestClaimed: false,
    slots: [
      buildSlotFromTemplate(0, t1, maxGen),
      buildSlotFromTemplate(1, t2, maxGen),
      buildSlotFromTemplate(2, t3, maxGen),
    ],
  };
}

/**
 * Ensures `save.dailyMissions`, `save.lifetimeStats`, and `save.achievements` are initialized
 * and automatically rolls a new set of 3 Daily Missions when the local date key changes.
 */
export function ensureRetentionStateInitialized(
  save: SharkMetaSaveData,
  dateKey: string = getLocalDateKey()
): SharkMetaSaveData {
  const currentStats: LifetimeRetentionStats = {
    ...createDefaultLifetimeStats(),
    ...(save.lifetimeStats ?? {}),
  };

  const currentAchievements: AchievementProgressMap = {
    ...(save.achievements ?? {}),
  };
  for (const ach of RETENTION_CONFIG.achievements) {
    if (!currentAchievements[ach.id]) {
      currentAchievements[ach.id] = { claimedTier: 0, notifiedTier: 0 };
    }
  }

  let currentDaily = save.dailyMissions;
  const hasUnknownTemplate =
    currentDaily &&
    Array.isArray(currentDaily.slots) &&
    currentDaily.slots.some(
      (s) => !RETENTION_CONFIG.dailyMissions.templates.some((t) => t.id === s.templateId)
    );
  if (
    !currentDaily ||
    currentDaily.dateKey !== dateKey ||
    !Array.isArray(currentDaily.slots) ||
    currentDaily.slots.length !== 3 ||
    hasUnknownTemplate
  ) {
    currentDaily = generateDailyMissionsForDate(save, dateKey);
  } else if (
    currentDaily.slots.some(
      (s) => typeof s.rewardDiamonds !== 'number' || s.rewardDiamonds <= 0 || s.rewardCoins > 0 || s.rewardGenes > 0
    )
  ) {
    const genRewards = getDailyRewardsForGeneration(currentDaily.generationSnapshot || 1);
    currentDaily = {
      ...currentDaily,
      slots: currentDaily.slots.map((s, idx) => {
        const slotReward =
          idx === 0
            ? genRewards.slot1
            : idx === 1
            ? genRewards.slot2
            : genRewards.slot3;
        return {
          ...s,
          rewardDiamonds: slotReward.diamonds,
          rewardCoins: 0,
          rewardGenes: 0,
        };
      }) as [DailyMissionSlotState, DailyMissionSlotState, DailyMissionSlotState],
    };
  }

  if (
    save.dailyMissions === currentDaily &&
    save.lifetimeStats &&
    save.achievements &&
    Object.keys(save.achievements).length === RETENTION_CONFIG.achievements.length
  ) {
    return save;
  }

  return {
    ...save,
    version: Math.max(2, save.version || 1),
    lifetimeStats: currentStats,
    achievements: currentAchievements,
    dailyMissions: currentDaily,
  };
}

/**
 * Evaluates the current live metric value for any of the 12 Milestone Achievements.
 * Automatically reads account-wide state (unlocked sharks, total upgrades, total crowns, best depth)
 * so existing v1 saves receive 100% retroactive achievement credit.
 */
export function getAchievementMetricValue(
  metric: AchievementMetric,
  save: SharkMetaSaveData
): number {
  const stats = save.lifetimeStats ?? createDefaultLifetimeStats();
  switch (metric) {
    case 'UNLOCKED_SHARKS_COUNT':
      return Math.max(1, save.unlockedSharkIds.length);
    case 'TOTAL_UPGRADE_LEVELS': {
      let sum = 0;
      for (const sharkId of save.unlockedSharkIds) {
        sum += Math.max(1, save.sharkUpgradeLevels[sharkId] ?? 1);
      }
      return sum;
    }
    case 'TOTAL_MASTERY_CROWNS': {
      const masteryMap = save.sharkMasteryTiers ?? {};
      let sum = 0;
      for (const tier of Object.values(masteryMap)) {
        sum += Math.max(0, Math.min(3, tier || 0));
      }
      return sum;
    }
    case 'LIFETIME_PREY_EATEN':
      return Math.max(0, stats.totalPreyEaten);
    case 'LIFETIME_BOUNTIES_COMPLETED':
      return Math.max(0, stats.totalBountiesCompleted);
    case 'LIFETIME_GOLDEN_EATEN':
      return Math.max(0, stats.totalGoldenEaten);
    case 'LIFETIME_ARMOR_CRUSHED':
      return Math.max(0, stats.totalArmorCrushed);
    case 'LIFETIME_BEHEMOTHS_EATEN':
      return Math.max(0, stats.totalBehemothsEaten);
    case 'LIFETIME_FRENZIES_TRIGGERED':
      return Math.max(0, stats.totalFrenziesTriggered);
    case 'BEST_DEPTH_REACHED_M':
      return Math.max(0, Math.round(save.bestDepthReached));
    case 'BEST_COMBO_REACHED':
      return Math.max(0, stats.bestComboReached);
    case 'LIFETIME_TERRACES_SHATTERED':
      return Math.max(0, stats.totalTerracesShattered);
    default:
      return 0;
  }
}

/**
 * Applies gameplay progress from a formal run to both Daily Missions and Lifetime Achievements.
 * Strictly blocked during Trial or Sandbox runs via `getPermanentProgressEligibility(runContext)`.
 */
export function recordRunRetentionProgress(
  save: SharkMetaSaveData,
  runContext: PermanentProgressRunContext,
  delta: RunRetentionDelta,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  notifications: RetentionToastNotification[];
} {
  const eligibility = getPermanentProgressEligibility(runContext);
  if (!eligibility.allowMissions && !eligibility.allowAchievements) {
    return { updatedSave: save, notifications: [] };
  }

  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const prevStats = baseSave.lifetimeStats ?? createDefaultLifetimeStats();
  const nextStats: LifetimeRetentionStats = {
    totalPreyEaten:
      prevStats.totalPreyEaten + Math.max(0, Math.floor(delta.preyEatenDelta ?? 0)),
    totalBountiesCompleted:
      prevStats.totalBountiesCompleted +
      Math.max(0, Math.floor(delta.bountiesCompletedDelta ?? 0)),
    totalGoldenEaten:
      prevStats.totalGoldenEaten +
      Math.max(0, Math.floor(delta.goldenEatenDelta ?? 0)),
    totalArmorCrushed:
      prevStats.totalArmorCrushed +
      Math.max(0, Math.floor(delta.armorCrushedDelta ?? 0)),
    totalBehemothsEaten:
      prevStats.totalBehemothsEaten +
      Math.max(0, Math.floor(delta.behemothsEatenDelta ?? 0)),
    totalFrenziesTriggered:
      prevStats.totalFrenziesTriggered +
      Math.max(0, Math.floor(delta.frenziesTriggeredDelta ?? 0)),
    bestComboReached: Math.max(
      prevStats.bestComboReached,
      Math.floor(delta.currentRunCombo ?? 0)
    ),
    totalTerracesShattered:
      prevStats.totalTerracesShattered +
      Math.max(0, Math.floor(delta.terracesShatteredDelta ?? 0)),
  };

  const nextBestDepth = Math.max(
    baseSave.bestDepthReached,
    Math.round(delta.currentRunDepthM ?? 0)
  );
  const nextBestLevel = Math.max(
    baseSave.bestInRunLevel,
    Math.floor(delta.currentRunLevel ?? 1)
  );

  const notifications: RetentionToastNotification[] = [];
  const prevDaily = baseSave.dailyMissions!;
  let dailyChanged = false;

  const nextSlots = prevDaily.slots.map((slot) => {
    if (!eligibility.allowMissions || slot.claimed) return slot;
    const template = getMissionTemplateById(slot.templateId);
    let nextProgress = slot.progress;

    switch (template.metric) {
      case 'DEVOUR_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.preyEatenDelta ?? 0));
        break;
      case 'RUN_DEPTH_M':
        nextProgress = Math.max(nextProgress, Math.round(delta.currentRunDepthM ?? 0));
        break;
      case 'RUN_LEVEL':
        nextProgress = Math.max(nextProgress, Math.floor(delta.currentRunLevel ?? 1));
        break;
      case 'BOUNTY_COMPLETED':
        nextProgress += Math.max(0, Math.floor(delta.bountiesCompletedDelta ?? 0));
        break;
      case 'ARMOR_CRUSH_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.armorCrushedDelta ?? 0));
        break;
      case 'GOLDEN_EATEN_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.goldenEatenDelta ?? 0));
        break;
      case 'FRENZY_TRIGGERED_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.frenziesTriggeredDelta ?? 0));
        break;
      case 'RUN_MAX_COMBO':
        nextProgress = Math.max(nextProgress, Math.floor(delta.currentRunCombo ?? 0));
        break;
      case 'BEHEMOTH_EATEN_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.behemothsEatenDelta ?? 0));
        break;
      case 'TERRACE_SHATTER_COUNT':
        nextProgress += Math.max(0, Math.floor(delta.terracesShatteredDelta ?? 0));
        break;
    }

    const clampedProgress = Math.min(slot.target, nextProgress);
    const newlyCompleted = clampedProgress >= slot.target && !slot.notified;
    if (clampedProgress !== slot.progress || newlyCompleted) {
      dailyChanged = true;
      if (newlyCompleted) {
        notifications.push({
          id: `dm_${prevDaily.dateKey}_${slot.slotIndex}_${slot.templateId}`,
          kind: 'DAILY_MISSION_READY',
          templateId: slot.templateId,
          titleZh: `🎯 每日任务达成：${template.nameZh}`,
          titleEn: `🎯 Daily Mission Complete: ${template.nameEn}`,
          subtitleZh: `可领取 +${slot.rewardDiamonds}💎`,
          subtitleEn: `Ready to claim +${slot.rewardDiamonds}💎`,
          badgeIcon: '🎯',
          rewardDiamonds: slot.rewardDiamonds,
          rewardCoins: 0,
          rewardGenes: 0,
        });
      }
      return {
        ...slot,
        progress: clampedProgress,
        notified: slot.notified || newlyCompleted,
      };
    }
    return slot;
  }) as [DailyMissionSlotState, DailyMissionSlotState, DailyMissionSlotState];

  let nextPreyEatenCounts = baseSave.preyEatenCounts;
  if (
    eligibility.allowEncyclopediaDiscovery &&
    delta.preySpeciesEatenDelta &&
    Object.keys(delta.preySpeciesEatenDelta).length > 0
  ) {
    const mergedCounts: Record<string, number> = {
      ...(baseSave.preyEatenCounts ?? {}),
    };
    let countsChanged = false;
    for (const [preyId, addCount] of Object.entries(delta.preySpeciesEatenDelta)) {
      const cleanAdd = Math.max(0, Math.floor(addCount || 0));
      if (cleanAdd > 0) {
        mergedCounts[preyId] = Math.max(0, Math.floor(mergedCounts[preyId] ?? 0)) + cleanAdd;
        countsChanged = true;
      }
    }
    if (countsChanged) {
      nextPreyEatenCounts = mergedCounts;
    }
  }

  let nextSave: SharkMetaSaveData = {
    ...baseSave,
    bestDepthReached: eligibility.allowRunRecords
      ? nextBestDepth
      : baseSave.bestDepthReached,
    bestInRunLevel: eligibility.allowRunRecords
      ? nextBestLevel
      : baseSave.bestInRunLevel,
    lifetimeStats: eligibility.allowAchievements ? nextStats : prevStats,
    preyEatenCounts: nextPreyEatenCounts,
    dailyMissions: dailyChanged
      ? {
          ...prevDaily,
          slots: nextSlots,
        }
      : prevDaily,
  };

  if (eligibility.allowAchievements) {
    const nextAchMap: AchievementProgressMap = { ...(nextSave.achievements ?? {}) };
    let achChanged = false;
    for (const ach of RETENTION_CONFIG.achievements) {
      const val = getAchievementMetricValue(ach.metric, nextSave);
      const state = nextAchMap[ach.id] ?? { claimedTier: 0, notifiedTier: 0 };
      const highestReached = ach.tiers.reduce(
        (acc, t) => (val >= t.target ? Math.max(acc, t.tier) : acc),
        0
      );
      const prevNotified = Math.max(state.claimedTier, state.notifiedTier ?? 0);
      if (highestReached > prevNotified) {
        const tierCfg =
          ach.tiers.find((t) => t.tier === highestReached) ?? ach.tiers[0];
        achChanged = true;
        nextAchMap[ach.id] = {
          ...state,
          notifiedTier: highestReached,
        };
        notifications.push({
          id: `ach_${ach.id}_t${highestReached}`,
          kind: 'ACHIEVEMENT_TIER_READY',
          achievementId: ach.id,
          tier: highestReached,
          titleZh: `${tierCfg.badgeIcon} 生涯成就突破：${ach.nameZh} (${tierCfg.titleZh})`,
          titleEn: `${tierCfg.badgeIcon} Milestone Reached: ${ach.nameEn} (${tierCfg.titleEn})`,
          subtitleZh: `可领取 +${tierCfg.diamondReward}💎`,
          subtitleEn: `Ready to claim +${tierCfg.diamondReward}💎`,
          badgeIcon: tierCfg.badgeIcon,
          rewardDiamonds: tierCfg.diamondReward,
          rewardCoins: 0,
          rewardGenes: 0,
        });
      }
    }
    if (achChanged) {
      nextSave = {
        ...nextSave,
        achievements: nextAchMap,
      };
    }
  }

  return {
    updatedSave: nextSave,
    notifications,
  };
}

/**
 * Claims the diamond reward for a completed Daily Mission slot (0, 1, or 2). Idempotent against double claims.
 */
export function claimDailyMissionReward(
  save: SharkMetaSaveData,
  slotIndex: 0 | 1 | 2,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  diamondsGranted: number;
  coinsGranted: number;
  genesGranted: number;
  claimed: boolean;
} {
  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const daily = baseSave.dailyMissions!;
  const slot = daily.slots[slotIndex];
  if (!slot || slot.claimed || slot.progress < slot.target) {
    return {
      updatedSave: baseSave,
      diamondsGranted: 0,
      coinsGranted: 0,
      genesGranted: 0,
      claimed: false,
    };
  }

  const nextSlots = [...daily.slots] as [
    DailyMissionSlotState,
    DailyMissionSlotState,
    DailyMissionSlotState,
  ];
  nextSlots[slotIndex] = {
    ...slot,
    claimed: true,
    notified: true,
  };

  const prevStats = baseSave.lifetimeStats ?? createDefaultLifetimeStats();
  const diamonds = Math.max(0, Math.floor(slot.rewardDiamonds || 0));
  return {
    claimed: true,
    diamondsGranted: diamonds,
    coinsGranted: 0,
    genesGranted: 0,
    updatedSave: {
      ...baseSave,
      bankedDiamonds: Math.max(0, Math.floor(baseSave.bankedDiamonds ?? 0)) + diamonds,
      lifetimeStats: {
        ...prevStats,
        totalBountiesCompleted: prevStats.totalBountiesCompleted + 1,
      },
      dailyMissions: {
        ...daily,
        slots: nextSlots,
      },
    },
  };
}

/**
 * Claims the Daily 3/3 Bonus Supply Chest once all 3 daily mission slots are completed (`progress >= target`).
 */
export function claimDailyBonusChest(
  save: SharkMetaSaveData,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  diamondsGranted: number;
  coinsGranted: number;
  genesGranted: number;
  claimed: boolean;
} {
  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const daily = baseSave.dailyMissions!;
  const allCompleted = daily.slots.every((s) => s.progress >= s.target);
  if (daily.bonusChestClaimed || !allCompleted) {
    return {
      updatedSave: baseSave,
      diamondsGranted: 0,
      coinsGranted: 0,
      genesGranted: 0,
      claimed: false,
    };
  }

  const genRewards = getDailyRewardsForGeneration(daily.generationSnapshot);
  const diamonds = Math.max(0, Math.floor(genRewards.bonusChest.diamonds || 0));

  return {
    claimed: true,
    diamondsGranted: diamonds,
    coinsGranted: 0,
    genesGranted: 0,
    updatedSave: {
      ...baseSave,
      bankedDiamonds: Math.max(0, Math.floor(baseSave.bankedDiamonds ?? 0)) + diamonds,
      dailyMissions: {
        ...daily,
        bonusChestClaimed: true,
      },
    },
  };
}

/**
 * Refreshes an uncompleted Daily Mission slot for a different template.
 * Uses free daily refresh first (1/day), then rewarded video ad refreshes (up to 3/day).
 */
export function refreshDailyMissionSlot(
  save: SharkMetaSaveData,
  slotIndex: 0 | 1 | 2,
  viaAd: boolean = false,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  refreshed: boolean;
  reason?: 'ALREADY_COMPLETED' | 'FREE_LIMIT_REACHED' | 'AD_LIMIT_REACHED' | 'NO_ALTERNATIVE';
} {
  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const daily = baseSave.dailyMissions!;
  const slot = daily.slots[slotIndex];
  if (!slot || slot.claimed || slot.progress >= slot.target) {
    return { updatedSave: baseSave, refreshed: false, reason: 'ALREADY_COMPLETED' };
  }

  const maxFree = RETENTION_CONFIG.dailyMissions.freeRefreshesPerDay;
  const maxAd = RETENTION_CONFIG.dailyMissions.adRefreshesPerDay;

  if (!viaAd && daily.freeRefreshesUsed >= maxFree) {
    return { updatedSave: baseSave, refreshed: false, reason: 'FREE_LIMIT_REACHED' };
  }
  if (viaAd && daily.adRefreshesUsed >= maxAd) {
    return { updatedSave: baseSave, refreshed: false, reason: 'AD_LIMIT_REACHED' };
  }

  const { maxGen, maxBodyLengthM } = getMaxUnlockedGenerationAndLength(baseSave);
  const activeTemplateIds = new Set(daily.slots.map((s) => s.templateId));

  let candidates = RETENTION_CONFIG.dailyMissions.templates.filter(
    (t) =>
      t.slotTier === slot.slotTier &&
      !activeTemplateIds.has(t.id) &&
      maxGen >= t.minRequiredGen &&
      maxBodyLengthM >= t.minRequiredBodyLengthM
  );
  if (candidates.length === 0) {
    candidates = RETENTION_CONFIG.dailyMissions.templates.filter(
      (t) =>
        !activeTemplateIds.has(t.id) &&
        maxGen >= t.minRequiredGen &&
        maxBodyLengthM >= t.minRequiredBodyLengthM
    );
  }
  if (candidates.length === 0) {
    return { updatedSave: baseSave, refreshed: false, reason: 'NO_ALTERNATIVE' };
  }

  const refreshStep = daily.freeRefreshesUsed + daily.adRefreshesUsed + 1;
  const seed = hashDateSeed(`${dateKey}:refresh:${slotIndex}:${refreshStep}`);
  const picked = candidates[seed % candidates.length];

  const nextSlots = [...daily.slots] as [
    DailyMissionSlotState,
    DailyMissionSlotState,
    DailyMissionSlotState,
  ];
  nextSlots[slotIndex] = buildSlotFromTemplate(slotIndex, picked, maxGen);

  return {
    refreshed: true,
    updatedSave: {
      ...baseSave,
      dailyMissions: {
        ...daily,
        generationSnapshot: maxGen,
        freeRefreshesUsed: viaAd
          ? daily.freeRefreshesUsed
          : daily.freeRefreshesUsed + 1,
        adRefreshesUsed: viaAd ? daily.adRefreshesUsed + 1 : daily.adRefreshesUsed,
        slots: nextSlots,
      },
    },
  };
}

/**
 * Claims the next available unclaimed tier (or all consecutive unlocked tiers) for a Milestone Achievement.
 */
export function claimAchievementReward(
  save: SharkMetaSaveData,
  achievementId: string,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  claimedTiers: AchievementTierConfig[];
  diamondsGranted: number;
  coinsGranted: number;
  genesGranted: number;
  claimed: boolean;
} {
  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const ach = ACHIEVEMENT_BY_ID[achievementId];
  if (!ach) {
    return {
      updatedSave: baseSave,
      claimedTiers: [],
      diamondsGranted: 0,
      coinsGranted: 0,
      genesGranted: 0,
      claimed: false,
    };
  }

  const currentVal = getAchievementMetricValue(ach.metric, baseSave);
  const achMap = baseSave.achievements ?? {};
  const prevClaimed = achMap[ach.id]?.claimedTier ?? 0;

  let nextClaimedTier = prevClaimed;
  let diamondsGranted = 0;
  const claimedTiers: AchievementTierConfig[] = [];

  for (const tierCfg of ach.tiers) {
    if (tierCfg.tier > prevClaimed && currentVal >= tierCfg.target) {
      nextClaimedTier = Math.max(nextClaimedTier, tierCfg.tier);
      diamondsGranted += Math.max(0, Math.floor(tierCfg.diamondReward || 0));
      claimedTiers.push(tierCfg);
    }
  }

  if (claimedTiers.length === 0) {
    return {
      updatedSave: baseSave,
      claimedTiers: [],
      diamondsGranted: 0,
      coinsGranted: 0,
      genesGranted: 0,
      claimed: false,
    };
  }

  return {
    claimed: true,
    claimedTiers,
    diamondsGranted,
    coinsGranted: 0,
    genesGranted: 0,
    updatedSave: {
      ...baseSave,
      bankedDiamonds: Math.max(0, Math.floor(baseSave.bankedDiamonds ?? 0)) + diamondsGranted,
      achievements: {
        ...achMap,
        [ach.id]: {
          claimedTier: nextClaimedTier,
          notifiedTier: Math.max(
            nextClaimedTier,
            achMap[ach.id]?.notifiedTier ?? 0
          ),
        },
      },
    },
  };
}

/**
 * One-tap claims ALL ready Daily Missions, Daily Bonus Chest, and ready Milestone Achievement tiers.
 */
export function claimAllReadyRetentionRewards(
  save: SharkMetaSaveData,
  dateKey: string = getLocalDateKey()
): {
  updatedSave: SharkMetaSaveData;
  totalDiamondsGranted: number;
  totalCoinsGranted: number;
  totalGenesGranted: number;
  claimedCount: number;
} {
  let workingSave = ensureRetentionStateInitialized(save, dateKey);
  let totalDiamondsGranted = 0;
  let claimedCount = 0;

  for (const slotIdx of [0, 1, 2] as const) {
    const res = claimDailyMissionReward(workingSave, slotIdx, dateKey);
    if (res.claimed) {
      workingSave = res.updatedSave;
      totalDiamondsGranted += res.diamondsGranted;
      claimedCount++;
    }
  }

  const chestRes = claimDailyBonusChest(workingSave, dateKey);
  if (chestRes.claimed) {
    workingSave = chestRes.updatedSave;
    totalDiamondsGranted += chestRes.diamondsGranted;
    claimedCount++;
  }

  for (const ach of RETENTION_CONFIG.achievements) {
    const achRes = claimAchievementReward(workingSave, ach.id, dateKey);
    if (achRes.claimed) {
      workingSave = achRes.updatedSave;
      totalDiamondsGranted += achRes.diamondsGranted;
      claimedCount += achRes.claimedTiers.length;
    }
  }

  return {
    updatedSave: workingSave,
    totalDiamondsGranted,
    totalCoinsGranted: 0,
    totalGenesGranted: 0,
    claimedCount,
  };
}

/**
 * Counts how many Daily Missions (including Bonus Chest) and Milestone Achievement items have unclaimed rewards ready.
 */
export function getUnclaimedRetentionBadgeCount(
  save: SharkMetaSaveData,
  dateKey: string = getLocalDateKey()
): {
  missionsReady: number;
  achievementsReady: number;
  totalReady: number;
} {
  const baseSave = ensureRetentionStateInitialized(save, dateKey);
  const daily = baseSave.dailyMissions!;
  let missionsReady = 0;

  for (const slot of daily.slots) {
    if (!slot.claimed && slot.progress >= slot.target) {
      missionsReady++;
    }
  }
  const allCompleted = daily.slots.every((s) => s.progress >= s.target);
  if (allCompleted && !daily.bonusChestClaimed) {
    missionsReady++;
  }

  let achievementsReady = 0;
  const achMap = baseSave.achievements ?? {};
  for (const ach of RETENTION_CONFIG.achievements) {
    const val = getAchievementMetricValue(ach.metric, baseSave);
    const claimedTier = achMap[ach.id]?.claimedTier ?? 0;
    const hasUnclaimed = ach.tiers.some(
      (t) => t.tier > claimedTier && val >= t.target
    );
    if (hasUnclaimed) {
      achievementsReady++;
    }
  }

  return {
    missionsReady,
    achievementsReady,
    totalReady: missionsReady + achievementsReady,
  };
}
