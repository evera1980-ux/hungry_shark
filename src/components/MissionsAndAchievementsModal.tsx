import React, { useMemo, useState } from 'react';
import {
  ensureRetentionStateInitialized,
  getAchievementMetricValue,
  getDailyRewardsForGeneration,
  getMissionTemplateById,
  getUnclaimedRetentionBadgeCount,
  RETENTION_CONFIG,
  type AchievementConfig,
  type AchievementMetric,
  type DailyMissionMetric,
  type DailyMissionSlotState,
} from '../game/retentionSystem';
import type { SharkMetaSaveData } from '../game/sharkEvolutionConfig';
import type { Lang } from '../game/i18n';
import { AutoMarqueeSpan, UiAtlasIcon } from './UiAtlasIcon';

export type RetentionTabId = 'DAILY_MISSIONS' | 'ACHIEVEMENTS';
export type AchievementCategoryFilter = 'ALL' | 'COLLECTION' | 'PREDATION' | 'COMBAT' | 'EXPLORATION';

export interface MissionsAndAchievementsModalProps {
  metaSave: SharkMetaSaveData;
  lang: Lang;
  liveRunCoins?: number;
  liveRunGenes?: number;
  initialTab?: RetentionTabId;
  adRefreshCooldownSec?: number;
  onClose: () => void;
  onClaimDailyMission: (slotIndex: 0 | 1 | 2) => void;
  onRefreshDailyMission: (slotIndex: 0 | 1 | 2, useRewardedAd: boolean) => void;
  onClaimDailyBonusChest: () => void;
  onClaimAchievement: (achievementId: string) => void;
  onClaimAll: () => void;
}

type DetailModalTarget =
  | { kind: 'SUPPLY_CHEST' }
  | { kind: 'DAILY_MISSION'; slotIndex: 0 | 1 | 2 }
  | { kind: 'ACHIEVEMENT'; achievementId: string };

const MODAL_FRAME_URL = '/assets/aistudio/missions_ui_modal_frame.webp';
const DETAIL_POPUP_FRAME_URL = '/assets/aistudio/missions_ui_detail_popup_frame.webp';
const BOUNTY_PLATE_URL = '/assets/aistudio/missions_ui_bounty_card_plate.webp';
const SUPPLY_CHEST_URL = '/assets/aistudio/missions_ui_supply_chest.webp';
const CLAIM_BTN_PLATE_URL = '/assets/aistudio/missions_ui_claim_button_plate.webp';

const EMBLEM_URLS = {
  DEVOUR: '/assets/aistudio/emblem_devour.webp',
  BOUNTY: '/assets/aistudio/emblem_bounty.webp',
  GOLDEN: '/assets/aistudio/emblem_golden.webp',
  BEHEMOTH: '/assets/aistudio/emblem_behemoth.webp',
  ARMOR_CRUSH: '/assets/aistudio/emblem_armor_crush.webp',
  FRENZY: '/assets/aistudio/emblem_frenzy.webp',
  COMBO: '/assets/aistudio/emblem_combo.webp',
  TERRACE_SHATTER: '/assets/aistudio/emblem_terrace_shatter.webp',
  DEPTH: '/assets/aistudio/emblem_depth.webp',
  UPGRADE: '/assets/aistudio/emblem_upgrade.webp',
  UNLOCK_ATLAS: '/assets/aistudio/emblem_unlock_atlas.webp',
  CROWN_HONOR: '/assets/aistudio/emblem_crown_honor.webp',
} as const;

function getMissionEmblemUrl(metric: DailyMissionMetric): string {
  switch (metric) {
    case 'DEVOUR_COUNT':
      return EMBLEM_URLS.DEVOUR;
    case 'RUN_DEPTH_M':
      return EMBLEM_URLS.DEPTH;
    case 'RUN_LEVEL':
      return EMBLEM_URLS.UPGRADE;
    case 'BOUNTY_COMPLETED':
      return EMBLEM_URLS.BOUNTY;
    case 'ARMOR_CRUSH_COUNT':
      return EMBLEM_URLS.ARMOR_CRUSH;
    case 'GOLDEN_EATEN_COUNT':
      return EMBLEM_URLS.GOLDEN;
    case 'FRENZY_TRIGGERED_COUNT':
      return EMBLEM_URLS.FRENZY;
    case 'RUN_MAX_COMBO':
      return EMBLEM_URLS.COMBO;
    case 'BEHEMOTH_EATEN_COUNT':
      return EMBLEM_URLS.BEHEMOTH;
    case 'TERRACE_SHATTER_COUNT':
      return EMBLEM_URLS.TERRACE_SHATTER;
    default:
      return EMBLEM_URLS.BOUNTY;
  }
}

function getAchievementEmblemUrl(metric: AchievementMetric): string {
  switch (metric) {
    case 'UNLOCKED_SHARKS_COUNT':
      return EMBLEM_URLS.UNLOCK_ATLAS;
    case 'TOTAL_UPGRADE_LEVELS':
      return EMBLEM_URLS.UPGRADE;
    case 'TOTAL_MASTERY_CROWNS':
      return EMBLEM_URLS.CROWN_HONOR;
    case 'LIFETIME_PREY_EATEN':
      return EMBLEM_URLS.DEVOUR;
    case 'LIFETIME_BOUNTIES_COMPLETED':
      return EMBLEM_URLS.BOUNTY;
    case 'LIFETIME_GOLDEN_EATEN':
      return EMBLEM_URLS.GOLDEN;
    case 'LIFETIME_ARMOR_CRUSHED':
      return EMBLEM_URLS.ARMOR_CRUSH;
    case 'LIFETIME_BEHEMOTHS_EATEN':
      return EMBLEM_URLS.BEHEMOTH;
    case 'LIFETIME_FRENZIES_TRIGGERED':
      return EMBLEM_URLS.FRENZY;
    case 'BEST_DEPTH_REACHED_M':
      return EMBLEM_URLS.DEPTH;
    case 'BEST_COMBO_REACHED':
      return EMBLEM_URLS.COMBO;
    case 'LIFETIME_TERRACES_SHATTERED':
      return EMBLEM_URLS.TERRACE_SHATTER;
    default:
      return EMBLEM_URLS.CROWN_HONOR;
  }
}

/**
 * Ultra-concise Level-1 mission summary (zero ellipsis, fits on 1 short line).
 */
function formatConciseMissionObjective(
  metric: DailyMissionMetric,
  target: number,
  isEn: boolean
): string {
  const n = target.toLocaleString();
  switch (metric) {
    case 'DEVOUR_COUNT':
      return isEn ? `Eat ${n} prey` : `吞噬猎物 ${n}条`;
    case 'RUN_DEPTH_M':
      return isEn ? `Dive ${n}m` : `单局下潜 ${n}m`;
    case 'RUN_LEVEL':
      return isEn ? `Reach Lv.${n}` : `局内达 Lv.${n}`;
    case 'BOUNTY_COMPLETED':
      return isEn ? `${n} Bounties` : `完成悬赏 ${n}次`;
    case 'ARMOR_CRUSH_COUNT':
      return isEn ? `Crush ${n} armor` : `冲刺破甲 ${n}条`;
    case 'GOLDEN_EATEN_COUNT':
      return isEn ? `Eat ${n} gold` : `吃黄金鱼 ${n}条`;
    case 'FRENZY_TRIGGERED_COUNT':
      return isEn ? `${n} Frenzies` : `触发狂暴 ${n}次`;
    case 'RUN_MAX_COMBO':
      return isEn ? `${n}x Combo` : `达成 ${n}连击`;
    case 'BEHEMOTH_EATEN_COUNT':
      return isEn ? `Slay ${n} boss` : `击败巨兽 ${n}头`;
    case 'TERRACE_SHATTER_COUNT':
      return isEn ? `Break ${n} reefs` : `撞碎岩层 ${n}处`;
    default:
      return isEn ? `Goal ${n}` : `目标 ${n}`;
  }
}

/**
 * Ultra-concise Level-1 achievement summary (zero ellipsis, fits on 1 short line).
 */
