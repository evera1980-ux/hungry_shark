import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BgmThemeMeta } from '../../game/audio';
import { Lang } from '../../game/i18n';
import { formatMetricNumber } from '../../game/rules';
import { SharkFormConfig } from '../../game/sharkEvolutionConfig';
import {
  BindMultiTouchFn,
  GameState,
  HudStateSnapshot,
  SharkSimState,
  TutorialStep,
} from '../../game/sim/types';
import { SharkFormCanvasPreview } from '../SharkFormCanvasPreview';
import {
  AutoMarqueeSpan,
  getLineageUiIconKey,
  UiAtlasIcon,
  UiAvatarDataBar,
} from '../UiAtlasIcon';

export interface InGameHudOverlayProps {
  lang: Lang;
  t: (key: string, params?: Record<string, string | number>) => string;
  gameState: GameState;
  gameStateRef: React.MutableRefObject<GameState>;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  setShowAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowPreyAtlasModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMissionsModal: React.Dispatch<React.SetStateAction<boolean>>;
  showDebugPanel: boolean;
  setShowDebugPanel: React.Dispatch<React.SetStateAction<boolean>>;
  isMuted: boolean;
  activeBgmMeta: BgmThemeMeta;
  onToggleMute: () => void;
  tutorialStep: TutorialStep;
  tutorialEatProgress: number;
  skipTutorialOnboarding: () => void;
  hudState: HudStateSnapshot;
  hpBarFillRef: React.RefObject<HTMLDivElement | null>;
  hpGhostFillRef: React.RefObject<HTMLDivElement | null>;
  energyBarFillRef: React.RefObject<HTMLDivElement | null>;
  xpBarFillRef: React.RefObject<HTMLDivElement | null>;
  joystickKnobRef: React.RefObject<HTMLDivElement | null>;
  joystickVisual: { active: boolean; dx: number; dy: number };
  boostVisual: boolean;
  setBoostVisual: React.Dispatch<React.SetStateAction<boolean>>;
  simRef: React.MutableRefObject<SharkSimState>;
  handleUpgradeSharkForm: (sharkId: string) => void;
  handleInRunBreakthroughOrAtlas: () => void;
  handleGoldOverdrive: () => void;
  handleGeneSurge: () => void;
  handleSupplyDropAd: () => void;
  supplyDropReward: { coins: number; genes: number };
  handleJoystickPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleJoystickPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleJoystickPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  bindMultiTouchButton: BindMultiTouchFn;
  activeHudSharkForm: SharkFormConfig;
  nextEvoTargetForm: SharkFormConfig | null;
  bankedDiamonds: number;
  unclaimedPreyGoldGeneCount: number;
  onOpenShop: (initialTab?: 'GENE_BUNDLES' | 'DIAMOND_RECHARGE') => void;
}

