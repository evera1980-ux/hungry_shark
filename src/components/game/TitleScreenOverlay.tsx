import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BgmThemeMeta } from '../../game/audio';
import { Lang } from '../../game/i18n';
import { SharkFormConfig } from '../../game/sharkEvolutionConfig';
import { GameState } from '../../game/sim/types';
import { UiBannerButton } from '../UiAtlasIcon';

export interface TitleScreenOverlayProps {
  lang: Lang;
  t: (key: string, params?: Record<string, string | number>) => string;
  gameState: GameState;
  unlockedTotalCount: number;
  unclaimedRetentionCount: number;
  trialTargetForm: SharkFormConfig;
  isMuted: boolean;
  activeBgmMeta: BgmThemeMeta;
  onToggleMute: () => void;
  setShowAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMissionsModal: React.Dispatch<React.SetStateAction<boolean>>;
  startNewRun: (withTrialShark?: boolean) => void;
  handleTrialSharkAd: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({
  t,
  gameState,
  unlockedTotalCount,
  unclaimedRetentionCount,
  trialTargetForm,
  isMuted,
  activeBgmMeta,
  onToggleMute,
  setShowAtlasModal,
  setShowMissionsModal,
  startNewRun,
  handleTrialSharkAd,
}) => {
  const bgmName = t(`bgm_name_${activeBgmMeta.id}`);
  return (
    <AnimatePresence>
      {gameState === 'title' && (
        <motion.section
          key="title-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          aria-label={t('game_title')}
          className="fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5 md:p-4 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(2, 132, 199, 0.12) 0%, rgba(2, 6, 23, 0.78) 100%)',
          }}
        >
          {/* Top-Right Floating BGM & Audio Quick Toggle Pill */}
          <div className="fixed top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-30 pointer-events-auto">
            <button
              type="button"
              data-testid="title-bgm-toggle-btn"
              onClick={onToggleMute}
              title={t(
                isMuted
                  ? 'title_bgm_tooltip_muted'
                  : 'title_bgm_tooltip_playing',
                { name: bgmName, bpm: activeBgmMeta.bpm }
              )}
              className={`game-btn-spring flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border backdrop-blur-md shadow-[0_4px_14px_rgba(2,6,23,0.75)] cursor-pointer transition-all ${
                isMuted
                  ? 'bg-slate-950/80 border-slate-700/70 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-950/80 border-cyan-400/50 text-cyan-200 hover:border-cyan-300'
              }`}
            >
              <span className="text-xs sm:text-sm leading-none">
                {isMuted ? '🔇' : '🎵'}
              </span>
              <span className="font-display font-bold text-[10px] sm:text-[11px] leading-none whitespace-nowrap">
                {isMuted ? t('title_bgm_muted_short') : bgmName}
              </span>
            </button>
          </div>

          {/* Top Section: Maximized Wide Horizontal Title Banner (3.57:1 aspect ratio, 100% unobstructed top zone) */}
          <div className="w-full flex flex-col items-center pt-0.5 sm:pt-1">
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -14 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="landscape-title-wrap w-full max-w-6xl mx-auto flex flex-col items-center text-center pointer-events-auto"
            >
              <h1 className="flex items-center justify-center">
                <img
                  src="/assets/aistudio/title3_cae0290c.webp"
                  alt={t('game_title')}
                  draggable={false}
                  style={{
                    width: 'min(760px, 74vw, calc(36dvh * 3.566))',
                  }}
                  className="h-auto object-contain object-top select-none drop-shadow-[0_10px_26px_rgba(0,0,0,0.9)]"
                />
                <span className="sr-only">{t('game_title')}</span>
              </h1>
            </motion.div>
          </div>

          {/* Bottom Section: 4 Primary Action Buttons (Moved further downward so center shark stage is 100% unobstructed) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="mb-6 sm:mb-8 md:mb-10 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 md:gap-3 w-full pointer-events-auto"
          >
            <UiBannerButton
              variant="green"
              dataStart={true}
              dataTestId="start-game-btn"
              onClick={() => startNewRun(false)}
              className="w-[146px] sm:w-[138px] md:w-[154px]"
              labelClassName="text-[10px] sm:text-[10.5px] md:text-[11.5px]"
            >
              {t('btn_start')}
            </UiBannerButton>

            <UiBannerButton
              variant="blue"
              dataTestId="open-atlas-btn"
              onClick={() => setShowAtlasModal(true)}
              className="w-[146px] sm:w-[136px] md:w-[152px]"
              labelClassName="text-[10px] sm:text-[10.5px] md:text-[11.5px]"
            >
              {t('title_btn_evolution', { unlocked: unlockedTotalCount })}
            </UiBannerButton>

            <div className="relative inline-flex">
              <UiBannerButton
                variant="blue"
                dataTestId="open-missions-btn"
                onClick={() => setShowMissionsModal(true)}
                className="w-[146px] sm:w-[136px] md:w-[152px]"
                labelClassName="text-[10px] sm:text-[10.5px] md:text-[11.5px]"
              >
                {t('title_btn_missions')}
              </UiBannerButton>
              {unclaimedRetentionCount > 0 && (
                <span
                  data-testid="title-missions-badge"
                  className="absolute -top-1.5 -right-1.5 z-30 min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 border-2 border-slate-950 text-slate-950 font-mono-num font-black text-[11px] flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.9)] animate-bounce pointer-events-none"
                >
                  {unclaimedRetentionCount}
                </span>
              )}
            </div>

            <UiBannerButton
              variant="gold"
              dataTestId="trial-mecha-btn"
              onClick={handleTrialSharkAd}
              className="w-[146px] sm:w-[138px] md:w-[156px]"
              labelClassName="text-[9.5px] sm:text-[10px] md:text-[11px]"
              badgeText={t('title_trial_badge')}
            >
              {t(`shark_name_${trialTargetForm.id}`)}
            </UiBannerButton>
          </motion.div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
