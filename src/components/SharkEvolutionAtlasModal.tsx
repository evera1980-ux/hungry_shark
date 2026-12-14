import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundFX } from '../game/audio';
import { Lang, translate } from '../game/i18n';
import { computeEvolvedSharkStats, formatMetricNumber } from '../game/rules';
import {
  getMaxUnlockedRowFromSave,
  getScaledSupplyDropReward,
} from '../game/adManager';
import {
  evaluateSharkUnlock,
  getGlobalAtlasBonuses,
  getSharkFormById,
  getSharkMasteryConfig,
  getSharkUpgradeCost,
  getSharkUpgradeGeneCost,
  SHARK_EVOLUTION_FORMS,
  SharkMetaSaveData,
} from '../game/sharkEvolutionConfig';
import { SharkFormCanvasPreview } from './SharkFormCanvasPreview';
import { AutoMarqueeSpan, getLineageUiIconKey, UiAtlasIcon } from './UiAtlasIcon';
import { spriteSheetManager } from '../game/spriteSheetManager';
import {
  getUnlockedPreySpeciesCount,
  PREY_140_RECORDS,
} from '../game/preyDatabase140';

interface SharkEvolutionAtlasModalProps {
  lang: Lang;
  metaSave: SharkMetaSaveData;
  liveRunCoins: number;
  liveRunGenes: number;
  liveRunLevel: number;
  liveRunMaxDepth: number;
  trialLockedInRun?: boolean;
  onSelectActiveShark: (sharkId: string) => void;
  onUpgradeShark: (sharkId: string) => void;
  onUnlockShark: (sharkId: string) => void;
  onSupplyDropAd?: () => void;
  onSwitchToPreyAtlas?: () => void;
  onOpenShop?: (initialTab?: 'GENE_BUNDLES' | 'DIAMOND_RECHARGE') => void;
  onClose: () => void;
}

const TOTAL_SHARKS = SHARK_EVOLUTION_FORMS.length; // 48
const MAX_SHARK_INDEX = TOTAL_SHARKS - 1;

/**
 * 1:1 Parity with iOS EvolutionAtlasSheetView.swift Inertial & Viscous Damped Rotary Physics:
 * - Phase A (Free Inertial Glide): exponential viscous decay exp(-2.35 * dt) + subtle magnetic cogging
 * - Phase B (Critically Damped Detent Settling): spring stiffness = 36.0, damping = 12.0
 */
const WHEEL_VISCOUS_DECAY_LAMBDA = 2.35;
const WHEEL_PX_PER_SLOT = 88;
const WHEEL_MAX_VELOCITY = 26;
const WHEEL_SPRING_STIFFNESS = 36.0;
const WHEEL_SPRING_DAMPING = 12.0;

function clampIndex(idx: number): number {
  return Math.max(0, Math.min(MAX_SHARK_INDEX, Math.round(idx)));
}

interface TouchHistorySample {
  wheelPos: number;
  timeMs: number;
}

const MODAL_FRAME_URL = '/assets/aistudio/missions_ui_modal_frame.webp';
const BOUNTY_PLATE_URL = '/assets/aistudio/missions_ui_bounty_card_plate.webp';
const CLAIM_BTN_PLATE_URL = '/assets/aistudio/missions_ui_claim_button_plate.webp';
const AQUARIUM_PEDESTAL_URL = '/assets/aistudio/evolution_ui_aquarium_pedestal.webp';
const CYAN_BTN_PLATE_URL = '/assets/aistudio/evolution_ui_cyan_button_plate.webp';
const EMERALD_BTN_PLATE_URL = '/assets/aistudio/evolution_ui_emerald_button_plate.webp';
const NAV_CHEVRON_LEFT_URL = '/assets/aistudio/nav_chevron_left.webp';
const EMBLEM_UNLOCK_ATLAS_URL = '/assets/aistudio/emblem_unlock_atlas.webp';

const CROWN_ICON_URLS: Record<1 | 2 | 3, string> = {
  1: '/assets/aistudio/crown_bronze.webp',
  2: '/assets/aistudio/crown_silver.webp',
  3: '/assets/aistudio/crown_gold.webp',
};

const MetallicCloseSvg: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M6 6l12 12M18 6L6 18"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

const LockPadlockSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 11,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
  >
    <rect
      x="5"
      y="11"
      width="14"
      height="10"
      rx="2"
      stroke="currentColor"
      strokeWidth="2.2"
      fill="rgba(8,25,45,0.85)"
    />
    <path
      d="M8 11V7a4 4 0 0 1 8 0v4"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * 1:1 with PreyAtlasModal.tsx 3-Zone Chamfered Metallic Sci-Fi Card Armor Frame:
 * - Multi-bevel gunmetal armor frame, 4 chamfered corner shoulder brackets with hex rivets,
 *   recessed top header slot (with left octagonal Tier compartment & angled metallic divider strut),
 *   recessed center specimen chamber, and recessed bottom bevel footer slot.
 */