function formatConciseAchievementObjective(
  metric: AchievementMetric,
  target: number,
  isEn: boolean
): string {
  const n = target.toLocaleString();
  switch (metric) {
    case 'UNLOCKED_SHARKS_COUNT':
      return isEn ? `Unlock ${n} sharks` : `解锁鲨鱼 ${n}阶`;
    case 'TOTAL_UPGRADE_LEVELS':
      return isEn ? `Total Lv.${n}` : `累计强化 ${n}级`;
    case 'TOTAL_MASTERY_CROWNS':
      return isEn ? `Earn ${n} crowns` : `收集王冠 ${n}顶`;
    case 'LIFETIME_PREY_EATEN':
      return isEn ? `Eat ${n} prey` : `累计吞噬 ${n}条`;
    case 'LIFETIME_BOUNTIES_COMPLETED':
      return isEn ? `${n} Bounties` : `累计悬赏 ${n}次`;
    case 'LIFETIME_GOLDEN_EATEN':
      return isEn ? `Eat ${n} gold` : `累计黄金鱼 ${n}条`;
    case 'LIFETIME_ARMOR_CRUSHED':
      return isEn ? `Crush ${n} armor` : `累计破甲 ${n}条`;
    case 'LIFETIME_BEHEMOTHS_EATEN':
      return isEn ? `Slay ${n} boss` : `累计巨兽 ${n}头`;
    case 'LIFETIME_FRENZIES_TRIGGERED':
      return isEn ? `${n} Frenzies` : `累计狂暴 ${n}次`;
    case 'BEST_DEPTH_REACHED_M':
      return isEn ? `Dive ${n}m` : `极限下潜 ${n}m`;
    case 'BEST_COMBO_REACHED':
      return isEn ? `Best ${n}x combo` : `最高 ${n}连击`;
    case 'LIFETIME_TERRACES_SHATTERED':
      return isEn ? `Break ${n} reefs` : `累计碎岩 ${n}处`;
    default:
      return isEn ? `Goal ${n}` : `目标 ${n}`;
  }
}

function getTacticalHintForMission(metric: DailyMissionMetric, isEn: boolean): string {
  switch (metric) {
    case 'DEVOUR_COUNT':
      return isEn
        ? 'Cruising through shallow coral reefs (0m-520m) offers dense schools of small prey for rapid devouring.'
        : '战术指南：表层珊瑚浅海（0m~520m）密集刷新成群小型鱼类，适合快速累积吞噬数量。';
    case 'RUN_DEPTH_M':
      return isEn
        ? 'Follow the downward canyon archways along the seabed terraces to descend into deeper ocean zones.'
        : '战术指南：沿阶梯海床的下潜通道洞口持续向深海潜航，注意避开深海高阶掠食者与水雷。';
    case 'RUN_LEVEL':
      return isEn
        ? 'Devour high-value golden prey and complete in-run bounties to rapidly gain EXP and level up.'
        : '战术指南：连续吞噬高经验猎物或黄金变异鱼，可在单局内迅速提升等级与体型。';
    case 'BOUNTY_COMPLETED':
      return isEn
        ? 'Watch the top HUD radar indicator for marked bounty targets and hunt them down before time expires.'
        : '战术指南：留意局内顶部悬赏雷达指引，优先猎杀带有准星标记的悬赏鱼群。';
    case 'ARMOR_CRUSH_COUNT':
      return isEn
        ? 'Hold the Boost button while ramming large or armored prey to shatter their defense.'
        : '战术指南：按住右下角涡轮冲刺键撞击同阶或带甲猎物，即可触发破甲击杀。';
    case 'GOLDEN_EATEN_COUNT':
      return isEn
        ? 'Golden mutant creatures emit a bright gold shimmer and grant bonus coins plus Frenzy charge.'
        : '战术指南：黄金变异生物浑身散发金光，吞噬后不仅计入进度，还能大幅充能狂暴槽。';
    case 'FRENZY_TRIGGERED_COUNT':
      return isEn
        ? 'Fill the Frenzy gauge by chaining rapid devours or tap the Gold Frenzy button when ready.'
        : '战术指南：通过高速连击填满狂暴槽，或点击局内狂暴按钮即可进入黄金狂暴状态。';
    case 'RUN_MAX_COMBO':
      return isEn
        ? 'Swim through dense fish schools using short boost bursts to keep the combo timer alive.'
        : '战术指南：在鱼群密集区使用短促冲刺连续衔接吞噬，避免连击倒计时中断。';
    case 'BEHEMOTH_EATEN_COUNT':
      return isEn
        ? 'Abyss Behemoths patrol the Twilight and Abyss zones (2000m+). Boost-attack their flanks to defeat them.'
        : '战术指南：深渊变异巨兽栖息于暮光带与深渊带（2000m 以下），建议提升咬合阶位后冲刺猎杀。';
    case 'TERRACE_SHATTER_COUNT':
      return isEn
        ? 'Deploy a giant shark (body length >= 8m) and boost-ram into cracked shallow seabed terrace shelves.'
        : '战术指南：出战体长 ≥8m 的巨型鲨鱼，在浅海冲刺撞击阶梯海床岩壁即可将其粉碎。';
    default:
      return '';
  }
}

/**
 * Metallic Star Emblem SVG (Replaces Unicode star emojis).
 */