export const InGameHudOverlay: React.FC<InGameHudOverlayProps> = ({
  lang,
  t,
  gameState,
  gameStateRef,
  setGameState,
  setShowAtlasModal,
  setShowPreyAtlasModal,
  setShowMissionsModal,
  showDebugPanel,
  setShowDebugPanel,
  isMuted,
  activeBgmMeta,
  onToggleMute,
  tutorialStep,
  tutorialEatProgress,
  skipTutorialOnboarding,
  hudState,
  hpBarFillRef,
  hpGhostFillRef,
  energyBarFillRef,
  xpBarFillRef,
  joystickKnobRef,
  joystickVisual,
  boostVisual,
  setBoostVisual,
  simRef,
  handleUpgradeSharkForm,
  handleInRunBreakthroughOrAtlas,
  handleGoldOverdrive,
  handleGeneSurge,
  handleSupplyDropAd,
  supplyDropReward,
  handleJoystickPointerDown,
  handleJoystickPointerMove,
  handleJoystickPointerUp,
  bindMultiTouchButton,
  activeHudSharkForm,
  nextEvoTargetForm,
  bankedDiamonds,
  unclaimedPreyGoldGeneCount,
  onOpenShop,
}) => {
  return (
      <AnimatePresence>
        {gameState !== 'title' && (
          <motion.div
            key="playing-hud"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="landscape-compact-pad fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-1.5 sm:p-2.5 md:p-3.5"
          >
            {/* ==================== TOP PERIMETER RIBBON (ZERO-OVERLAP TWO-ROW RESPONSIVE HUD) ==================== */}
            <div className="flex flex-col gap-1.5 w-full">
              {/* Row 1: Top-Left Avatar & Bars (-30% size) + Top-Center Score/Telemetry Pill + Top-Right Action Medallions */}
              <div className="relative flex flex-wrap min-[540px]:flex-nowrap items-start justify-between gap-x-1.5 gap-y-1 w-full">
                {/* 1. Top-Left: Sliced Sci-Fi Avatar Data Bar (-30% size: 142px / 162px / 217px) */}
                <motion.div
                  initial={{ opacity: 0, x: -24, y: -8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, x: -24, y: -8 }}
                  transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                  className="order-1 pointer-events-auto shrink-0"
                >
                  <UiAvatarDataBar
                    dataTestId="hud-avatar-data-bar"
                    className="w-[142px] sm:w-[162px] lg:w-[217px]"
                    avatarContent={
                      <SharkFormCanvasPreview
                        sharkId={activeHudSharkForm.id}
                        width={29}
                        height={20}
                      />
                    }
                    ringOverlay={
                      <button
                        type="button"
                        data-testid="hud-open-atlas-btn"
                        {...bindMultiTouchButton(() => setShowAtlasModal(true))}
                        title={t('hud_open_atlas_tooltip', {
                          unlocked: hudState.unlockedFormsCount,
                        })}
                        className="game-btn-spring relative w-full h-full flex items-center justify-center rounded-full cursor-pointer touch-manipulation group"
                      >
                        {/* Circular Purple XP Ring around the Hollow Avatar Window */}
                        <svg
                          viewBox="0 0 64 64"
                          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                          aria-hidden="true"
                        >
                          <circle
                            cx="32"
                            cy="32"
                            r="29"
                            fill="none"
                            stroke="#c084fc"
                            strokeWidth="2.8"
                            strokeLinecap="round"
                            strokeDasharray="182.2"
                            strokeDashoffset={
                              182.2 -
                              (182.2 *
                                Math.max(
                                  0,
                                  Math.min(
                                    100,
                                    (hudState.xp /
                                      Math.max(1, hudState.xpToNext)) *
                                      100
                                  )
                                )) /
                                100
                            }
                          />
                        </svg>

                        {/* Bottom-Left Bite Tier Shield Badge (T1..T8) */}
                        <div className="absolute -bottom-0.5 -left-0.5 z-20 flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4">
                          <UiAtlasIcon
                            iconKey="UI_BADGE_TIER"
                            size={15}
                            className="absolute inset-0"
                          />
                          <span className="relative z-10 font-mono-num font-black text-[6px] sm:text-[7px] text-amber-200 hud-stroke leading-none">
                            T{hudState.biteTier}
                          </span>
                        </div>

                        {/* Bottom-Right In-Run Level Tag */}
                        <span className="absolute -bottom-0.5 -right-0.5 z-20 px-1 py-0.2 rounded-full bg-purple-950/95 font-mono-num font-black text-[5.5px] sm:text-[6.5px] text-purple-200 shadow leading-none">
                          Lv.{hudState.level}
                        </span>

                        {/* Top-Right Mini Atlas Collection Counter */}
                        <span
                          className={`absolute -top-0.5 -right-0.5 z-20 px-1 py-0.2 rounded-full font-display font-extrabold text-[5.5px] sm:text-[6.5px] leading-none whitespace-nowrap shadow transition-all ${
                            tutorialStep === 'CELEBRATE'
                              ? 'bg-cyan-400 text-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.95)] scale-110 animate-bounce'
                              : 'bg-slate-950/90 text-sky-200'
                          }`}
                        >
                          {t('hud_atlas_badge', {
                            unlocked: hudState.unlockedFormsCount,
                          })}
                        </span>
                      </button>
                    }
                  >
                    {/* Right Angled Dark-Navy Data Plate: Shark Name + Skewed HP & Boost Bars */}
                    <div className="flex flex-col justify-between h-full gap-0.5 py-0.2">
                      <div className="flex items-center justify-between text-[6.5px] sm:text-[7.5px] lg:text-[8.5px] font-display font-extrabold text-white hud-stroke leading-none px-0.5 min-w-0">
                        <span className="flex items-center gap-0.5 min-w-0 flex-1 overflow-hidden">
                          <UiAtlasIcon
                            iconKey={getLineageUiIconKey(
                              activeHudSharkForm.lineage
                            )}
                            size={8}
                          />
                          <span className="min-w-0 flex-1 overflow-hidden">
                            <AutoMarqueeSpan align="start">
                              {t(`shark_name_${activeHudSharkForm.id}`)}
                            </AutoMarqueeSpan>
                          </span>
                        </span>
                        <span className="font-mono-num text-amber-300 shrink-0 ml-0.5">
                          Lv.{hudState.activeUpgradeLevel}
                        </span>
                      </div>

                      {/* Skewed HP Bar with Delayed Damage Ghost Fill */}
                      <div className="relative h-1.5 sm:h-2 lg:h-2.5 w-full bg-slate-950/85 -skew-x-12 rounded-sm overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
                        <div
                          ref={hpGhostFillRef}
                          className="absolute inset-y-0 left-0 w-full bg-rose-500/80 origin-left"
                          style={{ transform: 'scaleX(1)' }}
                        />
                        <div
                          ref={hpBarFillRef}
                          className="relative h-full w-full bg-gradient-to-r from-emerald-500 to-emerald-300 origin-left"
                          style={{ transform: 'scaleX(1)' }}
                        />
                        <span className="absolute inset-0 flex items-center justify-end pr-0.5 text-[5.5px] sm:text-[6.5px] font-mono-num font-extrabold text-white hud-stroke leading-none skew-x-12">
                          {formatMetricNumber(hudState.hp)}/{formatMetricNumber(hudState.maxHp)}
                        </span>
                      </div>

                      {/* Skewed Boost Energy Bar */}
                      <div className="relative h-1 sm:h-1.5 w-[90%] bg-slate-950/85 -skew-x-12 rounded-sm overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                        <div
                          ref={energyBarFillRef}
                          className="h-full w-full bg-gradient-to-r from-sky-500 to-cyan-300 origin-left"
                          style={{ transform: 'scaleX(1)' }}
                        />
                      </div>

                      {/* Hidden DOM ref for legacy XP bar sync safety */}
                      <div ref={xpBarFillRef} className="hidden" />
                    </div>
                  </UiAvatarDataBar>
                </motion.div>

                {/* 2. Top-Center: Telemetry Strip (In-flow centered on mobile/tablet so it NEVER collides with left Avatar Bar or right Action Medallions; wraps to row 2 on <540px portrait) */}
                <div className="order-3 min-[540px]:order-2 w-full min-[540px]:w-auto flex justify-center pointer-events-none shrink-0 min-[540px]:mx-auto xl:mx-0 xl:absolute xl:left-1/2 xl:-translate-x-1/2 min-[540px]:mt-[5px] xl:mt-0 xl:top-[15.5%]">
                  <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{
                      type: 'spring',
                      stiffness: 350,
                      damping: 28,
                      delay: 0.01,
                    }}
                    data-testid="hud-telemetry-pill"
                    className="pointer-events-auto shrink-0 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-slate-950/65 flex items-center gap-1.5 sm:gap-2 lg:gap-3.5 shadow-[0_4px_16px_rgba(2,6,23,0.55)]"
                  >
                    {/* Diamonds (Clickable to open Diamond & Gene Shop) */}
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-diamonds-pill"
                      {...bindMultiTouchButton(() =>
                        onOpenShop('DIAMOND_RECHARGE')
                      )}
                      className="flex items-center gap-0.5 sm:gap-1 shrink-0 cursor-pointer hover:brightness-125 active:scale-95 transition"
                      title={t('hud_diamonds_tooltip')}
                    >
                      <span className="text-[10px] sm:text-xs leading-none">
                        💎
                      </span>
                      <span className="font-display font-bold text-[9.5px] sm:text-[11px] lg:text-sm text-cyan-300 font-mono-num hud-stroke leading-none">
                        {formatMetricNumber(bankedDiamonds)}
                      </span>
                      <span className="px-0.5 rounded bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-black text-[7.5px] sm:text-[8.5px] leading-none">
                        +
                      </span>
                    </button>

                    {/* Genes */}
                    <div
                      className="flex items-center gap-0.5 sm:gap-1 shrink-0"
                      title={t('hud_genes')}
                    >
                      <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                      <span className="font-display font-bold text-[9.5px] sm:text-[11px] lg:text-sm text-emerald-300 font-mono-num hud-stroke leading-none">
                        {formatMetricNumber(hudState.genes)}
                      </span>
                    </div>

                    {/* Coins */}
                    <div
                      className="flex items-center gap-0.5 sm:gap-1 shrink-0"
                      title={t('hud_coins')}
                    >
                      <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                      <span className="font-display font-bold text-[9.5px] sm:text-[11px] lg:text-sm text-amber-300 font-mono-num hud-stroke leading-none">
                        {formatMetricNumber(hudState.coins)}
                      </span>
                    </div>

                    {/* Depth */}
                    <div
                      className="flex items-center gap-0.5 sm:gap-1 shrink-0"
                      title={t(hudState.zoneKey)}
                    >
                      <UiAtlasIcon iconKey="UI_ICON_DEPTH" size={12} />
                      <span className="font-mono-num font-bold text-[9.5px] sm:text-[11px] lg:text-sm text-sky-200 hud-stroke leading-none">
                        {formatMetricNumber(hudState.depth)}m
                      </span>
                    </div>

                    {/* Golden Frenzy Charge (0/6 Golden Mutant Fish) - visible across all viewports */}
                    <div
                      data-testid="hud-golden-charge"
                      className="flex items-center gap-0.5 sm:gap-1 pl-1 sm:pl-1.5 border-l border-white/10 shrink-0"
                      title={t('hud_golden_charge', {
                        count: hudState.goldenMutantCharge,
                        need: hudState.goldenMutantRequired,
                      })}
                    >
                      <UiAtlasIcon iconKey="UI_BTN_GOLD_FRENZY" size={12} />
                      <span className="font-display font-bold text-[9.5px] sm:text-[11px] lg:text-sm text-amber-300 font-mono-num hud-stroke leading-none">
                        {hudState.goldenMutantCharge}/{hudState.goldenMutantRequired}
                      </span>
                    </div>
                  </motion.div>
                </div>

                {/* 3. Top-Right: 6 Compact Action Medallions (Evolution, Prey Atlas, Shop, Missions, BGM, Pause) */}
                <motion.div
                  initial={{ opacity: 0, x: 24, y: -8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, x: 24, y: -8 }}
                  transition={{
                    type: 'spring',
                    stiffness: 350,
                    damping: 28,
                    delay: 0.02,
                  }}
                  className="order-2 min-[540px]:order-3 flex items-center gap-1 sm:gap-1.5 lg:gap-2 pointer-events-auto shrink-0"
                >
                  {/* Compact Debug Panel Toggle Pill (Hidden by default per configuration; code retained) */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-toggle-debug-btn"
                    {...bindMultiTouchButton(() =>
                      setShowDebugPanel((prev) => !prev)
                    )}
                    title={t('hud_debug_tooltip')}
                    className={`hidden game-btn-spring px-2.5 py-1 rounded-full font-display font-extrabold text-[10px] sm:text-xs items-center gap-1 cursor-pointer touch-manipulation shrink-0 shadow ${
                      showDebugPanel
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-slate-950/75 text-cyan-200 hover:bg-slate-900'
                    }`}
                  >
                    <span>🛠</span>
                    <span className="hidden sm:inline">
                      {t('hud_debug_short')}
                    </span>
                  </button>

                  {/* 1. Compact Evolution Atlas Medallion */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-evolution-btn"
                    {...bindMultiTouchButton(() => setShowAtlasModal(true))}
                    aria-label={t('hud_open_atlas_tooltip', {
                      unlocked: hudState.unlockedFormsCount,
                    })}
                    title={t('hud_open_atlas_tooltip', {
                      unlocked: hudState.unlockedFormsCount,
                    })}
                    className="game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full bg-slate-950/80 border border-cyan-400/55 shadow-[0_2px_10px_rgba(2,6,23,0.65)] flex items-center justify-center cursor-pointer touch-manipulation opacity-90 hover:opacity-100 shrink-0"
                  >
                    <UiAtlasIcon iconKey="UI_BTN_MORPH_EVOLVE" size={19} />
                    <span className="absolute -bottom-1 px-1 py-0.2 rounded-full bg-slate-950/92 border border-cyan-400/35 text-cyan-200 font-display font-black text-[6.5px] sm:text-[7.5px] leading-none whitespace-nowrap pointer-events-none">
                      {t('hud_btn_evolution_short')}
                    </span>
                  </button>

                  {/* 2. Compact Marine Prey Atlas Medallion (with Gold-Frame Gene Claim Badge) */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-prey-atlas-btn"
                    {...bindMultiTouchButton(() => setShowPreyAtlasModal(true))}
                    aria-label={t('hud_prey_atlas_aria')}
                    title={t('hud_prey_atlas_tooltip')}
                    className="game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full bg-slate-950/80 border border-sky-400/55 shadow-[0_2px_10px_rgba(2,6,23,0.65)] flex items-center justify-center cursor-pointer touch-manipulation opacity-90 hover:opacity-100 shrink-0"
                  >
                    <img
                      src="/assets/aistudio/emblem_unlock_atlas.webp"
                      alt=""
                      draggable={false}
                      className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 object-contain select-none"
                    />
                    <span className="absolute -bottom-1 px-1 py-0.2 rounded-full bg-slate-950/92 border border-sky-400/35 text-sky-200 font-display font-black text-[6.5px] sm:text-[7.5px] leading-none whitespace-nowrap pointer-events-none">
                      {t('hud_btn_prey_atlas_short')}
                    </span>
                    {unclaimedPreyGoldGeneCount > 0 && (
                      <span
                        data-testid="hud-prey-gold-badge"
                        className="absolute -top-1 -right-1 z-20 min-w-[14px] h-3.5 px-1 rounded-full bg-amber-400 border border-slate-950 text-slate-950 font-mono-num font-black text-[8px] flex items-center justify-center shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-bounce pointer-events-none"
                      >
                        {unclaimedPreyGoldGeneCount}
                      </span>
                    )}
                  </button>

                  {/* 3. Compact Diamond & Gene Shop Medallion */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-shop-btn"
                    {...bindMultiTouchButton(() => onOpenShop('GENE_BUNDLES'))}
                    aria-label={t('hud_shop_aria')}
                    title={t('hud_shop_tooltip')}
                    className="game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full bg-slate-950/80 border border-teal-400/60 shadow-[0_2px_10px_rgba(2,6,23,0.65)] flex items-center justify-center cursor-pointer touch-manipulation opacity-90 hover:opacity-100 shrink-0"
                  >
                    <span className="text-xs sm:text-sm lg:text-base leading-none select-none drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]">
                      💎
                    </span>
                    <span className="absolute -bottom-1 px-1 py-0.2 rounded-full bg-slate-950/92 border border-teal-400/40 text-teal-200 font-display font-black text-[6.5px] sm:text-[7.5px] leading-none whitespace-nowrap pointer-events-none">
                      {t('hud_btn_shop_short')}
                    </span>
                  </button>

                  {/* 4. Compact Missions & Achievements Medallion with Badge */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-missions-btn"
                    {...bindMultiTouchButton(() => setShowMissionsModal(true))}
                    aria-label={t('hud_missions_aria')}
                    title={
                      hudState.unclaimedRetentionCount > 0
                        ? t('hud_missions_tooltip_ready', {
                            count: hudState.unclaimedRetentionCount,
                          })
                        : t('hud_missions_tooltip')
                    }
                    className="game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full bg-slate-950/80 border border-amber-400/50 shadow-[0_2px_10px_rgba(2,6,23,0.65)] flex items-center justify-center cursor-pointer touch-manipulation opacity-90 hover:opacity-100 shrink-0"
                  >
                    <UiAtlasIcon iconKey="UI_ICON_SCORE_TROPHY" size={18} />
                    <span className="absolute -bottom-1 px-1 py-0.2 rounded-full bg-slate-950/92 border border-amber-400/35 text-amber-200 font-display font-black text-[6.5px] sm:text-[7.5px] leading-none whitespace-nowrap pointer-events-none">
                      {t('hud_btn_missions_short')}
                    </span>
                    {hudState.unclaimedRetentionCount > 0 && (
                      <span
                        data-testid="hud-missions-badge"
                        className="absolute -top-1 -right-1 z-20 min-w-[14px] h-3.5 px-1 rounded-full bg-amber-400 border border-slate-950 text-slate-950 font-mono-num font-black text-[8px] flex items-center justify-center shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-bounce pointer-events-none"
                      >
                        {hudState.unclaimedRetentionCount}
                      </span>
                    )}
                  </button>

                  {/* Compact Adaptive BGM & Audio Mute Medallion */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-bgm-toggle-btn"
                    {...bindMultiTouchButton(onToggleMute)}
                    aria-label={
                      isMuted
                        ? t('hud_bgm_unmute_aria')
                        : t('hud_bgm_mute_aria')
                    }
                    title={t(
                      isMuted
                        ? 'hud_bgm_tooltip_muted'
                        : 'hud_bgm_tooltip_playing',
                      {
                        name: t(`bgm_name_${activeBgmMeta.id}`),
                        bpm: activeBgmMeta.bpm,
                      }
                    )}
                    className={`game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full bg-slate-950/80 border shadow-[0_2px_10px_rgba(2,6,23,0.65)] flex items-center justify-center cursor-pointer touch-manipulation opacity-90 hover:opacity-100 shrink-0 ${
                      isMuted
                        ? 'border-slate-600/60 text-slate-400'
                        : 'border-cyan-400/50 text-cyan-200'
                    }`}
                  >
                    <span className="text-xs sm:text-sm lg:text-base leading-none">
                      {isMuted ? '🔇' : '🎵'}
                    </span>
                  </button>

                  {/* Single Compact Pause Medallion */}
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-pause-btn"
                    {...bindMultiTouchButton(() => setGameState('paused'))}
                    aria-label={t('btn_pause')}
                    title={`${t('btn_pause')} [P]`}
                    className="game-btn-spring relative w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 rounded-full flex items-center justify-center cursor-pointer touch-manipulation opacity-85 hover:opacity-100 shrink-0"
                  >
                    <UiAtlasIcon iconKey="UI_ICON_PAUSE" size={28} />
                  </button>
                </motion.div>
              </div>

              {/* Row 2: Full-Width Centered Contextual Strip (Combo / Frenzy + 3-Step Onboarding Banner + Non-Blocking Mission Toast, Zero Squishing) */}
              <div className="flex flex-col items-center gap-1 w-full">
                <div className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
                  <AnimatePresence>
                    {hudState.comboCount >= 2 && (
                      <motion.div
                        key="combo-badge"
                        initial={{ opacity: 0, scale: 0.75 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        className="px-2 py-0.5 rounded-full bg-orange-500 text-slate-950 font-display font-extrabold text-[10px] font-mono-num flex items-center gap-1 shadow whitespace-nowrap"
                      >
                        <UiAtlasIcon iconKey="UI_ICON_COMBO_FIRE" size={13} />
                        <span>
                          {formatMetricNumber(hudState.comboCount)}x (
                          {hudState.comboMultiplier.toFixed(1)}x)
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {hudState.frenzyTimer > 0 && (
                      <motion.div
                        key="frenzy-badge"
                        initial={{ opacity: 0, scale: 0.75 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        className="animate-frenzy-glow px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-display font-extrabold text-[10px] font-mono-num flex items-center gap-1 whitespace-nowrap"
                      >
                        <UiAtlasIcon iconKey="UI_BTN_GOLD_FRENZY" size={14} />
                        <span>{hudState.frenzyTimer.toFixed(1)}s</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Non-Blocking Mission / Achievement Completion Toast Banner (pointer-events-none so steering is never blocked) */}
                <AnimatePresence>
                  {hudState.retentionToast && (
                    <motion.div
                      key={hudState.retentionToast.id}
                      data-testid="hud-retention-toast"
                      initial={{ opacity: 0, y: -12, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.92 }}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 26,
                      }}
                      className="pointer-events-none flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900/95 to-amber-950/90 border border-amber-400/75 shadow-[0_0_24px_rgba(251,191,36,0.45)] max-w-[90vw]"
                    >
                      <span className="text-sm sm:text-lg shrink-0">
                        {hudState.retentionToast.badgeIcon}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-display font-black text-[10px] sm:text-xs text-amber-300 leading-tight">
                          {hudState.retentionToast.kind === 'DAILY_MISSION_READY' &&
                          hudState.retentionToast.templateId
                            ? t('toast_daily_mission_ready_title', {
                                title: t(
                                  `mission_title_${hudState.retentionToast.templateId}`
                                ),
                              })
                            : hudState.retentionToast.kind === 'ACHIEVEMENT_TIER_READY' &&
                              hudState.retentionToast.achievementId
                            ? t('toast_achievement_ready_title', {
                                icon: hudState.retentionToast.badgeIcon,
                                title: t(
                                  `ach_title_${hudState.retentionToast.achievementId}`
                                ),
                                tierTitle: t(
                                  `ach_tier_title_${hudState.retentionToast.achievementId}_${
                                    hudState.retentionToast.tier ?? 1
                                  }`
                                ),
                              })
                            : hudState.retentionToast.titleEn}
                        </span>
                        <span className="font-display font-bold text-[9px] sm:text-[10.5px] text-slate-200 leading-tight inline-flex items-center gap-1">
                          <span className="text-cyan-300 font-mono-num inline-flex items-center gap-0.5">
                            <span>💎</span>
                            <span>+{formatMetricNumber(hudState.retentionToast.rewardDiamonds)}</span>
                          </span>
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Non-Blocking 3-Step Hands-On Onboarding Banner (Full-Width Centered, Never Overlaps Top Bar) */}
                <AnimatePresence mode="wait">
                  {tutorialStep !== 'DONE' && (
                    <motion.div
                      key={tutorialStep}
                      data-testid="onboarding-tutorial-banner"
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.95 }}
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 28,
                      }}
                      className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full shadow-lg max-w-[92vw] sm:max-w-lg ${
                        tutorialStep === 'HANDS_ON_UPGRADE'
                          ? 'bg-amber-950/90 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                          : tutorialStep === 'CELEBRATE'
                          ? 'bg-emerald-950/90 shadow-[0_0_20px_rgba(52,211,153,0.35)]'
                          : 'bg-slate-950/88 shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                      }`}
                    >
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded-full font-mono-num font-black text-[9px] leading-none ${
                          tutorialStep === 'HANDS_ON_UPGRADE'
                            ? 'bg-amber-400 text-slate-950'
                            : tutorialStep === 'CELEBRATE'
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-cyan-400 text-slate-950'
                        }`}
                      >
                        {tutorialStep === 'EAT_SMALL_FISH'
                          ? `1/3`
                          : tutorialStep === 'HOLD_BOOST'
                          ? `2/3`
                          : tutorialStep === 'HANDS_ON_UPGRADE'
                          ? `3/3`
                          : `🎉`}
                      </span>

                      <span className="text-[11px] sm:text-xs font-display font-bold text-white leading-snug">
                        {tutorialStep === 'EAT_SMALL_FISH' &&
                          t('hud_onboard_eat_fish', {
                            progress: tutorialEatProgress,
                          })}
                        {tutorialStep === 'HOLD_BOOST' &&
                          t('hud_onboard_hold_boost')}
                        {tutorialStep === 'HANDS_ON_UPGRADE' &&
                          t('hud_onboard_hands_on_upg')}
                        {tutorialStep === 'CELEBRATE' &&
                          t('hud_onboard_celebrate')}
                      </span>

                      <button
                        type="button"
                        data-testid="onboarding-skip-btn"
                        {...bindMultiTouchButton(skipTutorialOnboarding)}
                        className="shrink-0 ml-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-display font-semibold text-slate-200 hover:text-white cursor-pointer"
                      >
                        {tutorialStep === 'CELEBRATE'
                          ? t('hud_onboard_got_it')
                          : t('hud_onboard_skip')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Non-Blocking Deep-Dive Guidance Cue for Giant Sharks in Prey-Depleted Shallow Zones */}
                <AnimatePresence>
                  {tutorialStep === 'DONE' &&
                    hudState.deepDivePromptMeters !== null && (
                      <motion.div
                        key="deep-dive-cue"
                        data-testid="hud-deep-dive-cue"
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.96 }}
                        transition={{ duration: 0.24 }}
                        className="pointer-events-none flex flex-col items-center px-3.5 py-1.5 rounded-xl bg-slate-950/78 border border-cyan-400/40 shadow-[0_6px_22px_rgba(8,145,178,0.32)] backdrop-blur-sm max-w-[92vw]"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-display font-extrabold text-cyan-200 hud-stroke leading-tight">
                          <svg
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5 text-cyan-300 animate-bounce shrink-0"
                            aria-hidden="true"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 3a.75.75 0 01.75.75v9.69l3.22-3.22a.75.75 0 111.06 1.06l-4.5 4.5a.75.75 0 01-1.06 0l-4.5-4.5a.75.75 0 111.06-1.06l3.22 3.22V3.75A.75.75 0 0110 3z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span>
                            {t('hud_deep_dive_cue', {
                              depth: formatMetricNumber(hudState.deepDivePromptMeters),
                            })}
                          </span>
                        </div>
                        <span className="text-[9.5px] sm:text-[10.5px] font-display font-medium text-sky-300/85 leading-snug mt-0.5 text-center">
                          {t('hud_deep_dive_sub')}
                        </span>
                      </motion.div>
                    )}
                </AnimatePresence>
              </div>
            </div>

            {/* ==================== BOTTOM PERIMETER ROW: ERGONOMIC SONAR JOYSTICK + 90° RADIAL SKILL FAN AROUND BOOST ==================== */}
            <div className="flex items-end justify-between w-full">
              {/* Bottom-Left: Translucent Sonar Compass Virtual Joystick (Ergonomically Shifted Right & Up, Zero React Re-render DOM Direct) */}
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.88 }}
                transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                role="slider"
                aria-label="Virtual Steering Joystick"
                aria-valuenow={Math.round(joystickVisual.dx)}
                onPointerDown={handleJoystickPointerDown}
                onPointerMove={handleJoystickPointerMove}
                onPointerUp={handleJoystickPointerUp}
                onPointerCancel={handleJoystickPointerUp}
                className={`landscape-thumb-joy hud-joystick-ergonomic relative w-22 h-22 sm:w-26 sm:h-26 md:w-28 md:h-28 rounded-full flex items-center justify-center pointer-events-auto cursor-grab active:cursor-grabbing touch-none ${
                  tutorialStep === 'EAT_SMALL_FISH'
                    ? 'ring-2 ring-cyan-300/90 shadow-[0_0_20px_rgba(34,211,238,0.65)]'
                    : ''
                }`}
              >
                {tutorialStep === 'EAT_SMALL_FISH' && (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-display font-black text-[9px] whitespace-nowrap shadow animate-bounce pointer-events-none">
                    {t('hud_joy_drag_hint')}
                  </span>
                )}
                {/* @3x High-DPI SDF Sonar Compass Joystick Base Ring (Translucent with zero white fringe) */}
                <UiAtlasIcon
                  iconKey="UI_JOYSTICK_BASE"
                  size={112}
                  className="absolute inset-0 w-full h-full opacity-85 pointer-events-none drop-shadow-[0_4px_12px_rgba(2,6,23,0.55)]"
                />
                {/* @3x High-DPI SDF Aqua-Crystal Orb Thumb Knob */}
                <div
                  ref={joystickKnobRef}
                  className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center pointer-events-none"
                  style={{
                    transform: 'translate3d(0px, 0px, 0)',
                  }}
                >
                  <UiAtlasIcon
                    iconKey="UI_JOYSTICK_KNOB"
                    size={48}
                    className="w-full h-full drop-shadow-[0_3px_8px_rgba(2,6,23,0.65)]"
                  />
                </div>
              </motion.div>

              {/* Bottom-Right: 90° Quarter-Circle MOBA Skill Fan Centered Around Primary Boost Medallion */}
              {(() => {
                const showUpgBtn =
                  !hudState.trialActive && hudState.activeUpgradeLevel < 10;
                const showEvoBtn = Boolean(
                  hudState.canBreakthroughNow && nextEvoTargetForm
                );
                const fanSlotCount =
                  2 + (showUpgBtn ? 1 : 0) + (showEvoBtn ? 1 : 0);

                // Compute polar angle (in degrees, where 0° = directly left of Boost, 90° = directly above Boost)
                const getFanSlotStyle = (
                  slotIdx: number,
                  totalSlots: number
                ): React.CSSProperties => {
                  let deg = 45;
                  if (totalSlots === 2) {
                    deg = slotIdx === 0 ? 18 : 72;
                  } else if (totalSlots === 3) {
                    deg = slotIdx === 0 ? 4 : slotIdx === 1 ? 45 : 86;
                  } else {
                    const angles = [2, 31, 60, 88];
                    deg = angles[slotIdx] ?? 45;
                  }
                  const rad = (deg * Math.PI) / 180;
                  const cosVal = Math.cos(rad).toFixed(4);
                  const sinVal = Math.sin(rad).toFixed(4);
                  return {
                    width: 'var(--sat-size)',
                    height: 'var(--sat-size)',
                    right: `calc(var(--boost-half) + var(--fan-radius) * ${cosVal} - var(--sat-half))`,
                    bottom: `calc(var(--boost-half) + var(--fan-radius) * ${sinVal} - var(--sat-half))`,
                  };
                };

                return (
                  <motion.div
                    initial={{ opacity: 0, y: 24, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 24, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                    data-testid="hud-skill-fan"
                    data-fan-count={fanSlotCount}
                    className="hud-skill-fan-container relative pointer-events-auto shrink-0"
                  >
                    {/* Satellite Slot #0 (Bottom-Left of Arc): Gold Frenzy Overdrive Medallion */}
                    {(() => {
                      const goldMode = hudState.goldOverdriveMode;
                      const goldDisabled =
                        hudState.frenzyTimer > 0 ||
                        (goldMode === 'COIN' &&
                          hudState.coins < hudState.goldOverdriveCost);
                      const goldTooltip =
                        goldMode === 'AD_REQUIRED'
                          ? t('btn_gold_overdrive_ad')
                          : goldMode === 'AD_QUALIFIED'
                            ? t('btn_gold_overdrive_ready')
                            : t('btn_gold_overdrive', {
                                cost: formatMetricNumber(hudState.goldOverdriveCost),
                              });
                      return (
                        <button
                          type="button"
                          data-testid="inrun-gold-frenzy-btn"
                          disabled={goldDisabled}
                          {...bindMultiTouchButton(
                            handleGoldOverdrive,
                            goldDisabled
                          )}
                          title={goldTooltip}
                          style={getFanSlotStyle(0, fanSlotCount)}
                          className={`game-btn-spring absolute rounded-full flex items-center justify-center transition-all touch-manipulation ${
                            !goldDisabled
                              ? 'cursor-pointer opacity-100 scale-100'
                              : 'cursor-not-allowed opacity-50 scale-95'
                          }`}
                        >
                          <svg
                            viewBox="0 0 48 48"
                            className="absolute -inset-0.5 w-[calc(100%+4px)] h-[calc(100%+4px)] -rotate-90 pointer-events-none"
                            aria-hidden="true"
                          >
                            <circle
                              cx="24"
                              cy="24"
                              r="22"
                              fill="none"
                              stroke="rgba(251, 191, 36, 0.25)"
                              strokeWidth="2.5"
                            />
                            <circle
                              cx="24"
                              cy="24"
                              r="22"
                              fill="none"
                              stroke="#fde047"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeDasharray="138.2"
                              strokeDashoffset={
                                138.2 -
                                138.2 *
                                  Math.min(
                                    1,
                                    hudState.goldenMutantCharge /
                                      Math.max(1, hudState.goldenMutantRequired)
                                  )
                              }
                            />
                          </svg>
                          <UiAtlasIcon
                            iconKey="UI_BTN_GOLD_FRENZY"
                            size={42}
                            className="w-full h-full drop-shadow"
                          />
                          <span
                            className={`absolute -bottom-1 px-1 py-0.5 rounded-full bg-slate-950/92 font-display font-extrabold text-[7px] flex items-center gap-0.5 shadow leading-none whitespace-nowrap ${
                              goldMode === 'AD_REQUIRED'
                                ? 'text-emerald-300'
                                : goldMode === 'AD_QUALIFIED'
                                  ? 'text-yellow-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            <span>{t('hud_fan_frenzy')}</span>
                            {goldMode === 'AD_REQUIRED' ? (
                              <span>📺 {t('hud_fan_ad')}</span>
                            ) : goldMode === 'AD_QUALIFIED' ? (
                              <span>✨ {t('hud_fan_ready')}</span>
                            ) : (
                              <>
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={8} />
                                <span className="font-mono-num">
                                  {formatMetricNumber(hudState.goldOverdriveCost)}
                                </span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })()}

                    {/* Satellite Slot #1 (Mid-Arc 45°): Gene Surge Mutation Medallion */}
                    <button
                      type="button"
                      data-testid="inrun-gene-surge-btn"
                      disabled={hudState.genes < hudState.geneSurgeCost}
                      {...bindMultiTouchButton(
                        handleGeneSurge,
                        hudState.genes < hudState.geneSurgeCost
                      )}
                      title={t('btn_gene_surge', {
                        cost: formatMetricNumber(hudState.geneSurgeCost),
                      })}
                      style={getFanSlotStyle(1, fanSlotCount)}
                      className={`game-btn-spring absolute rounded-full flex items-center justify-center transition-all touch-manipulation ${
                        hudState.genes >= hudState.geneSurgeCost
                          ? 'cursor-pointer opacity-100 scale-100'
                          : 'cursor-not-allowed opacity-50 scale-95'
                      } ${
                        tutorialStep === 'HANDS_ON_UPGRADE' &&
                        hudState.genes >= hudState.geneSurgeCost
                          ? 'ring-2 ring-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.9)]'
                          : ''
                      }`}
                    >
                      <UiAtlasIcon
                        iconKey="UI_BTN_GENE_SURGE"
                        size={42}
                        className="w-full h-full drop-shadow"
                      />
                      <span className="absolute -bottom-1 px-1 py-0.5 rounded-full bg-slate-950/92 text-emerald-300 font-display font-extrabold text-[7px] flex items-center gap-0.5 shadow leading-none whitespace-nowrap">
                        <span>{t('hud_fan_surge')}</span>
                        <UiAtlasIcon iconKey="UI_ICON_GENE" size={8} />
                        <span className="font-mono-num">
                          {formatMetricNumber(hudState.geneSurgeCost)}
                        </span>
                      </span>
                    </button>

                    {/* Satellite Slot #2 (Upper Arc): Body Upgrade Medallion */}
                    {showUpgBtn && (
                      <button
                        type="button"
                        data-testid="inrun-upgrade-body-btn"
                        disabled={!hudState.canUpgradeBodyNow}
                        {...bindMultiTouchButton(
                          () => handleUpgradeSharkForm(hudState.activeSharkId),
                          !hudState.canUpgradeBodyNow
                        )}
                        aria-label={`⬆️ Body Lv.${hudState.activeUpgradeLevel + 1} (${formatMetricNumber(hudState.bodyUpgradeCost)})`}
                        title={t('hud_fan_upg_tooltip', {
                          lv: hudState.activeUpgradeLevel + 1,
                          cost: formatMetricNumber(hudState.bodyUpgradeCost),
                        })}
                        style={getFanSlotStyle(2, fanSlotCount)}
                        className={`game-btn-spring absolute rounded-full flex items-center justify-center transition-all touch-manipulation ${
                          hudState.canUpgradeBodyNow
                            ? 'cursor-pointer opacity-100 scale-100'
                            : 'cursor-not-allowed opacity-55 scale-95'
                        } ${
                          tutorialStep === 'HANDS_ON_UPGRADE' &&
                          hudState.canUpgradeBodyNow
                            ? 'ring-3 ring-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.95)] animate-bounce'
                            : ''
                        }`}
                      >
                        {tutorialStep === 'HANDS_ON_UPGRADE' &&
                          hudState.canUpgradeBodyNow && (
                            <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-300 text-slate-950 font-display font-black text-[9px] whitespace-nowrap shadow-md pointer-events-none">
                              {t('hud_upg_tap_hint')}
                            </span>
                          )}
                        <UiAtlasIcon
                          iconKey="UI_BTN_BODY_UPGRADE"
                          size={44}
                          className="w-full h-full drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]"
                        />
                        <span className="sr-only">
                          {`⬆️ Body Lv.${hudState.activeUpgradeLevel + 1} (🪙${formatMetricNumber(hudState.bodyUpgradeCost)}) `}
                        </span>
                        <span className="absolute -top-1 -right-0.5 px-1 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono-num font-black text-[7px] shadow leading-none">
                          Lv.{hudState.activeUpgradeLevel + 1}
                        </span>
                        <span className="absolute -bottom-1 px-1 py-0.5 rounded-full bg-slate-950/92 text-amber-300 font-display font-extrabold text-[7px] flex items-center gap-0.5 shadow leading-none whitespace-nowrap">
                          <span>{t('hud_fan_upg')}</span>
                          <UiAtlasIcon iconKey="UI_ICON_COIN" size={8} />
                          <span className="font-mono-num">
                            {formatMetricNumber(hudState.bodyUpgradeCost)}
                          </span>
                          {hudState.bodyUpgradeGeneCost > 0 && (
                            <>
                              <span className="text-emerald-300">+</span>
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={7} />
                              <span className="text-emerald-300 font-mono-num">
                                {formatMetricNumber(hudState.bodyUpgradeGeneCost)}
                              </span>
                            </>
                          )}
                        </span>
                      </button>
                    )}

                    {/* Fixed Evolution Medallion directly above Body Upgrade */}
                    {(() => {
                      const evoReady = hudState.canBreakthroughNow && Boolean(nextEvoTargetForm);
                      return (
                        <button
                          type="button"
                          data-testid="inrun-fixed-evolution-btn"
                          {...bindMultiTouchButton(handleInRunBreakthroughOrAtlas)}
                          title={
                            evoReady && nextEvoTargetForm
                              ? t('hud_fan_evolve_ready_tooltip', {
                                  name: t(`shark_name_${nextEvoTargetForm.id}`),
                                })
                              : t('hud_fan_evolve_open_tooltip')
                          }
                          style={{
                            width: 'var(--sat-size)',
                            height: 'var(--sat-size)',
                            right: 'calc(var(--boost-half) - var(--sat-half))',
                            bottom: 'calc(var(--boost-half) + var(--fan-radius) * 1.44 - var(--sat-half))',
                          }}
                          className={`game-btn-spring absolute rounded-full flex items-center justify-center cursor-pointer touch-manipulation transition-all z-20 ${
                            evoReady
                              ? 'scale-110 animate-bounce shadow-[0_0_24px_rgba(52,211,153,0.95)] ring-3 ring-amber-300'
                              : 'opacity-85 hover:opacity-100 ring-1 ring-cyan-500/50'
                          }`}
                        >
                          {evoReady && (
                            <span className="absolute -inset-1.5 rounded-full border-2 border-emerald-400 animate-ping pointer-events-none opacity-75" />
                          )}
                          {evoReady && nextEvoTargetForm ? (
                            <div className="w-10 h-6 flex items-center justify-center overflow-hidden">
                              <SharkFormCanvasPreview
                                sharkId={nextEvoTargetForm.id}
                                width={44}
                                height={26}
                                className="w-full h-full object-contain filter drop-shadow-[0_0_6px_rgba(52,211,153,0.9)]"
                              />
                            </div>
                          ) : (
                            <UiAtlasIcon
                              iconKey="UI_BTN_MORPH_EVOLVE"
                              size={44}
                              className="w-full h-full drop-shadow-[0_0_6px_rgba(6,182,212,0.6)]"
                            />
                          )}
                          <span
                            className={`absolute -bottom-1 px-1.5 py-0.5 rounded-full font-display font-black text-[7.5px] whitespace-nowrap shadow leading-none ${
                              evoReady
                                ? 'bg-amber-400 text-slate-950 font-black'
                                : 'bg-slate-950/90 text-cyan-300 border border-cyan-500/30'
                            }`}
                          >
                            {evoReady
                              ? t('hud_fan_evolve_now')
                              : t('hud_fan_evolve_atlas')}
                          </span>
                        </button>
                      );
                    })()}

                    {/* Emergency Scaled Supply Drop Medallion when short on all resources */}
                    {hudState.coins < hudState.goldOverdriveCost &&
                      hudState.genes < hudState.geneSurgeCost &&
                      !hudState.canUpgradeBodyNow &&
                      !hudState.canBreakthroughNow && (
                        <button
                          type="button"
                          data-testid="inrun-supply-drop-btn"
                          {...bindMultiTouchButton(handleSupplyDropAd)}
                          title={t('hud_fan_supply_tooltip', {
                            coins: formatMetricNumber(supplyDropReward.coins),
                            genes: formatMetricNumber(supplyDropReward.genes),
                          })}
                          style={{
                            width: 'calc(var(--sat-size) * 0.92)',
                            height: 'calc(var(--sat-size) * 0.92)',
                            right: 'calc(var(--boost-half) + var(--fan-radius) * 1.48)',
                            bottom: 'calc(var(--boost-half) + var(--fan-radius) * 0.52)',
                          }}
                          className="game-btn-spring absolute rounded-full flex items-center justify-center cursor-pointer touch-manipulation animate-pulse ring-2 ring-amber-300/80 shadow-[0_0_16px_rgba(250,204,21,0.75)]"
                        >
                          <UiAtlasIcon
                            iconKey="UI_BTN_SUPPLY_DROP"
                            size={40}
                            className="w-full h-full drop-shadow"
                          />
                          <span className="absolute -bottom-1.5 px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 font-mono-num font-black text-[7px] shadow leading-none whitespace-nowrap flex items-center gap-0.5">
                            <span>+{formatMetricNumber(supplyDropReward.coins)}</span>
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={8} />
                            <span>+{formatMetricNumber(supplyDropReward.genes)}</span>
                            <UiAtlasIcon iconKey="UI_ICON_GENE" size={8} />
                          </span>
                        </button>
                      )}

                    {/* Center Anchor (Bottom-Right Corner): Primary 2x Turbo Boost Medallion with Integrated SVG Energy Ring */}
                    <button
                      type="button"
                      aria-label={t('btn_boost')}
                      onPointerDown={(e) => {
                        if (gameStateRef.current !== 'playing') return;
                        e.stopPropagation();
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // Ignore capture errors on synthetic events
                        }
                        simRef.current.input.boostPointerHeld = true;
                        simRef.current.input.boostPointerId = e.pointerId;
                        setBoostVisual(true);
                      }}
                      onPointerUp={(e) => {
                        if (
                          simRef.current.input.boostPointerId !== null &&
                          e.pointerId !== simRef.current.input.boostPointerId
                        ) {
                          return;
                        }
                        simRef.current.input.boostPointerHeld = false;
                        simRef.current.input.boostPointerId = null;
                        setBoostVisual(simRef.current.input.keys.has('Space'));
                      }}
                      onPointerCancel={(e) => {
                        if (
                          simRef.current.input.boostPointerId !== null &&
                          e.pointerId !== simRef.current.input.boostPointerId
                        ) {
                          return;
                        }
                        simRef.current.input.boostPointerHeld = false;
                        simRef.current.input.boostPointerId = null;
                        setBoostVisual(false);
                      }}
                      style={{
                        width: 'var(--boost-size)',
                        height: 'var(--boost-size)',
                      }}
                      className={`landscape-thumb-boost absolute right-0 bottom-0 rounded-full flex items-center justify-center cursor-pointer transition-transform shrink-0 touch-none ${
                        boostVisual
                          ? 'scale-92 brightness-125'
                          : 'hover:scale-103'
                      } ${
                        tutorialStep === 'HOLD_BOOST'
                          ? 'ring-3 ring-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.95)]'
                          : ''
                      }`}
                    >
                      {tutorialStep === 'HOLD_BOOST' && (
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-cyan-300 text-slate-950 font-display font-black text-[9px] whitespace-nowrap shadow-md animate-bounce pointer-events-none">
                          {t('hud_boost_hold_hint')}
                        </span>
                      )}
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90 pointer-events-none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="50"
                          cy="50"
                          r="46"
                          fill="none"
                          stroke="rgba(15, 23, 42, 0.7)"
                          strokeWidth="5"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="46"
                          fill="none"
                          stroke={
                            hudState.frenzyTimer > 0
                              ? '#fde047'
                              : boostVisual
                              ? '#ffffff'
                              : '#38bdf8'
                          }
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray="289"
                          strokeDashoffset={
                            289 -
                            (289 *
                              Math.max(
                                0,
                                Math.min(
                                  100,
                                  (hudState.energy / hudState.maxEnergy) * 100
                                )
                              )) /
                              100
                          }
                        />
                      </svg>
                      <UiAtlasIcon
                        iconKey="UI_BTN_BOOST"
                        size={74}
                        className="w-full h-full drop-shadow-[0_0_12px_rgba(56,189,248,0.55)]"
                      />
                      <span className="absolute -bottom-1 px-1.5 py-0.5 rounded-full bg-slate-950/92 font-display font-extrabold text-[8px] text-sky-200 shadow leading-none whitespace-nowrap">
                        {t('hud_fan_boost')}{' '}
                        <span className="font-mono-num">
                          {hudState.energy}%
                        </span>
                      </span>
                    </button>
                  </motion.div>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
  );
};