function buildSharkCardArmorDataUri(
  state: 'active' | 'unlocked' | 'ready' | 'locked'
): string {
  const rimStroke =
    state === 'active'
      ? '#34d399'
      : state === 'ready'
      ? '#fbbf24'
      : state === 'unlocked'
      ? '#22d3ee'
      : '#2d587a';
  const innerRimStroke =
    state === 'active'
      ? 'rgba(52,211,153,0.65)'
      : state === 'ready'
      ? 'rgba(251,191,36,0.65)'
      : state === 'unlocked'
      ? 'rgba(0,240,255,0.55)'
      : 'rgba(56,189,248,0.25)';
  const tierFill =
    state === 'active'
      ? '#06332a'
      : state === 'ready'
      ? '#382506'
      : state === 'unlocked'
      ? '#082c49'
      : '#081829';
  const headerFill =
    state === 'active'
      ? '#072a25'
      : state === 'ready'
      ? '#2b1e08'
      : state === 'unlocked'
      ? '#09223a'
      : '#061322';
  const footerFill =
    state === 'active'
      ? '#06241f'
      : state === 'ready'
      ? '#241806'
      : state === 'unlocked'
      ? '#071d33'
      : '#05101d';
  const headerLine =
    state === 'active'
      ? '#34d399'
      : state === 'ready'
      ? '#fbbf24'
      : state === 'unlocked'
      ? '#38bdf8'
      : '#284c6b';
  const footerLine =
    state === 'active'
      ? '#34d399'
      : state === 'ready'
      ? '#f59e0b'
      : state === 'unlocked'
      ? '#2dd4bf'
      : '#244562';
  const rimWidth = state === 'locked' ? '1.2' : '1.6';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 156" preserveAspectRatio="none">
    <polygon points="11,1 169,1 179,11 179,145 169,155 11,155 1,145 1,11" fill="#1b3148" stroke="#4f7ba1" stroke-width="1.5"/>
    <polygon points="1,19 1,11 11,1 24,1 21,5 12,5 5,12 5,19" fill="#537fa6"/>
    <polygon points="179,19 179,11 169,1 156,1 159,5 168,5 175,12 175,19" fill="#537fa6"/>
    <polygon points="1,137 1,145 11,155 24,155 21,151 12,151 5,144 5,137" fill="#294866"/>
    <polygon points="179,137 179,145 169,155 156,155 159,151 168,151 175,144 175,137" fill="#294866"/>
    <polygon points="14,6 166,6 174,14 174,142 166,150 14,150 6,142 6,14" fill="#040f1e" stroke="${rimStroke}" stroke-width="${rimWidth}"/>
    <polygon points="15,8 165,8 172,15 172,34 8,34 8,15" fill="${headerFill}" stroke="${innerRimStroke}" stroke-width="1"/>
    <polygon points="15,8 56,8 50,34 8,34 8,15" fill="${tierFill}" stroke="${rimStroke}" stroke-width="1.1"/>
    <line x1="8" y1="34.5" x2="172" y2="34.5" stroke="${headerLine}" stroke-width="1.4"/>
    <polygon points="8,124 172,124 172,141 165,148 15,148 8,141" fill="${footerFill}" stroke="${innerRimStroke}" stroke-width="1"/>
    <line x1="8" y1="123.5" x2="172" y2="123.5" stroke="${footerLine}" stroke-width="1.3"/>
    <circle cx="11" cy="11" r="1.7" fill="#7aa6cc"/>
    <circle cx="169" cy="11" r="1.7" fill="#7aa6cc"/>
    <circle cx="11" cy="145" r="1.7" fill="#496e8f"/>
    <circle cx="169" cy="145" r="1.7" fill="#496e8f"/>
  </svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

const SHARK_CARD_ARMOR_ACTIVE_BG = buildSharkCardArmorDataUri('active');
const SHARK_CARD_ARMOR_UNLOCKED_BG = buildSharkCardArmorDataUri('unlocked');
const SHARK_CARD_ARMOR_READY_BG = buildSharkCardArmorDataUri('ready');
const SHARK_CARD_ARMOR_LOCKED_BG = buildSharkCardArmorDataUri('locked');

function formatCompactMilestoneScore(n: number): string {
  return formatMetricNumber(n);
}

export const SharkEvolutionAtlasModal: React.FC<
  SharkEvolutionAtlasModalProps
> = ({
  lang,
  metaSave,
  liveRunCoins,
  liveRunGenes,
  liveRunLevel,
  liveRunMaxDepth,
  trialLockedInRun = false,
  onSelectActiveShark,
  onUpgradeShark,
  onUnlockShark,
  onSupplyDropAd,
  onSwitchToPreyAtlas,
  onOpenShop,
  onClose,
}) => {
  // Pre-compute all locked sharks that currently meet all 3 evolution gates
  const readyToEvolveSharks = useMemo(() => {
    if (trialLockedInRun) return [];
    return SHARK_EVOLUTION_FORMS.filter((shark) => {
      if (metaSave.unlockedSharkIds.includes(shark.id)) return false;
      return evaluateSharkUnlock(
        shark,
        metaSave,
        liveRunCoins,
        liveRunGenes,
        liveRunLevel,
        liveRunMaxDepth
      ).canUnlockNow;
    });
  }, [
    metaSave,
    liveRunCoins,
    liveRunGenes,
    liveRunLevel,
    liveRunMaxDepth,
  ]);

  // Continuous floating-point wheel position (supports infinite rotation + iPhone Alarm drum inertia)
  const initialIndex = useMemo(() => {
    if (readyToEvolveSharks.length > 0) {
      return readyToEvolveSharks[0].index;
    }
    const activeForm = getSharkFormById(
      metaSave.selectedSharkId || 'shark_00_clown_fry'
    );
    return activeForm.index;
  }, []);

  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [wheelPos, setWheelPos] = useState<number>(initialIndex);
  const wheelPosRef = useRef<number>(initialIndex);
  const wheelVelRef = useRef<number>(0); // slots per second
  const targetSlotRef = useRef<number>(initialIndex);
  const hasLockedTargetRef = useRef<boolean>(true);
  const lastDetentSlotRef = useRef<number>(initialIndex);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const activeIndex = clampIndex(wheelPos);

  const dragStateRef = useRef<{
    isDragging: boolean;
    pointerId: number | null;
    startX: number;
    lastX: number;
    lastSampleMs: number;
    startTimeMs: number;
    startWheelPos: number;
    inheritedVel: number;
    samples: TouchHistorySample[];
    hasMoved: boolean;
  }>({
    isDragging: false,
    pointerId: null,
    startX: 0,
    lastX: 0,
    lastSampleMs: 0,
    startTimeMs: 0,
    startWheelPos: initialIndex,
    inheritedVel: 0,
    samples: [],
    hasMoved: false,
  });
  const lastWheelTimeRef = useRef<number>(0);

  const fireDetentTickIfCrossed = useCallback((newPos: number, currentVel: number) => {
    const curDetent = clampIndex(newPos);
    if (curDetent !== lastDetentSlotRef.current) {
      lastDetentSlotRef.current = curDetent;
      const speedNorm = Math.min(1.5, Math.max(0.2, Math.abs(currentVel) / 14));
      soundFX.playWheelDetentTick(speedNorm);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(3);
        } catch {
          // Ignore vibration permission errors
        }
      }
    }
  }, []);

  const stopPhysicsLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  /**
   * 60FPS Two-Phase Inertial Glide + Critically Damped Magnetic Detent Lock-In Loop
   * (1:1 Parity with iOS EvolutionAtlasSheetView.swift stepWheelPhysics)
   */
  const startPhysicsLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    lastFrameTimeRef.current = performance.now();

    const stepPhysics = (now: number) => {
      const dt = Math.min(0.045, Math.max(0.001, (now - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = now;

      if (dragStateRef.current.isDragging) {
        rafIdRef.current = null;
        return;
      }

      let pos = wheelPosRef.current;
      let vel = wheelVelRef.current;

      if (!hasLockedTargetRef.current) {
        // Phase A: Free Inertial Glide with Viscous Exponential Damping
        const viscousDecay = Math.exp(-WHEEL_VISCOUS_DECAY_LAMBDA * dt);
        const coggingTorque = -0.65 * Math.sin(2.0 * Math.PI * pos);
        vel = vel * viscousDecay + coggingTorque * dt;
        pos += vel * dt;

        if (pos <= 0) {
          pos = Math.max(-0.28, pos);
          targetSlotRef.current = 0;
          hasLockedTargetRef.current = true;
          vel *= 0.35;
        } else if (pos >= MAX_SHARK_INDEX) {
          pos = Math.min(MAX_SHARK_INDEX + 0.28, pos);
          targetSlotRef.current = MAX_SHARK_INDEX;
          hasLockedTargetRef.current = true;
          vel *= 0.35;
        } else if (Math.abs(vel) <= 1.55) {
          const projected = pos + vel * 0.24;
          targetSlotRef.current = clampIndex(projected);
          hasLockedTargetRef.current = true;
        }
      } else {
        // Phase B: Critically Damped Magnetic Detent Settling
        const target = targetSlotRef.current;
        const displacement = target - pos;
        if (Math.abs(displacement) < 0.0015 && Math.abs(vel) < 0.01) {
          pos = target;
          vel = 0;
          wheelPosRef.current = pos;
          wheelVelRef.current = 0;
          fireDetentTickIfCrossed(pos, 0.35);
          setWheelPos(pos);
          rafIdRef.current = null;
          return;
        }
        const accel =
          displacement * WHEEL_SPRING_STIFFNESS - vel * WHEEL_SPRING_DAMPING;
        vel += accel * dt;
        pos += vel * dt;
      }

      fireDetentTickIfCrossed(pos, vel);
      wheelPosRef.current = pos;
      wheelVelRef.current = vel;
      setWheelPos(pos);
      rafIdRef.current = requestAnimationFrame(stepPhysics);
    };

    rafIdRef.current = requestAnimationFrame(stepPhysics);
  }, [fireDetentTickIfCrossed]);

  useEffect(() => {
    return () => stopPhysicsLoop();
  }, [stopPhysicsLoop]);

  const animateToSlot = useCallback(
    (targetSlot: number) => {
      const clampedTarget = clampIndex(targetSlot);
      targetSlotRef.current = clampedTarget;
      hasLockedTargetRef.current = true;
      startPhysicsLoop();
    },
    [startPhysicsLoop]
  );

  const stepCarousel = useCallback(
    (delta: number) => {
      const baseTarget = hasLockedTargetRef.current
        ? targetSlotRef.current
        : clampIndex(wheelPosRef.current);
      animateToSlot(baseTarget + delta);
    },
    [animateToSlot]
  );

  const handleOpenDetailAtIndex = useCallback(
    (targetIdx: number) => {
      stopPhysicsLoop();
      const clamped = clampIndex(targetIdx);
      wheelPosRef.current = clamped;
      wheelVelRef.current = 0;
      targetSlotRef.current = clamped;
      hasLockedTargetRef.current = true;
      lastDetentSlotRef.current = clamped;
      setWheelPos(clamped);
      setIsDetailOpen(true);
      soundFX.playWheelDetentTick(0.75);
    },
    [stopPhysicsLoop]
  );

  const handleBackToList = useCallback(() => {
    stopPhysicsLoop();
    setIsDetailOpen(false);
    soundFX.playWheelDetentTick(0.5);
  }, [stopPhysicsLoop]);

  // Keyboard Left/Right Arrow navigation & Escape handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isDetailOpen) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepCarousel(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepCarousel(1);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          handleBackToList();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleBackToList, isDetailOpen, onClose, stepCarousel]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const existingVel = wheelVelRef.current;
    stopPhysicsLoop();
    hasLockedTargetRef.current = false;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }
    const now = performance.now();
    const curPos = wheelPosRef.current;
    dragStateRef.current = {
      isDragging: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lastSampleMs: now,
      startTimeMs: now,
      startWheelPos: curPos,
      inheritedVel: Math.abs(existingVel) > 1.8 ? existingVel : 0,
      samples: [{ wheelPos: curPos, timeMs: now }],
      hasMoved: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.isDragging || (st.pointerId !== null && e.pointerId !== st.pointerId)) {
      return;
    }
    const now = performance.now();
    const totalDx = e.clientX - st.startX;
    const stepDeltaPx = e.clientX - st.lastX;
    const dtSample = Math.max(0.004, Math.min(0.08, (now - st.lastSampleMs) / 1000));
    st.lastX = e.clientX;
    st.lastSampleMs = now;

    if (Math.abs(totalDx) > 4) {
      st.hasMoved = true;
    }

    const rawPos = st.startWheelPos - totalDx / WHEEL_PX_PER_SLOT;
    let boundedPos: number;
    if (rawPos < 0) {
      boundedPos = -Math.pow(-rawPos, 0.72) * 0.36;
    } else if (rawPos > MAX_SHARK_INDEX) {
      boundedPos = MAX_SHARK_INDEX + Math.pow(rawPos - MAX_SHARK_INDEX, 0.72) * 0.36;
    } else {
      boundedPos = rawPos;
    }

    st.samples.push({ wheelPos: boundedPos, timeMs: now });
    while (st.samples.length > 10 && now - st.samples[0].timeMs > 120) {
      st.samples.shift();
    }

    const instantVel = (-stepDeltaPx / WHEEL_PX_PER_SLOT) / dtSample;
    const smoothedVel = wheelVelRef.current * 0.35 + instantVel * 0.65;
    const displayPos = wheelPosRef.current + (boundedPos - wheelPosRef.current) * 0.82;

    fireDetentTickIfCrossed(displayPos, smoothedVel);
    wheelPosRef.current = displayPos;
    wheelVelRef.current = smoothedVel;
    targetSlotRef.current = clampIndex(displayPos);
    setWheelPos(displayPos);
  };

  const finishStagePointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.isDragging || (st.pointerId !== null && e.pointerId !== st.pointerId)) {
      return;
    }
    const now = performance.now();
    st.isDragging = false;
    st.pointerId = null;

    const samples = st.samples;
    const latest = samples[samples.length - 1] ?? {
      wheelPos: wheelPosRef.current,
      timeMs: now,
    };
    const pauseBeforeLiftMs = now - latest.timeMs;

    let releaseVel = 0;
    if (pauseBeforeLiftMs < 95 && samples.length >= 2) {
      let anchor = samples[0];
      for (let i = samples.length - 2; i >= 0; i--) {
        const ageMs = latest.timeMs - samples[i].timeMs;
        anchor = samples[i];
        if (ageMs >= 28) break;
      }
      const windowSec = (latest.timeMs - anchor.timeMs) / 1000;
      if (windowSec >= 0.005) {
        const sampledVel = (latest.wheelPos - anchor.wheelPos) / windowSec;
        releaseVel = wheelVelRef.current * 0.45 + sampledVel * 0.55;
      }
    }

    const gestureDurationMs = now - st.startTimeMs;
    if (
      gestureDurationMs < 260 &&
      Math.abs(releaseVel) > 2.0 &&
      Math.sign(releaseVel) === Math.sign(st.inheritedVel)
    ) {
      releaseVel += st.inheritedVel * 0.65;
    }
    releaseVel = Math.max(
      -WHEEL_MAX_VELOCITY,
      Math.min(WHEEL_MAX_VELOCITY, releaseVel)
    );

    const curPos = wheelPosRef.current;
    if (curPos < 0 || curPos > MAX_SHARK_INDEX) {
      wheelVelRef.current = releaseVel * 0.35;
      animateToSlot(clampIndex(curPos));
    } else if (Math.abs(releaseVel) > 1.35) {
      wheelVelRef.current = releaseVel;
      hasLockedTargetRef.current = false;
      startPhysicsLoop();
    } else {
      wheelVelRef.current = releaseVel;
      animateToSlot(clampIndex(curPos));
    }
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheelTimeRef.current < 36) return;
    const dominantDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominantDelta) > 3) {
      lastWheelTimeRef.current = now;
      const impulse = Math.sign(dominantDelta) * Math.min(8.5, Math.max(2.2, Math.abs(dominantDelta) / 18));
      wheelVelRef.current = Math.max(
        -WHEEL_MAX_VELOCITY,
        Math.min(WHEEL_MAX_VELOCITY, wheelVelRef.current * 0.5 + impulse)
      );
      hasLockedTargetRef.current = false;
      startPhysicsLoop();
    }
  };

  const handleJumpToIndex = useCallback(
    (targetIdx: number) => {
      animateToSlot(targetIdx);
    },
    [animateToSlot]
  );

  const inspectedForm = SHARK_EVOLUTION_FORMS[activeIndex];
  useEffect(() => {
    spriteSheetManager.ensureSharkWindowLoaded(activeIndex, 5);
  }, [activeIndex]);
  const isInspectedUnlocked = metaSave.unlockedSharkIds.includes(
    inspectedForm.id
  );
  const isInspectedActive = metaSave.selectedSharkId === inspectedForm.id;
  const inspectedUpgradeLv =
    metaSave.sharkUpgradeLevels[inspectedForm.id] ?? 1;
  const upgradeCost = getSharkUpgradeCost(inspectedForm, inspectedUpgradeLv);
  const upgradeGeneCost = getSharkUpgradeGeneCost(
    inspectedForm,
    inspectedUpgradeLv
  );

  const totalCoins = metaSave.bankedCoins + liveRunCoins;
  const totalGenes = metaSave.bankedGenes + liveRunGenes;
  const canAffordUpgrade =
    inspectedUpgradeLv < 10 &&
    totalCoins >= upgradeCost &&
    totalGenes >= upgradeGeneCost;
  const maxLvRecord = Math.max(metaSave.bestInRunLevel, liveRunLevel);
  const maxDepthRecord = Math.max(
    metaSave.bestDepthReached,
    Math.round(liveRunMaxDepth)
  );

  const unlockCheck = evaluateSharkUnlock(
    inspectedForm,
    metaSave,
    liveRunCoins,
    liveRunGenes,
    liveRunLevel,
    liveRunMaxDepth
  );
  const atlasBonuses = getGlobalAtlasBonuses(metaSave);
  const inspectedStats = computeEvolvedSharkStats(
    1,
    inspectedForm.id,
    inspectedUpgradeLv,
    false,
    1.0,
    atlasBonuses.unlockedCount
  );
  const maxGenBiteTier = Math.min(48, inspectedForm.baseBiteTier + 6);
  const effectiveSpeedBonusPct = Math.round(
    (inspectedForm.speedBonus +
      (inspectedUpgradeLv - 1) * 0.022 +
      atlasBonuses.speedBonus) *
      100
  );
  const inspectedMasteryTiers = getSharkMasteryConfig(inspectedForm);
  const inspectedBestScore =
    metaSave.sharkBestScores?.[inspectedForm.id] ?? 0;
  const inspectedClaimedCrown =
    metaSave.sharkMasteryTiers?.[inspectedForm.id] ?? 0;

  // Responsive stage dimensions so the Arc Dial + Giant Aquarium stage fits 100% inside any mobile/desktop viewport
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 390,
    h: 280,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setStageSize({
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        });
      }
    };
    updateSize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateSize);
      ro.observe(el);
    }
    window.addEventListener('resize', updateSize);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isDetailOpen]);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(key, lang, params),
    [lang]
  );
  const conciseTraitText = t(`shark_trait_concise_${inspectedForm.id}`);

  // Compute visible 3D Rotary Carousel indices sorted back-to-front (1:1 with iOS rotaryDialStage)
  const visibleCarouselIndices = useMemo(() => {
    const centerIdx = clampIndex(wheelPos);
    const minIdx = Math.max(0, centerIdx - 3);
    const maxIdx = Math.min(MAX_SHARK_INDEX, centerIdx + 3);
    const indices: number[] = [];
    for (let i = minIdx; i <= maxIdx; i++) {
      if (Math.abs(i - wheelPos) <= 2.25) {
        indices.push(i);
      }
    }
    indices.sort((a, b) => Math.abs(b - wheelPos) - Math.abs(a - wheelPos));
    return indices;
  }, [wheelPos]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02070e]/86 backdrop-blur-md p-1 sm:p-2.5 overflow-hidden select-none"
      onClick={onClose}
    >
      {/* Widescreen 16:9 Sci-Fi Command Console Frame (Matches Home Screen & Missions v2 Frame) */}
      <div
        className="relative w-[min(99vw,1060px)] h-[min(96dvh,590px)] min-h-[340px] flex flex-col overflow-hidden"
        style={{
          backgroundImage: `url('${MODAL_FRAME_URL}')`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 24px 48px rgba(0, 0, 0, 0.94))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Row: Real Flex Row (12.6% height, min 38px) so Left Button, Center Title, and Right Close Button NEVER overlap each other or the content below on any viewport */}
        <div className="relative z-30 shrink-0 h-[12.6%] min-h-[38px] max-h-[50px] flex items-center justify-between gap-1.5 px-[4.4%] pt-[1%]">
          {/* Left Slot: Back to List (when in Detail Page) OR Switch to Prey Atlas (when on List Page) */}
          <div className="shrink-0 flex items-center">
            {isDetailOpen ? (
              <button
                type="button"
                data-testid="atlas-back-to-list-btn"
                onClick={handleBackToList}
                className="flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#d8f3ff] hover:brightness-125 active:scale-95 transition cursor-pointer whitespace-nowrap"
                style={{
                  backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <span>{t('evo_btn_back_to_list')}</span>
              </button>
            ) : (
              onSwitchToPreyAtlas && (
                <button
                  type="button"
                  data-testid="switch-to-prey-atlas-tab"
                  onClick={() => {
                    soundFX.playWheelDetentTick(0.6);
                    onSwitchToPreyAtlas();
                  }}
                  className="flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#d8f3ff] hover:brightness-125 active:scale-95 transition cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                  }}
                >
                  <img
                    src={EMBLEM_UNLOCK_ATLAS_URL}
                    alt=""
                    className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain shrink-0"
                    draggable={false}
                  />
                  <span>
                    {t('prey_atlas_tab_prey', {
                      unlocked: getUnlockedPreySpeciesCount(
                        metaSave.preyEatenCounts
                      ),
                      total: PREY_140_RECORDS.length,
                    })}
                  </span>
                </button>
              )
            )}
          </div>

          {/* Center Slot: Top Trapezoidal Sci-Fi Tech Header Plate (Title + Collection Progress) */}
          <div className="pointer-events-none flex-1 min-w-0 flex flex-col items-center justify-center px-1 overflow-hidden">
            <span className="font-display text-[10px] sm:text-xs md:text-sm font-bold tracking-[0.1em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)] whitespace-nowrap overflow-hidden w-full leading-tight">
              <AutoMarqueeSpan align="center">
                {t('evo_crest_title')}
              </AutoMarqueeSpan>
            </span>
            <span className="text-[8.5px] sm:text-[10px] font-mono font-bold text-[#7ee8fa] whitespace-nowrap overflow-hidden w-full leading-none mt-0.5">
              <AutoMarqueeSpan align="center">
                {t('prey_atlas_progress_label', {
                  unlocked: atlasBonuses.unlockedCount,
                  total: TOTAL_SHARKS,
                  pct: Number(
                    ((atlasBonuses.unlockedCount / TOTAL_SHARKS) * 100).toFixed(1)
                  ),
                })}
              </AutoMarqueeSpan>
            </span>
          </div>

          {/* Right Slot: Shop Shortcut + Dedicated Top-Right Sci-Fi Close Button */}
          <div className="shrink-0 flex items-center gap-1.5">
            {onOpenShop && (
              <button
                type="button"
                data-testid="evo-header-shop-btn"
                onClick={() => onOpenShop('GENE_BUNDLES')}
                className="flex items-center justify-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#d8f3ff] hover:brightness-125 active:scale-95 transition cursor-pointer whitespace-nowrap"
                style={{
                  backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <span>💎</span>
                <span>{t('hud_btn_shop_short')}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="close-atlas-btn"
              aria-label={t('evo_close')}
              onClick={onClose}
              className="shrink-0 flex items-center justify-center gap-1 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
              style={{
                backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.85))',
              }}
            >
              <MetallicCloseSvg size={11} />
              <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                {t('evo_close')}
              </span>
            </button>
          </div>
        </div>

        {/* Main Recessed Console Viewport (Flush inside the v2 sci-fi frame's inner neon border) */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.6%] sm:mx-[4.8%] mt-0.5 overflow-hidden">
          {!isDetailOpen ? (
            /* ==================== FRONT 48-SHARK LIST PAGE (1:1 DESIGN STYLE WITH PREY ATLAS) ==================== */
            <div
              data-testid="shark-atlas-grid"
              className="flex-1 min-h-0 overflow-y-auto pr-0.5 grid grid-cols-2 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5 content-start"
            >
              {SHARK_EVOLUTION_FORMS.map((shark) => {
                const unlocked = metaSave.unlockedSharkIds.includes(shark.id);
                const isActive = metaSave.selectedSharkId === shark.id;
                const upgradeLv = metaSave.sharkUpgradeLevels[shark.id] ?? 1;
                const isMaxLevel = unlocked && upgradeLv >= 10;
                const claimedCrown =
                  metaSave.sharkMasteryTiers?.[shark.id] ?? 0;
                const check = !unlocked
                  ? evaluateSharkUnlock(
                      shark,
                      metaSave,
                      liveRunCoins,
                      liveRunGenes,
                      liveRunLevel,
                      liveRunMaxDepth
                    )
                  : null;
                const canUnlockNow = Boolean(
                  !trialLockedInRun && !unlocked && check?.canUnlockNow
                );
                const sharkName = t(`shark_name_${shark.id}`);
                const cardArmorBg = isActive
                  ? SHARK_CARD_ARMOR_ACTIVE_BG
                  : unlocked
                  ? SHARK_CARD_ARMOR_UNLOCKED_BG
                  : canUnlockNow
                  ? SHARK_CARD_ARMOR_READY_BG
                  : SHARK_CARD_ARMOR_LOCKED_BG;

                return (
                  <button
                    key={shark.id}
                    type="button"
                    data-testid={`shark-list-card-${shark.id}`}
                    data-unlocked={unlocked ? 'true' : 'false'}
                    data-max-level={isMaxLevel ? 'true' : 'false'}
                    onClick={() => handleOpenDetailAtIndex(shark.index)}
                    className="group relative h-[114px] sm:h-[124px] w-full flex flex-col justify-between text-left transition-transform cursor-pointer overflow-hidden hover:brightness-115 active:scale-[0.98]"
                    style={{
                      backgroundImage: cardArmorBg,
                      backgroundSize: '100% 100%',
                      backgroundRepeat: 'no-repeat',
                    }}
                  >
                    {/* Top Chamfered Header Slot: Left Tier Socket (26% width) + Right Name/Status Socket (74% width) */}
                    <div className="relative z-10 w-full h-[21.5%] flex items-center px-[5%] pt-[1%]">
                      <div className="w-[26%] flex items-center justify-center shrink-0">
                        <span
                          className={`text-[10px] sm:text-[11px] font-mono font-black leading-none ${
                            isActive
                              ? 'text-[#34d399] drop-shadow-[0_0_6px_rgba(52,211,153,0.45)]'
                              : unlocked
                              ? 'text-[#67e8f9] drop-shadow-[0_0_6px_rgba(0,240,255,0.45)]'
                              : canUnlockNow
                              ? 'text-[#fbbf24]'
                              : 'text-[#6b8fa8]'
                          }`}
                        >
                          {unlocked || canUnlockNow
                            ? `T${shark.baseBiteTier}`
                            : '???'}
                        </span>
                      </div>

                      <div className="w-[74%] pl-1.5 pr-1 flex items-center justify-end gap-1 min-w-0 overflow-hidden">
                        {unlocked ? (
                          <>
                            {claimedCrown > 0 && (
                              <img
                                src={
                                  CROWN_ICON_URLS[
                                    Math.min(
                                      3,
                                      Math.max(1, claimedCrown)
                                    ) as 1 | 2 | 3
                                  ]
                                }
                                alt=""
                                className="w-3 h-3 object-contain shrink-0"
                                draggable={false}
                              />
                            )}
                            <div className="w-full min-w-0 overflow-hidden text-right text-[10.5px] sm:text-[11.5px] font-bold text-[#e6f9ff]">
                              <AutoMarqueeSpan align="center">
                                {sharkName}
                              </AutoMarqueeSpan>
                            </div>
                          </>
                        ) : canUnlockNow ? (
                          <span className="text-[9.5px] sm:text-[10.5px] font-black text-[#fbbf24] animate-pulse shrink-0">
                            {t('evo_card_ready_short')}
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#88adc7] shrink-0">
                            <LockPadlockSvg
                              size={10}
                              className="text-[#67e8f9]/85"
                            />
                            <span>{t('prey_atlas_card_locked')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Center Specimen Chamber: Vibrant Thumbnail ONLY at Max Level (Lv.10/10), Deep-Sea Silhouette otherwise */}
                    <div className="relative z-10 w-full h-[57%] px-2.5 py-1 flex items-center justify-center">
                      <div
                        className={`pointer-events-none absolute inset-x-4 inset-y-1.5 rounded-full transition ${
                          isActive
                            ? 'bg-[#34d399]/20 group-hover:bg-[#34d399]/30'
                            : unlocked
                            ? 'bg-[#00f0ff]/16 group-hover:bg-[#00f0ff]/26'
                            : canUnlockNow
                            ? 'bg-[#fbbf24]/18 group-hover:bg-[#fbbf24]/28'
                            : 'bg-[#38bdf8]/12 group-hover:bg-[#38bdf8]/20'
                        }`}
                      />
                      <img
                        src={shark.sprite3xUrl}
                        alt={
                          isMaxLevel ? sharkName : t('prey_atlas_card_locked')
                        }
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className={`relative z-10 max-w-[86%] max-h-[88%] object-contain select-none transition-transform duration-200 group-hover:scale-105 ${
                          isMaxLevel ? 'opacity-100' : 'opacity-92 brightness-0'
                        }`}
                      />
                    </div>

                    {/* Bottom Chamfered Footer Slot: Active/Level Status (Unlocked) vs Evolution Requirement Hint (Locked) */}
                    <div
                      className={`relative z-10 w-full h-[21.5%] px-2 pb-[1%] flex items-center justify-center text-center text-[9.5px] sm:text-[10.5px] font-mono font-bold leading-none overflow-hidden ${
                        isActive
                          ? 'text-[#34d399]'
                          : unlocked
                          ? 'text-[#5eead4]'
                          : canUnlockNow
                          ? 'text-[#fcd34d]'
                          : 'text-[#7397b0]'
                      }`}
                    >
                      <AutoMarqueeSpan align="center">
                        {isActive
                          ? t('evo_status_active', { lv: upgradeLv })
                          : unlocked
                          ? t('evo_status_unlocked', { lv: upgradeLv })
                          : t('evo_card_req_hint', {
                              lv: shark.reqMaxInRunLevel,
                              depth: formatMetricNumber(shark.reqMaxDepth),
                            })}
                      </AutoMarqueeSpan>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              {/* ==================== 1. HIGH-DENSITY INTEGRATED TELEMETRY BAR (CLEAN RECESSED SCI-FI BAR) ==================== */}
          <div className="h-6.5 sm:h-7.5 flex items-center justify-between gap-2 px-2.5 sm:px-3.5 bg-[#061322]/90 border border-[#00f0ff]/25 shadow-[inset_0_1px_0_rgba(0,240,255,0.18)] rounded-md shrink-0 whitespace-nowrap overflow-hidden">
            {/* Left & Center: Integrated Atlas Progress + Mastery Crowns + Global Buffs + Career Record */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-hidden text-[10px] sm:text-[11px] font-mono leading-none">
              <div className="flex items-center gap-1 shrink-0">
                <img
                  src={EMBLEM_UNLOCK_ATLAS_URL}
                  alt=""
                  className="w-3.5 h-3.5 object-contain shrink-0"
                  draggable={false}
                />
                <span className="font-sans font-bold text-[#cde8f7]">
                  {t('evo_header_atlas')}
                </span>
                <span className="font-bold text-[#67e8f9]">
                  {atlasBonuses.unlockedCount}
                  <span className="text-[#698ca3]">/48</span>
                </span>
              </div>

              {onSwitchToPreyAtlas && (
                <>
                  <span className="text-[#4a728e] select-none hidden md:inline" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    data-testid="switch-to-prey-atlas-tab"
                    onClick={() => {
                      soundFX.playWheelDetentTick(0.6);
                      onSwitchToPreyAtlas();
                    }}
                    className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded border border-[#00f0ff]/45 bg-[#072238]/90 text-[#67e8f9] hover:text-white hover:border-[#00f0ff] font-sans font-bold transition cursor-pointer shrink-0"
                  >
                    <span>
                      {t('prey_atlas_tab_prey', {
                        unlocked: getUnlockedPreySpeciesCount(
                          metaSave.preyEatenCounts
                        ),
                        total: PREY_140_RECORDS.length,
                      })}
                    </span>
                  </button>
                </>
              )}

              <span className="text-[#4a728e] select-none" aria-hidden="true">
                ·
              </span>

              <div className="flex items-center gap-1 shrink-0">
                <img
                  src={CROWN_ICON_URLS[3]}
                  alt=""
                  className="w-3.5 h-3.5 object-contain shrink-0"
                  draggable={false}
                />
                <span className="font-sans font-bold text-[#cde8f7] hidden md:inline">
                  {t('evo_header_crowns')}
                </span>
                <span className="font-bold text-[#ffd873]">
                  {atlasBonuses.totalMasteryCrowns}
                  <span className="text-[#698ca3]">/144</span>
                </span>
              </div>

              <span className="text-[#4a728e] select-none" aria-hidden="true">
                ·
              </span>

              {/* Integrated Global Atlas Buff Readout */}
              <div className="flex items-center gap-1.5 text-[#a7cce2] font-bold shrink-0">
                <span className="font-sans font-bold text-[#7ea9c4] hidden lg:inline">
                  {t('evo_header_global_buff')}
                </span>
                <span className="text-[#5eead4]">
                  {t('evo_header_buff_hp', { val: atlasBonuses.hpMultiplier })}
                </span>
                <span className="text-[#67e8f9]">
                  {t('evo_header_buff_spd', {
                    val: Math.round(atlasBonuses.speedBonus * 100),
                  })}
                </span>
                <span className="text-[#ffd873]">
                  {t('evo_header_buff_rwd', {
                    val: atlasBonuses.rewardMultiplier,
                  })}
                </span>
              </div>

              <span
                className="text-[#4a728e] select-none hidden sm:inline"
                aria-hidden="true"
              >
                ·
              </span>

              {/* Integrated Career Record Readout */}
              <div className="hidden sm:flex items-center gap-1 text-[#9ec5dc] font-bold shrink-0">
                <span className="font-sans font-bold text-[#7ea9c4] hidden xl:inline">
                  {t('evo_header_record')}
                </span>
                <span className="text-[#e6f9ff]">
                  Lv.{maxLvRecord} · {formatMetricNumber(maxDepthRecord)}m
                </span>
              </div>
            </div>

            {/* Right: Integrated Live Coins & Genes Counter + One-Tap Gene Shop Jump */}
            <div className="flex items-center gap-2 sm:gap-2.5 pl-2 text-[10.5px] sm:text-[11.5px] font-mono font-bold shrink-0">
              <div className="flex items-center gap-1 text-[#ffd56b]">
                <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                <span>{formatMetricNumber(totalCoins)}</span>
              </div>
              <span className="w-[1px] h-3 bg-[#49677d]" />
              <div className="flex items-center gap-1 text-[#5bf0d5]">
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                <span>{formatMetricNumber(totalGenes)}</span>
                {onOpenShop && (
                  <button
                    type="button"
                    data-testid="evo-open-shop-btn"
                    onClick={() => onOpenShop('GENE_BUNDLES')}
                    className="ml-0.5 px-1.5 py-0.5 rounded bg-[#0c2d3a] border border-[#5bf0d5]/55 text-[#5bf0d5] hover:bg-[#5bf0d5] hover:text-[#031d19] text-[9px] font-black leading-none transition cursor-pointer"
                    title={t('shop_jump_low_genes_btn')}
                  >
                    + {t('hud_btn_shop_short')}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ==================== 2. HOLOGRAPHIC AQUARIUM + 3D ROTARY SHOWCASE & SCI-FI COMMAND DECK ==================== */}
          <div className="flex-1 min-h-0 atlas-split-container gap-2 pt-1 overflow-hidden">
            {/* LEFT: Holographic Deep-Sea Aquarium Spotlight + Full-Stage 3D Rotary Shark Carousel (1:1 Parity with iOS EvolutionAtlasSheetView.swift) */}
            <div
              className="h-full min-h-0 min-w-0 flex flex-col justify-between overflow-hidden rounded-xl border border-[#00f0ff]/32 relative"
              style={{
                backgroundImage: `url('${AQUARIUM_PEDESTAL_URL}')`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <div
                ref={stageRef}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={finishStagePointerDrag}
                onPointerCancel={finishStagePointerDrag}
                onWheel={handleStageWheel}
                className="relative flex-1 min-h-0 min-w-0 overflow-hidden touch-none cursor-grab active:cursor-grabbing"
              >
                {/* 1. Full-Stage 3D Holographic Rotary Shark Carousel Inside Pedestal (Wide Spacing, Minimal Occlusion) */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {visibleCarouselIndices.map((idx) => {
                    const itemForm = SHARK_EVOLUTION_FORMS[idx];
                    const offset = idx - wheelPos;
                    const absOff = Math.abs(offset);
                    const norm = Math.max(-1.0, Math.min(1.0, offset / 1.72));
                    const angleRad = norm * (Math.PI * 0.48);

                    const centerX = stageSize.w * 0.5;
                    const centerY = stageSize.h * 0.55;
                    const maxHalfSpan = stageSize.w * 0.455;

                    const xPos = centerX + Math.sin(angleRad) * maxHalfSpan;
                    const depthCos = Math.cos(angleRad);
                    const yArc =
                      centerY -
                      (1.0 - depthCos) * Math.min(32.0, stageSize.h * 0.115);

                    const primaryDrop = Math.min(1.0, absOff) * 0.44;
                    const secondaryDrop = Math.max(0.0, absOff - 1.0) * 0.18;
                    const scale = Math.max(
                      0.32,
                      1.0 - (primaryDrop + secondaryDrop)
                    );
                    const opacity = Math.max(
                      0.14,
                      1.0 -
                        Math.min(1.0, absOff) * 0.38 -
                        Math.max(0.0, absOff - 1.0) * 0.36
                    );

                    const itemUnlocked = metaSave.unlockedSharkIds.includes(
                      itemForm.id
                    );
                    const itemCheck = evaluateSharkUnlock(
                      itemForm,
                      metaSave,
                      liveRunCoins,
                      liveRunGenes,
                      liveRunLevel,
                      liveRunMaxDepth
                    );
                    const isCenter = absOff < 0.38;
                    const baseSpriteW = Math.max(
                      120,
                      Math.round(Math.min(stageSize.w * 0.48, stageSize.h * 0.64))
                    );
                    const baseSpriteH = Math.round(baseSpriteW * 0.54);

                    return (
                      <div
                        key={itemForm.id}
                        data-testid={`atlas-card-${itemForm.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dragStateRef.current.hasMoved) return;
                          animateToSlot(idx);
                        }}
                        style={{
                          left: `${xPos.toFixed(1)}px`,
                          top: `${yArc.toFixed(1)}px`,
                          transform: `translate(-50%, -50%) scale(${scale.toFixed(
                            3
                          )})`,
                          opacity: Number(opacity.toFixed(3)),
                          zIndex: isCenter
                            ? 30
                            : Math.round(22 - absOff * 6),
                          filter: isCenter
                            ? `drop-shadow(0 0 16px ${itemForm.glowColor})`
                            : 'drop-shadow(0 4px 8px rgba(0,0,0,0.72))',
                        }}
                        className="pointer-events-auto absolute flex flex-col items-center justify-center cursor-pointer select-none"
                      >
                        <SharkFormCanvasPreview
                          sharkId={itemForm.id}
                          width={baseSpriteW}
                          height={baseSpriteH}
                          locked={!itemUnlocked && !itemCheck.canUnlockNow}
                          animate={isCenter}
                        />
                        {!isCenter && (
                          <span
                            style={{
                              marginTop: '-4px',
                            }}
                            className="px-1.5 py-0.5 rounded-full bg-black/75 text-white/90 font-mono font-black text-[9px] sm:text-[10px] leading-none"
                          >
                            #{itemForm.index + 1}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 2. Top Floating Shark Name & Status Bar + Left/Right 3D Step Chevrons (1:1 with iOS leftHolographicAquariumStage) */}
                <div className="relative z-40 flex items-center gap-1.5 px-2.5 pt-2">
                  {/* Previous Shark Step Button */}
                  <button
                    type="button"
                    data-testid="atlas-prev-btn"
                    aria-label={t('evo_prev_shark_aria')}
                    disabled={activeIndex <= 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeIndex > 0) {
                        stepCarousel(-1);
                      }
                    }}
                    className={`w-7 h-7 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center transition ${
                      activeIndex > 0
                        ? 'hover:brightness-125 active:scale-90 cursor-pointer opacity-100'
                        : 'opacity-35 cursor-not-allowed'
                    }`}
                  >
                    <img
                      src={NAV_CHEVRON_LEFT_URL}
                      alt=""
                      className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                      draggable={false}
                    />
                  </button>

                  {/* Center Name + Lineage & Status Plaque */}
                  <div className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#020a1a]/85 border border-[#00f0ff]/32 flex flex-col items-center justify-center text-center">
                    <div className="flex items-center justify-center gap-1.5 leading-none whitespace-nowrap">
                      <span
                        className="font-mono font-black text-[9.5px] sm:text-[10.5px]"
                        style={{ color: inspectedForm.glowColor }}
                      >
                        G{inspectedForm.generation} · #{inspectedForm.index + 1}/48
                      </span>
                      {isInspectedActive ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/85 text-white font-black text-[8.5px] sm:text-[9px] leading-none">
                          {t('evo_btn_active')}
                        </span>
                      ) : isInspectedUnlocked ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-cyan-400/28 text-[#a5f3fc] font-mono font-black text-[8.5px] sm:text-[9px] leading-none">
                          {t('evo_status_unlocked', { lv: inspectedUpgradeLv })}
                        </span>
                      ) : unlockCheck.canUnlockNow ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-orange-500/88 text-white font-black text-[8.5px] sm:text-[9px] leading-none animate-pulse">
                          {t('evo_status_ready')}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-white/75 font-mono font-black text-[8.5px] sm:text-[9px] leading-none">
                          {t('evo_btn_locked')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-1.5 max-w-full mt-0.5">
                      {inspectedClaimedCrown > 0 && (
                        <img
                          src={
                            CROWN_ICON_URLS[
                              Math.min(
                                3,
                                Math.max(1, inspectedClaimedCrown)
                              ) as 1 | 2 | 3
                            ]
                          }
                          alt=""
                          className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                          draggable={false}
                        />
                      )}
                      <span
                        data-testid="atlas-hero-shark-name"
                        className="min-w-0 max-w-full overflow-hidden font-display text-xs sm:text-sm md:text-base font-black text-white tracking-wide leading-tight whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                      >
                        <AutoMarqueeSpan align="center">
                          {t(`shark_name_${inspectedForm.id}`)}
                        </AutoMarqueeSpan>
                      </span>
                    </div>
                  </div>

                  {/* Next Shark Step Button */}
                  <button
                    type="button"
                    data-testid="atlas-next-btn"
                    aria-label={t('evo_next_shark_aria')}
                    disabled={activeIndex >= MAX_SHARK_INDEX}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeIndex < MAX_SHARK_INDEX) {
                        stepCarousel(1);
                      }
                    }}
                    className={`w-7 h-7 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center transition ${
                      activeIndex < MAX_SHARK_INDEX
                        ? 'hover:brightness-125 active:scale-90 cursor-pointer opacity-100'
                        : 'opacity-35 cursor-not-allowed'
                    }`}
                  >
                    <img
                      src={NAV_CHEVRON_LEFT_URL}
                      alt=""
                      className="w-full h-full object-contain scale-x-[-1] drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                      draggable={false}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* ==================== RIGHT: SCI-FI TACTICAL DETAIL DECK (100% BEZEL-CONTAINED) ====================
                Uses px-[8.8%] py-[7.5%] to keep all 5 sections strictly inside the outer metallic bezel of BOUNTY_PLATE_URL */}
            <div
              className="atlas-inspector-panel h-full min-h-0 min-w-0 px-[8.8%] py-[7.5%] flex flex-col justify-between gap-1 relative overflow-hidden"
              style={{
                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                borderLeft: 'none',
                borderTop: 'none',
              }}
            >
              {/* 1. Lineage + Bite Tier Header & Concise Trait Description */}
              <div className="min-w-0 shrink-0">
                <div className="h-4 flex items-center justify-between gap-1.5 mb-0.5">
                  <span className="text-[10px] sm:text-[11px] font-bold text-[#67e8f9] flex items-center gap-1 leading-none whitespace-nowrap">
                    <UiAtlasIcon
                      iconKey={getLineageUiIconKey(inspectedForm.lineage)}
                      size={12}
                    />
                    <span>
                      {t('evo_lineage_trait_header', {
                        lineage: t(`lineage_name_${inspectedForm.lineage}`),
                      })}
                    </span>
                  </span>
                  <span
                    className="text-[10px] sm:text-[11px] font-mono font-bold shrink-0 leading-none whitespace-nowrap"
                    style={{ color: inspectedForm.glowColor }}
                  >
                    {t('evo_bite_short')} T{inspectedStats.biteTier}
                    <span className="text-[#698ca3]">
                      →T{maxGenBiteTier}
                    </span>
                  </span>
                </div>
                <div className="min-h-[26px] sm:min-h-[28px] px-2 py-1 rounded bg-[#061322]/85 border border-[#38bdf8]/20 flex items-center overflow-hidden">
                  <p className="text-[9.5px] sm:text-[10.5px] text-[#d6ecf8] font-medium leading-[12.5px] sm:leading-[13.5px]">
                    {conciseTraitText}
                  </p>
                </div>
              </div>

              {/* 2. Unified 4-Column Sci-Fi Stat Strip (Clean Recessed Sub-Panel, Zero Nested Frame Overlap) */}
              <div className="py-1 px-1 rounded-md bg-[#061322]/90 border border-[#38bdf8]/22 shadow-[inset_0_1px_0_rgba(0,240,255,0.12)] grid grid-cols-4 divide-x divide-[#38bdf8]/15 items-center text-center shrink-0">
                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {t('evo_stat_bite_tier')}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#ffd873] mt-0.5 leading-none whitespace-nowrap">
                    T{inspectedStats.biteTier}
                    <span className="text-[8.5px] text-[#698ca3]">
                      →T{maxGenBiteTier}
                    </span>
                  </div>
                </div>

                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {t('evo_stat_max_hp')}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#5eead4] mt-0.5 leading-none whitespace-nowrap">
                    {formatMetricNumber(inspectedStats.maxHp)}
                  </div>
                </div>

                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {t('evo_stat_speed')}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#67e8f9] mt-0.5 leading-none whitespace-nowrap">
                    +{formatMetricNumber(effectiveSpeedBonusPct)}%
                  </div>
                </div>

                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {t('evo_stat_score')}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#e879f9] mt-0.5 leading-none whitespace-nowrap">
                    {inspectedForm.scoreMult}x
                  </div>
                </div>
              </div>

              {/* 3. Unified Mastery Crown Milestone Track (2-Row Vertical Cell Layout So Rewards Never Overflow) */}
              <div className="min-w-0 space-y-0.5 shrink-0">
                <div className="h-3.5 flex items-center justify-between text-[9.5px] sm:text-[10.5px] leading-none">
                  <span className="font-bold text-[#ffd873] flex items-center gap-1 whitespace-nowrap">
                    <img
                      src={CROWN_ICON_URLS[3]}
                      alt=""
                      className="w-3 h-3 object-contain shrink-0"
                      draggable={false}
                    />
                    <span>{t('evo_mastery_title')}</span>
                  </span>
                  <span className="font-mono font-bold text-[#8ab4cc] whitespace-nowrap">
                    {t('evo_mastery_best')}:{' '}
                    <strong className="text-[#ffd873]">
                      {formatMetricNumber(inspectedBestScore)}
                    </strong>
                  </span>
                </div>

                <div className="py-1 px-1 rounded-md bg-[#061322]/90 border border-[#38bdf8]/22 shadow-[inset_0_1px_0_rgba(0,240,255,0.12)] grid grid-cols-3 divide-x divide-[#38bdf8]/15 items-center">
                  {inspectedMasteryTiers.map((mTier) => {
                    const claimed = inspectedClaimedCrown >= mTier.tier;
                    const crownIconUrl =
                      CROWN_ICON_URLS[mTier.tier as 1 | 2 | 3] ?? CROWN_ICON_URLS[1];
                    return (
                      <div
                        key={mTier.tier}
                        className={`px-1.5 flex flex-col justify-between gap-0.5 min-w-0 overflow-hidden ${
                          claimed ? 'text-[#5eead4]' : 'text-[#cde4f2]'
                        }`}
                      >
                        {/* Top Row: Crown Title + Score Threshold */}
                        <div className="flex items-center justify-between gap-1 leading-none whitespace-nowrap">
                          <span className="text-[8.5px] sm:text-[9.5px] font-bold flex items-center gap-0.5">
                            <img
                              src={crownIconUrl}
                              alt=""
                              className="w-2.5 h-2.5 sm:w-3 sm:h-3 object-contain shrink-0"
                              draggable={false}
                            />
                            <span>
                              {t(`crown_tier_short_${mTier.tier}`)}
                            </span>
                          </span>
                          <span className="text-[8px] sm:text-[8.5px] font-mono text-[#7ca4be]">
                            {formatCompactMilestoneScore(mTier.scoreThreshold)}
                          </span>
                        </div>

                        {/* Bottom Row: Full-Width Coin + Gene Reward Readout */}
                        <div className="text-[8.5px] sm:text-[9px] font-mono font-bold leading-none whitespace-nowrap">
                          {claimed ? (
                            <span className="text-[#5eead4]">
                              {t('evo_mastery_claimed')}
                            </span>
                          ) : (
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[#ffd873] flex items-center gap-0.5">
                                +{formatMetricNumber(mTier.coinReward)}
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={8} />
                              </span>
                              <span className="text-[#5bf0d5] flex items-center gap-0.5">
                                +{formatMetricNumber(mTier.geneReward)}
                                <UiAtlasIcon iconKey="UI_ICON_GENE" size={8} />
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. 2-Row Gate / Reinforcement Box (Clean Recessed Sub-Panel) */}
              <div className="px-2 py-1.5 rounded-md bg-[#061322]/90 border border-[#38bdf8]/22 shadow-[inset_0_1px_0_rgba(0,240,255,0.12)] flex flex-col justify-between gap-1 text-[9.5px] sm:text-[10.5px] overflow-hidden shrink-0">
                {!isInspectedUnlocked ? (
                  <>
                    {/* Row 1: Clickable Prerequisite Shark Name & Required Level */}
                    <button
                      type="button"
                      onClick={() => {
                        if (unlockCheck.bestParentId) {
                          handleJumpToIndex(unlockCheck.bestParentIndex);
                        }
                      }}
                      title={t('evo_gate_jump_tooltip', {
                        name: unlockCheck.bestParentId
                          ? t(`shark_name_${unlockCheck.bestParentId}`)
                          : unlockCheck.bestParentNameEn,
                      })}
                      className={`w-full min-w-0 flex items-center justify-between gap-1.5 font-bold leading-none whitespace-nowrap transition cursor-pointer ${
                        unlockCheck.parentMet
                          ? 'text-[#5eead4] hover:text-white'
                          : 'text-[#fda4af] hover:text-white'
                      }`}
                    >
                      <span className="underline decoration-current/40 underline-offset-2 overflow-hidden">
                        {`${
                          unlockCheck.bestParentId
                            ? t(`shark_name_${unlockCheck.bestParentId}`)
                            : unlockCheck.bestParentNameEn
                        } ≥ Lv.${inspectedForm.reqParentUpgradeLevel}`}
                      </span>
                      <span className="font-mono text-[9px] sm:text-[9.5px] opacity-90 shrink-0">
                        {unlockCheck.parentMet
                          ? t('evo_gate_met')
                          : `${unlockCheck.bestParentCurrentLv}/${inspectedForm.reqParentUpgradeLevel}`}
                      </span>
                    </button>

                    {/* Row 2: Level/Depth Gate + Coin/Gene Cost */}
                    <div className="w-full min-w-0 flex items-center justify-between gap-1.5 leading-none whitespace-nowrap">
                      <div className="flex items-center gap-1 font-mono font-bold">
                        <span
                          className={
                            unlockCheck.levelMet
                              ? 'text-[#5eead4]'
                              : 'text-[#fda4af]'
                          }
                        >
                          {t('evo_gate_run_lv', {
                            cur: maxLvRecord,
                            req: inspectedForm.reqMaxInRunLevel,
                          })}
                        </span>
                        {inspectedForm.reqMaxDepth > 0 && (
                          <>
                            <span className="text-[#4a728e]">·</span>
                            <span
                              className={
                                unlockCheck.depthMet
                                  ? 'text-[#5eead4]'
                                  : 'text-[#fda4af]'
                              }
                            >
                              {`${formatMetricNumber(inspectedForm.reqMaxDepth)}m${
                                unlockCheck.depthMet
                                  ? ''
                                  : `(${formatMetricNumber(maxDepthRecord)}m)`
                              }`}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 font-mono font-bold shrink-0">
                        <span
                          className={`flex items-center gap-0.5 ${
                            unlockCheck.coinsMet
                              ? 'text-[#ffd873]'
                              : 'text-[#fda4af]'
                          }`}
                        >
                          <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                          {formatMetricNumber(inspectedForm.unlockCoins)}
                        </span>
                        <span
                          className={`flex items-center gap-0.5 ${
                            unlockCheck.genesMet
                              ? 'text-[#5bf0d5]'
                              : 'text-[#fda4af]'
                          }`}
                        >
                          <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          {formatMetricNumber(inspectedForm.unlockGenes)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Row 1: Body Reinforcement Level + Breakthrough Hint */}
                    <div className="w-full flex items-center justify-between gap-1.5 leading-none whitespace-nowrap">
                      <span className="text-[#cde4f2] font-bold flex items-center gap-1">
                        <span>{t('evo_body_lv_label')}</span>
                        <strong className="font-mono text-[#67e8f9]">
                          Lv.{inspectedUpgradeLv}/10
                        </strong>
                      </span>
                      <span className="font-mono text-[9px] sm:text-[9.5px] text-[#8ab4cc]">
                        {inspectedUpgradeLv >= 10
                          ? t('evo_body_max_tier')
                          : t('evo_body_breakthrough_hint')}
                      </span>
                    </div>

                    {/* Row 2: Full-Width 10-Segment Sci-Fi Reinforcement Progress Bar + One-Tap Gene Shop Supplement when Genes are Insufficient */}
                    <div className="w-full flex items-center gap-1.5">
                      <div
                        className="flex-1 flex items-center gap-1"
                        aria-hidden="true"
                      >
                        {Array.from({ length: 10 }, (_, idx) => {
                          const segLv = idx + 1;
                          const filled = segLv <= inspectedUpgradeLv;
                          const isBreakthroughSeg = segLv === 5 || segLv === 10;
                          return (
                            <span
                              key={segLv}
                              className={`h-1.5 flex-1 rounded-xs ${
                                filled
                                  ? isBreakthroughSeg
                                    ? 'bg-[#ffd873] shadow-[0_0_6px_rgba(255,216,115,0.65)]'
                                    : 'bg-[#00f0ff] shadow-[0_0_6px_rgba(0,240,255,0.5)]'
                                  : 'bg-[#091a2e]'
                              }`}
                            />
                          );
                        })}
                      </div>
                      {onOpenShop &&
                        inspectedUpgradeLv < 10 &&
                        upgradeGeneCost > 0 &&
                        totalGenes < upgradeGeneCost && (
                          <button
                            type="button"
                            data-testid="evo-low-gene-shop-btn"
                            onClick={() => onOpenShop('GENE_BUNDLES')}
                            className="shrink-0 px-1.5 py-0.5 rounded bg-[#0c2d3a] border border-[#5bf0d5]/60 text-[#5bf0d5] hover:bg-[#5bf0d5] hover:text-[#031d19] font-bold text-[8.5px] sm:text-[9px] leading-none transition cursor-pointer"
                          >
                            {t('shop_jump_low_genes_btn')}
                          </button>
                        )}
                    </div>
                  </>
                )}
              </div>

              {/* 5. Pinned Bottom Action Button Bar (Upgrade / Deploy / Evolve — Strictly Fixed Button Sizes & Bezel-Safe px-[9.5%] Padding) */}
              <div className="w-full min-w-0 shrink-0 z-20">
                {trialLockedInRun ? (
                  <div className="w-full h-8 sm:h-9 px-3 rounded-md bg-[#061322]/90 border border-[#ffd873]/30 font-bold text-[10px] sm:text-[11px] flex items-center justify-center text-[#ffd873] whitespace-nowrap overflow-hidden">
                    {t('evo_trial_preview_only')}
                  </div>
                ) : isInspectedUnlocked ? (
                  <div className="w-full min-w-0 grid grid-cols-[minmax(0,58%)_minmax(0,42%)] gap-1.5">
                    {/* Coin + Breakthrough Gene Upgrade Button (Lv.1 -> Lv.10, Fixed 58% Column Width, Bezel-Safe px-[9.5%]) */}
                    <button
                      type="button"
                      data-testid="atlas-upgrade-btn"
                      disabled={inspectedUpgradeLv >= 10 || !canAffordUpgrade}
                      onClick={() => onUpgradeShark(inspectedForm.id)}
                      className={`w-full min-w-0 h-8.5 sm:h-9.5 px-[9.5%] font-bold text-[9.5px] sm:text-[10.5px] flex items-center justify-between gap-1 overflow-hidden transition whitespace-nowrap ${
                        inspectedUpgradeLv >= 10
                          ? 'text-[#6c8294] cursor-not-allowed opacity-70'
                          : canAffordUpgrade
                          ? 'text-[#241201] hover:brightness-110 active:scale-95 cursor-pointer'
                          : 'text-[#8aa8be] opacity-75 cursor-not-allowed'
                      }`}
                      style={{
                        backgroundImage: `url('${
                          inspectedUpgradeLv < 10 && canAffordUpgrade
                            ? CLAIM_BTN_PLATE_URL
                            : BOUNTY_PLATE_URL
                        }')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        filter:
                          inspectedUpgradeLv < 10 && canAffordUpgrade
                            ? 'drop-shadow(0 0 10px rgba(245, 185, 45, 0.45))'
                            : 'none',
                      }}
                    >
                      <span className="flex items-center gap-1 shrink-0">
                        <UiAtlasIcon
                          iconKey="UI_BTN_BODY_UPGRADE"
                          size={12}
                          className="shrink-0"
                        />
                        <span>
                          {inspectedUpgradeLv >= 10
                            ? t('evo_btn_max')
                            : upgradeGeneCost > 0
                            ? t('evo_btn_breakthrough_lv', {
                                lv: inspectedUpgradeLv + 1,
                              })
                            : t('evo_btn_upgrade_lv', {
                                lv: inspectedUpgradeLv + 1,
                              })}
                        </span>
                      </span>
                      {inspectedUpgradeLv < 10 && (
                        <span className="font-mono flex items-center gap-1 text-[9px] sm:text-[10px] shrink-0">
                          <span className="flex items-center gap-0.5">
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                            {formatMetricNumber(upgradeCost)}
                          </span>
                          {upgradeGeneCost > 0 && (
                            <span className="flex items-center gap-0.5 text-[#04241b] bg-[#5bf0d5] px-1 py-0.5 rounded-xs text-[8.5px] sm:text-[9px] leading-none">
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={9} />
                              {formatMetricNumber(upgradeGeneCost)}
                            </span>
                          )}
                        </span>
                      )}
                    </button>

                    {/* Equip / Deploy Shark Form Button (Fixed 42% Column Width, Bezel-Safe px-[10%]) */}
                    <button
                      type="button"
                      data-testid="atlas-deploy-btn"
                      disabled={isInspectedActive}
                      onClick={() => onSelectActiveShark(inspectedForm.id)}
                      className={`w-full min-w-0 h-8.5 sm:h-9.5 px-[10%] font-bold text-[10px] sm:text-[11px] flex items-center justify-center overflow-hidden transition whitespace-nowrap ${
                        isInspectedActive
                          ? 'text-[#022419] cursor-default'
                          : 'text-[#031d2e] hover:brightness-110 active:scale-95 cursor-pointer'
                      }`}
                      style={{
                        backgroundImage: `url('${
                          isInspectedActive
                            ? EMERALD_BTN_PLATE_URL
                            : CYAN_BTN_PLATE_URL
                        }')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        filter: isInspectedActive
                          ? 'drop-shadow(0 0 10px rgba(52, 211, 153, 0.45))'
                          : 'drop-shadow(0 0 10px rgba(0, 240, 255, 0.45))',
                      }}
                    >
                      <span className="drop-shadow-[0_1px_0_rgba(255,255,255,0.5)]">
                        {isInspectedActive
                          ? t('evo_btn_active')
                          : t('evo_btn_deploy')}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div
                    className={`w-full min-w-0 grid gap-1.5 ${
                      onSupplyDropAd &&
                      (!unlockCheck.coinsMet || !unlockCheck.genesMet)
                        ? 'grid-cols-[minmax(0,58%)_minmax(0,42%)]'
                        : 'grid-cols-1'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid="atlas-unlock-btn"
                      disabled={!unlockCheck.canUnlockNow}
                      onClick={() => onUnlockShark(inspectedForm.id)}
                      className={`w-full min-w-0 h-8.5 sm:h-9.5 px-[9.5%] font-bold text-[9.5px] sm:text-[10.5px] flex items-center justify-between gap-1 overflow-hidden transition whitespace-nowrap ${
                        unlockCheck.canUnlockNow
                          ? 'text-[#022419] hover:brightness-110 active:scale-95 cursor-pointer'
                          : 'text-[#8aa8be] opacity-80 cursor-not-allowed'
                      }`}
                      style={{
                        backgroundImage: `url('${
                          unlockCheck.canUnlockNow
                            ? EMERALD_BTN_PLATE_URL
                            : BOUNTY_PLATE_URL
                        }')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        filter: unlockCheck.canUnlockNow
                          ? 'drop-shadow(0 0 12px rgba(52, 211, 153, 0.5))'
                          : 'none',
                      }}
                    >
                      <span className="flex items-center gap-1 shrink-0">
                        <UiAtlasIcon iconKey="UI_BTN_MORPH_EVOLVE" size={12} />
                        <span>
                          {unlockCheck.canUnlockNow
                            ? t('evo_btn_evolve_now')
                            : t('evo_btn_locked')}
                        </span>
                      </span>
                      <span className="font-mono flex items-center gap-1 text-[9px] sm:text-[10px] shrink-0">
                        <span className="flex items-center gap-0.5">
                          <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                          {formatMetricNumber(inspectedForm.unlockCoins)}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          {formatMetricNumber(inspectedForm.unlockGenes)}
                        </span>
                      </span>
                    </button>
                    {onSupplyDropAd &&
                      (!unlockCheck.coinsMet || !unlockCheck.genesMet) &&
                      (() => {
                        const drop = getScaledSupplyDropReward(
                          getMaxUnlockedRowFromSave(metaSave.unlockedSharkIds)
                        );
                        return (
                          <button
                            type="button"
                            data-testid="atlas-supply-drop-btn"
                            onClick={onSupplyDropAd}
                            className="w-full min-w-0 h-8.5 sm:h-9.5 px-[9.5%] font-bold text-[9px] sm:text-[10px] text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap flex items-center justify-center gap-0.5 overflow-hidden"
                            style={{
                              backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                              backgroundSize: '100% 100%',
                              backgroundRepeat: 'no-repeat',
                              filter: 'drop-shadow(0 0 10px rgba(245, 185, 45, 0.45))',
                            }}
                          >
                            <span>
                              {t('evo_btn_supply_coins', {
                                coins: formatMetricNumber(drop.coins),
                              })}
                            </span>
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                            <span>+{formatMetricNumber(drop.genes)}</span>
                            <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          </button>
                        );
                      })()}
                  </div>
                )}
              </div>
            </div>
          </div>
            </>
          )}
        </div>

        {/* Bottom Bezel Height Spacer (Relative to modal height, never width) */}
        <div className="shrink-0 h-[6.2%] min-h-[12px] max-h-[24px]" aria-hidden="true" />
      </div>
    </div>
  );
};

