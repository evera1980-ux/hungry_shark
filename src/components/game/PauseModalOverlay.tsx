import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BgmThemeMeta } from '../../game/audio';
import { Lang } from '../../game/i18n';
import { SharkFormConfig } from '../../game/sharkEvolutionConfig';
import { GameState, HudStateSnapshot } from '../../game/sim/types';
import { SharkFormCanvasPreview } from '../SharkFormCanvasPreview';
import {
  UiSettingButton,
  UiSettingModalFrame,
  UiSettingSharkCard,
} from '../UiAtlasIcon';

export interface PauseModalOverlayProps {
  lang: Lang;
  t: (key: string, params?: Record<string, string | number>) => string;
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  setShowAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMissionsModal: React.Dispatch<React.SetStateAction<boolean>>;
  isMuted: boolean;
  activeBgmMeta: BgmThemeMeta;
  replayTutorialOnboarding: () => void;
  hudState: HudStateSnapshot;
  startNewRun: (withMaxMechaTrial?: boolean) => void;
  toggleLanguage: () => void;
  toggleMute: (e: React.MouseEvent<HTMLButtonElement>) => void;
  activeHudSharkForm: SharkFormConfig;
}

export const PauseModalOverlay: React.FC<PauseModalOverlayProps> = ({
  lang,
  t,
  gameState,
  setGameState,
  setShowAtlasModal,
  setShowMissionsModal,
  isMuted,
  activeBgmMeta,
  replayTutorialOnboarding,
  hudState,
  startNewRun,
  toggleLanguage,
  toggleMute,
  activeHudSharkForm,
}) => {
  const bgmName = t(`bgm_name_${activeBgmMeta.id}`);
  return (
    <AnimatePresence>
      {gameState === 'paused' && (
        <motion.div
          key="pause-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label={t('btn_pause')}
          className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/80 pointer-events-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-[630px] flex items-center justify-center"
          >
            <UiSettingModalFrame
              dataTestId="pause-setting-modal"
              title={t('pause_modal_title')}
            >
              {/* Subtitle: Unlocked Shark Forms + Active Adaptive BGM Theme */}
              <p className="h-[6.5%] shrink-0 flex items-center justify-center gap-2 text-[2.25cqw] font-display font-bold text-slate-200/95 tracking-wide text-center leading-none">
                <span>
                  {t('pause_unlocked_forms', {
                    unlocked: hudState.unlockedFormsCount,
                  })}
                </span>
                <span className="text-cyan-300/90">
                  {isMuted
                    ? t('pause_bgm_muted')
                    : t('pause_bgm_playing', { name: bgmName })}
                </span>
              </p>

              {/* Row 1: Shortened Shark Summary Card + Right Evolve Button */}
              <UiSettingSharkCard
                dataTestId="pause-avatar-data-bar"
                onClick={() => setShowAtlasModal(true)}
                avatarContent={
                  <SharkFormCanvasPreview
                    sharkId={activeHudSharkForm.id}
                    width={84}
                    height={48}
                    className="w-full h-full object-contain"
                  />
                }
                sharkName={t(`shark_name_${activeHudSharkForm.id}`)}
                subtitle={t('pause_shark_subtitle', {
                  lv: hudState.activeUpgradeLevel,
                  bite: hudState.biteTier,
                })}
                actionButton={
                  <UiSettingButton
                    settingKey="SETTING_BTN_EVOLVE"
                    dataTestId="pause-atlas-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAtlasModal(true);
                    }}
                    className="w-full h-full"
                    labelClassName="text-[2.25cqw]"
                  >
                    {t('pause_btn_evolve')}
                  </UiSettingButton>
                }
              />

              {/* Row 2: Wide Green Resume Hunting Button */}
              <UiSettingButton
                settingKey="SETTING_BTN_RESUME"
                dataTestId="pause-resume-btn"
                onClick={() => setGameState('playing')}
                className="w-full h-[17.5%] shrink-0"
                labelClassName="text-[3.35cqw]"
              >
                {t('btn_resume')}
              </UiSettingButton>

              {/* Row 3: 2-Column Language Toggle + Audio Toggle */}
              <div className="grid grid-cols-2 gap-[2.2cqw] w-full h-[13.8%] shrink-0">
                <UiSettingButton
                  settingKey="SETTING_BTN_LANG"
                  dataTestId="pause-lang-toggle-btn"
                  onClick={toggleLanguage}
                  className="w-full h-full"
                  labelClassName="text-[2.25cqw]"
                >
                  {lang === 'zh' ? '语言: 中文 / EN' : 'Language: EN / 中文'}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_SOUND"
                  onClick={toggleMute}
                  className="w-full h-full"
                  labelClassName="text-[2.3cqw]"
                >
                  {t(isMuted ? 'pause_btn_sound_off' : 'pause_btn_sound_on')}
                </UiSettingButton>
              </div>

              {/* Row 4: 2-Column Missions/Achievements + Replay Onboarding Tutorial */}
              <div className="grid grid-cols-2 gap-[2.2cqw] w-full h-[13.8%] shrink-0">
                <UiSettingButton
                  settingKey="SETTING_BTN_TUTORIAL"
                  dataTestId="pause-missions-btn"
                  onClick={() => setShowMissionsModal(true)}
                  className="w-full h-full"
                  labelClassName="text-[2.25cqw]"
                >
                  {hudState.unclaimedRetentionCount > 0
                    ? t('pause_btn_missions_ready', {
                        count: hudState.unclaimedRetentionCount,
                      })
                    : t('pause_btn_missions')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_TUTORIAL"
                  onClick={replayTutorialOnboarding}
                  className="w-full h-full"
                  labelClassName="text-[2.2cqw]"
                >
                  {t('pause_btn_replay_tutorial')}
                </UiSettingButton>
              </div>

              {/* Row 5: 2-Column Restart Run + Return to Main Menu */}
              <div className="grid grid-cols-2 gap-[2.2cqw] w-full h-[13.2%] shrink-0">
                <UiSettingButton
                  settingKey="SETTING_BTN_RESTART"
                  onClick={() => startNewRun(false)}
                  className="w-full h-full"
                  labelClassName="text-[2.25cqw]"
                >
                  {t('pause_btn_restart')}
                </UiSettingButton>

                <UiSettingButton
                  settingKey="SETTING_BTN_MAIN_MENU"
                  onClick={() => setGameState('title')}
                  className="w-full h-full"
                  labelClassName="text-[2.25cqw]"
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
