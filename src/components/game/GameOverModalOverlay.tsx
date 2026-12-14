import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lang } from '../../game/i18n';
import { formatMetricNumber } from '../../game/rules';
import {
  getPermanentProgressEligibility,
  getSharkFormById,
  SharkFormConfig,
  SharkMetaSaveData,
} from '../../game/sharkEvolutionConfig';
import {
  GameState,
  HudStateSnapshot,
  RunSummarySnapshot,
} from '../../game/sim/types';
import { SharkFormCanvasPreview } from '../SharkFormCanvasPreview';
import {
  UiAtlasIcon,
  UiSettingButton,
  UiSettingModalFrame,
  UiSettingSharkCard,
} from '../UiAtlasIcon';

export interface GameOverModalOverlayProps {
  lang: Lang;
  t: (key: string, params?: Record<string, string | number>) => string;
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  metaSave: SharkMetaSaveData;
  setShowAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMissionsModal: React.Dispatch<React.SetStateAction<boolean>>;
  reviveOffered: boolean;
  setReviveOffered: React.Dispatch<React.SetStateAction<boolean>>;
  settlementDoubled: boolean;
  runSnapshot: RunSummarySnapshot;
  hudState: HudStateSnapshot;
  startNewRun: (withTrialShark?: boolean) => void;
  handleReviveWithFrenzyAd: () => void;
  handleDoubleSettlementAd: () => void;
  handleTrialSharkAd: () => void;
  trialTargetForm: SharkFormConfig;
  activeHudSharkForm: SharkFormConfig;
  onOpenShop?: (initialTab?: 'GENE_BUNDLES' | 'DIAMOND_RECHARGE') => void;
}

