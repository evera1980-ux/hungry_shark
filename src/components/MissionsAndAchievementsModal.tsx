import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lang } from '../game/i18n';
import { SharkMetaSaveData } from '../game/sharkEvolutionConfig';
import {
  AchievementCategory,
  DailyMissionSlotState,
  ensureRetentionStateInitialized,
  getAchievementMetricValue,
  getDailyRewardsForGeneration,
  getMissionTemplateById,
  getUnclaimedRetentionBadgeCount,
  RETENTION_CONFIG,
} from '../game/retentionSystem';
import { UiAtlasIcon } from './UiAtlasIcon';

export interface MissionsAndAchievementsModalProps {
  lang: Lang;
  metaSave: SharkMetaSaveData;
  liveRunCoins: number;
  liveRunGenes: number;
  onClaimDailyMission: (slotIndex: number) => void;
  onClaimDailyBonusChest: () => void;
  onRefreshDailyMission: (slotIndex: number, useRewardedAd: boolean) => void;
  onClaimAchievement: (achievementId: string) => void;
  onClaimAll: () => void;
  onClose: () => void;
}

type ModalTab = 'DAILY_MISSIONS' | 'ACHIEVEMENTS';
type CategoryFilter = 'ALL' | AchievementCategory;

const GENERATION_LABELS: Record<number, { zh: string; en: string }> = {
  1: { zh: 'G1 · 珊瑚幼体阶', en: 'G1 · Reef Juvenile' },
  2: { zh: 'G2 · 浅海猎手阶', en: 'G2 · Coastal Hunter' },
  3: { zh: 'G3 · 远洋掠食阶', en: 'G3 · Pelagic Predator' },
  4: { zh: 'G4 · 暮光霸主阶', en: 'G4 · Twilight Apex' },
  5: { zh: 'G5 · 深渊巨兽阶', en: 'G5 · Abyssal Leviathan' },
  6: { zh: 'G6 · 古神泰坦阶', en: 'G6 · Hadal Titan' },
};

export const MissionsAndAchievementsModal: React.FC<
  MissionsAndAchievementsModalProps