const MetallicStarEmblem: React.FC<{
  state: 'claimed' | 'ready' | 'locked';
  size?: number;
}> = ({ state, size = 14 }) => {
  const fill =
    state === 'claimed'
      ? '#fbbf24'
      : state === 'ready'
      ? '#2dd4bf'
      : '#263a4a';
  const stroke =
    state === 'claimed'
      ? '#fef08a'
      : state === 'ready'
      ? '#99f6e4'
      : '#466278';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={state === 'ready' ? 'animate-pulse' : ''}
      style={{
        filter:
          state === 'claimed'
            ? 'drop-shadow(0 0 4px rgba(251, 191, 36, 0.7))'
            : state === 'ready'
            ? 'drop-shadow(0 0 5px rgba(45, 212, 191, 0.85))'
            : 'none',
      }}
    >
      <polygon
        points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Metallic Reroll / Refresh Emblem SVG.
 */
const MetallicRefreshSvg: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 13.7 4.7L20 15.5M20 20v-4.5h-4.5"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Metallic Close X Icon SVG.
 */
const MetallicCloseSvg: React.FC<{ size?: number }> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M6 6l12 12M18 6L6 18"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const MissionsAndAchievementsModal: React.FC<MissionsAndAchievementsModalProps> = ({
  metaSave,
  lang,
  liveRunCoins,
  liveRunGenes,
  initialTab = 'DAILY_MISSIONS',
  adRefreshCooldownSec = 0,
  onClose,
  onClaimDailyMission,
  onRefreshDailyMission,
  onClaimDailyBonusChest,
  onClaimAchievement,
  onClaimAll,
}) => {
  const [activeTab, setActiveTab] = useState<RetentionTabId>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<AchievementCategoryFilter>('ALL');
  const [detailTarget, setDetailTarget] = useState<DetailModalTarget | null>(null);
  const isEn = lang === 'en';

  const normalizedMeta = useMemo(() => ensureRetentionStateInitialized(metaSave), [metaSave]);
  const dailyState = normalizedMeta.dailyMissions!;
  const achievementsMap = normalizedMeta.achievements ?? {};
  const badgeCounts = useMemo(
    () => getUnclaimedRetentionBadgeCount(normalizedMeta),
    [normalizedMeta]
  );

  const currentGeneration = dailyState.generationSnapshot || 1;
  const genRewardCfg = useMemo(
    () => getDailyRewardsForGeneration(currentGeneration),
    [currentGeneration]
  );

  const displayCoins = liveRunCoins ?? normalizedMeta.bankedCoins ?? 0;
  const displayGenes = liveRunGenes ?? normalizedMeta.bankedGenes ?? 0;

  const completedDailyCount = useMemo(
    () => dailyState.slots.filter((m: DailyMissionSlotState) => m.progress >= m.target).length,
    [dailyState.slots]
  );
  const allDailyCompleted =
    dailyState.slots.length > 0 && completedDailyCount === dailyState.slots.length;

  const filteredAchievements = useMemo(() => {
    if (categoryFilter === 'ALL') return RETENTION_CONFIG.achievements;
    return RETENTION_CONFIG.achievements.filter((a) => a.category === categoryFilter);
  }, [categoryFilter]);

  const totalClaimedTiers = useMemo((): number => {
    let sum = 0;
    for (const entry of Object.values(achievementsMap)) {
      sum += entry?.claimedTier ?? 0;
    }
    return sum;
  }, [achievementsMap]);
  const totalPossibleTiers = RETENTION_CONFIG.achievements.length * 5;

  const freeRefreshesLeft = Math.max(
    0,
    RETENTION_CONFIG.dailyMissions.freeRefreshesPerDay - dailyState.freeRefreshesUsed
  );
  const adRefreshesLeft = Math.max(
    0,
    RETENTION_CONFIG.dailyMissions.adRefreshesPerDay - dailyState.adRefreshesUsed
  );

  const categories: {
    id: AchievementCategoryFilter;
    zh: string;
    en: string;
    emblemUrl: string;
  }[] = [
    { id: 'ALL', zh: '全部殿堂', en: 'All Honors', emblemUrl: EMBLEM_URLS.CROWN_HONOR },
    { id: 'COLLECTION', zh: '进化收集', en: 'Evolution', emblemUrl: EMBLEM_URLS.UNLOCK_ATLAS },
    { id: 'PREDATION', zh: '顶级掠食', en: 'Predation', emblemUrl: EMBLEM_URLS.DEVOUR },
    { id: 'COMBAT', zh: '战斗技艺', en: 'Combat', emblemUrl: EMBLEM_URLS.ARMOR_CRUSH },
    { id: 'EXPLORATION', zh: '深海探索', en: 'Abyssal', emblemUrl: EMBLEM_URLS.DEPTH },
  ];

  // Resolve detail popup payload if open
  const detailMissionSlot =
    detailTarget?.kind === 'DAILY_MISSION'
      ? dailyState.slots.find((s) => s.slotIndex === detailTarget.slotIndex) ?? null
      : null;
  const detailMissionTemplate = detailMissionSlot
    ? getMissionTemplateById(detailMissionSlot.templateId)
    : null;
  const detailAchievement: AchievementConfig | null =
    detailTarget?.kind === 'ACHIEVEMENT'
      ? RETENTION_CONFIG.achievements.find((a) => a.id === detailTarget.achievementId) ?? null
      : null;

  // Dynamic 4-char title that fits 100% inside the top hexagonal crest slot (20.8% width x 9.3% height)
  const topCrestTitle =
    activeTab === 'DAILY_MISSIONS'
      ? isEn
        ? 'BOUNTIES'
        : '每日悬赏'
      : isEn
      ? 'HONORS'
      : '生涯成就';

  return (
    <div
      data-testid="missions-achievements-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#02070e]/85 backdrop-blur-md p-1.5 sm:p-3 select-none"
      onClick={onClose}
    >
      {/* Widescreen 16:9 Landscape Command Console (Backed by Nano Banana Frame) */}
      <div
        className="relative w-[min(98vw,1000px)] h-[min(94dvh,560px)] min-h-[340px] flex flex-col overflow-hidden"
        style={{
          backgroundImage: `url('${MODAL_FRAME_URL}')`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 24px 48px rgba(0, 0, 0, 0.92))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Trapezoidal Sci-Fi Tech Header Plate — Aligned to the v2 frame's top center header tab (width 24%, top 2.6%, height 8.5%) */}
        <div className="pointer-events-none absolute top-[2.5%] left-1/2 -translate-x-1/2 z-20 w-[18.8%] h-[5.2%] flex items-center justify-center px-1.5 overflow-hidden">
          <AutoMarqueeSpan
            align="center"
            className="font-display text-[11px] sm:text-xs md:text-sm font-bold tracking-[0.14em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)]"
          >
            {topCrestTitle}
          </AutoMarqueeSpan>
        </div>

        {/* Dedicated Top-Right Sci-Fi Close Button — Always pinned & visible across both Daily Missions and Career Achievements tabs */}
        <button
          type="button"
          data-testid="missions-close-btn"
          onClick={onClose}
          className="absolute top-[2.2%] right-[4.4%] z-30 flex items-center justify-center gap-1 px-3.5 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
          style={{
            backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.85))',
          }}
          aria-label={isEn ? 'Close' : '关闭'}
        >
          <MetallicCloseSvg size={11} />
          <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
            {isEn ? 'CLOSE' : '关闭'}
          </span>
        </button>

        {/* Main Recessed Console Viewport (Flush inside the v2 sci-fi frame's inner neon border: top ~6.8%, bottom ~3.6%, sides ~4.6%) */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.6%] sm:mx-[4.8%] mt-[6.8%] sm:mt-[7.0%] mb-[3.6%] sm:mb-[3.8%] overflow-hidden">
          {/* Single-Row Integrated Widescreen Command Header */}
          <div className="shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 bg-[#061322]/90 border border-[#00f0ff]/25 shadow-[inset_0_1px_0_rgba(0,240,255,0.18)] rounded-md">
            {/* Left: Generation Scaling Crest */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="relative shrink-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-1"
                style={{
                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <img
                  src={EMBLEM_URLS.UNLOCK_ATLAS}
                  alt=""
                  className="w-3.5 h-3.5 object-contain"
                  draggable={false}
                />
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[#241302] drop-shadow-[0_1px_0_rgba(255,235,170,0.75)] whitespace-nowrap">
                  G{currentGeneration} {isEn ? 'TIER' : '世代倍率'}
                </span>
              </div>
              <div className="hidden lg:flex flex-col leading-tight">
                <span className="text-[10px] font-bold text-[#9ec5dc] whitespace-nowrap">
                  {isEn ? 'Rewards scale with Generation' : '悬赏随世代自动倍增'}
                </span>
                <span className="text-[9px] text-[#698ca3] font-semibold whitespace-nowrap">
                  {dailyState.dateKey}
                </span>
              </div>
            </div>

            {/* Center: Textured Widescreen Mode Switcher (Daily Bounties vs Career Honors) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="tab-daily-missions"
                onClick={() => setActiveTab('DAILY_MISSIONS')}
                className={`relative flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-1 min-w-[114px] sm:min-w-[144px] transition-transform active:scale-95 cursor-pointer ${
                  activeTab === 'DAILY_MISSIONS'
                    ? 'text-[#201202] font-bold scale-[1.02]'
                    : 'text-[#b5d0e0] hover:text-white font-bold opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundImage: `url('${
                    activeTab === 'DAILY_MISSIONS' ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                  }')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  filter:
                    activeTab === 'DAILY_MISSIONS'
                      ? 'drop-shadow(0 2px 8px rgba(245, 180, 40, 0.38))'
                      : 'none',
                }}
              >
                <img
                  src={EMBLEM_URLS.BOUNTY}
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                  draggable={false}
                />
                <span
                  className={`text-[10.5px] sm:text-[11.5px] tracking-wide whitespace-nowrap ${
                    activeTab === 'DAILY_MISSIONS'
                      ? 'text-[#231202] drop-shadow-[0_1px_0_rgba(255,235,160,0.65)]'
                      : 'text-[#d4e7f2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                  }`}
                >
                  {isEn ? 'Daily Bounties' : '每日悬赏'}
                </span>
                <span
                  className={`text-[9.5px] px-1.5 py-0.2 rounded font-mono font-bold whitespace-nowrap ${
                    activeTab === 'DAILY_MISSIONS'
                      ? 'bg-[#2a1704]/85 text-[#ffd875]'
                      : 'bg-[#07121c]/90 text-[#66e0ff]'
                  }`}
                >
                  {completedDailyCount}/{dailyState.slots.length}
                </span>
                {badgeCounts.missionsReady > 0 && (
                  <span
                    data-testid="tab-daily-badge"
                    className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-b from-[#ff5e5e] to-[#b81414] text-white text-[9.5px] font-bold flex items-center justify-center shadow-[0_2px_6px_rgba(220,20,20,0.85)]"
                  >
                    {badgeCounts.missionsReady}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="tab-achievements"
                onClick={() => setActiveTab('ACHIEVEMENTS')}
                className={`relative flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-1 min-w-[114px] sm:min-w-[144px] transition-transform active:scale-95 cursor-pointer ${
                  activeTab === 'ACHIEVEMENTS'
                    ? 'text-[#201202] font-bold scale-[1.02]'
                    : 'text-[#b5d0e0] hover:text-white font-bold opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundImage: `url('${
                    activeTab === 'ACHIEVEMENTS' ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                  }')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  filter:
                    activeTab === 'ACHIEVEMENTS'
                      ? 'drop-shadow(0 2px 8px rgba(245, 180, 40, 0.38))'
                      : 'none',
                }}
              >
                <img
                  src={EMBLEM_URLS.CROWN_HONOR}
                  alt=""
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                  draggable={false}
                />
                <span
                  className={`text-[10.5px] sm:text-[11.5px] tracking-wide whitespace-nowrap ${
                    activeTab === 'ACHIEVEMENTS'
                      ? 'text-[#231202] drop-shadow-[0_1px_0_rgba(255,235,160,0.65)]'
                      : 'text-[#d4e7f2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                  }`}
                >
                  {isEn ? 'Career Honors' : '生涯成就'}
                </span>
                <span
                  className={`text-[9.5px] px-1.5 py-0.2 rounded font-mono font-bold whitespace-nowrap ${
                    activeTab === 'ACHIEVEMENTS'
                      ? 'bg-[#2a1704]/85 text-[#ffd875]'
                      : 'bg-[#07121c]/90 text-[#ffd166]'
                  }`}
                >
                  {totalClaimedTiers}/{totalPossibleTiers}
                </span>
                {badgeCounts.achievementsReady > 0 && (
                  <span
                    data-testid="tab-achievements-badge"
                    className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-b from-[#ff5e5e] to-[#b81414] text-white text-[9.5px] font-bold flex items-center justify-center shadow-[0_2px_6px_rgba(220,20,20,0.85)]"
                  >
                    {badgeCounts.achievementsReady}
                  </span>
                )}
              </button>
            </div>

            {/* Right: Metallic Currency Readouts + One-Tap Claim All */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-[#071524]/90 border border-[#38bdf8]/25">
                <span
                  data-testid="missions-modal-coins"
                  className="flex items-center gap-1 text-[10.5px] sm:text-[11.5px] font-mono font-bold text-[#ffd56b] whitespace-nowrap"
                >
                  <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                  <span>{displayCoins.toLocaleString()}</span>
                </span>
                <span className="w-[1px] h-3 bg-[#49677d]" />
                <span
                  data-testid="missions-modal-genes"
                  className="flex items-center gap-1 text-[10.5px] sm:text-[11.5px] font-mono font-bold text-[#5bf0d5] whitespace-nowrap"
                >
                  <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                  <span>{displayGenes.toLocaleString()}</span>
                </span>
              </div>

              {badgeCounts.totalReady > 0 && (
                <button
                  type="button"
                  data-testid="missions-claim-all-btn"
                  onClick={onClaimAll}
                  className="relative px-3.5 py-1 text-[10px] sm:text-[11px] font-bold text-[#241302] tracking-wide transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                    filter: 'drop-shadow(0 0 10px rgba(250, 190, 45, 0.55))',
                  }}
                >
                  <span className="drop-shadow-[0_1px_0_rgba(255,240,180,0.75)]">
                    {isEn ? `Claim All (${badgeCounts.totalReady})` : `一键全领 (${badgeCounts.totalReady})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Widescreen Workspace Body */}
          <div className="flex-1 min-h-0 pt-1.5 overflow-hidden">
            {activeTab === 'DAILY_MISSIONS' ? (
              /* =====================================================================
               * DAILY MISSIONS: Widescreen 2-Zone Landscape Split
               * Left (~28.5% width): Abyssal Supply Chest Pedestal
               * Right (~71.5% width): 3 Side-by-Side Armored Bounty Pillars
               * Note: `BOUNTY_PLATE_URL` has an ~8% metallic outer bezel on all 4 sides,
               * so each card uses `px-[8.5%] py-[7.5%]` to keep 100% of text, refresh buttons,
               * progress bars, rewards, and action buttons inside the dark inner recess!
               * ===================================================================== */
              <div className="w-full h-full flex flex-col sm:flex-row gap-2 overflow-y-auto sm:overflow-hidden">
                {/* Left Column: Daily Full-Clear Supply Chest Pedestal (Identical vertical padding, reward bar height & button height as the 3 bounty cards) */}
                <div
                  data-testid="daily-bonus-chest-card"
                  onClick={() => setDetailTarget({ kind: 'SUPPLY_CHEST' })}
                  className="w-full sm:w-[27.5%] shrink-0 h-auto sm:h-full flex flex-col justify-between px-4 sm:px-5 py-3.5 sm:py-4 relative overflow-hidden cursor-pointer group"
                  style={{
                    backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                  }}
                >
                  {/* Ambient radial glow behind the 3D chest */}
                  <div
                    className={`pointer-events-none absolute inset-[8%] transition-opacity duration-500 ${
                      allDailyCompleted && !dailyState.bonusChestClaimed
                        ? 'opacity-95'
                        : 'opacity-45'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle at 50% 42%, rgba(45, 212, 191, 0.24) 0%, rgba(245, 158, 11, 0.14) 38%, transparent 72%)',
                    }}
                  />

                  {/* Top Pedestal Header (Fixed h-5 aligned with Bounty Card top bar) */}
                  <div className="relative z-20 w-full min-w-0 h-5 flex items-center justify-between gap-1 shrink-0">
                    <span className="px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-black tracking-wide uppercase text-[#f7d788] whitespace-nowrap shrink-0">
                      {isEn ? 'BONUS' : '全清奖'}
                    </span>
                    <span className="shrink-0 px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-mono font-black text-[#6ae6ff]">
                      {completedDailyCount}/{dailyState.slots.length}
                    </span>
                  </div>

                  {/* Center 3D Nano Banana Supply Chest Illustration + Title + Objective + Progress Gauge */}
                  <div className="relative z-10 w-full min-w-0 flex flex-col items-center text-center my-auto py-0.5">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center mb-0.5 transition-transform duration-300 group-hover:scale-105 shrink-0">
                      <img
                        src={SUPPLY_CHEST_URL}
                        alt={isEn ? 'Abyssal Supply Chest' : '深海全清补给箱'}
                        className={`w-full h-full object-contain ${
                          allDailyCompleted && !dailyState.bonusChestClaimed
                            ? 'drop-shadow-[0_0_12px_rgba(255,205,75,0.65)]'
                            : dailyState.bonusChestClaimed
                            ? 'opacity-65 saturate-50'
                            : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]'
                        }`}
                        draggable={false}
                      />
                    </div>

                    <h3 className="w-full min-w-0 overflow-hidden text-[11px] sm:text-xs font-black text-[#f7d788] tracking-wide leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
                      <AutoMarqueeSpan align="center">
                        {isEn ? 'SUPPLY CHEST' : '每日补给箱'}
                      </AutoMarqueeSpan>
                    </h3>

                    <div className="w-full min-w-0 flex items-center justify-center gap-1 mt-0.5">
                      <div className="min-w-0 overflow-hidden text-[10px] sm:text-[11px] font-extrabold text-[#a7d4ed] leading-tight">
                        <AutoMarqueeSpan align="center">
                          {isEn ? 'Clear 3 bounties' : '完成 3 项悬赏解锁'}
                        </AutoMarqueeSpan>
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-black text-[#5eead4] underline decoration-[#5eead4]/60 whitespace-nowrap shrink-0">
                        {isEn ? 'Info' : '详情'}
                      </span>
                    </div>

                    {/* 3-Segment Mechanical Lock Progress Bar (Aligned with Bounty Card Progress Bar) */}
                    <div className="w-full mt-1">
                      <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono font-black mb-0.5 leading-none">
                        <span className="font-sans text-[#7fa6bf] whitespace-nowrap">
                          {isEn ? 'PROG' : '进度'}
                        </span>
                        <span
                          className={`whitespace-nowrap ${
                            allDailyCompleted ? 'text-[#5eead4]' : 'text-[#fbd371]'
                          }`}
                        >
                          {completedDailyCount}/{dailyState.slots.length} (
                          {Math.round(
                            (completedDailyCount / Math.max(1, dailyState.slots.length)) * 100
                          )}
                          %)
                        </span>
                      </div>
                      <div className="w-full h-2 grid grid-cols-3 gap-1 rounded-xs bg-[#050d16] p-[1px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.95)]">
                        {[0, 1, 2].map((idx) => {
                          const unlocked = idx < completedDailyCount;
                          return (
                            <div
                              key={idx}
                              className={`h-full rounded-xs transition-all ${
                                unlocked
                                  ? 'bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#2dd4bf] shadow-[0_0_6px_rgba(250,204,21,0.6)]'
                                  : 'bg-[#08131f]/95'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Chest Rewards + Molten-Gold CTA Button (Identical h-6 reward bar + gap-1 + h-7/sm:h-8 button as the 3 bounty cards) */}
                  <div
                    className="relative z-10 w-full min-w-0 flex flex-col gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="w-full h-6 flex items-center justify-center gap-2 py-0.5 px-1.5 rounded-xs bg-[#06111d]/90 shrink-0">
                      <span className="flex items-center gap-0.5 text-[10px] sm:text-[11px] font-mono font-black text-[#ffd873] whitespace-nowrap">
                        <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                        <span>+{genRewardCfg.bonusChest.coins.toLocaleString()}</span>
                      </span>
                      <span className="w-[1px] h-2.5 bg-[#355166]" />
                      <span className="flex items-center gap-0.5 text-[10px] sm:text-[11px] font-mono font-black text-[#64f5dc] whitespace-nowrap">
                        <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                        <span>+{genRewardCfg.bonusChest.genes}</span>
                      </span>
                    </div>

                    {dailyState.bonusChestClaimed ? (
                      <div
                        data-testid="daily-bonus-chest-claimed"
                        className="w-full h-7 sm:h-8 flex items-center justify-center text-center text-[10px] sm:text-[11px] font-black text-[#5eead4] tracking-wider whitespace-nowrap shrink-0"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {isEn ? 'CLAIMED' : '今日已开启'}
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="daily-bonus-chest-claim-btn"
                        disabled={!allDailyCompleted}
                        onClick={onClaimDailyBonusChest}
                        className={`w-full h-7 sm:h-8 flex items-center justify-center text-[11px] sm:text-xs font-black tracking-wide transition-transform whitespace-nowrap shrink-0 ${
                          allDailyCompleted
                            ? 'text-[#241201] active:scale-95 cursor-pointer'
                            : 'text-[#6c8294] opacity-55 cursor-not-allowed grayscale'
                        }`}
                        style={{
                          backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                          filter: allDailyCompleted
                            ? 'drop-shadow(0 0 10px rgba(245, 185, 45, 0.55))'
                            : 'none',
                        }}
                      >
                        <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                          {allDailyCompleted
                            ? isEn
                              ? 'OPEN CHEST'
                              : '开启补给箱'
                            : isEn
                            ? `LOCKED (${completedDailyCount}/3)`
                            : `未解锁 (${completedDailyCount}/3)`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Column: 3 Side-by-Side Widescreen Bounty Pillars (Strictly Bounded Columns) */}
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2 h-auto sm:h-full min-h-0">
                  {dailyState.slots.map((slot: DailyMissionSlotState) => {
                    const tmpl = getMissionTemplateById(slot.templateId);
                    if (!tmpl) return null;
                    const isCompleted = slot.progress >= slot.target;
                    const canClaim = isCompleted && !slot.claimed;
                    const pct = Math.min(
                      100,
                      Math.round((slot.progress / Math.max(1, slot.target)) * 100)
                    );
                    const title = isEn ? tmpl.nameEn : tmpl.nameZh;
                    const conciseDesc = formatConciseMissionObjective(
                      tmpl.metric,
                      slot.target,
                      isEn
                    );
                    const emblemUrl = getMissionEmblemUrl(tmpl.metric);

                    const diffMeta =
                      slot.slotTier === 3
                        ? {
                            label: isEn ? 'ABYSS' : '深渊级',
                            textCls: 'text-[#ff9ea8]',
                            barCls: 'from-[#f43f5e] via-[#f59e0b] to-[#fde047]',
                          }
                        : slot.slotTier === 2
                        ? {
                            label: isEn ? 'ELITE' : '精英级',
                            textCls: 'text-[#ffd479]',
                            barCls: 'from-[#d97706] via-[#fbbf24] to-[#fef08a]',
                          }
                        : {
                            label: isEn ? 'NORMAL' : '常规级',
                            textCls: 'text-[#7ce0ff]',
                            barCls: 'from-[#0284c7] via-[#2dd4bf] to-[#99f6e4]',
                          };

                    return (
                      <div
                        key={slot.slotIndex}
                        data-testid={`daily-mission-card-${slot.slotIndex}`}
                        onClick={() =>
                          setDetailTarget({ kind: 'DAILY_MISSION', slotIndex: slot.slotIndex })
                        }
                        className="relative min-w-0 flex flex-col justify-between px-4 sm:px-5 py-3.5 sm:py-4 h-full overflow-hidden cursor-pointer group"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {/* Top Bar: Difficulty Crest + Free/Ad Reroll Action (Fixed h-5 aligned with Supply Chest top bar) */}
                        <div
                          className="relative z-10 w-full min-w-0 h-5 flex items-center justify-between gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span
                            className={`px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-black tracking-wide uppercase whitespace-nowrap shrink-0 ${diffMeta.textCls}`}
                          >
                            {diffMeta.label}
                          </span>

                          {!slot.claimed && !isCompleted ? (
                            <div className="shrink-0">
                              {freeRefreshesLeft > 0 ? (
                                <button
                                  type="button"
                                  data-testid={`daily-mission-refresh-btn-${slot.slotIndex}`}
                                  onClick={() => onRefreshDailyMission(slot.slotIndex, false)}
                                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-[#0b2238]/95 text-[9px] sm:text-[10px] font-black text-[#bce6ff] hover:text-white active:scale-95 transition cursor-pointer whitespace-nowrap"
                                >
                                  <MetallicRefreshSvg size={10} />
                                  <span>{isEn ? 'Free' : '免费换'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-testid={`daily-mission-ad-refresh-btn-${slot.slotIndex}`}
                                  disabled={adRefreshesLeft <= 0 || adRefreshCooldownSec > 0}
                                  onClick={() => onRefreshDailyMission(slot.slotIndex, true)}
                                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-[#0b2238]/95 disabled:opacity-40 text-[9px] sm:text-[10px] font-black text-[#ffd873] hover:text-white active:scale-95 transition cursor-pointer whitespace-nowrap"
                                >
                                  <MetallicRefreshSvg size={10} />
                                  <span>
                                    {adRefreshCooldownSec > 0
                                      ? `${adRefreshCooldownSec}s`
                                      : `${isEn ? 'Swap' : '换'}(${adRefreshesLeft})`}
                                  </span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDetailTarget({
                                  kind: 'DAILY_MISSION',
                                  slotIndex: slot.slotIndex,
                                })
                              }
                              className="px-1.5 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-black text-[#9ec5dc] hover:text-[#ffd873] transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isEn ? 'Info' : '详情'}
                            </button>
                          )}
                        </div>

                        {/* Middle Hero Section: 3D Medallion + Title + Concise Objective + Progress Gauge */}
                        <div className="relative z-10 w-full min-w-0 flex flex-col items-center text-center my-auto py-0.5">
                          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center mb-0.5 transition-transform duration-300 group-hover:scale-105 shrink-0">
                            <img
                              src={emblemUrl}
                              alt={title}
                              className="w-full h-full object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
                              draggable={false}
                            />
                          </div>

                          {/* Full Title (AutoMarqueeSpan: Zero Ellipsis, Smooth Ping-Pong Scroll if Overflowing) */}
                          <h3 className="w-full min-w-0 overflow-hidden text-[11px] sm:text-xs font-black text-[#eaf8ff] tracking-wide leading-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
                            <AutoMarqueeSpan align="center">
                              {title}
                            </AutoMarqueeSpan>
                          </h3>

                          {/* Ultra-Concise Objective + Info Link */}
                          <div className="w-full min-w-0 flex items-center justify-center gap-1 mt-0.5">
                            <div className="min-w-0 overflow-hidden text-[10px] sm:text-[11px] font-extrabold text-[#a7d4ed] leading-tight">
                              <AutoMarqueeSpan align="center">
                                {conciseDesc}
                              </AutoMarqueeSpan>
                            </div>
                            <span className="text-[9px] sm:text-[10px] font-black text-[#5eead4] underline decoration-[#5eead4]/60 whitespace-nowrap shrink-0">
                              {isEn ? 'Info' : '详情'}
                            </span>
                          </div>

                          {/* Recessed Mechanical Progress Gauge */}
                          <div className="w-full mt-1">
                            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono font-black mb-0.5 leading-none">
                              <span className="font-sans text-[#7fa6bf] whitespace-nowrap">
                                {isEn ? 'PROG' : '进度'}
                              </span>
                              <span
                                className={`whitespace-nowrap ${
                                  isCompleted ? 'text-[#5eead4]' : 'text-[#fbd371]'
                                }`}
                              >
                                {Math.min(slot.progress, slot.target).toLocaleString()}/
                                {slot.target.toLocaleString()} ({pct}%)
                              </span>
                            </div>
                            <div className="relative w-full h-2 rounded-xs bg-[#050d16] overflow-hidden p-[1px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.95)]">
                              <div
                                className={`h-full rounded-xs bg-gradient-to-r transition-all duration-300 ${diffMeta.barCls}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Bottom Bar: Reward Readout + Claim Action (Identical h-6 reward bar + gap-1 + h-7/sm:h-8 button) */}
                        <div
                          className="relative z-10 w-full min-w-0 flex flex-col gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="w-full h-6 flex items-center justify-center gap-2 py-0.5 px-1.5 rounded-xs bg-[#06111d]/90 shrink-0">
                            {slot.rewardCoins > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] sm:text-[11px] font-mono font-black text-[#ffd873] whitespace-nowrap">
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                                <span>+{slot.rewardCoins.toLocaleString()}</span>
                              </span>
                            )}
                            {slot.rewardCoins > 0 && slot.rewardGenes > 0 && (
                              <span className="w-[1px] h-2.5 bg-[#355166]" />
                            )}
                            {slot.rewardGenes > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] sm:text-[11px] font-mono font-black text-[#64f5dc] whitespace-nowrap">
                                <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                                <span>+{slot.rewardGenes}</span>
                              </span>
                            )}
                          </div>

                          {slot.claimed ? (
                            <div
                              data-testid={`daily-mission-claimed-${slot.slotIndex}`}
                              className="w-full h-7 sm:h-8 flex items-center justify-center text-center text-[10px] sm:text-[11px] font-black text-[#5eead4] tracking-wider whitespace-nowrap shrink-0"
                              style={{
                                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              {isEn ? 'CLAIMED' : '悬赏已结清'}
                            </div>
                          ) : canClaim ? (
                            <button
                              type="button"
                              data-testid={`daily-mission-claim-btn-${slot.slotIndex}`}
                              onClick={() => onClaimDailyMission(slot.slotIndex)}
                              className="w-full h-7 sm:h-8 flex items-center justify-center text-[11px] sm:text-xs font-black text-[#241201] tracking-wider active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
                              style={{
                                backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                                filter: 'drop-shadow(0 0 8px rgba(245, 185, 45, 0.55))',
                              }}
                            >
                              <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                                {isEn ? 'CLAIM' : '领取悬赏'}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDetailTarget({
                                  kind: 'DAILY_MISSION',
                                  slotIndex: slot.slotIndex,
                                })
                              }
                              className="w-full h-7 sm:h-8 flex items-center justify-center text-center text-[10px] sm:text-[11px] font-extrabold text-[#93b5cc] hover:text-[#ffd873] tracking-wide cursor-pointer whitespace-nowrap shrink-0"
                              style={{
                                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              {isEn ? 'BRIEFING' : '战术简报'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* =====================================================================
               * ACHIEVEMENTS: Left Vertical Category Rail + Right Widescreen Multi-Column Grid
               * ===================================================================== */
              <div className="w-full h-full flex flex-col sm:flex-row gap-2 overflow-hidden">
                {/* Left Vertical Category Command Rail */}
                <div className="w-full sm:w-[21%] shrink-0 flex sm:flex-col justify-between gap-1.5 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
                  <div className="flex sm:flex-col gap-1.5 w-full">
                    {categories.map((cat) => {
                      const active = categoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          data-testid={`ach-filter-${cat.id}`}
                          onClick={() => setCategoryFilter(cat.id)}
                          className={`relative shrink-0 sm:shrink min-w-0 flex items-center gap-2 px-3 py-1.5 sm:py-2 w-auto sm:w-full overflow-hidden transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                            active
                              ? 'text-[#231202] font-black'
                              : 'text-[#a8c5d8] hover:text-white font-extrabold opacity-85 hover:opacity-100'
                          }`}
                          style={{
                            backgroundImage: `url('${
                              active ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                            }')`,
                            backgroundSize: '100% 100%',
                            backgroundRepeat: 'no-repeat',
                            filter: active
                              ? 'drop-shadow(0 2px 8px rgba(245, 180, 40, 0.35))'
                              : 'none',
                          }}
                        >
                          <img
                            src={cat.emblemUrl}
                            alt=""
                            className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0"
                            draggable={false}
                          />
                          <div
                            className={`min-w-0 flex-1 overflow-hidden text-[11px] sm:text-xs tracking-wide ${
                              active
                                ? 'drop-shadow-[0_1px_0_rgba(255,235,170,0.7)]'
                                : 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                            }`}
                          >
                            <AutoMarqueeSpan align="start">
                              {isEn ? cat.en : cat.zh}
                            </AutoMarqueeSpan>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Bottom Mastery Summary Plaque */}
                  <div
                    className="hidden sm:flex flex-col justify-between px-[10%] py-[9%] relative overflow-hidden"
                    style={{
                      backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                      backgroundSize: '100% 100%',
                      backgroundRepeat: 'no-repeat',
                    }}
                  >
                    <div className="w-full min-w-0 flex items-center justify-between gap-1 text-[10px] font-black text-[#f5d37e]">
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <AutoMarqueeSpan align="start">
                          {isEn ? 'MASTERY' : '殿堂总星级'}
                        </AutoMarqueeSpan>
                      </div>
                      <span className="shrink-0 flex items-center gap-1 whitespace-nowrap">
                        <MetallicStarEmblem state="claimed" size={11} />
                        <span>
                          {totalClaimedTiers}/{totalPossibleTiers}
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-xs bg-[#050d16] overflow-hidden mt-1.5 p-[1px]">
                      <div
                        className="h-full bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#2dd4bf] transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((totalClaimedTiers / Math.max(1, totalPossibleTiers)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Right Widescreen Multi-Column Achievement Grid */}
                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 overflow-y-auto pr-0.5 content-start">
                  {filteredAchievements.map((ach) => {
                    const claimedTier = achievementsMap[ach.id]?.claimedTier ?? 0;
                    const isMaxed = claimedTier >= ach.tiers.length;
                    const activeTierDef = isMaxed
                      ? ach.tiers[ach.tiers.length - 1]
                      : ach.tiers[claimedTier];
                    const metricValue = getAchievementMetricValue(ach.metric, normalizedMeta);
                    const canClaim = !isMaxed && metricValue >= activeTierDef.target;
                    const pct = Math.min(
                      100,
                      Math.round((metricValue / Math.max(1, activeTierDef.target)) * 100)
                    );
                    const title = isEn ? ach.nameEn : ach.nameZh;
                    const conciseDesc = formatConciseAchievementObjective(
                      ach.metric,
                      activeTierDef.target,
                      isEn
                    );
                    const emblemUrl = getAchievementEmblemUrl(ach.metric);

                    return (
                      <div
                        key={ach.id}
                        data-testid={`achievement-card-${ach.id}`}
                        onClick={() =>
                          setDetailTarget({ kind: 'ACHIEVEMENT', achievementId: ach.id })
                        }
                        className="relative min-w-0 flex flex-col justify-between px-[9.5%] py-[8.5%] min-h-[152px] overflow-hidden cursor-pointer group"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {/* Top Row: 3D Nano Banana Emblem + Full Title (Zero Ellipsis) + 5-Star Sockets */}
                        <div className="relative z-10 w-full min-w-0 flex items-start gap-2">
                          <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                            <img
                              src={emblemUrl}
                              alt={title}
                              className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]"
                              draggable={false}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="w-full min-w-0 flex items-center justify-between gap-1.5">
                              <h4 className="min-w-0 flex-1 overflow-hidden text-[11px] sm:text-xs font-black text-[#eaf8ff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-tight">
                                <AutoMarqueeSpan align="start">
                                  {title}
                                </AutoMarqueeSpan>
                              </h4>
                              <span className="shrink-0 text-[9px] sm:text-[10px] font-mono font-black text-[#67e8f9] whitespace-nowrap">
                                {claimedTier}/{ach.tiers.length}
                              </span>
                            </div>
                            {/* 5-Tier Metallic Star Sockets */}
                            <div className="flex items-center gap-0.5 mt-1">
                              {ach.tiers.map((t) => (
                                <MetallicStarEmblem
                                  key={t.tier}
                                  size={12}
                                  state={
                                    t.tier <= claimedTier
                                      ? 'claimed'
                                      : t.tier === claimedTier + 1 && canClaim
                                      ? 'ready'
                                      : 'locked'
                                  }
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Middle Ultra-Concise Objective + Progress Gauge */}
                        <div className="relative z-10 w-full min-w-0 my-1">
                          <div className="w-full min-w-0 flex items-center justify-between gap-1">
                            <div className="min-w-0 flex-1 overflow-hidden text-[10px] sm:text-[11px] font-extrabold text-[#a7d4ed]">
                              <AutoMarqueeSpan align="start">
                                {conciseDesc}
                              </AutoMarqueeSpan>
                            </div>
                            <span className="text-[9px] sm:text-[10px] font-black text-[#5eead4] underline decoration-[#5eead4]/60 whitespace-nowrap shrink-0">
                              {isEn ? 'Info' : '详情'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[9px] font-mono font-black text-[#7da3bc] mt-0.5 mb-0.5 leading-none">
                            <span className="whitespace-nowrap">
                              {Math.min(metricValue, activeTierDef.target).toLocaleString()}/
                              {activeTierDef.target.toLocaleString()}
                            </span>
                            <span className={canClaim || isMaxed ? 'text-[#5eead4]' : 'text-[#fbd371]'}>
                              {pct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-xs bg-[#050d16] overflow-hidden p-[1px]">
                            <div
                              className={`h-full rounded-xs transition-all duration-300 ${
                                isMaxed
                                  ? 'bg-gradient-to-r from-[#10b981] to-[#5eead4]'
                                  : canClaim
                                  ? 'bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#fef08a]'
                                  : 'bg-gradient-to-r from-[#0284c7] to-[#38bdf8]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Bottom Row: Reward Readout + Claim Action (Strictly inside inner frame) */}
                        <div
                          className="relative z-10 w-full min-w-0 flex items-center justify-between gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-xs bg-[#06111d]/90 shrink-0">
                            {activeTierDef.coinReward > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] font-mono font-black text-[#ffd873] whitespace-nowrap">
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={11} />
                                <span>+{activeTierDef.coinReward.toLocaleString()}</span>
                              </span>
                            )}
                            {activeTierDef.geneReward > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] font-mono font-black text-[#64f5dc] whitespace-nowrap">
                                <UiAtlasIcon iconKey="UI_ICON_GENE" size={11} />
                                <span>+{activeTierDef.geneReward}</span>
                              </span>
                            )}
                          </div>

                          {isMaxed ? (
                            <span
                              data-testid={`achievement-maxed-${ach.id}`}
                              className="px-2 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-black text-[#5eead4] whitespace-nowrap shrink-0"
                            >
                              {isEn ? 'MAXED' : '满星'}
                            </span>
                          ) : canClaim ? (
                            <button
                              type="button"
                              data-testid={`achievement-claim-btn-${ach.id}`}
                              onClick={() => onClaimAchievement(ach.id)}
                              className="px-2.5 py-1 text-[10px] font-black text-[#241201] tracking-wide active:scale-95 transition-transform cursor-pointer whitespace-nowrap shrink-0"
                              style={{
                                backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                                filter: 'drop-shadow(0 0 6px rgba(245, 185, 45, 0.55))',
                              }}
                            >
                              <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                                {isEn ? `Claim T${claimedTier + 1}` : `领取 ${claimedTier + 1}阶`}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDetailTarget({ kind: 'ACHIEVEMENT', achievementId: ach.id })
                              }
                              className="px-2 py-0.5 rounded-xs bg-[#071524]/90 text-[9px] sm:text-[10px] font-bold text-[#93b5cc] hover:text-[#ffd873] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isEn ? `Tier ${claimedTier + 1}` : `第 ${claimedTier + 1} 阶`}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* =========================================================================
         * SECONDARY LEVEL: Click-to-Open Tactical Detail Popup
         * Framed by bespoke Nano Banana `missions_ui_detail_popup_frame.webp`
         * Interior screen sits strictly inside [left: 11%, right: 11%, top: 20%, bottom: 13%]
         * with Fixed Header + Scrollable Body + Fixed Footer so buttons are NEVER pushed into the border!
         * ========================================================================= */}
        {detailTarget && (
          <div
            data-testid="retention-detail-popup"
            className="absolute inset-0 z-50 flex items-center justify-center bg-[#01050a]/82 backdrop-blur-sm p-2 sm:p-3"
            onClick={() => setDetailTarget(null)}
          >
            <div
              className="relative w-[min(95vw,780px)] h-[min(90dvh,475px)] min-h-[320px] flex flex-col overflow-hidden"
              style={{
                backgroundImage: `url('${DETAIL_POPUP_FRAME_URL}')`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                filter: 'drop-shadow(0 20px 44px rgba(0, 0, 0, 0.96))',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top-Right Quick Close Button Pinned on the Detail Popup Frame */}
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="absolute top-[3.4%] right-[4.6%] z-30 flex items-center justify-center gap-1 px-2.5 py-1 text-[11px] font-black text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer"
                style={{
                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                  filter: 'drop-shadow(0 3px 8px rgba(0, 0, 0, 0.85))',
                }}
                aria-label={isEn ? 'Close' : '关闭'}
              >
                <MetallicCloseSvg size={11} />
                <span>{isEn ? 'CLOSE' : '关闭'}</span>
              </button>

              {/* Recessed Sci-Fi Interior of the Tactical Detail Frame (Flush inside top/bottom neon borders: top ~9.2%, bottom ~4.5%, sides ~5.2%) */}
              <div className="relative z-10 flex-1 flex flex-col justify-between min-h-0 mx-[5.2%] sm:mx-[5.5%] mt-[9.2%] sm:mt-[9.5%] mb-[4.4%] sm:mb-[4.6%] overflow-hidden">
                {detailTarget.kind === 'SUPPLY_CHEST' && (
                  <>
                    {/* Zone 1: Fixed Header */}
                    <div className="shrink-0 flex items-center gap-3.5">
                      <div
                        className="w-16 h-16 sm:w-18 sm:h-18 shrink-0 p-1.5 flex items-center justify-center"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <img
                          src={SUPPLY_CHEST_URL}
                          alt=""
                          className="w-full h-full object-contain"
                          draggable={false}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="w-full min-w-0 flex items-center justify-between gap-2">
                          <h3 className="min-w-0 flex-1 overflow-hidden text-sm sm:text-base font-black text-[#ffd873] tracking-wide">
                            <AutoMarqueeSpan align="start">
                              {isEn ? 'Abyssal Full-Clear Supply Chest' : '深海每日全清重装补给箱'}
                            </AutoMarqueeSpan>
                          </h3>
                          <span className="shrink-0 text-xs font-black text-[#6ae6ff] whitespace-nowrap">
                            G{currentGeneration} ({completedDailyCount}/3)
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#b5d4e8] font-bold mt-1 leading-snug">
                          {isEn
                            ? 'Complete all 3 Daily Bounties before the daily reset to unlock this heavy supply chest. Rewards scale automatically with your highest unlocked Shark Generation (G1-G6).'
                            : '在每日重置前完成全部 3 项每日悬赏任务即可开启重装补给箱。箱内金币与基因产量随当前已解锁的最高鲨鱼世代（G1~G6）大幅倍增。'}
                        </p>
                      </div>
                    </div>

                    {/* Zone 2: Scrollable Middle Content (G1-G6 Table) */}
                    <div className="flex-1 min-h-0 overflow-y-auto my-2 flex items-center">
                      <div className="w-full grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {RETENTION_CONFIG.dailyMissions.rewardsByGeneration.map((g) => {
                          const isCurrent = g.generation === currentGeneration;
                          return (
                            <div
                              key={g.generation}
                              className={`flex flex-col items-center justify-center p-2 ${
                                isCurrent ? 'scale-[1.03]' : 'opacity-80'
                              }`}
                              style={{
                                backgroundImage: `url('${
                                  isCurrent ? CLAIM_BTN_PLATE_URL : BOUNTY_PLATE_URL
                                }')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              <span
                                className={`text-[10px] font-black ${
                                  isCurrent ? 'text-[#241201]' : 'text-[#f5d37e]'
                                }`}
                              >
                                G{g.generation}
                              </span>
                              <span
                                className={`text-[10px] font-black mt-0.5 ${
                                  isCurrent ? 'text-[#241201]' : 'text-[#ffd873]'
                                }`}
                              >
                                +{g.bonusChest.coins}
                              </span>
                              <span
                                className={`text-[10px] font-black ${
                                  isCurrent ? 'text-[#241201]' : 'text-[#64f5dc]'
                                }`}
                              >
                                +{g.bonusChest.genes} DNA
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Zone 3: Fixed Bottom Action Row (Flush to bottom border) */}
                    <div className="shrink-0 flex items-center justify-end gap-2.5">
                      {!dailyState.bonusChestClaimed && allDailyCompleted && (
                        <button
                          type="button"
                          onClick={() => {
                            onClaimDailyBonusChest();
                            setDetailTarget(null);
                          }}
                          className="px-5 py-1.5 text-xs sm:text-sm font-black text-[#241201] tracking-wider active:scale-95 transition cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                            backgroundSize: '100% 100%',
                            backgroundRepeat: 'no-repeat',
                          }}
                        >
                          {isEn ? 'OPEN CHEST NOW' : '立即开启补给箱'}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="retention-detail-close-btn"
                        onClick={() => setDetailTarget(null)}
                        className="px-5 py-1.5 text-xs sm:text-sm font-black text-[#e2f1fa] hover:text-[#ffd873] active:scale-95 transition cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {isEn ? 'CLOSE' : '关闭简报'}
                      </button>
                    </div>
                  </>
                )}

                {detailMissionSlot && detailMissionTemplate && (
                  <>
                    {/* Zone 1: Fixed Header */}
                    <div className="shrink-0 flex items-center gap-3.5">
                      <div
                        className="w-16 h-16 sm:w-18 sm:h-18 shrink-0 p-2 flex items-center justify-center"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <img
                          src={getMissionEmblemUrl(detailMissionTemplate.metric)}
                          alt=""
                          className="w-full h-full object-contain"
                          draggable={false}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="w-full min-w-0 flex items-center justify-between gap-2">
                          <h3 className="min-w-0 flex-1 overflow-hidden text-sm sm:text-base font-black text-[#ffd873] tracking-wide">
                            <AutoMarqueeSpan align="start">
                              {isEn ? detailMissionTemplate.nameEn : detailMissionTemplate.nameZh}
                            </AutoMarqueeSpan>
                          </h3>
                          <span className="shrink-0 text-xs font-black text-[#6ae6ff] whitespace-nowrap">
                            {detailMissionTemplate.mode === 'HIGH_WATERMARK'
                              ? isEn
                                ? 'Single-Run Record'
                                : '单局最高纪录'
                              : isEn
                              ? 'Cumulative Across Runs'
                              : '跨局累计进度'}
                          </span>
                        </div>

                        <p className="text-xs sm:text-[13px] text-[#e4f2fa] font-extrabold mt-0.5">
                          {(isEn
                            ? detailMissionTemplate.descEn
                            : detailMissionTemplate.descZh
                          ).replace('{target}', detailMissionSlot.target.toLocaleString())}
                        </p>
                      </div>
                    </div>

                    {/* Zone 2: Scrollable Tactical Guide & Progress Plaque */}
                    <div className="flex-1 min-h-0 overflow-y-auto my-2 flex flex-col justify-between gap-2">
                      <p className="text-[11px] sm:text-xs text-[#9ec2d8] font-semibold leading-relaxed">
                        {getTacticalHintForMission(detailMissionTemplate.metric, isEn)}
                      </p>

                      <div
                        className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <div className="flex-1">
                          <div className="flex items-center justify-between text-xs font-black text-[#fbd371] mb-1">
                            <span>{isEn ? 'Bounty Progress' : '当前悬赏完成度'}</span>
                            <span>
                              {Math.min(
                                detailMissionSlot.progress,
                                detailMissionSlot.target
                              ).toLocaleString()}{' '}
                              / {detailMissionSlot.target.toLocaleString()}
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-xs bg-[#050d16] overflow-hidden p-[1px]">
                            <div
                              className="h-full bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#2dd4bf]"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (detailMissionSlot.progress /
                                      Math.max(1, detailMissionSlot.target)) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="flex items-center gap-1 text-xs sm:text-sm font-black text-[#ffd873]">
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={16} />
                            <span>+{detailMissionSlot.rewardCoins.toLocaleString()}</span>
                          </span>
                          <span className="flex items-center gap-1 text-xs sm:text-sm font-black text-[#64f5dc]">
                            <UiAtlasIcon iconKey="UI_ICON_GENE" size={16} />
                            <span>+{detailMissionSlot.rewardGenes}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Zone 3: Fixed Bottom Action Row (Flush to bottom border) */}
                    <div className="shrink-0 flex items-center justify-end gap-2.5">
                      {!detailMissionSlot.claimed &&
                        detailMissionSlot.progress >= detailMissionSlot.target && (
                          <button
                            type="button"
                            onClick={() => {
                              onClaimDailyMission(detailMissionSlot.slotIndex);
                              setDetailTarget(null);
                            }}
                            className="px-5 py-1.5 text-xs sm:text-sm font-black text-[#241201] tracking-wider active:scale-95 transition cursor-pointer whitespace-nowrap"
                            style={{
                              backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                              backgroundSize: '100% 100%',
                              backgroundRepeat: 'no-repeat',
                            }}
                          >
                            {isEn ? 'CLAIM BOUNTY' : '立即领取悬赏'}
                          </button>
                        )}
                      <button
                        type="button"
                        data-testid="retention-detail-close-btn"
                        onClick={() => setDetailTarget(null)}
                        className="px-5 py-1.5 text-xs sm:text-sm font-black text-[#e2f1fa] hover:text-[#ffd873] active:scale-95 transition cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        {isEn ? 'CLOSE' : '关闭简报'}
                      </button>
                    </div>
                  </>
                )}

                {detailAchievement &&
                  (() => {
                    const claimedTier = achievementsMap[detailAchievement.id]?.claimedTier ?? 0;
                    const isMaxed = claimedTier >= detailAchievement.tiers.length;
                    const activeTierDef = isMaxed
                      ? detailAchievement.tiers[detailAchievement.tiers.length - 1]
                      : detailAchievement.tiers[claimedTier];
                    const metricValue = getAchievementMetricValue(
                      detailAchievement.metric,
                      normalizedMeta
                    );
                    const canClaim = !isMaxed && metricValue >= activeTierDef.target;
                    const fullDesc = (
                      isEn ? detailAchievement.descEn : detailAchievement.descZh
                    )
                      .replace('{current}', metricValue.toLocaleString())
                      .replace('{target}', activeTierDef.target.toLocaleString());

                    return (
                      <>
                        {/* Zone 1: Fixed Header */}
                        <div className="shrink-0 flex items-center gap-3.5">
                          <div
                            className="w-15 h-15 sm:w-16 sm:h-16 shrink-0 p-1.5 flex items-center justify-center"
                            style={{
                              backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                              backgroundSize: '100% 100%',
                              backgroundRepeat: 'no-repeat',
                            }}
                          >
                            <img
                              src={getAchievementEmblemUrl(detailAchievement.metric)}
                              alt=""
                              className="w-full h-full object-contain"
                              draggable={false}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="w-full min-w-0 flex items-center justify-between gap-2">
                              <h3 className="min-w-0 flex-1 overflow-hidden text-sm sm:text-base font-black text-[#ffd873] tracking-wide">
                                <AutoMarqueeSpan align="start">
                                  {isEn ? detailAchievement.nameEn : detailAchievement.nameZh}
                                </AutoMarqueeSpan>
                              </h3>
                              <span className="shrink-0 text-xs font-black text-[#6ae6ff] whitespace-nowrap">
                                {isEn
                                  ? `Mastery ${claimedTier}/5`
                                  : `已达成 ${claimedTier}/5 阶`}
                              </span>
                            </div>
                            <p className="text-[11px] sm:text-xs text-[#d6eaf7] font-bold mt-0.5 leading-snug">
                              {fullDesc}
                            </p>
                          </div>
                        </div>

                        {/* Zone 2: Scrollable 5-Tier Milestone Road */}
                        <div className="flex-1 min-h-0 overflow-y-auto my-1.5 flex items-center">
                          <div className="w-full grid grid-cols-5 gap-1.5">
                            {detailAchievement.tiers.map((t) => {
                              const tierClaimed = t.tier <= claimedTier;
                              const tierCurrent = t.tier === claimedTier + 1;
                              return (
                                <div
                                  key={t.tier}
                                  className={`min-w-0 overflow-hidden flex flex-col items-center justify-between px-2.5 py-2 text-center ${
                                    tierCurrent
                                      ? 'scale-[1.03]'
                                      : tierClaimed
                                      ? 'opacity-90'
                                      : 'opacity-65'
                                  }`}
                                  style={{
                                    backgroundImage: `url('${
                                      tierCurrent && canClaim
                                        ? CLAIM_BTN_PLATE_URL
                                        : BOUNTY_PLATE_URL
                                    }')`,
                                    backgroundSize: '100% 100%',
                                    backgroundRepeat: 'no-repeat',
                                  }}
                                >
                                  <div
                                    className={`w-full min-w-0 overflow-hidden text-[10px] font-black ${
                                      tierCurrent && canClaim ? 'text-[#241201]' : 'text-[#f5d37e]'
                                    }`}
                                  >
                                    <AutoMarqueeSpan align="center">
                                      {isEn ? t.titleEn : t.titleZh}
                                    </AutoMarqueeSpan>
                                  </div>
                                  <span
                                    className={`text-[11px] font-black my-0.5 whitespace-nowrap ${
                                      tierCurrent && canClaim
                                        ? 'text-[#241201]'
                                        : tierClaimed
                                        ? 'text-[#5eead4]'
                                        : 'text-white'
                                    }`}
                                  >
                                    {t.target.toLocaleString()}
                                  </span>
                                  <div
                                    className={`text-[9px] font-black leading-tight whitespace-nowrap ${
                                      tierCurrent && canClaim ? 'text-[#241201]' : 'text-[#ffd873]'
                                    }`}
                                  >
                                    <div>+{t.coinReward}</div>
                                    <div
                                      className={
                                        tierCurrent && canClaim
                                          ? 'text-[#241201]'
                                          : 'text-[#64f5dc]'
                                      }
                                    >
                                      +{t.geneReward} DNA
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Zone 3: Fixed Bottom Action Bar (Flush to bottom border) */}
                        <div className="shrink-0 flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-[#9ec2d8] whitespace-nowrap">
                            {isEn ? 'Current Career Record:' : '当前生涯累计纪录：'}{' '}
                            <strong className="text-[#ffd873]">
                              {metricValue.toLocaleString()}
                            </strong>
                          </span>

                          <div className="flex items-center gap-2">
                            {canClaim && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClaimAchievement(detailAchievement.id);
                                }}
                                className="px-4 sm:px-5 py-1.5 text-xs sm:text-sm font-black text-[#241201] tracking-wider active:scale-95 transition cursor-pointer whitespace-nowrap"
                                style={{
                                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                  backgroundSize: '100% 100%',
                                  backgroundRepeat: 'no-repeat',
                                }}
                              >
                                {isEn
                                  ? `CLAIM TIER ${claimedTier + 1}`
                                  : `领取第 ${claimedTier + 1} 阶奖励`}
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid="retention-detail-close-btn"
                              onClick={() => setDetailTarget(null)}
                              className="px-4 sm:px-5 py-1.5 text-xs sm:text-sm font-black text-[#e2f1fa] hover:text-[#ffd873] active:scale-95 transition cursor-pointer whitespace-nowrap"
                              style={{
                                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              {isEn ? 'CLOSE' : '关闭简报'}
                            </button>
                          </div>
                        </div>
                      </>
                    );
                  })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default MissionsAndAchievementsModal;
