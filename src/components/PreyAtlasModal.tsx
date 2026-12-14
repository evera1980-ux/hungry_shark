import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundFX } from '../game/audio';
import { Lang, translate } from '../game/i18n';
import { formatMetricNumber } from '../game/rules';
import {
  canClaimPreyGoldGene,
  claimAllPreyGoldGeneRewards,
  claimPreyGoldGeneReward,
  computePreyGoldGeneReward,
  getPrey140ImageUrl,
  getPreyAtlasStage,
  getPreyAtlasStageCounts,
  getPreyConfigById,
  getPreySpeciesEatenCount,
  getUnclaimedPreyGoldGeneSummary,
  getUnlockedPreySpeciesCount,
  isPreyGoldGeneClaimed,
  isPreySpeciesUnlocked,
  PREY_140_RECORDS,
  PREY_140_TIER_BY_ID,
  PREY_ATLAS_STAGE_1_THRESHOLD,
  PREY_ATLAS_STAGE_2_THRESHOLD,
  PREY_ATLAS_STAGE_3_THRESHOLD,
  PREY_ATLAS_UNLOCK_THRESHOLD,
  Prey140Category,
  PreyAtlasStage,
} from '../game/preyDatabase140';
import { SharkMetaSaveData } from '../game/sharkEvolutionConfig';
import { spriteSheetManager } from '../game/spriteSheetManager';
import { AutoMarqueeSpan, UiAtlasIcon } from './UiAtlasIcon';
import { SharkFormCanvasPreview } from './SharkFormCanvasPreview';

interface PreyAtlasModalProps {
  lang: Lang;
  metaSave: SharkMetaSaveData;
  trialLockedInRun?: boolean;
  onClaimPreyGoldGenes?: (
    nextSave: SharkMetaSaveData,
    genesAdded: number
  ) => void;
  onOpenShop?: (initialTab?: 'GENE_BUNDLES' | 'DIAMOND_RECHARGE') => void;
  onSwitchToSharkAtlas?: () => void;
  onClose: () => void;
}

const TOTAL_PREY = PREY_140_RECORDS.length; // 234
const MAX_PREY_INDEX = Math.max(0, TOTAL_PREY - 1);

/**
 * 1:1 Parity with SharkEvolutionAtlasModal.tsx Inertial & Viscous Damped Rotary Physics:
 * - Phase A (Free Inertial Glide): exponential viscous decay exp(-2.35 * dt) + subtle magnetic cogging
 * - Phase B (Critically Damped Detent Settling): spring stiffness = 36.0, damping = 12.0
 */
const WHEEL_VISCOUS_DECAY_LAMBDA = 2.35;
const WHEEL_PX_PER_SLOT = 88;
const WHEEL_MAX_VELOCITY = 26;
const WHEEL_SPRING_STIFFNESS = 36.0;
const WHEEL_SPRING_DAMPING = 12.0;

function clampPreyIndex(idx: number): number {
  return Math.max(0, Math.min(MAX_PREY_INDEX, Math.round(idx)));
}

interface TouchHistorySample {
  wheelPos: number;
  timeMs: number;
}

const MODAL_FRAME_URL = '/assets/aistudio/missions_ui_modal_frame.webp';
const BOUNTY_PLATE_URL = '/assets/aistudio/missions_ui_bounty_card_plate.webp';
const CLAIM_BTN_PLATE_URL = '/assets/aistudio/missions_ui_claim_button_plate.webp';
const AQUARIUM_PEDESTAL_URL = '/assets/aistudio/evolution_ui_aquarium_pedestal.webp';
const EMERALD_BTN_PLATE_URL = '/assets/aistudio/evolution_ui_emerald_button_plate.webp';
const NAV_CHEVRON_LEFT_URL = '/assets/aistudio/nav_chevron_left.webp';
const EMBLEM_UNLOCK_ATLAS_URL = '/assets/aistudio/emblem_unlock_atlas.webp';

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
 * 100% Mockup-Faithful 3-Zone Chamfered Metallic Sci-Fi Card Armor Frame (4-Stage Mastery):
 * - Stage 0 (< 10): Dark gunmetal locked steel (`#2d587a`)
 * - Stage 1 (10..98): Deep-sea neon cyan (`#22d3ee`)
 * - Stage 2 (99..198): Platinum aurora silver armor (`#e2e8f0` outer, `#94a3b8` inner, silver rivets)
 * - Stage 3 (>= 199): Royal apex gold armor (`#fbbf24` outer, `#fde047` inner, golden rivets)
 */