export const GameOverModalOverlay: React.FC<GameOverModalOverlayProps> = ({
  t,
  gameState,
  setGameState,
  metaSave,
  setShowAtlasModal,
  setShowMissionsModal,
  reviveOffered,
  settlementDoubled,
  runSnapshot,
  hudState,
  startNewRun,
  handleReviveWithFrenzyAd,
  handleDoubleSettlementAd,
  handleTrialSharkAd,
  trialTargetForm,
  activeHudSharkForm,
  onOpenShop,
}) => {
  // 480ms misclick guard on death so an active finger drag/tap never accidentally triggers an ad button on the frame of death
  const [inputReady, setInputReady] = useState<boolean>(false);

  useEffect(() => {
    if (gameState !== 'gameover') {
      setInputReady(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setInputReady(true);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [gameState]);

  const permElig = getPermanentProgressEligibility({
    trialActive: hudState.trialActive,
  });
  const canDouble =
    permElig.allowDoubleSettlementAd &&
    !settlementDoubled &&
    (runSnapshot.coinsEarned > 0 || runSnapshot.genesEarned > 0);
  const canRevive = reviveOffered && !settlementDoubled;
  const activeSnapShark =
    getSharkFormById(runSnapshot.activeSharkId) ?? activeHudSharkForm;

  return (
    <AnimatePresence>
      {gameState === 'gameover' && (
        <motion.div
          key="gameover-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          role="dialog"
          aria-modal="true"
          aria-label={t('settlement_title')}
          className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/85 pointer-events-auto"
        >
          <motion.div
            key="gameover-modal-container"
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`w-full max-w-[630px] flex items-center justify-center ${
              inputReady ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <UiSettingModalFrame
              dataTestId="gameover-settlement-modal"
              variant="settlement"
              headerIconKey="UI_ICON_SCORE_TROPHY"
              title={t('settlement_modal_title')}
            >
              {/* Row 0: Permanent Account Banked Currencies Strip + One-Tap Gene Shop Jump */}
              <div className="h-[5.8%] shrink-0 flex items-center justify-center gap-[1.2cqw] text-[2.0cqw] font-sans font-bold text-slate-200/95 tracking-wide leading-none">
                <span>
                  {t(
                    hudState.trialActive
                      ? 'settlement_trial_banked_hint'
                      : 'settlement_standard_banked_hint'
                  )}
                </span>
                <span className="text-amber-300 font-mono-num font-extrabold inline-flex items-center gap-[0.45cqw]">
                  <UiAtlasIcon
                    iconKey="UI_ICON_COIN"
                    size={14}
                    className="!w-[2.5cqw] !h-[2.5cqw]"
                  />
                  {formatMetricNumber(metaSave.bankedCoins)}
                </span>
                <span className="text-emerald-300 font-mono-num font-extrabold inline-flex items-center gap-[0.45cqw]">
                  <UiAtlasIcon
                    iconKey="UI_ICON_GENE"
                    size={14}
                    className="!w-[2.5cqw] !h-[2.5cqw]"
                  />
                  {formatMetricNumber(metaSave.bankedGenes)}
                </span>
                <span className="text-cyan-300 font-mono-num font-extrabold inline-flex items-center gap-[0.35cqw]">
                  <span>💎</span>
                  {formatMetricNumber(metaSave.bankedDiamonds ?? 0)}
                </span>
                {onOpenShop && (
                  <button
                    type="button"
                    data-testid="settlement-open-shop-btn"
                    onClick={() => onOpenShop('GENE_BUNDLES')}
                    className="px-[1.1cqw] py-[0.35cqw] rounded bg-cyan-500/25 border border-cyan-400/60 text-cyan-200 hover:bg-cyan-500/40 font-black text-[1.7cqw] cursor-pointer transition"
                  >
                    + {t('hud_btn_shop_short')}
                  </button>
                )}
              </div>

              {/* Row 1: Returning Shark Summary Card + Direct Evolve Button */}
              <UiSettingSharkCard
                dataTestId="settlement-shark-card"
                className="h-[21.0%]"
                onClick={() => setShowAtlasModal(true)}
                avatarContent={
                  <SharkFormCanvasPreview
                    sharkId={runSnapshot.activeSharkId}
                    width={84}
                    height={48}
                    className="w-full h-full object-contain"
                  />
                }
                sharkName={
                  <span className="inline-flex items-center gap-[0.8cqw]">
                    <span>{t(`shark_name_${activeSnapShark.id}`)}</span>
                    {runSnapshot.masteryCrownTier > 0 && (
                      <span className="text-[2.6cqw] leading-none">
                        {runSnapshot.masteryCrownTier === 3
                          ? '👑'
                          : runSnapshot.masteryCrownTier === 2
                          ? '🥈'
                          : '🥉'}
                      </span>
                    )}
                  </span>
                }
                subtitle={t('settlement_shark_subtitle', {
                  lv: hudState.activeUpgradeLevel,
                  bite: hudState.biteTier,
                  eaten: formatMetricNumber(runSnapshot.preyEaten),
                })}
                actionButton={
                  <UiSettingButton
                    settingKey="SETTING_BTN_EVOLVE"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAtlasModal(true);
                    }}
                    className="w-full h-full"
                    labelClassName="text-[2.2cqw]"
                  >
                    {t('pause_btn_evolve')}
                  </UiSettingButton>
                }
              />

              {/* Row 2: 4-Column Sci-Fi Metallic Telemetry Grid */}
              <div className="grid grid-cols-4 grid-rows-[minmax(0,1fr)] gap-[1.5cqw] w-full h-[21.0%] shrink-0 text-center overflow-hidden">
                {/* Col 1: Final Score */}
                <div className="rounded-[1.5cqw] bg-gradient-to-b from-[#162647]/95 to-[#091224]/98 border border-amber-400/35 shadow-[inset_0_1px_10px_rgba(251,191,36,0.14)] flex flex-col items-center justify-center px-[1cqw]">
                  <div className="text-[1.75cqw] font-sans font-bold text-slate-300 flex items-center justify-center gap-[0.5cqw] leading-none">
                    <span>{t('stat_final_score')}</span>
                    {runSnapshot.isNewRecord && (
                      <span className="px-[0.6cqw] py-[0.15cqw] rounded bg-amber-400 text-slate-950 font-black text-[1.4cqw] leading-none">
                        NEW!
                      </span>
                    )}
                  </div>
                  <div className="font-display font-extrabold text-[2.95cqw] text-white font-mono-num flex items-center justify-center gap-[0.5cqw] mt-[0.4cqw] leading-none">
                    <span>{formatMetricNumber(runSnapshot.score)}</span>
                  </div>
                  <div className="text-[1.55cqw] font-mono text-amber-200/80 mt-[0.35cqw] leading-none whitespace-nowrap">
                    {t('settlement_pb_label', {
                      score: formatMetricNumber(runSnapshot.personalBestScore),
                    })}
                  </div>
                </div>

                {/* Col 2: Max Depth */}
                <div className="rounded-[1.5cqw] bg-gradient-to-b from-[#132644]/95 to-[#091224]/98 border border-sky-400/35 shadow-[inset_0_1px_10px_rgba(56,189,248,0.14)] flex flex-col items-center justify-center px-[1cqw]">
                  <div className="text-[1.75cqw] font-sans font-bold text-slate-300 leading-none">
                    {t('stat_max_depth')}
                  </div>
                  <div className="font-display font-extrabold text-[2.95cqw] text-sky-300 font-mono-num mt-[0.4cqw] leading-none">
                    {formatMetricNumber(runSnapshot.maxDepth)}m
                  </div>
                  <div className="text-[1.55cqw] font-sans text-sky-200/75 mt-[0.35cqw] leading-none whitespace-nowrap">
                    {t(
                      runSnapshot.maxDepth > 1150
                        ? 'settlement_zone_abyss'
                        : runSnapshot.maxDepth > 520
                        ? 'settlement_zone_twilight'
                        : 'settlement_zone_shallow'
                    )}
                  </div>
                </div>

                {/* Col 3: Run Harvest */}
                <div className="rounded-[1.5cqw] bg-gradient-to-b from-[#15283d]/95 to-[#091224]/98 border border-emerald-400/35 shadow-[inset_0_1px_10px_rgba(16,185,129,0.14)] flex flex-col items-center justify-center px-[1cqw]">
                  <div className="text-[1.75cqw] font-sans font-bold text-slate-300 leading-none">
                    {t('settlement_col_harvest')}
                  </div>
                  <div className="font-display font-extrabold text-[2.3cqw] text-amber-300 font-mono-num flex items-center justify-center gap-[0.8cqw] mt-[0.5cqw] leading-none whitespace-nowrap">
                    <span className="inline-flex items-center gap-[0.25cqw]">
                      +{formatMetricNumber(runSnapshot.coinsEarned)}
                      <UiAtlasIcon
                        iconKey="UI_ICON_COIN"
                        size={13}
                        className="!w-[2.2cqw] !h-[2.2cqw]"
                      />
                    </span>
                    <span className="inline-flex items-center gap-[0.25cqw] text-emerald-300">
                      +{formatMetricNumber(runSnapshot.genesEarned)}
                      <UiAtlasIcon
                        iconKey="UI_ICON_GENE"
                        size={13}
                        className="!w-[2.2cqw] !h-[2.2cqw]"
                      />
                    </span>
                  </div>
                  <div className="text-[1.55cqw] font-mono text-emerald-200/80 mt-[0.35cqw] leading-none whitespace-nowrap flex items-center justify-center gap-[0.45cqw]">
                    {runSnapshot.masteryCoinsBonus > 0 ||
                    runSnapshot.masteryGenesBonus > 0 ? (
                      <>
                        <span>👑</span>
                        <span className="text-amber-300 inline-flex items-center gap-[0.2cqw]">
                          +{formatMetricNumber(runSnapshot.masteryCoinsBonus)}
                          <UiAtlasIcon
                            iconKey="UI_ICON_COIN"
                            size={11}
                            className="!w-[1.85cqw] !h-[1.85cqw]"
                          />
                        </span>
                        <span className="text-emerald-300 inline-flex items-center gap-[0.2cqw]">
                          +{formatMetricNumber(runSnapshot.masteryGenesBonus)}
                          <UiAtlasIcon
                            iconKey="UI_ICON_GENE"
                            size={11}
                            className="!w-[1.85cqw] !h-[1.85cqw]"
                          />
                        </span>
                      </>
                    ) : (
                      t('settlement_harvest_banked')
                    )}
                  </div>
                </div>

                {/* Col 4: Evolution Progress */}
                <div className="rounded-[1.5cqw] bg-gradient-to-b from-[#1e1b44]/95 to-[#0b0f24]/98 border border-purple-400/35 shadow-[inset_0_1px_10px_rgba(192,132,252,0.16)] flex flex-col items-center justify-center px-[1cqw]">
                  <div className="text-[1.75cqw] font-sans font-bold text-slate-300 leading-none">
                    {t('settlement_col_evolution')}
                  </div>
                  <div className="font-display font-extrabold text-[2.95cqw] text-purple-300 font-mono-num mt-[0.4cqw] leading-none">
                    {runSnapshot.unlockedFormsCount} / 48
                  </div>
                  <div className="text-[1.55cqw] font-mono text-purple-200/80 mt-[0.35cqw] leading-none whitespace-nowrap">
                    {t('settlement_atlas_bonus', {
                      pct: Math.max(
                        0,
                        (runSnapshot.unlockedFormsCount - 1) * 2
                      ),
                    })}
                  </div>
                </div>
              </div>

              {/* Row 3: Primary Play Again (No Ad) + Optional Ad Revive in Place */}
              <div className="grid grid-cols-2 grid-rows-[minmax(0,1fr)] gap-[2.2cqw] w-full h-[15.8%] shrink-0 overflow-hidden">
                <UiSettingButton
                  settingKey="SETTING_BTN_RESTART"
                  dataStart={true}
                  dataTestId="settlement-restart-btn"
                  onClick={() => startNewRun(false)}
                  className="w-full h-full"
                  labelClassName="text-[2.15cqw]"
                >
                  {t('btn_restart')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_TUTORIAL"
                  customIconKey="UI_ICON_VIDEO_AD"
                  dataTestId="gameover-revive-ad-btn"
                  disabled={!canRevive}
                  onClick={handleReviveWithFrenzyAd}
                  className="w-full h-full"
                  labelClassName="text-[2.15cqw]"
                >
                  {!reviveOffered
                    ? t('settlement_revive_used')
                    : settlementDoubled
                    ? t('settlement_revive_blocked_by_2x')
                    : t('settlement_revive_btn')}
                </UiSettingButton>
              </div>

              {/* Row 4: Optional 2X Harvest Ad + Optional Trial Shark Ad */}
              <div className="grid grid-cols-2 grid-rows-[minmax(0,1fr)] gap-[2.2cqw] w-full h-[12.6%] shrink-0 overflow-hidden">
                <UiSettingButton
                  settingKey="SETTING_BTN_LANG"
                  customIconKey="UI_ICON_VIDEO_AD"
                  dataTestId="settlement-double-btn"
                  disabled={!canDouble}
                  onClick={handleDoubleSettlementAd}
                  className="w-full h-full"
                  labelClassName="text-[2.1cqw]"
                >
                  {!permElig.allowDoubleSettlementAd
                    ? t('settlement_double_blocked_trial')
                    : settlementDoubled
                    ? t('settlement_double_claimed')
                    : t('settlement_double_btn')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_TUTORIAL"
                  customIconKey="UI_ICON_VIDEO_AD"
                  dataTestId="settlement-trial-mecha-btn"
                  onClick={handleTrialSharkAd}
                  className="w-full h-full"
                  labelClassName="text-[2.05cqw]"
                >
                  {t('settlement_trial_btn', {
                    name: t(`shark_name_${trialTargetForm.id}`),
                  })}
                </UiSettingButton>
              </div>

              {/* Row 5: 3-Column Evolution / Missions & Achievements / Return to Main Menu */}
              <div className="grid grid-cols-3 grid-rows-[minmax(0,1fr)] gap-[1.5cqw] w-full h-[12.6%] shrink-0 overflow-hidden">
                <UiSettingButton
                  settingKey="SETTING_BTN_LANG"
                  customIconKey="UI_ICON_GENE"
                  dataTestId="settlement-evolve-btn"
                  onClick={() => setShowAtlasModal(true)}
                  className="w-full h-full"
                  labelClassName="text-[2.05cqw]"
                >
                  {t('settlement_evolve_btn')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_TUTORIAL"
                  dataTestId="settlement-missions-btn"
                  onClick={() => setShowMissionsModal(true)}
                  className="w-full h-full"
                  labelClassName="text-[2.05cqw]"
                >
                  {hudState.unclaimedRetentionCount > 0
                    ? t('pause_btn_missions_ready', {
                        count: hudState.unclaimedRetentionCount,
                      })
                    : t('pause_btn_missions')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_MAIN_MENU"
                  dataTestId="settlement-main-menu-btn"
                  onClick={() => setGameState('title')}
                  className="w-full h-full"
                  labelClassName="text-[2.05cqw]"
                >
                  {t('pause_btn_main_menu')}
                </UiSettingButton>
              </div>
            </UiSettingModalFrame>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