> = ({
  lang,
  metaSave,
  liveRunCoins,
  liveRunGenes,
  onClaimDailyMission,
  onClaimDailyBonusChest,
  onRefreshDailyMission,
  onClaimAchievement,
  onClaimAll,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('DAILY_MISSIONS');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [claimBanner, setClaimBanner] = useState<{
    coins: number;
    genes: number;
    label: string;
  } | null>(null);

  const syncedSave = useMemo(
    () => ensureRetentionStateInitialized(metaSave),
    [metaSave]
  );

  const badgeCounts = useMemo(
    () => getUnclaimedRetentionBadgeCount(syncedSave),
    [syncedSave]
  );

  const dmState = syncedSave.dailyMissions!;
  const achState = syncedSave.achievements!;
  const genRewards = useMemo(
    () => getDailyRewardsForGeneration(dmState.generationSnapshot),
    [dmState.generationSnapshot]
  );
  const genLabel =
    GENERATION_LABELS[dmState.generationSnapshot] ?? GENERATION_LABELS[1];

  const completedSlotsCount = useMemo(
    () => dmState.slots.filter((s) => s.progress >= s.target).length,
    [dmState.slots]
  );

  const canClaimBonusChest =
    completedSlotsCount >= dmState.slots.length &&
    dmState.slots.length > 0 &&
    !dmState.bonusChestClaimed;

  const freeRefreshesLeft = Math.max(
    0,
    RETENTION_CONFIG.dailyMissions.freeRefreshesPerDay -
      dmState.freeRefreshesUsed
  );
  const adRefreshesLeft = Math.max(
    0,
    RETENTION_CONFIG.dailyMissions.adRefreshesPerDay - dmState.adRefreshesUsed
  );

  const filteredAchievements = useMemo(() => {
    const list = RETENTION_CONFIG.achievements;
    const subset =
      categoryFilter === 'ALL'
        ? list
        : list.filter((a) => a.category === categoryFilter);

    // Sort ready-to-claim first, then in-progress, then maxed-out
    return [...subset].sort((a, b) => {
      const valA = getAchievementMetricValue(a.metric, syncedSave);
      const claimedA = achState[a.id]?.claimedTier ?? 0;
      const nextA = a.tiers[claimedA];
      const readyA = nextA && valA >= nextA.target ? 1 : 0;
      const maxedA = !nextA ? 1 : 0;

      const valB = getAchievementMetricValue(b.metric, syncedSave);
      const claimedB = achState[b.id]?.claimedTier ?? 0;
      const nextB = b.tiers[claimedB];
      const readyB = nextB && valB >= nextB.target ? 1 : 0;
      const maxedB = !nextB ? 1 : 0;

      if (readyA !== readyB) return readyB - readyA;
      if (maxedA !== maxedB) return maxedA - maxedB;
      return 0;
    });
  }, [categoryFilter, syncedSave, achState]);

  const totalAchievementsSummary = useMemo(() => {
    let totalClaimedTiers = 0;
    const totalPossibleTiers = RETENTION_CONFIG.achievements.reduce(
      (acc, item) => acc + item.tiers.length,
      0
    );
    for (const item of RETENTION_CONFIG.achievements) {
      totalClaimedTiers += Math.min(
        item.tiers.length,
        achState[item.id]?.claimedTier ?? 0
      );
    }
    return { totalClaimedTiers, totalPossibleTiers };
  }, [achState]);

  const triggerClaimFeedback = (coins: number, genes: number, label: string) => {
    setClaimBanner({ coins, genes, label });
    window.setTimeout(() => {
      setClaimBanner((prev) => (prev?.label === label ? null : prev));
    }, 2200);
  };

  const renderMissionCard = (slot: DailyMissionSlotState) => {
    const template = getMissionTemplateById(slot.templateId);
    if (!template) return null;

    const isCompleted = slot.progress >= slot.target;
    const isReadyToClaim = isCompleted && !slot.claimed;
    const pct = Math.min(
      100,
      Math.round((slot.progress / Math.max(1, slot.target)) * 100)
    );

    const slotBadgeLabel =
      slot.slotIndex === 0
        ? lang === 'zh'
          ? '日常 I · 轻松'
          : 'Slot I · Easy'
        : slot.slotIndex === 1
        ? lang === 'zh'
          ? '日常 II · 进阶'
          : 'Slot II · Medium'
        : lang === 'zh'
        ? '日常 III · 挑战'
        : 'Slot III · Hard';

    const descText = (
      lang === 'zh' ? template.descZh : template.descEn
    ).replace('{target}', String(slot.target));

    return (
      <div
        key={`dm-slot-${slot.slotIndex}`}
        data-testid={`daily-mission-card-${slot.slotIndex}`}
        className={`relative rounded-2xl p-3 sm:p-4 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isReadyToClaim
            ? 'bg-gradient-to-r from-amber-950/70 via-slate-900/90 to-amber-950/50 border-amber-400/75 shadow-[0_0_22px_rgba(251,191,36,0.25)]'
            : slot.claimed
            ? 'bg-slate-950/55 border-emerald-500/30 opacity-75'
            : 'bg-slate-900/75 border-cyan-500/30 hover:border-cyan-400/50'
        }`}
      >
        {/* Left Info Column */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 border ${
              isReadyToClaim
                ? 'bg-amber-500/20 border-amber-300/70 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                : slot.claimed
                ? 'bg-emerald-500/15 border-emerald-400/40'
                : 'bg-cyan-950/80 border-cyan-500/35'
            }`}
          >
            <UiAtlasIcon iconKey={template.iconKey as any} size={24} />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-md font-display font-black text-[10px] leading-none ${
                  slot.slotIndex === 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : slot.slotIndex === 1
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                    : 'bg-purple-500/25 text-purple-200 border border-purple-400/35'
                }`}
              >
                {slotBadgeLabel}
              </span>
              <span className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                {lang === 'zh' ? template.nameZh : template.nameEn}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 font-display mt-0.5 leading-snug">
              {descText}
            </p>

            {/* Progress Bar */}
            <div className="mt-2 flex items-center gap-2.5">
              <div className="relative h-2.5 flex-1 bg-slate-950/90 rounded-full overflow-hidden border border-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    slot.claimed
                      ? 'bg-emerald-500'
                      : isReadyToClaim
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                      : 'bg-gradient-to-r from-cyan-500 to-sky-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-mono-num font-extrabold text-xs text-cyan-200 shrink-0">
                {slot.progress} / {slot.target}
              </span>
            </div>
          </div>
        </div>

        {/* Right Reward & Action Column */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-white/10">
          {/* Reward Pills */}
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-1 rounded-lg bg-slate-950/90 border border-amber-400/35 flex items-center gap-1 font-mono-num font-black text-xs text-amber-300">
              <UiAtlasIcon iconKey="UI_ICON_COIN" size={13} />
              +{slot.rewardCoins}
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-950/90 border border-emerald-400/35 flex items-center gap-1 font-mono-num font-black text-xs text-emerald-300">
              <UiAtlasIcon iconKey="UI_ICON_GENE" size={13} />
              +{slot.rewardGenes}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            {slot.claimed ? (
              <span
                data-testid={`daily-mission-claimed-${slot.slotIndex}`}
                className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/40 text-emerald-300 font-display font-extrabold text-xs flex items-center gap-1"
              >
                ✓ {lang === 'zh' ? '已领取' : 'Claimed'}
              </span>
            ) : isReadyToClaim ? (
              <button
                type="button"
                data-testid={`daily-mission-claim-btn-${slot.slotIndex}`}
                onClick={() => {
                  triggerClaimFeedback(
                    slot.rewardCoins,
                    slot.rewardGenes,
                    lang === 'zh' ? template.nameZh : template.nameEn
                  );
                  onClaimDailyMission(slot.slotIndex);
                }}
                className="game-btn-spring px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-display font-black text-xs sm:text-sm shadow-[0_0_16px_rgba(251,191,36,0.65)] hover:brightness-110 cursor-pointer"
              >
                {lang === 'zh' ? '领取奖励' : 'Claim'}
              </button>
            ) : (
              <>
                {freeRefreshesLeft > 0 ? (
                  <button
                    type="button"
                    data-testid={`daily-mission-refresh-btn-${slot.slotIndex}`}
                    onClick={() => onRefreshDailyMission(slot.slotIndex, false)}
                    className="game-btn-spring px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-cyan-400/40 text-cyan-200 font-display font-bold text-xs flex items-center gap-1 cursor-pointer"
                    title={
                      lang === 'zh'
                        ? `免费更换任务 (今日剩余 ${freeRefreshesLeft} 次)`
                        : `Free Refresh (${freeRefreshesLeft} left today)`
                    }
                  >
                    <span>🔄</span>
                    <span>
                      {lang === 'zh'
                        ? `免费换 (${freeRefreshesLeft})`
                        : `Free (${freeRefreshesLeft})`}
                    </span>
                  </button>
                ) : adRefreshesLeft > 0 ? (
                  <button
                    type="button"
                    data-testid={`daily-mission-ad-refresh-btn-${slot.slotIndex}`}
                    onClick={() => onRefreshDailyMission(slot.slotIndex, true)}
                    className="game-btn-spring px-2.5 py-1.5 rounded-xl bg-amber-950/80 hover:bg-amber-900/80 border border-amber-400/45 text-amber-200 font-display font-bold text-xs flex items-center gap-1 cursor-pointer"
                    title={
                      lang === 'zh'
                        ? `观看激励广告更换任务 (今日剩余 ${adRefreshesLeft} 次)`
                        : `Watch Ad to Refresh (${adRefreshesLeft} left today)`
                    }
                  >
                    <span>🎬</span>
                    <span>
                      {lang === 'zh'
                        ? `换一换 (${adRefreshesLeft})`
                        : `Refresh (${adRefreshesLeft})`}
                    </span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-slate-950/60 text-slate-400 font-display font-bold text-[11px]">
                    {lang === 'zh' ? '进行中' : 'In Progress'}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="missions-achievements-modal"
      role="dialog"
      aria-modal="true"
      aria-label={
        lang === 'zh' ? '每日任务与生涯成就' : 'Daily Missions & Achievements'
      }
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md pointer-events-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-gradient-to-b from-slate-900/95 via-slate-950/98 to-slate-950 border-2 border-cyan-500/45 shadow-[0_0_50px_rgba(6,182,212,0.28)] overflow-hidden"
      >
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4 bg-slate-950/90 border-b border-cyan-500/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center text-lg sm:text-xl shadow-[0_0_15px_rgba(34,211,238,0.25)]">
              🏆
            </div>
            <div>
              <h2 className="font-display font-black text-base sm:text-xl text-white tracking-wide flex items-center gap-2">
                <span>
                  {lang === 'zh'
                    ? '深海悬赏任务 & 生涯成就'
                    : 'ABYSSAL MISSIONS & ACHIEVEMENTS'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono-num text-[11px]">
                  {lang === 'zh' ? genLabel.zh : genLabel.en}
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 font-display">
                {lang === 'zh'
                  ? '完成每日悬赏与五阶里程碑，获取丰厚金币与基因结晶助力48阶进化'
                  : 'Complete daily bounties & 5-tier milestones to earn Coins and Genes'}
              </p>
            </div>
          </div>

          {/* Right Currency Readout + Claim All + Close */}
          <div className="flex items-center gap-2 ml-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-white/10">
              <div className="flex items-center gap-1">
                <UiAtlasIcon iconKey="UI_ICON_COIN" size={14} />
                <span
                  data-testid="missions-modal-coins"
                  className="font-mono-num font-black text-xs sm:text-sm text-amber-300"
                >
                  {liveRunCoins}
                </span>
              </div>
              <span className="text-white/20">|</span>
              <div className="flex items-center gap-1">
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={14} />
                <span
                  data-testid="missions-modal-genes"
                  className="font-mono-num font-black text-xs sm:text-sm text-emerald-300"
                >
                  {liveRunGenes}
                </span>
              </div>
            </div>

            {badgeCounts.totalReady > 0 && (
              <button
                type="button"
                data-testid="missions-claim-all-btn"
                onClick={() => {
                  triggerClaimFeedback(
                    0,
                    0,
                    lang === 'zh' ? '全部可领奖励' : 'All Ready Rewards'
                  );
                  onClaimAll();
                }}
                className="game-btn-spring px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-display font-black text-xs sm:text-sm shadow-[0_0_16px_rgba(251,191,36,0.7)] hover:brightness-110 cursor-pointer flex items-center gap-1"
              >
                <span>✨</span>
                <span>
                  {lang === 'zh'
                    ? `一键全领 (${badgeCounts.totalReady})`
                    : `Claim All (${badgeCounts.totalReady})`}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="missions-close-btn"
              onClick={onClose}
              aria-label={lang === 'zh' ? '关闭' : 'Close'}
              className="game-btn-spring w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-800/90 hover:bg-rose-500/80 border border-white/15 text-white font-display font-black text-sm flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Claim Toast Feedback Banner */}
        <AnimatePresence>
          {claimBanner && (
            <motion.div
              key="claim-banner"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-gradient-to-r from-emerald-900/90 via-teal-900/95 to-emerald-900/90 border-b border-emerald-400/50 px-4 py-1.5 text-center text-xs sm:text-sm font-display font-extrabold text-emerald-200 flex items-center justify-center gap-2"
            >
              <span>🎉</span>
              <span>
                {lang === 'zh'
                  ? `已领取【${claimBanner.label}】奖励！`
                  : `Claimed [${claimBanner.label}] reward!`}
              </span>
              {claimBanner.coins > 0 && (
                <span className="text-amber-300 font-mono-num">
                  +{claimBanner.coins}🪙
                </span>
              )}
              {claimBanner.genes > 0 && (
                <span className="text-emerald-300 font-mono-num">
                  +{claimBanner.genes}🧬
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Tab Switcher */}
        <div className="flex items-center gap-2 px-4 pt-3 sm:px-6 bg-slate-950/60">
          <button
            type="button"
            data-testid="tab-daily-missions"
            onClick={() => setActiveTab('DAILY_MISSIONS')}
            className={`game-btn-spring relative flex-1 sm:flex-initial px-4 py-2 rounded-t-2xl font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 border-t border-x transition-all cursor-pointer ${
              activeTab === 'DAILY_MISSIONS'
                ? 'bg-slate-900/95 text-cyan-200 border-cyan-400/60 shadow-[0_-4px_16px_rgba(34,211,238,0.18)]'
                : 'bg-slate-950/60 text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <span>📅</span>
            <span>{lang === 'zh' ? '每日任务 (3/3)' : 'Daily Missions'}</span>
            {badgeCounts.missionsReady > 0 && (
              <span
                data-testid="tab-daily-badge"
                className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono-num font-black text-[10px] leading-none"
              >
                {badgeCounts.missionsReady}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="tab-achievements"
            onClick={() => setActiveTab('ACHIEVEMENTS')}
            className={`game-btn-spring relative flex-1 sm:flex-initial px-4 py-2 rounded-t-2xl font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 border-t border-x transition-all cursor-pointer ${
              activeTab === 'ACHIEVEMENTS'
                ? 'bg-slate-900/95 text-amber-200 border-amber-400/60 shadow-[0_-4px_16px_rgba(251,191,36,0.18)]'
                : 'bg-slate-950/60 text-slate-400 border-transparent hover:text-slate-200'
            }`}
          >
            <span>🏅</span>
            <span>
              {lang === 'zh'
                ? `生涯成就 (${totalAchievementsSummary.totalClaimedTiers}/${totalAchievementsSummary.totalPossibleTiers})`
                : `Achievements (${totalAchievementsSummary.totalClaimedTiers}/${totalAchievementsSummary.totalPossibleTiers})`}
            </span>
            {badgeCounts.achievementsReady > 0 && (
              <span
                data-testid="tab-achievements-badge"
                className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono-num font-black text-[10px] leading-none"
              >
                {badgeCounts.achievementsReady}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-3 bg-slate-900/60">
          {activeTab === 'DAILY_MISSIONS' ? (
            <>
              {/* Top 3/3 Daily Bonus Supply Chest Card */}
              <div
                data-testid="daily-bonus-chest-card"
                className={`rounded-2xl p-3.5 sm:p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  canClaimBonusChest
                    ? 'bg-gradient-to-r from-amber-950/80 via-yellow-950/60 to-amber-950/80 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
                    : dmState.bonusChestClaimed
                    ? 'bg-slate-950/65 border-emerald-500/35 opacity-80'
                    : 'bg-gradient-to-r from-slate-950/90 via-cyan-950/40 to-slate-950/90 border-cyan-500/35'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border ${
                      canClaimBonusChest
                        ? 'bg-amber-400/25 border-amber-300 animate-bounce'
                        : 'bg-slate-900 border-cyan-400/40'
                    }`}
                  >
                    🎁
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-black text-sm sm:text-base text-white">
                        {lang === 'zh'
                          ? '每日全勤补给宝箱 (完成 3/3 日常)'
                          : 'Daily Full-Clear Supply Chest (3/3)'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 font-mono-num font-black text-xs">
                        {completedSlotsCount} / {dmState.slots.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-display mt-0.5">
                      {lang === 'zh'
                        ? `完成今日全部 3 项日常任务即可额外开启全勤宝箱（随当前已解锁最高世代 ${genLabel.zh} 自动升档）`
                        : `Complete all 3 daily missions today to unlock the bonus chest (Scaled to ${genLabel.en})`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-amber-400/40 flex items-center gap-1 font-mono-num font-black text-xs text-amber-300">
                      <UiAtlasIcon iconKey="UI_ICON_COIN" size={13} />
                      +{genRewards.bonusChest.coins}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-emerald-400/40 flex items-center gap-1 font-mono-num font-black text-xs text-emerald-300">
                      <UiAtlasIcon iconKey="UI_ICON_GENE" size={13} />
                      +{genRewards.bonusChest.genes}
                    </span>
                  </div>

                  {dmState.bonusChestClaimed ? (
                    <span
                      data-testid="daily-bonus-chest-claimed"
                      className="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/40 text-emerald-300 font-display font-extrabold text-xs"
                    >
                      ✓ {lang === 'zh' ? '今日已开启' : 'Opened'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="daily-bonus-chest-claim-btn"
                      disabled={!canClaimBonusChest}
                      onClick={() => {
                        if (!canClaimBonusChest) return;
                        triggerClaimFeedback(
                          genRewards.bonusChest.coins,
                          genRewards.bonusChest.genes,
                          lang === 'zh' ? '每日全勤宝箱' : 'Daily Bonus Chest'
                        );
                        onClaimDailyBonusChest();
                      }}
                      className={`game-btn-spring px-4 py-1.5 rounded-xl font-display font-black text-xs sm:text-sm transition-all ${
                        canClaimBonusChest
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.75)] cursor-pointer'
                          : 'bg-slate-800/70 text-slate-500 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {lang === 'zh' ? '开启宝箱' : 'Open Chest'}
                    </button>
                  )}
                </div>
              </div>

              {/* 3 Daily Mission Slot Cards */}
              <div className="space-y-2.5">
                {dmState.slots.map((slot) => renderMissionCard(slot))}
              </div>
            </>
          ) : (
            <>
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                {(
                  [
                    {
                      id: 'ALL',
                      zh: '全部成就',
                      en: 'All',
                    },
                    {
                      id: 'COLLECTION',
                      zh: '🧬 进化收集',
                      en: '🧬 Collection',
                    },
                    {
                      id: 'PREDATION',
                      zh: '🦈 顶级掠食',
                      en: '🦈 Predation',
                    },
                    {
                      id: 'COMBAT',
                      zh: '⚡ 战斗技艺',
                      en: '⚡ Combat',
                    },
                    {
                      id: 'EXPLORATION',
                      zh: '🌊 深海探索',
                      en: '🌊 Exploration',
                    },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`ach-filter-${cat.id}`}
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`game-btn-spring px-3 py-1 rounded-full font-display font-bold text-xs transition-all cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-cyan-400 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                        : 'bg-slate-950/75 text-slate-300 hover:bg-slate-800 border border-white/10'
                    }`}
                  >
                    {lang === 'zh' ? cat.zh : cat.en}
                  </button>
                ))}
              </div>

              {/* 12 5-Tier Milestone Achievement Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredAchievements.map((ach) => {
                  const currentVal = getAchievementMetricValue(
                    ach.metric,
                    syncedSave
                  );
                  const claimedTierCount = achState[ach.id]?.claimedTier ?? 0;
                  const isMaxedOut = claimedTierCount >= ach.tiers.length;
                  const activeTierSpec = isMaxedOut
                    ? ach.tiers[ach.tiers.length - 1]
                    : ach.tiers[claimedTierCount];

                  const isReadyToClaim =
                    !isMaxedOut && currentVal >= activeTierSpec.target;
                  const pct = Math.min(
                    100,
                    Math.round(
                      (currentVal / Math.max(1, activeTierSpec.target)) * 100
                    )
                  );
                  const descText = (lang === 'zh' ? ach.descZh : ach.descEn)
                    .replace('{current}', String(currentVal))
                    .replace('{target}', String(activeTierSpec.target));

                  return (
                    <div
                      key={ach.id}
                      data-testid={`achievement-card-${ach.id}`}
                      className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-2.5 transition-all ${
                        isReadyToClaim
                          ? 'bg-gradient-to-br from-amber-950/75 via-slate-900/95 to-amber-950/60 border-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.25)]'
                          : isMaxedOut
                          ? 'bg-slate-950/65 border-emerald-500/35 opacity-85'
                          : 'bg-slate-950/80 border-cyan-500/25 hover:border-cyan-400/45'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-cyan-400/35 flex items-center justify-center shrink-0">
                            <UiAtlasIcon iconKey={ach.iconKey as any} size={22} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display font-black text-sm text-white truncate">
                                {lang === 'zh' ? ach.nameZh : ach.nameEn}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-display font-bold text-amber-300">
                                {activeTierSpec.badgeIcon}{' '}
                                {lang === 'zh'
                                  ? activeTierSpec.titleZh
                                  : activeTierSpec.titleEn}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 font-display mt-0.5">
                              {descText}
                            </p>
                          </div>
                        </div>

                        {/* 5-Tier Pip Stars */}
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          title={
                            lang === 'zh'
                              ? `已达成阶段: ${claimedTierCount} / ${ach.tiers.length}`
                              : `Completed Tiers: ${claimedTierCount} / ${ach.tiers.length}`
                          }
                        >
                          {ach.tiers.map((tSpec, idx) => (
                            <span
                              key={tSpec.tier}
                              className={`w-2.5 h-2.5 rounded-full border ${
                                idx < claimedTierCount
                                  ? 'bg-amber-400 border-amber-200 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                                  : idx === claimedTierCount && isReadyToClaim
                                  ? 'bg-emerald-400 border-emerald-200 animate-ping'
                                  : 'bg-slate-800 border-slate-600'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Progress + Reward & Claim Row */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-[11px] font-mono-num text-cyan-200 mb-1">
                            <span>
                              {isMaxedOut
                                ? lang === 'zh'
                                  ? '五阶圆满达成'
                                  : 'All 5 Tiers Mastered'
                                : `${Math.min(currentVal, activeTierSpec.target)} / ${activeTierSpec.target}`}
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-white/10">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isMaxedOut
                                  ? 'bg-emerald-500'
                                  : isReadyToClaim
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                                  : 'bg-gradient-to-r from-cyan-500 to-sky-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isMaxedOut && (
                            <div className="flex items-center gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/35 font-mono-num font-black text-[11px] text-amber-300 flex items-center gap-0.5">
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={11} />
                                +{activeTierSpec.coinReward}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-emerald-400/35 font-mono-num font-black text-[11px] text-emerald-300 flex items-center gap-0.5">
                                <UiAtlasIcon iconKey="UI_ICON_GENE" size={11} />
                                +{activeTierSpec.geneReward}
                              </span>
                            </div>
                          )}

                          {isMaxedOut ? (
                            <span
                              data-testid={`achievement-maxed-${ach.id}`}
                              className="px-2.5 py-1 rounded-xl bg-emerald-950/80 border border-emerald-400/40 text-emerald-300 font-display font-extrabold text-xs"
                            >
                              👑 {lang === 'zh' ? '已圆满' : 'Mastered'}
                            </span>
                          ) : isReadyToClaim ? (
                            <button
                              type="button"
                              data-testid={`achievement-claim-btn-${ach.id}`}
                              onClick={() => {
                                triggerClaimFeedback(
                                  activeTierSpec.coinReward,
                                  activeTierSpec.geneReward,
                                  lang === 'zh' ? ach.nameZh : ach.nameEn
                                );
                                onClaimAchievement(ach.id);
                              }}
                              className="game-btn-spring px-3 py-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-display font-black text-xs shadow-[0_0_14px_rgba(251,191,36,0.75)] hover:brightness-110 cursor-pointer"
                            >
                              {lang === 'zh' ? '领取' : 'Claim'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
