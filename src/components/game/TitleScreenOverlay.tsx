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
  unlockedPreyCount: number;
  totalPreyCount: number;
  unclaimedRetentionCount: number;
  trialTargetForm: SharkFormConfig;
  isMuted: boolean;
  activeBgmMeta: BgmThemeMeta;
  onToggleMute: () => void;
  setShowAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowPreyAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMissionsModal: React.Dispatch<React.SetStateAction<boolean>>;
  startNewRun: (withTrialShark?: boolean) => void;
  handleTrialSharkAd: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({
  t,
  gameState,
  unlockedTotalCount,
  unlockedPreyCount,
  totalPreyCount,
  unclaimedRetentionCount,
  trialTargetForm,
  isMuted,
  activeBgmMeta,
  onToggleMute,
  setShowAtlasModal,
  setShowPreyAtlasModal,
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
          <div className="w-full flex flex-col items-center pt-8 min-[540px]:pt-1 sm:pt-1">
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
                    width: 'min(760px, 72vw, calc(34dvh * 3.566))',
                  }}
                  className="h-auto object-contain object-top select-none drop-shadow-[0_10px_26px_rgba(0,0,0,0.9)]"
                />
                <span className="sr-only">{t('game_title')}</span>
              </h1>
            </motion.div>
          </div>

          {/* Bottom Section: 2 Primary Action Buttons (Start & Free Trial) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="mb-3 sm:mb-6 md:mb-10 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 md:gap-5 w-full pointer-events-auto"
          >
            <UiBannerButton
              variant="green"
              dataStart={true}
              dataTestId="start-game-btn"
              onClick={() => startNewRun(false)}
              className="w-[154px] sm:w-[162px] md:w-[176px]"
              labelClassName="text-[12.5px] sm:text-[13.5px] md:text-[14.5px] tracking-wide"
            >
              {t('btn_start')}
            </UiBannerButton>

            <UiBannerButton
              variant="gold"
              dataTestId="trial-mecha-btn"
              onClick={handleTrialSharkAd}
              className="w-[154px] sm:w-[162px] md:w-[176px]"
              labelClassName="text-[10px] sm:text-[10.5px] md:text-[11.5px]"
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