function buildPreyCardArmorDataUri(stage: PreyAtlasStage): string {
  const outerFill =
    stage === 3
      ? '#3d2806'
      : stage === 2
      ? '#273649'
      : '#1b3148';
  const outerStroke =
    stage === 3
      ? '#f59e0b'
      : stage === 2
      ? '#cbd5e1'
      : '#4f7ba1';
  const topShoulderFill =
    stage === 3
      ? '#fbbf24'
      : stage === 2
      ? '#e2e8f0'
      : '#537fa6';
  const bottomShoulderFill =
    stage === 3
      ? '#b45309'
      : stage === 2
      ? '#64748b'
      : '#294866';
  const rimStroke =
    stage === 3
      ? '#fde047'
      : stage === 2
      ? '#f1f5f9'
      : stage === 1
      ? '#22d3ee'
      : '#2d587a';
  const innerRimStroke =
    stage === 3
      ? 'rgba(253,224,71,0.72)'
      : stage === 2
      ? 'rgba(226,232,240,0.68)'
      : stage === 1
      ? 'rgba(0,240,255,0.55)'
      : 'rgba(56,189,248,0.25)';
  const tierFill =
    stage === 3
      ? '#452b05'
      : stage === 2
      ? '#1e2f44'
      : stage === 1
      ? '#082c49'
      : '#081829';
  const headerFill =
    stage === 3
      ? '#2e1d05'
      : stage === 2
      ? '#162538'
      : stage === 1
      ? '#09223a'
      : '#061322';
  const footerFill =
    stage === 3
      ? '#261704'
      : stage === 2
      ? '#121f30'
      : stage === 1
      ? '#071d33'
      : '#05101d';
  const headerLine =
    stage === 3
      ? '#fbbf24'
      : stage === 2
      ? '#e2e8f0'
      : stage === 1
      ? '#38bdf8'
      : '#284c6b';
  const footerLine =
    stage === 3
      ? '#f59e0b'
      : stage === 2
      ? '#cbd5e1'
      : stage === 1
      ? '#2dd4bf'
      : '#244562';
  const topRivetFill =
    stage === 3 ? '#fef08a' : stage === 2 ? '#f8fafc' : '#7aa6cc';
  const bottomRivetFill =
    stage === 3 ? '#d97706' : stage === 2 ? '#94a3b8' : '#496e8f';
  const rimWidth = stage >= 2 ? '1.85' : stage === 1 ? '1.6' : '1.2';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 156" preserveAspectRatio="none">
    <polygon points="11,1 169,1 179,11 179,145 169,155 11,155 1,145 1,11" fill="${outerFill}" stroke="${outerStroke}" stroke-width="1.5"/>
    <polygon points="1,19 1,11 11,1 24,1 21,5 12,5 5,12 5,19" fill="${topShoulderFill}"/>
    <polygon points="179,19 179,11 169,1 156,1 159,5 168,5 175,12 175,19" fill="${topShoulderFill}"/>
    <polygon points="1,137 1,145 11,155 24,155 21,151 12,151 5,144 5,137" fill="${bottomShoulderFill}"/>
    <polygon points="179,137 179,145 169,155 156,155 159,151 168,151 175,144 175,137" fill="${bottomShoulderFill}"/>
    <polygon points="14,6 166,6 174,14 174,142 166,150 14,150 6,142 6,14" fill="#040f1e" stroke="${rimStroke}" stroke-width="${rimWidth}"/>
    <polygon points="15,8 165,8 172,15 172,34 8,34 8,15" fill="${headerFill}" stroke="${innerRimStroke}" stroke-width="1"/>
    <polygon points="15,8 56,8 50,34 8,34 8,15" fill="${tierFill}" stroke="${rimStroke}" stroke-width="1.1"/>
    <line x1="8" y1="34.5" x2="172" y2="34.5" stroke="${headerLine}" stroke-width="1.4"/>
    <polygon points="8,124 172,124 172,141 165,148 15,148 8,141" fill="${footerFill}" stroke="${innerRimStroke}" stroke-width="1"/>
    <line x1="8" y1="123.5" x2="172" y2="123.5" stroke="${footerLine}" stroke-width="1.3"/>
    <circle cx="11" cy="11" r="1.7" fill="${topRivetFill}"/>
    <circle cx="169" cy="11" r="1.7" fill="${topRivetFill}"/>
    <circle cx="11" cy="145" r="1.7" fill="${bottomRivetFill}"/>
    <circle cx="169" cy="145" r="1.7" fill="${bottomRivetFill}"/>
  </svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

const PREY_CARD_ARMOR_BY_STAGE: Record<PreyAtlasStage, string> = {
  0: buildPreyCardArmorDataUri(0),
  1: buildPreyCardArmorDataUri(1),
  2: buildPreyCardArmorDataUri(2),
  3: buildPreyCardArmorDataUri(3),
};

/**
 * Sleek Narrow-Bezel Sci-Fi Detail Popup Frame:
 * - Keeps the metallic chamfered corners, cyan/emerald neon inner rim, and compact top sonar medallion
 *   from the design mockup while narrowing the border thickness so the Left Preview and Right Description
 *   have maximum breathing room.
 */
const NarrowDetailPopupFrameSvg: React.FC = () => (
  <svg
    viewBox="0 0 860 440"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 w-full h-full z-0 select-none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="narrowPopupSteel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3c6285" />
        <stop offset="50%" stopColor="#182c42" />
        <stop offset="100%" stopColor="#0c1826" />
      </linearGradient>
      <linearGradient id="narrowPopupInterior" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#051324" />
        <stop offset="100%" stopColor="#030a14" />
      </linearGradient>
      <linearGradient id="narrowPopupNeonRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#00f0ff" />
        <stop offset="50%" stopColor="#2dd4bf" />
        <stop offset="100%" stopColor="#00f0ff" />
      </linearGradient>
    </defs>

    {/* Outer Slim Metallic Chamfered Shell */}
    <polygon
      points="22,2 838,2 858,22 858,418 838,438 22,438 2,418 2,22"
      fill="url(#narrowPopupSteel)"
      stroke="#5b89b0"
      strokeWidth="2"
    />

    {/* Inner Dark Abyssal Screen with Narrow 10px Inset */}
    <polygon
      points="27,10 833,10 850,27 850,413 833,430 27,430 10,413 10,27"
      fill="url(#narrowPopupInterior)"
      stroke="url(#narrowPopupNeonRim)"
      strokeWidth="2.2"
    />

    {/* Subtle Top Center Trapezoidal Accent Tab */}
    <polygon
      points="360,2 500,2 486,13 374,13"
      fill="#24425e"
      stroke="#00f0ff"
      strokeWidth="1.4"
    />

    {/* Corner Metallic Rivets */}
    <circle cx="19" cy="19" r="2.2" fill="#8bb8de" />
    <circle cx="841" cy="19" r="2.2" fill="#8bb8de" />
    <circle cx="19" cy="421" r="2.2" fill="#527899" />
    <circle cx="841" cy="421" r="2.2" fill="#527899" />
  </svg>
);

/**
 * Chamfered Sci-Fi Dossier Text Box Frame (for the Right-Side Description Panel in Detail Popup)
 */
const DossierBoxFrameSvg: React.FC = () => (
  <svg
    viewBox="0 0 420 260"
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 w-full h-full z-0 select-none"
    aria-hidden="true"
  >
    <polygon
      points="12,1 408,1 419,12 419,248 408,259 12,259 1,248 1,12"
      fill="#04101e"
      stroke="#255478"
      strokeWidth="1.6"
    />
    {/* Corner Accents */}
    <polyline
      points="1,22 1,12 12,1 24,1"
      fill="none"
      stroke="#00f0ff"
      strokeWidth="2"
    />
    <polyline
      points="419,22 419,12 408,1 396,1"
      fill="none"
      stroke="#00f0ff"
      strokeWidth="2"
    />
    <polyline
      points="1,238 1,248 12,259 24,259"
      fill="none"
      stroke="#2dd4bf"
      strokeWidth="2"
    />
    <polyline
      points="419,238 419,248 408,259 396,259"
      fill="none"
      stroke="#2dd4bf"
      strokeWidth="2"
    />
  </svg>
);

function formatStandardBodyLength(bodyLengthCm: number): string {
  if (bodyLengthCm >= 100) {
    return `${Number((bodyLengthCm / 100).toFixed(1))}m`;
  }
  return `${bodyLengthCm}cm`;
}

function getLocalizedCategoryLabel(
  cat: Prey140Category,
  t: (key: string, params?: Record<string, string | number>) => string
): string {
  switch (cat) {
    case '普通鱼类':
      return t('prey_atlas_cat_normal');
    case '大型海洋生物':
      return t('prey_atlas_cat_large');
    case '巨型海洋生物':
      return t('prey_atlas_cat_giant');
    case '机械障碍':
    default:
      return t('prey_atlas_cat_normal');
  }
}

export const PreyAtlasModal: React.FC<PreyAtlasModalProps> = ({
  lang,
  metaSave,
  trialLockedInRun = false,
  onClaimPreyGoldGenes,
  onOpenShop,
  onSwitchToSharkAtlas,
  onClose,
}) => {
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      translate(key, lang, params),
    [lang]
  );

  // Whether the Detail Popup Modal is open, plus continuous floating-point rotary wheel position (0..233)
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [claimToastText, setClaimToastText] = useState<string | null>(null);
  const [wheelPos, setWheelPos] = useState<number>(0);
  const wheelPosRef = useRef<number>(0);
  const wheelVelRef = useRef<number>(0); // slots per second
  const targetSlotRef = useRef<number>(0);
  const hasLockedTargetRef = useRef<boolean>(true);
  const lastDetentSlotRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const lastWheelTimeRef = useRef<number>(0);

  const activeIndex = clampPreyIndex(wheelPos);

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
    startWheelPos: 0,
    inheritedVel: 0,
    samples: [],
    hasMoved: false,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{
    w: number;
    h: number;
  }>({ w: 360, h: 250 });

  const preyEatenCounts = metaSave.preyEatenCounts;
  const totalSpeciesCount = PREY_140_RECORDS.length; // 234
  const unlockedSpeciesCount = useMemo(
    () => getUnlockedPreySpeciesCount(preyEatenCounts),
    [preyEatenCounts]
  );
  const progressPct = useMemo(
    () => ((unlockedSpeciesCount / Math.max(1, totalSpeciesCount)) * 100).toFixed(1),
    [unlockedSpeciesCount, totalSpeciesCount]
  );

  const selectedRecord = useMemo(() => {
    if (!isDetailOpen) return null;
    return PREY_140_RECORDS[activeIndex] ?? PREY_140_RECORDS[0] ?? null;
  }, [isDetailOpen, activeIndex]);

  const selectedFullConfig = useMemo(() => {
    if (!selectedRecord) return null;
    return getPreyConfigById(selectedRecord.id) ?? null;
  }, [selectedRecord]);

  const fireDetentTickIfCrossed = useCallback(
    (newPos: number, currentVel: number) => {
      const curDetent = clampPreyIndex(newPos);
      if (curDetent !== lastDetentSlotRef.current) {
        lastDetentSlotRef.current = curDetent;
        const speedNorm = Math.min(
          1.5,
          Math.max(0.2, Math.abs(currentVel) / 14)
        );
        soundFX.playWheelDetentTick(speedNorm);
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.vibrate === 'function'
        ) {
          try {
            navigator.vibrate(3);
          } catch {
            // Ignore vibration permission errors
          }
        }
      }
    },
    []
  );

  const stopPhysicsLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  /**
   * 60FPS Two-Phase Inertial Glide + Critically Damped Magnetic Detent Lock-In Loop
   * (1:1 Parity with SharkEvolutionAtlasModal.tsx stepPhysics)
   */
  const startPhysicsLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    lastFrameTimeRef.current = performance.now();

    const stepPhysics = (now: number) => {
      const dt = Math.min(
        0.045,
        Math.max(0.001, (now - lastFrameTimeRef.current) / 1000)
      );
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
        } else if (pos >= MAX_PREY_INDEX) {
          pos = Math.min(MAX_PREY_INDEX + 0.28, pos);
          targetSlotRef.current = MAX_PREY_INDEX;
          hasLockedTargetRef.current = true;
          vel *= 0.35;
        } else if (Math.abs(vel) <= 1.55) {
          const projected = pos + vel * 0.24;
          targetSlotRef.current = clampPreyIndex(projected);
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
      const clampedTarget = clampPreyIndex(targetSlot);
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
        : clampPreyIndex(wheelPosRef.current);
      animateToSlot(baseTarget + delta);
    },
    [animateToSlot]
  );

  const handleOpenDetailAtIndex = useCallback(
    (index: number) => {
      const clamped = clampPreyIndex(index);
      stopPhysicsLoop();
      soundFX.playWheelDetentTick(0.6);
      wheelPosRef.current = clamped;
      wheelVelRef.current = 0;
      targetSlotRef.current = clamped;
      hasLockedTargetRef.current = true;
      lastDetentSlotRef.current = clamped;
      setWheelPos(clamped);
      setIsDetailOpen(true);
    },
    [stopPhysicsLoop]
  );

  const handleCloseDetail = useCallback(() => {
    stopPhysicsLoop();
    soundFX.playWheelDetentTick(0.6);
    setIsDetailOpen(false);
  }, [stopPhysicsLoop]);

  // Preload neighbor prey sprites in a ±3 window around activeIndex when Detail Popup is open
  useEffect(() => {
    if (!isDetailOpen) return;
    const minIdx = Math.max(0, activeIndex - 3);
    const maxIdx = Math.min(MAX_PREY_INDEX, activeIndex + 3);
    for (let i = minIdx; i <= maxIdx; i++) {
      const rec = PREY_140_RECORDS[i];
      if (rec) {
        spriteSheetManager.getPreySprite({
          id: rec.id,
          tier: PREY_140_TIER_BY_ID[rec.id] ?? 1,
          externalPngUrl: getPrey140ImageUrl(rec.id),
        });
      }
    }
  }, [isDetailOpen, activeIndex]);

  // Measure the Left Aquarium Preview Stage when the Detail Popup opens (1:1 with SharkEvolutionAtlasModal)
  useEffect(() => {
    if (!isDetailOpen) return;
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
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateSize)
        : null;
    ro?.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isDetailOpen]);

  // Support Left/Right Arrow carousel stepping when Detail Popup is open, and Escape to close detail popup first
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isDetailOpen && e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        stepCarousel(-1);
      } else if (isDetailOpen && e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepCarousel(1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isDetailOpen) {
          handleCloseDetail();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDetailOpen, stepCarousel, handleCloseDetail, onClose]);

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
    if (
      !st.isDragging ||
      (st.pointerId !== null && e.pointerId !== st.pointerId)
    ) {
      return;
    }
    const now = performance.now();
    const totalDx = e.clientX - st.startX;
    const stepDeltaPx = e.clientX - st.lastX;
    const dtSample = Math.max(
      0.004,
      Math.min(0.08, (now - st.lastSampleMs) / 1000)
    );
    st.lastX = e.clientX;
    st.lastSampleMs = now;

    if (Math.abs(totalDx) > 4) {
      st.hasMoved = true;
    }

    const rawPos = st.startWheelPos - totalDx / WHEEL_PX_PER_SLOT;
    let boundedPos: number;
    if (rawPos < 0) {
      boundedPos = -Math.pow(-rawPos, 0.72) * 0.36;
    } else if (rawPos > MAX_PREY_INDEX) {
      boundedPos =
        MAX_PREY_INDEX + Math.pow(rawPos - MAX_PREY_INDEX, 0.72) * 0.36;
    } else {
      boundedPos = rawPos;
    }

    st.samples.push({ wheelPos: boundedPos, timeMs: now });
    while (st.samples.length > 10 && now - st.samples[0].timeMs > 120) {
      st.samples.shift();
    }

    const instantVel = -stepDeltaPx / WHEEL_PX_PER_SLOT / dtSample;
    const smoothedVel = wheelVelRef.current * 0.35 + instantVel * 0.65;
    const displayPos =
      wheelPosRef.current + (boundedPos - wheelPosRef.current) * 0.82;

    fireDetentTickIfCrossed(displayPos, smoothedVel);
    wheelPosRef.current = displayPos;
    wheelVelRef.current = smoothedVel;
    targetSlotRef.current = clampPreyIndex(displayPos);
    setWheelPos(displayPos);
  };

  const finishStagePointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (
      !st.isDragging ||
      (st.pointerId !== null && e.pointerId !== st.pointerId)
    ) {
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
    if (curPos < 0 || curPos > MAX_PREY_INDEX) {
      wheelVelRef.current = releaseVel * 0.35;
      animateToSlot(clampPreyIndex(curPos));
    } else if (Math.abs(releaseVel) > 1.35) {
      wheelVelRef.current = releaseVel;
      hasLockedTargetRef.current = false;
      startPhysicsLoop();
    } else {
      wheelVelRef.current = releaseVel;
      animateToSlot(clampPreyIndex(curPos));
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
      const impulse =
        Math.sign(dominantDelta) *
        Math.min(8.5, Math.max(2.2, Math.abs(dominantDelta) / 18));
      wheelVelRef.current = Math.max(
        -WHEEL_MAX_VELOCITY,
        Math.min(WHEEL_MAX_VELOCITY, wheelVelRef.current * 0.5 + impulse)
      );
      hasLockedTargetRef.current = false;
      startPhysicsLoop();
    }
  };

  // Compute visible 3D Rotary Carousel indices sorted back-to-front (1:1 with SharkEvolutionAtlasModal.tsx)
  const visibleCarouselIndices = useMemo(() => {
    const centerIdx = clampPreyIndex(wheelPos);
    const minIdx = Math.max(0, centerIdx - 3);
    const maxIdx = Math.min(MAX_PREY_INDEX, centerIdx + 3);
    const indices: number[] = [];
    for (let i = minIdx; i <= maxIdx; i++) {
      if (Math.abs(i - wheelPos) <= 2.25) {
        indices.push(i);
      }
    }
    indices.sort((a, b) => Math.abs(b - wheelPos) - Math.abs(a - wheelPos));
    return indices;
  }, [wheelPos]);

  const unlockedSharksCount = Math.max(
    1,
    metaSave.unlockedSharkIds?.length ?? 1
  );

  const stageCounts = useMemo(
    () => getPreyAtlasStageCounts(preyEatenCounts),
    [preyEatenCounts]
  );

  const unclaimedGoldSummary = useMemo(
    () =>
      getUnclaimedPreyGoldGeneSummary(
        preyEatenCounts,
        metaSave.claimedPreyGoldGeneIds
      ),
    [preyEatenCounts, metaSave.claimedPreyGoldGeneIds]
  );

  const handleClaimSingleGoldGene = useCallback(
    (preyId: string, speciesName: string, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (trialLockedInRun) return;
      const res = claimPreyGoldGeneReward(metaSave, preyId, {
        trialActive: Boolean(trialLockedInRun),
      });
      if (res.claimed && res.genesAwarded > 0) {
        soundFX.playEvolution();
        onClaimPreyGoldGenes?.(res.updatedSave, res.genesAwarded);
        setClaimToastText(
          t('prey_atlas_toast_claimed_single', {
            name: speciesName,
            genes: formatMetricNumber(res.genesAwarded),
          })
        );
      }
    },
    [metaSave, trialLockedInRun, onClaimPreyGoldGenes, t]
  );

  const handleClaimAllGoldGenes = useCallback(() => {
    if (trialLockedInRun) return;
    const res = claimAllPreyGoldGeneRewards(metaSave, {
      trialActive: Boolean(trialLockedInRun),
    });
    if (res.claimedCount > 0 && res.genesAwarded > 0) {
      soundFX.playEvolution();
      onClaimPreyGoldGenes?.(res.updatedSave, res.genesAwarded);
      setClaimToastText(
        t('prey_atlas_toast_claimed_batch', {
          count: formatMetricNumber(res.claimedCount),
          genes: formatMetricNumber(res.genesAwarded),
        })
      );
    }
  }, [metaSave, trialLockedInRun, onClaimPreyGoldGenes, t]);

  useEffect(() => {
    if (!claimToastText) return;
    const timer = window.setTimeout(() => setClaimToastText(null), 2600);
    return () => window.clearTimeout(timer);
  }, [claimToastText]);

  const preyGridNodes = useMemo(
    () =>
      PREY_140_RECORDS.map((rec, idx) => {
        const stage = getPreyAtlasStage(rec.id, preyEatenCounts);
        const unlocked = stage >= 1;
        const eatenCount = getPreySpeciesEatenCount(rec.id, preyEatenCounts);
        const tier = PREY_140_TIER_BY_ID[rec.id] ?? 1;
        const speciesName = translate(`prey_140_${rec.id}`, lang);
        const goldReward = computePreyGoldGeneReward(rec.id);
        const isGoldClaimed = isPreyGoldGeneClaimed(
          rec.id,
          metaSave.claimedPreyGoldGeneIds
        );
        const canClaimGoldNow =
          !trialLockedInRun &&
          canClaimPreyGoldGene(
            rec.id,
            preyEatenCounts,
            metaSave.claimedPreyGoldGeneIds
          );

        return (
          <button
            key={rec.id}
            type="button"
            data-testid={`prey-card-${rec.id}`}
            data-unlocked={unlocked ? 'true' : 'false'}
            data-stage={String(stage)}
            onClick={() => handleOpenDetailAtIndex(idx)}
            className="group relative h-[114px] sm:h-[124px] w-full flex flex-col justify-between text-left transition-transform cursor-pointer overflow-hidden hover:brightness-115 active:scale-[0.98]"
            style={{
              backgroundImage: PREY_CARD_ARMOR_BY_STAGE[stage],
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
              contentVisibility: 'auto',
              containIntrinsicSize: 'auto 124px',
            }}
          >
            {/* Top Chamfered Header Slot: Left Tier Socket (26% width) + Right Name/Lock Socket (74% width) */}
            <div className="relative z-10 w-full h-[21.5%] flex items-center px-[5%] pt-[1%]">
              <div className="w-[26%] flex items-center justify-center shrink-0">
                <span
                  className={`text-[10px] sm:text-[11px] font-mono font-black leading-none ${
                    stage === 3
                      ? 'text-[#fde047] drop-shadow-[0_0_6px_rgba(250,204,21,0.55)]'
                      : stage === 2
                      ? 'text-[#f1f5f9] drop-shadow-[0_0_6px_rgba(226,232,240,0.5)]'
                      : unlocked
                      ? 'text-[#67e8f9] drop-shadow-[0_0_6px_rgba(0,240,255,0.45)]'
                      : 'text-[#6b8fa8]'
                  }`}
                >
                  {unlocked ? `T${tier}` : '???'}
                </span>
              </div>

              <div className="w-[74%] pl-1.5 pr-1 flex items-center justify-end min-w-0 overflow-hidden">
                {unlocked ? (
                  <div
                    className={`w-full min-w-0 overflow-hidden text-right text-[10.5px] sm:text-[11.5px] font-bold ${
                      stage === 3
                        ? 'text-[#fef08a]'
                        : stage === 2
                        ? 'text-[#f8fafc]'
                        : 'text-[#e6f9ff]'
                    }`}
                  >
                    <AutoMarqueeSpan align="center">
                      {speciesName}
                    </AutoMarqueeSpan>
                  </div>
                ) : (
                  <span className="flex items-center gap-0.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#88adc7] shrink-0">
                    <LockPadlockSvg
                      size={10}
                      className="text-[#67e8f9]/85"
                    />
                    <span>
                      {eatenCount > 0
                        ? `${eatenCount}/${PREY_ATLAS_STAGE_1_THRESHOLD}`
                        : t('prey_atlas_card_locked')}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Center Specimen Chamber: Vibrant Thumbnail (Stage >= 1) vs Deep-Sea Silhouette (Stage 0 < 10) */}
            <div className="relative z-10 w-full h-[57%] px-2.5 py-1 flex items-center justify-center">
              <div
                className={`pointer-events-none absolute inset-x-4 inset-y-1.5 rounded-full transition ${
                  stage === 3
                    ? 'bg-[#fbbf24]/24 group-hover:bg-[#fbbf24]/34'
                    : stage === 2
                    ? 'bg-[#e2e8f0]/20 group-hover:bg-[#e2e8f0]/30'
                    : unlocked
                    ? 'bg-[#00f0ff]/16 group-hover:bg-[#00f0ff]/26'
                    : 'bg-[#38bdf8]/12 group-hover:bg-[#38bdf8]/20'
                }`}
              />
              <img
                src={getPrey140ImageUrl(rec.id)}
                alt={unlocked ? speciesName : t('prey_atlas_card_locked')}
                loading="lazy"
                decoding="async"
                draggable={false}
                referrerPolicy="no-referrer"
                className={`relative z-10 max-w-[84%] max-h-[88%] object-contain select-none transition-transform duration-200 group-hover:scale-105 ${
                  unlocked ? 'opacity-100' : 'opacity-92 brightness-0'
                }`}
              />

              {/* Stage 3 Gold Frame Unclaimed Gene Bounty Badge */}
              {canClaimGoldNow && (
                <span
                  data-testid={`prey-card-claim-badge-${rec.id}`}
                  onClick={(e) =>
                    handleClaimSingleGoldGene(rec.id, speciesName, e)
                  }
                  className="absolute top-0.5 right-1.5 z-20 px-1.5 py-0.5 rounded bg-[#fbbf24] text-[#241201] font-mono font-black text-[8.5px] sm:text-[9px] leading-none shadow-[0_2px_6px_rgba(0,0,0,0.85)] animate-bounce"
                >
                  {t('prey_atlas_gold_gene_card_tag', {
                    genes: formatMetricNumber(goldReward.totalGenes),
                  })}
                </span>
              )}
            </div>

            {/* Bottom Chamfered Footer Slot: Stage Progression (10 -> 99 -> 199) or Habitat Depth Hint */}
            <div
              className={`relative z-10 w-full h-[21.5%] px-2 pb-[1%] flex items-center justify-center text-center text-[9.5px] sm:text-[10.5px] font-mono font-bold leading-none overflow-hidden ${
                stage === 3
                  ? 'text-[#fde047]'
                  : stage === 2
                  ? 'text-[#e2e8f0]'
                  : unlocked
                  ? 'text-[#5eead4]'
                  : 'text-[#7397b0]'
              }`}
            >
              <AutoMarqueeSpan align="center">
                {stage === 3
                  ? isGoldClaimed
                    ? `${t('prey_atlas_stage_3_badge', {
                        count: formatMetricNumber(eatenCount),
                      })} · ✓`
                    : t('prey_atlas_stage_3_badge', {
                        count: formatMetricNumber(eatenCount),
                      })
                  : stage === 2
                  ? t('prey_atlas_stage_2_badge', {
                      cur: formatMetricNumber(eatenCount),
                      req: formatMetricNumber(PREY_ATLAS_STAGE_3_THRESHOLD),
                    })
                  : stage === 1
                  ? t('prey_atlas_stage_1_badge', {
                      cur: formatMetricNumber(eatenCount),
                      req: formatMetricNumber(PREY_ATLAS_STAGE_2_THRESHOLD),
                    })
                  : t('prey_atlas_card_depth_hint', {
                      min: formatMetricNumber(rec.realMinDepth),
                      max: formatMetricNumber(rec.realMaxDepth),
                    })}
              </AutoMarqueeSpan>
            </div>
          </button>
        );
      }),
    [
      preyEatenCounts,
      metaSave.claimedPreyGoldGeneIds,
      trialLockedInRun,
      lang,
      t,
      handleOpenDetailAtIndex,
      handleClaimSingleGoldGene,
    ]
  );

  return (
    <div
      data-testid="prey-atlas-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02070e]/92 p-1 sm:p-2.5 overflow-hidden select-none"
      onClick={onClose}
    >
      {/* Widescreen 16:9 Sci-Fi Command Console Frame */}
      <div
        className="relative w-[min(99vw,1060px)] h-[min(96dvh,590px)] min-h-[340px] flex flex-col overflow-hidden"
        style={{
          backgroundImage: `url('${MODAL_FRAME_URL}')`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Row: Real Flex Row (12.6% height, min 38px) so Left Switch Button, Center Title, and Right Close Button NEVER overlap each other or the grid below on any viewport */}
        <div className="relative z-30 shrink-0 h-[12.6%] min-h-[38px] max-h-[50px] flex items-center justify-between gap-1.5 px-[4.4%] pt-[1%]">
          <div className="shrink-0 flex items-center">
            {onSwitchToSharkAtlas && (
              <button
                type="button"
                data-testid="switch-to-shark-atlas-tab"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.6);
                  onSwitchToSharkAtlas();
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
                  {t('prey_atlas_tab_sharks', {
                    unlocked: unlockedSharksCount,
                  })}
                </span>
              </button>
            )}
          </div>

          {/* Center Slot: Top Trapezoidal Sci-Fi Tech Header Plate (Title + 3-Stage Mastery Progress) */}
          <div className="pointer-events-none flex-1 min-w-0 flex flex-col items-center justify-center px-1 overflow-hidden">
            <span className="font-display text-[10px] sm:text-xs md:text-sm font-bold tracking-[0.1em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)] whitespace-nowrap overflow-hidden w-full leading-tight">
              <AutoMarqueeSpan align="center">
                {t('prey_atlas_crest_title')}
              </AutoMarqueeSpan>
            </span>
            <span className="text-[8.5px] sm:text-[10px] font-mono font-bold text-[#7ee8fa] whitespace-nowrap overflow-hidden w-full leading-none mt-0.5">
              <AutoMarqueeSpan align="center">
                {t('prey_atlas_progress_label', {
                  unlocked: unlockedSpeciesCount,
                  total: totalSpeciesCount,
                  pct: progressPct,
                })}{' '}
                ·{' '}
                {t('prey_atlas_stage_summary', {
                  s1: stageCounts.stage1PlusCount,
                  s2: stageCounts.stage2PlusCount,
                  s3: stageCounts.stage3GoldCount,
                })}
              </AutoMarqueeSpan>
            </span>
          </div>

          {/* Right Slot: Claim All Gold Genes + Open Shop + Close Button */}
          <div className="shrink-0 flex items-center gap-1.5">
            {!trialLockedInRun && unclaimedGoldSummary.unclaimedCount > 0 && (
              <button
                type="button"
                data-testid="claim-all-prey-gold-genes-btn"
                onClick={handleClaimAllGoldGenes}
                className="flex items-center justify-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[9px] sm:text-[10.5px] font-black text-[#241201] hover:brightness-115 active:scale-95 transition cursor-pointer whitespace-nowrap animate-pulse"
                style={{
                  backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                <span>
                  {t('prey_atlas_btn_claim_all_gold', {
                    genes: formatMetricNumber(unclaimedGoldSummary.totalClaimableGenes),
                    count: formatMetricNumber(unclaimedGoldSummary.unclaimedCount),
                  })}
                </span>
              </button>
            )}

            {onOpenShop && (
              <button
                type="button"
                data-testid="prey-atlas-open-shop-btn"
                onClick={() => {
                  soundFX.playWheelDetentTick(0.6);
                  onOpenShop('GENE_BUNDLES');
                }}
                className="hidden sm:flex items-center justify-center gap-1 px-2.5 py-1 sm:py-1.5 text-[9px] sm:text-[10.5px] font-bold text-[#e6f9ff] hover:brightness-125 active:scale-95 transition cursor-pointer whitespace-nowrap"
                style={{
                  backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                  backgroundSize: '100% 100%',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                <span>{t('shop_btn_open_shop_short')}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="close-prey-atlas-btn"
              aria-label={t('evo_close')}
              onClick={onClose}
              className="shrink-0 flex items-center justify-center gap-1 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[9.5px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
              style={{
                backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <MetallicCloseSvg size={11} />
              <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
                {t('evo_close')}
              </span>
            </button>
          </div>
        </div>

        {/* Floating Gene Bounty Claim Toast */}
        {claimToastText && (
          <div
            data-testid="prey-atlas-claim-toast"
            className="pointer-events-none absolute top-[13%] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-lg bg-[#051a2e]/95 border border-[#fbbf24] text-[#fde047] font-display font-black text-xs sm:text-sm shadow-[0_6px_20px_rgba(0,0,0,0.85)] whitespace-nowrap"
          >
            {claimToastText}
          </div>
        )}

        {/* Main Recessed Console Viewport — Direct 6-Column Specimen Grid */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.6%] sm:mx-[4.8%] mt-0.5 overflow-hidden">
          <div
            data-testid="prey-atlas-grid"
            className="flex-1 min-h-0 overflow-y-auto pr-0.5 grid grid-cols-2 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5 content-start"
          >
            {preyGridNodes}
          </div>

          {/* ==================== SECONDARY PREY DETAIL POPUP MODAL ====================
           * - Narrowed sci-fi metallic border (`NarrowDetailPopupFrameSvg`)
           * - Left column reuses Shark Evolution's full interactive 3D Rotary Aquarium Stage:
           *   horizontal pointer drag/swipe, mouse-wheel inertia, 2-phase viscous damping + spring detent,
           *   neighbor specimen 3D coverflow arc, top 3D step chevrons, and real-time right dossier linkage!
           * - Right column focuses cleanly on the species text description (`descKey`)
           * =========================================================================== */}
          {isDetailOpen && selectedRecord && (
            <div
              data-testid="prey-detail-popup"
              className="absolute inset-0 z-40 flex items-center justify-center bg-[#01060d]/92 p-1.5 sm:p-2.5"
              onClick={handleCloseDetail}
            >
              <div
                className="relative w-[min(94vw,840px)] h-[min(84dvh,430px)] min-h-[280px] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Narrow-Bezel Chamfered Metallic Sci-Fi Frame */}
                <NarrowDetailPopupFrameSvg />

                {(() => {
                  const stage = getPreyAtlasStage(
                    selectedRecord.id,
                    preyEatenCounts
                  );
                  const isUnlocked = stage >= 1;
                  const eatenCount = getPreySpeciesEatenCount(
                    selectedRecord.id,
                    preyEatenCounts
                  );
                  const tier = PREY_140_TIER_BY_ID[selectedRecord.id] ?? 1;
                  const goldReward = computePreyGoldGeneReward(
                    selectedRecord.id
                  );
                  const isGoldClaimed = isPreyGoldGeneClaimed(
                    selectedRecord.id,
                    metaSave.claimedPreyGoldGeneIds
                  );
                  const canClaimGoldNow =
                    !trialLockedInRun &&
                    canClaimPreyGoldGene(
                      selectedRecord.id,
                      preyEatenCounts,
                      metaSave.claimedPreyGoldGeneIds
                    );
                  const habitTagLabel = t(goldReward.i18nTagKey);

                  const categoryLabel = getLocalizedCategoryLabel(
                    selectedRecord.category,
                    t
                  );

                  const localizedSpeciesName = translate(
                    `prey_140_${selectedRecord.id}`,
                    lang
                  );
                  const localizedSizeClass =
                    selectedRecord.sizeClass === '巨型'
                      ? t('prey_size_colossal')
                      : selectedRecord.sizeClass;

                  const isBoss = Boolean(selectedFullConfig?.isBoss);
                  const isAggressive =
                    (selectedFullConfig?.damageOnFail ?? 0) > 0 || tier >= 18;
                  const behaviorLabel = isBoss
                    ? t('prey_atlas_behavior_boss')
                    : isAggressive
                    ? t('prey_atlas_behavior_counter')
                    : t('prey_atlas_behavior_gentle');

                  const fullDescription = translate(
                    selectedRecord.descKey,
                    lang
                  );

                  return (
                    <div className="relative z-10 flex-1 min-h-0 m-[12px] sm:m-[18px] atlas-split-container gap-2.5 sm:gap-4 overflow-hidden">
                      {/* ==================== LEFT (50%): REUSED SHARK EVOLUTION 3D ROTARY AQUARIUM STAGE ==================== */}
                      <div
                        className="h-full min-h-0 min-w-0 flex flex-col justify-between rounded-xl border border-[#00f0ff]/32 relative overflow-hidden"
                        style={{
                          backgroundImage: `url('${AQUARIUM_PEDESTAL_URL}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      >
                        <div
                          ref={stageRef}
                          data-testid="prey-detail-preview-stage"
                          onPointerDown={handleStagePointerDown}
                          onPointerMove={handleStagePointerMove}
                          onPointerUp={finishStagePointerDrag}
                          onPointerCancel={finishStagePointerDrag}
                          onWheel={handleStageWheel}
                          className="relative flex-1 min-h-0 min-w-0 overflow-hidden touch-none cursor-grab active:cursor-grabbing flex flex-col justify-between"
                        >
                          {/* 1. Full-Stage 3D Holographic Rotary Prey Carousel Inside Pedestal */}
                          <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            {visibleCarouselIndices.map((idx) => {
                              const itemRec = PREY_140_RECORDS[idx];
                              if (!itemRec) return null;
                              const offset = idx - wheelPos;
                              const absOff = Math.abs(offset);
                              const norm = Math.max(
                                -1.0,
                                Math.min(1.0, offset / 1.72)
                              );
                              const angleRad = norm * (Math.PI * 0.48);

                              const centerX = stageSize.w * 0.5;
                              const centerY = stageSize.h * 0.54;
                              const maxHalfSpan = stageSize.w * 0.455;

                              const xPos =
                                centerX + Math.sin(angleRad) * maxHalfSpan;
                              const depthCos = Math.cos(angleRad);
                              const yArc =
                                centerY -
                                (1.0 - depthCos) *
                                  Math.min(30.0, stageSize.h * 0.115);

                              const primaryDrop = Math.min(1.0, absOff) * 0.44;
                              const secondaryDrop =
                                Math.max(0.0, absOff - 1.0) * 0.18;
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

                              const itemUnlocked = isPreySpeciesUnlocked(
                                itemRec.id,
                                preyEatenCounts
                              );
                              const isCenter = absOff < 0.38;
                              const baseSpriteW = Math.max(
                                140,
                                Math.round(
                                  Math.min(
                                    stageSize.w * 0.58,
                                    stageSize.h * 0.68
                                  )
                                )
                              );
                              const baseSpriteH = Math.round(
                                baseSpriteW * 0.64
                              );

                              return (
                                <div
                                  key={itemRec.id}
                                  data-testid={`prey-carousel-item-${itemRec.id}`}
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
                                      ? itemUnlocked
                                        ? 'drop-shadow(0 0 14px rgba(0,240,255,0.6))'
                                        : 'drop-shadow(0 0 8px rgba(56,189,248,0.32))'
                                      : 'drop-shadow(0 4px 8px rgba(0,0,0,0.72))',
                                  }}
                                  className="pointer-events-auto absolute flex flex-col items-center justify-center cursor-pointer select-none"
                                >
                                  <SharkFormCanvasPreview
                                    preyId={itemRec.id}
                                    width={baseSpriteW}
                                    height={baseSpriteH}
                                    locked={!itemUnlocked}
                                    animate={isCenter}
                                    heroStage={isCenter}
                                  />
                                  {!isCenter && (
                                    <span
                                      style={{
                                        marginTop: '-6px',
                                      }}
                                      className="px-1.5 py-0.5 rounded-full bg-black/75 text-white/90 font-mono font-black text-[9px] sm:text-[10px] leading-none"
                                    >
                                      #{idx + 1}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* 2. Top Floating Prey Name & Status Bar + Left/Right 3D Step Chevrons */}
                          <div className="relative z-40 flex items-center gap-1.5 px-2.5 pt-2">
                            <button
                              type="button"
                              data-testid="prey-carousel-prev-btn"
                              aria-label={t('prey_atlas_btn_prev')}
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

                            <div className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#020a1a]/85 border border-[#00f0ff]/32 flex flex-col items-center justify-center text-center">
                              <div className="flex items-center justify-center gap-1.5 leading-none whitespace-nowrap">
                                <span className="font-mono font-black text-[9.5px] sm:text-[10.5px] text-[#00f0ff]">
                                  {isUnlocked ? `T${tier}` : '???'} · #{activeIndex + 1}/{TOTAL_PREY}
                                </span>
                                {isUnlocked ? (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full font-black text-[8.5px] sm:text-[9px] leading-none ${
                                      stage === 3
                                        ? 'bg-amber-400 text-[#241201]'
                                        : stage === 2
                                        ? 'bg-slate-200 text-slate-900'
                                        : 'bg-emerald-500/85 text-white'
                                    }`}
                                  >
                                    {t('prey_atlas_card_eaten', {
                                      count: formatMetricNumber(eatenCount),
                                    })}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-white/75 font-mono font-black text-[8.5px] sm:text-[9px] leading-none">
                                    {t('prey_atlas_stage_0_badge', {
                                      cur: formatMetricNumber(eatenCount),
                                      req: formatMetricNumber(PREY_ATLAS_STAGE_1_THRESHOLD),
                                    })}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-center gap-1.5 w-full max-w-full overflow-hidden mt-0.5">
                                <span
                                  data-testid="prey-carousel-hero-name"
                                  className="min-w-0 max-w-full overflow-hidden font-display text-xs sm:text-sm md:text-base font-black text-white tracking-wide leading-tight whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
                                >
                                  <AutoMarqueeSpan align="center">
                                    {isUnlocked ? localizedSpeciesName : '???'}
                                  </AutoMarqueeSpan>
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              data-testid="prey-carousel-next-btn"
                              aria-label={t('prey_atlas_btn_next')}
                              disabled={activeIndex >= MAX_PREY_INDEX}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (activeIndex < MAX_PREY_INDEX) {
                                  stepCarousel(1);
                                }
                              }}
                              className={`w-7 h-7 sm:w-8 sm:h-8 shrink-0 flex items-center justify-center transition ${
                                activeIndex < MAX_PREY_INDEX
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

                          {/* 3. Bottom Pedestal Telemetry Plaques (Category + Standard Body Length) */}
                          <div className="relative z-40 w-full flex items-center justify-between gap-1.5 px-2.5 pb-2">
                            <span
                              className="px-2.5 py-1 text-[9.5px] sm:text-[10.5px] font-display font-bold text-[#67e8f9] whitespace-nowrap"
                              style={{
                                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              {isUnlocked ? categoryLabel : '???'}
                            </span>

                            <span
                              className="px-2.5 py-1 text-[9.5px] sm:text-[10.5px] font-mono font-bold text-[#cde8f7] whitespace-nowrap"
                              style={{
                                backgroundImage: `url('${BOUNTY_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              {isUnlocked
                                ? t('prey_atlas_detail_std_length', {
                                    len: formatStandardBodyLength(
                                      selectedRecord.bodyLengthCm
                                    ),
                                    size: localizedSizeClass,
                                  })
                                : t('prey_atlas_detail_size_class', {
                                    size: '???',
                                  })}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* ==================== RIGHT (50%): 3-STAGE MASTERY + HABIT RARITY + ECOLOGICAL DOSSIER + GOLD GENE EXCHANGE ==================== */}
                      <div className="h-full min-h-0 min-w-0 flex flex-col justify-between gap-1.5 overflow-hidden">
                        {/* Zone 1: Species Name + Schooling Habit Rarity Tag */}
                        <div className="shrink-0 flex items-center justify-between gap-2 pt-0.5">
                          <h3
                            data-testid="prey-detail-title"
                            className="min-w-0 flex-1 overflow-hidden font-display text-sm sm:text-base md:text-lg font-black text-[#e6f9ff] tracking-wide drop-shadow-[0_0_10px_rgba(0,240,255,0.35)]"
                          >
                            <AutoMarqueeSpan align="start">
                              {isUnlocked
                                ? localizedSpeciesName
                                : t('prey_atlas_detail_unknown_title')}
                            </AutoMarqueeSpan>
                          </h3>
                          <span className="shrink-0 px-2 py-0.5 rounded bg-[#072238] border border-[#fbbf24]/55 text-[#fde047] font-mono font-bold text-[9.5px] sm:text-[10.5px] whitespace-nowrap">
                            {habitTagLabel}
                          </span>
                        </div>

                        {/* Zone 1.5: 3-Stage Mastery Progress Bar (10 / 99 / 199) */}
                        <div className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#041224]/92 border border-[#00f0ff]/28 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono font-bold">
                            <span
                              className={
                                stage >= 1 ? 'text-[#22d3ee]' : 'text-[#6487a1]'
                              }
                            >
                              {stage >= 1 ? '✓ ' : ''}
                              {t('prey_atlas_stage_step_1')}
                            </span>
                            <span
                              className={
                                stage >= 2 ? 'text-[#f1f5f9]' : 'text-[#6487a1]'
                              }
                            >
                              {stage >= 2 ? '✓ ' : ''}
                              {t('prey_atlas_stage_step_2')}
                            </span>
                            <span
                              className={
                                stage >= 3 ? 'text-[#fde047]' : 'text-[#6487a1]'
                              }
                            >
                              {stage >= 3 ? '✓ ' : ''}
                              {t('prey_atlas_stage_step_3')}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[#092138] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                stage === 3
                                  ? 'bg-gradient-to-r from-[#f59e0b] to-[#fde047]'
                                  : stage === 2
                                  ? 'bg-gradient-to-r from-[#38bdf8] to-[#f1f5f9]'
                                  : 'bg-gradient-to-r from-[#06b6d4] to-[#34d399]'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (eatenCount / PREY_ATLAS_STAGE_3_THRESHOLD) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="text-[8.5px] sm:text-[9.5px] font-mono text-[#9ec5dc] overflow-hidden">
                            <AutoMarqueeSpan align="start">
                              {t('prey_atlas_gold_formula_hint', {
                                tier: goldReward.tier,
                                base: formatMetricNumber(goldReward.baseGenes),
                                habit: `${goldReward.multiplier}x`,
                                total: formatMetricNumber(goldReward.totalGenes),
                              })}
                            </AutoMarqueeSpan>
                          </div>
                        </div>

                        {/* Zone 2: Full-Body Ecological Description Panel (Unlocked at Stage 1 >= 10 devoured) */}
                        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                          <DossierBoxFrameSvg />

                          <div
                            data-testid="prey-detail-description"
                            className="relative z-10 flex-1 min-h-0 px-3 py-2 sm:px-3.5 sm:py-2.5 overflow-y-auto text-[11px] sm:text-[13px] leading-relaxed text-[#dff4ff] font-medium flex flex-col justify-start gap-1.5"
                          >
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] sm:text-[12px] font-bold text-[#67e8f9]">
                              <span>
                                {t('prey_atlas_intro_temperament', {
                                  val: isUnlocked
                                    ? behaviorLabel
                                    : t('prey_atlas_behavior_unknown'),
                                })}
                              </span>
                              <span className="text-[#5eead4]">
                                {isUnlocked
                                  ? t('prey_atlas_intro_depth', {
                                      min: formatMetricNumber(selectedRecord.realMinDepth),
                                      max: formatMetricNumber(selectedRecord.realMaxDepth),
                                    })
                                  : t('prey_atlas_intro_depth_unknown')}
                              </span>
                            </div>

                            {isUnlocked ? (
                              <p>{fullDescription}</p>
                            ) : (
                              <p className="text-[#7fa7c4]">
                                {t('prey_atlas_dossier_unknown')}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Zone 3: Bottom Action Row — Gold Frame Gene Claim Button + Back to Atlas Button */}
                        <div className="shrink-0 flex items-center justify-between gap-2 pt-0.5">
                          {canClaimGoldNow ? (
                            <button
                              type="button"
                              data-testid="prey-detail-claim-gold-gene-btn"
                              onClick={() =>
                                handleClaimSingleGoldGene(
                                  selectedRecord.id,
                                  localizedSpeciesName
                                )
                              }
                              className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-black text-[#241201] hover:brightness-115 active:scale-95 transition cursor-pointer overflow-hidden"
                              style={{
                                backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                              }}
                            >
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={13} />
                              <span className="min-w-0 overflow-hidden">
                                <AutoMarqueeSpan align="center">
                                  {t('prey_atlas_btn_claim_gold_gene', {
                                    genes: formatMetricNumber(goldReward.totalGenes),
                                  })}
                                </AutoMarqueeSpan>
                              </span>
                            </button>
                          ) : stage === 3 && isGoldClaimed ? (
                            <div
                              data-testid="prey-detail-gold-gene-claimed-pill"
                              className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-1 sm:py-1.5 rounded bg-[#06241f]/90 border border-[#34d399]/45 text-[10px] sm:text-xs font-mono font-bold text-[#6ee7b7] overflow-hidden"
                            >
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                              <span className="min-w-0 overflow-hidden">
                                <AutoMarqueeSpan align="center">
                                  ✓{' '}
                                  {t('prey_atlas_btn_gold_gene_claimed', {
                                    genes: formatMetricNumber(goldReward.totalGenes),
                                  })}
                                </AutoMarqueeSpan>
                              </span>
                            </div>
                          ) : (
                            <div
                              data-testid="prey-detail-gold-gene-locked-pill"
                              className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded bg-[#051324]/90 border border-[#38bdf8]/25 text-[9.5px] sm:text-[11px] font-mono font-bold text-[#9ec5dc] overflow-hidden"
                            >
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                              <span className="min-w-0 overflow-hidden">
                                <AutoMarqueeSpan align="center">
                                  {t('prey_atlas_btn_gold_gene_locked', {
                                    genes: formatMetricNumber(goldReward.totalGenes),
                                    cur: formatMetricNumber(eatenCount),
                                  })}
                                </AutoMarqueeSpan>
                              </span>
                            </div>
                          )}

                          <button
                            type="button"
                            data-testid="prey-detail-close-btn"
                            onClick={handleCloseDetail}
                            className="shrink-0 px-3.5 sm:px-5 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-black text-[#03221c] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
                            style={{
                              backgroundImage: `url('${EMERALD_BTN_PLATE_URL}')`,
                              backgroundSize: '100% 100%',
                              backgroundRepeat: 'no-repeat',
                            }}
                          >
                            {t('prey_atlas_btn_back')}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Bezel Height Spacer (Relative to modal height, never width) */}
        <div className="shrink-0 h-[6.2%] min-h-[12px] max-h-[24px]" aria-hidden="true" />
      </div>
    </div>
  );
};
