import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundFX } from '../game/audio';
import { Lang } from '../game/i18n';
import { computeEvolvedSharkStats } from '../game/rules';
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
  LINEAGE_META,
  SHARK_EVOLUTION_FORMS,
  SharkMetaSaveData,
} from '../game/sharkEvolutionConfig';
import { SharkFormCanvasPreview } from './SharkFormCanvasPreview';
import { getLineageUiIconKey, UiAtlasIcon } from './UiAtlasIcon';
import { spriteSheetManager } from '../game/spriteSheetManager';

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
  onClose: () => void;
}

const TOTAL_SHARKS = SHARK_EVOLUTION_FORMS.length; // 48
const ARC_OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

/**
 * iPhone Alarm Clock (UIPickerView) Drum Physics Constants:
 * - UIKit UIScrollViewDecelerationRateNormal = 0.998/ms (~2.00 s^-1)
 * - UIPickerView drum with magnetic detent ratchet = 0.9978/ms (lambda = 2.20 s^-1)
 * - Natural stopping distance for release velocity v0 (slots/s): delta = v0 / IPHONE_PICKER_DECEL_LAMBDA
 */
const IPHONE_PICKER_DECEL_LAMBDA = 2.2;
const IPHONE_PICKER_PX_PER_SLOT = 48; // 48px drag = 1 shark slot (matches iPhone 44-48pt picker row pitch)
const IPHONE_PICKER_MAX_VELOCITY = 38; // max slots/sec on multi-flick momentum stacking

function wrapIndex(idx: number): number {
  return ((idx % TOTAL_SHARKS) + TOTAL_SHARKS) % TOTAL_SHARKS;
}

/** Shortest signed distance on the 48-shark ring from current wrapped index to target index */
function shortestRingDelta(fromIdx: number, toIdx: number): number {
  let d = wrapIndex(toIdx) - wrapIndex(fromIdx);
  if (d > TOTAL_SHARKS / 2) d -= TOTAL_SHARKS;
  if (d < -TOTAL_SHARKS / 2) d += TOTAL_SHARKS;
  return d;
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

/**
 * Condenses verbose flavor clauses in shark trait descriptions while keeping 100% of numeric stats
 * so trait text always fits cleanly inside the Evolution tactical card without clipping or ellipsis.
 */
function formatConciseSharkTrait(
  traitZh: string,
  traitEn: string,
  isEn: boolean
): string {
  if (isEn) {
    return traitEn
      .replace(/^Ultimate #48 Apex God!\s*/i, '')
      .replace(/\bBase Bite Tier\s+/gi, 'Bite ')
      .replace(/\bBite Tier\s+/gi, 'Bite ')
      .replace(/\bBase HP\b/gi, 'HP')
      .replace(/\bswim speed\b/gi, 'speed')
      .replace(/\bboost energy (cost|drain|consumption)\b/gi, 'boost cost')
      .replace(/\bboost energy recovery\b/gi, 'boost regen')
      .replace(/\b(feeding )?score multiplier\b/gi, 'Score')
      .replace(/\bGold Frenzy duration\b/gi, 'Frenzy')
      .replace(/\bmagnet radius\b/gi, 'magnet')
      .replace(/\bhunger HP drain( rate)?\b/gi, 'hunger drain')
      .replace(/\bcoin & gene\b/gi, 'Coin/Gene')
      .replace(/!+$/g, '');
  }
  return traitZh
    .replace(
      /^(浅海珊瑚礁完美拟态，|初具真鲨流线体型，|体表霓虹侧线感应猎物，|加固初代合金骨骼，|宽阔锤头具备超强电感应，|海洋中游速最快的真鲨之一，|蒸汽动力核心持续增压，|体内流淌滚烫岩浆，|经典深海霸主！|史前巨型剑齿觉醒，|修长尾鳍产生音爆推进，|全身覆盖钛合金装甲，|头部演化为巨型章鱼触手群，|史前海洋绝对霸主！|浑身流淌强酸辐射液，|流线超导推进躯体，|极寒晶甲减缓代谢，|周身环绕紫电引力场，|大陆架岩石重甲护体，|全身复眼洞察深渊，|超时空曲率引擎加持，|周身环绕黑洞漩涡，|化龙觉醒！|重装无畏舰躯体，|数字化幽灵躯体，|黄金海皇真身，|融合克拉肯巨妖基因，|体内孕育璀璨星河，|终极机械降神！|完全体沧溟海龙形态！|化身恒星烈阳照亮万米深渊，|奥术圣光护体，|无视深海高压代谢，|展开天界极光神翼，|48形态终极毕业古神！)/,
      ''
    )
    .replace(/基础咬合阶位(直达|提升至|达)\s*/g, '咬合 ')
    .replace(/咬合阶位(稳固提升至|达)?\s*/g, '咬合 ')
    .replace(/基础生命(高达|达)\s*/g, '生命 ')
    .replace(/基础游速\s*/g, '游速 ')
    .replace(/冲刺(能量消耗|能耗)降低\s*/g, '冲刺能耗 -')
    .replace(/饥饿(掉血速率|代谢|消耗|掉血)(降低|减缓)\s*/g, '饥饿 -')
    .replace(/(连击捕食|捕食)?得分倍率(提升至)?\s*/g, '得分 ')
    .replace(/（\+\d+%）/g, '')
    .replace(/(金币与基因吸附范围|磁吸范围|磁吸半径|全屏磁吸)\s*/g, '磁吸 ')
    .replace(/(金币与基因|基因与金币)(获取|收益)额外(提升)?\s*/g, '双币收益 ')
    .replace(/黄金狂暴时长(延长)?\s*/g, '狂暴时长 ')
    .replace(/翻倍（2\.0x）/g, ' 2.0x')
    .replace(/！+$/g, '');
}

function formatCompactMilestoneScore(n: number, isEn: boolean): string {
  if (n >= 100000) {
    return isEn
      ? `${(n / 1000).toFixed(0)}k`
      : `${+(n / 10000).toFixed(1)}万`;
  }
  return n.toLocaleString();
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

  const [wheelPos, setWheelPos] = useState<number>(initialIndex);
  const wheelPosRef = useRef<number>(initialIndex);
  const wheelVelRef = useRef<number>(0); // slots per second
  const targetSlotRef = useRef<number | null>(null);
  const lastDetentSlotRef = useRef<number>(initialIndex);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const activeIndex = wrapIndex(Math.round(wheelPos));

  const dragStateRef = useRef<{
    isDragging: boolean;
    pointerId: number | null;
    startX: number;
    startTimeMs: number;
    startWheelPos: number;
    inheritedVel: number;
    samples: TouchHistorySample[];
    hasMoved: boolean;
  }>({
    isDragging: false,
    pointerId: null,
    startX: 0,
    startTimeMs: 0,
    startWheelPos: initialIndex,
    inheritedVel: 0,
    samples: [],
    hasMoved: false,
  });
  const lastWheelTimeRef = useRef<number>(0);

  const fireDetentTickIfCrossed = useCallback((newPos: number, currentVel: number) => {
    const curDetent = Math.round(newPos);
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
   * iPhone Alarm Clock (UIPickerView) 60FPS Drum Deceleration & Magnetic Detent Lock-In Loop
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
      const target =
        targetSlotRef.current !== null
          ? targetSlotRef.current
          : Math.round(pos + vel / IPHONE_PICKER_DECEL_LAMBDA);
      targetSlotRef.current = target;

      const rem = target - pos;
      const absRem = Math.abs(rem);

      if (absRem > 0.26) {
        const baseExpVel = rem * IPHONE_PICKER_DECEL_LAMBDA;
        const ratchetMod = 1 + 0.075 * Math.cos(2 * Math.PI * pos);
        const desiredVel = baseExpVel * ratchetMod;
        vel += (desiredVel - vel) * Math.min(1, dt * 24);
        pos += vel * dt;
      } else {
        const detentStiffness = 115;
        const detentDamping = 22.5;
        const accel = rem * detentStiffness - vel * detentDamping;
        vel += accel * dt;
        pos += vel * dt;

        if (Math.abs(target - pos) < 0.002 && Math.abs(vel) < 0.015) {
          pos = target;
          vel = 0;
          targetSlotRef.current = null;
          wheelPosRef.current = pos;
          wheelVelRef.current = 0;
          fireDetentTickIfCrossed(pos, 0.35);
          setWheelPos(pos);
          rafIdRef.current = null;
          return;
        }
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
      const snappedTarget = Math.round(targetSlot);
      targetSlotRef.current = snappedTarget;
      wheelVelRef.current = (snappedTarget - wheelPosRef.current) * IPHONE_PICKER_DECEL_LAMBDA * 1.35;
      startPhysicsLoop();
    },
    [startPhysicsLoop]
  );

  const stepCarousel = useCallback(
    (delta: number) => {
      const baseTarget =
        targetSlotRef.current !== null
          ? targetSlotRef.current
          : Math.round(wheelPosRef.current);
      animateToSlot(baseTarget + delta);
    },
    [animateToSlot]
  );

  // Keyboard Left/Right Arrow navigation for non-touch desktop convenience
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCarousel(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCarousel(1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, stepCarousel]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const existingVel = wheelVelRef.current;
    stopPhysicsLoop();
    targetSlotRef.current = null;
    wheelVelRef.current = 0;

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
      startTimeMs: now,
      startWheelPos: curPos,
      inheritedVel: Math.abs(existingVel) > 2.0 ? existingVel : 0,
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

    if (Math.abs(totalDx) > 4) {
      st.hasMoved = true;
    }

    const rawPos = st.startWheelPos - totalDx / IPHONE_PICKER_PX_PER_SLOT;
    st.samples.push({ wheelPos: rawPos, timeMs: now });
    while (st.samples.length > 10 && now - st.samples[0].timeMs > 120) {
      st.samples.shift();
    }

    const first = st.samples[0];
    const dtSec = Math.max(0.008, (now - first.timeMs) / 1000);
    const dragVel = (rawPos - first.wheelPos) / dtSec;

    const detentStrength = Math.max(0, 1 - Math.abs(dragVel) / 3.2) * 0.055;
    const displayPos = rawPos - detentStrength * Math.sin(2 * Math.PI * rawPos);

    fireDetentTickIfCrossed(displayPos, dragVel);
    wheelPosRef.current = displayPos;
    wheelVelRef.current = dragVel;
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
    if (pauseBeforeLiftMs < 85 && samples.length >= 2) {
      let anchor = samples[0];
      for (let i = samples.length - 2; i >= 0; i--) {
        const ageMs = latest.timeMs - samples[i].timeMs;
        anchor = samples[i];
        if (ageMs >= 32) break;
      }
      const windowSec = (latest.timeMs - anchor.timeMs) / 1000;
      if (windowSec >= 0.006) {
        releaseVel = (latest.wheelPos - anchor.wheelPos) / windowSec;
      }
    }

    const gestureDurationMs = now - st.startTimeMs;
    if (
      gestureDurationMs < 260 &&
      Math.abs(releaseVel) > 2.2 &&
      Math.sign(releaseVel) === Math.sign(st.inheritedVel)
    ) {
      releaseVel += st.inheritedVel * 0.68;
    }
    releaseVel = Math.max(
      -IPHONE_PICKER_MAX_VELOCITY,
      Math.min(IPHONE_PICKER_MAX_VELOCITY, releaseVel)
    );

    const curPos = wheelPosRef.current;
    let targetSlot: number;
    if (Math.abs(releaseVel) > 1.15) {
      const projected = curPos + releaseVel / IPHONE_PICKER_DECEL_LAMBDA;
      targetSlot = Math.round(projected);
      if (targetSlot === Math.round(curPos)) {
        targetSlot += releaseVel > 0 ? 1 : -1;
      }
    } else {
      targetSlot = Math.round(curPos);
    }

    targetSlotRef.current = targetSlot;
    wheelVelRef.current = (targetSlot - curPos) * IPHONE_PICKER_DECEL_LAMBDA;
    startPhysicsLoop();
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheelTimeRef.current < 45) return;
    const dominantDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominantDelta) > 4) {
      lastWheelTimeRef.current = now;
      const stepSlots = Math.sign(dominantDelta) * Math.min(3, Math.max(1, Math.round(Math.abs(dominantDelta) / 42)));
      const baseTarget =
        targetSlotRef.current !== null
          ? targetSlotRef.current
          : Math.round(wheelPosRef.current);
      animateToSlot(baseTarget + stepSlots);
    }
  };

  const handleJumpToIndex = useCallback(
    (targetIdx: number) => {
      const curRounded = Math.round(wheelPosRef.current);
      const delta = shortestRingDelta(curRounded, targetIdx);
      animateToSlot(curRounded + delta);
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
  const lineageInfo = LINEAGE_META[inspectedForm.lineage];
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
  }, []);

  const baseWheelInt = Math.floor(wheelPos);
  const wheelFrac = wheelPos - baseWheelInt;
  const isCompactStage = stageSize.w < 440 || stageSize.h < 250;
  const isEn = lang === 'en';
  const conciseTraitText = formatConciseSharkTrait(
    inspectedForm.traitZh,
    inspectedForm.traitEn,
    isEn
  );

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
        {/* Top Trapezoidal Sci-Fi Tech Header Plate — Strictly bounded inside the frame's top center header tab (width 18.8%, top 2.5%, height 5.2%) */}
        <div className="pointer-events-none absolute top-[2.5%] left-1/2 -translate-x-1/2 z-20 w-[18.8%] h-[5.2%] flex items-center justify-center px-1">
          <span className="font-display text-[11px] sm:text-xs md:text-sm font-bold tracking-[0.14em] uppercase text-[#e6f9ff] drop-shadow-[0_0_8px_rgba(0,240,255,0.55)] whitespace-nowrap">
            {isEn ? 'EVOLUTION' : '基因进化'}
          </span>
        </div>

        {/* Dedicated Top-Right Sci-Fi Close Button — Pinned & visible on all viewports */}
        <button
          type="button"
          data-testid="close-atlas-btn"
          aria-label={isEn ? 'Close' : '关闭'}
          onClick={onClose}
          className="absolute top-[2.2%] right-[4.4%] z-30 flex items-center justify-center gap-1 px-3.5 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-bold text-[#241201] hover:brightness-110 active:scale-95 transition cursor-pointer whitespace-nowrap"
          style={{
            backgroundImage: `url('${CLAIM_BTN_PLATE_URL}')`,
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
            filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.85))',
          }}
        >
          <MetallicCloseSvg size={11} />
          <span className="drop-shadow-[0_1px_0_rgba(255,240,185,0.75)]">
            {isEn ? 'CLOSE' : '关闭'}
          </span>
        </button>

        {/* Main Recessed Console Viewport (Flush inside the v2 sci-fi frame's inner neon border: top ~6.8%, bottom ~3.6%, sides ~4.6%) */}
        <div className="relative z-10 flex-1 flex flex-col min-h-0 mx-[4.6%] sm:mx-[4.8%] mt-[6.8%] sm:mt-[7.0%] mb-[3.6%] sm:mb-[3.8%] overflow-hidden">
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
                  {isEn ? 'Atlas' : '图谱'}
                </span>
                <span className="font-bold text-[#67e8f9]">
                  {atlasBonuses.unlockedCount}
                  <span className="text-[#698ca3]">/48</span>
                </span>
              </div>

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
                  {isEn ? 'Crowns' : '王冠'}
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
                  {isEn ? 'Global Buff:' : '图谱加成:'}
                </span>
                <span className="text-[#5eead4]">
                  {isEn ? 'HP' : '生命'}×{atlasBonuses.hpMultiplier}
                </span>
                <span className="text-[#67e8f9]">
                  {isEn ? 'SPD' : '游速'}+{Math.round(atlasBonuses.speedBonus * 100)}%
                </span>
                <span className="text-[#ffd873]">
                  {isEn ? 'RWD' : '收益'}×{atlasBonuses.rewardMultiplier}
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
                  {isEn ? 'Record:' : '最高纪录:'}
                </span>
                <span className="text-[#e6f9ff]">
                  Lv.{maxLvRecord} · {maxDepthRecord}m
                </span>
              </div>
            </div>

            {/* Right: Integrated Live Coins & Genes Counter */}
            <div className="flex items-center gap-2 sm:gap-2.5 pl-2 text-[10.5px] sm:text-[11.5px] font-mono font-bold shrink-0">
              <div className="flex items-center gap-1 text-[#ffd56b]">
                <UiAtlasIcon iconKey="UI_ICON_COIN" size={12} />
                <span>{totalCoins.toLocaleString()}</span>
              </div>
              <span className="w-[1px] h-3 bg-[#49677d]" />
              <div className="flex items-center gap-1 text-[#5bf0d5]">
                <UiAtlasIcon iconKey="UI_ICON_GENE" size={12} />
                <span>{totalGenes.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* ==================== 2. HOLOGRAPHIC AQUARIUM + ARC DIAL & SCI-FI COMMAND DECK ==================== */}
          <div className="flex-1 min-h-0 atlas-split-container gap-2 pt-1 overflow-hidden">
            {/* LEFT: Holographic Deep-Sea Aquarium Spotlight + 48-Shark Curved Arc Dial
                Uses bezel-safe percentage padding (px-[8.2%] py-[7.8%]) so shark name, arrows, and arc dial stay 100% inside the neon frame */}
            <div
              className="h-full min-h-0 min-w-0 flex flex-col justify-between overflow-hidden px-[8.2%] py-[7.8%] relative"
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
                className="relative flex-1 min-h-0 min-w-0 flex flex-col justify-between overflow-hidden touch-none cursor-grab active:cursor-grabbing"
              >
                {/* TOP HEADER OF PREVIEW STAGE: Shark Name + Mastery Crown + Active/Unlock Status (NO Lineage or Bite Tier) */}
                <div className="relative z-20 flex flex-col items-center justify-center text-center shrink-0 px-2">
                  <div className="flex items-center justify-center gap-1.5 max-w-full">
                    {inspectedClaimedCrown > 0 && (
                      <img
                        src={
                          CROWN_ICON_URLS[
                            Math.min(3, Math.max(1, inspectedClaimedCrown)) as 1 | 2 | 3
                          ]
                        }
                        alt=""
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
                        draggable={false}
                      />
                    )}
                    <span
                      data-testid="atlas-hero-shark-name"
                      className="font-display text-sm sm:text-base md:text-lg font-bold text-[#eaf8ff] tracking-wider leading-tight whitespace-nowrap drop-shadow-[0_2px_10px_rgba(0,0,0,0.94)]"
                    >
                      {isEn ? inspectedForm.nameEn : inspectedForm.nameZh}
                    </span>
                  </div>

                  <div className="h-[14px] flex items-center justify-center gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold leading-none whitespace-nowrap mt-0.5">
                    {isInspectedActive ? (
                      <span className="text-[#5eead4]">
                        {isEn
                          ? `Active · Lv.${inspectedUpgradeLv}/10`
                          : `出战中 · Lv.${inspectedUpgradeLv}/10`}
                      </span>
                    ) : isInspectedUnlocked ? (
                      <span className="text-[#67e8f9] font-mono">
                        {isEn
                          ? `Unlocked · Lv.${inspectedUpgradeLv}/10`
                          : `已解锁 · Lv.${inspectedUpgradeLv}/10`}
                      </span>
                    ) : unlockCheck.canUnlockNow ? (
                      <span className="text-[#ffd873] animate-pulse">
                        {isEn ? 'Ready to Evolve' : '满足条件 · 可立即进化'}
                      </span>
                    ) : (
                      <span className="text-[#8ab4cc] font-mono">
                        {isEn ? 'Locked Specimen' : '未解锁形态'}
                      </span>
                    )}
                  </div>
                </div>

                {/* CENTER OF PREVIEW STAGE: Giant Hero Shark Sprite + Left/Right Chevron Controls */}
                <div className="relative flex-1 min-h-0 w-full flex items-center justify-center px-8">
                  {/* Left Nano Banana Sci-Fi Chevron Button */}
                  <button
                    type="button"
                    data-testid="atlas-prev-btn"
                    aria-label={isEn ? 'Previous Shark' : '上一只鲨鱼'}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepCarousel(-1);
                    }}
                    className="z-40 absolute left-0.5 w-7 h-7 sm:w-8.5 sm:h-8.5 flex items-center justify-center hover:brightness-125 active:scale-90 transition cursor-pointer"
                  >
                    <img
                      src={NAV_CHEVRON_LEFT_URL}
                      alt=""
                      className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                      draggable={false}
                    />
                  </button>

                  {/* Right Nano Banana Sci-Fi Chevron Button (Mirrored) */}
                  <button
                    type="button"
                    data-testid="atlas-next-btn"
                    aria-label={isEn ? 'Next Shark' : '下一只鲨鱼'}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepCarousel(1);
                    }}
                    className="z-40 absolute right-0.5 w-7 h-7 sm:w-8.5 sm:h-8.5 flex items-center justify-center hover:brightness-125 active:scale-90 transition cursor-pointer"
                  >
                    <img
                      src={NAV_CHEVRON_LEFT_URL}
                      alt=""
                      className="w-full h-full object-contain scale-x-[-1] drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
                      draggable={false}
                    />
                  </button>

                  <div
                    className="pointer-events-none absolute w-44 h-24 sm:w-56 sm:h-32 rounded-full blur-3xl opacity-40"
                    style={{
                      background: `radial-gradient(circle, ${inspectedForm.glowColor} 0%, transparent 72%)`,
                    }}
                  />

                  <div className="z-10 flex items-center justify-center">
                    <SharkFormCanvasPreview
                      sharkId={inspectedForm.id}
                      width={isCompactStage ? 156 : 204}
                      height={isCompactStage ? 78 : 104}
                      locked={!isInspectedUnlocked}
                      animate={true}
                    />
                  </div>
                </div>

                {/* BOTTOM OF PREVIEW STAGE: Continuous Curved Semi-Circular Compass Arc Dial (Pure Shark Icons, No Bite Tier Text) */}
                <div className="relative w-full h-[46px] sm:h-[54px] flex items-end justify-center overflow-hidden shrink-0">
                  {/* Curved Sonar Arc Track SVG */}
                  <svg
                    viewBox="-200 -38 400 56"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                    aria-hidden="true"
                  >
                    <path
                      d="M -172 12 Q 0 -30 172 12"
                      fill="none"
                      stroke="rgba(0, 240, 255, 0.38)"
                      strokeWidth="1.75"
                    />
                    <path
                      d="M -180 18 Q 0 -24 180 18"
                      fill="none"
                      stroke="rgba(184, 51, 255, 0.24)"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                  </svg>

                  {/* Continuous Rotary Sharks Floating Organically Along the Arc */}
                  <div className="relative w-full h-full flex items-center justify-center">
                    {ARC_OFFSETS.map((k) => {
                      const rawSlot = baseWheelInt + k;
                      const sharkIdx = wrapIndex(rawSlot);
                      const shark = SHARK_EVOLUTION_FORMS[sharkIdx];
                      const slotPos = k - wheelFrac;
                      const absSlot = Math.abs(slotPos);
                      if (absSlot > 3.45) return null;

                      const isArcCenter = absSlot < 0.45;
                      const unlocked = metaSave.unlockedSharkIds.includes(
                        shark.id
                      );
                      const isActive = metaSave.selectedSharkId === shark.id;

                      const maxHalfSpan = Math.min(
                        152,
                        Math.round(stageSize.w * 0.39)
                      );
                      const xPx = (slotPos / 3.05) * maxHalfSpan;
                      const normalizedX = Math.min(1.25, absSlot / 3.05);
                      const yPx = -2 + normalizedX * normalizedX * 14;
                      const rotDeg = slotPos * 6.5;
                      const scale = Math.max(0.58, 1.08 - absSlot * 0.14);
                      const edgeOpacity = Math.max(
                        0.15,
                        1 - Math.max(0, absSlot - 2.3) * 0.72
                      );

                      return (
                        <div
                          key={`${shark.id}-${k}`}
                          data-testid={`atlas-card-${shark.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dragStateRef.current.hasMoved) return;
                            animateToSlot(rawSlot);
                          }}
                          style={{
                            transform: `translate3d(${xPx.toFixed(
                              1
                            )}px, ${yPx.toFixed(
                              1
                            )}px, 0) rotate(${rotDeg.toFixed(
                              1
                            )}deg) scale(${scale.toFixed(3)})`,
                            opacity: unlocked
                              ? edgeOpacity
                              : edgeOpacity * 0.65,
                            zIndex: isArcCenter
                              ? 35
                              : Math.round(25 - absSlot * 3),
                          }}
                          className={`absolute w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing select-none ${
                            isArcCenter
                              ? 'bg-[#00f0ff]/24 shadow-[0_0_14px_rgba(0,240,255,0.72)]'
                              : isActive
                              ? 'bg-[#34d399]/20'
                              : unlocked
                              ? 'hover:bg-white/[0.06]'
                              : 'hover:opacity-90'
                          }`}
                        >
                          <SharkFormCanvasPreview
                            sharkId={shark.id}
                            width={32}
                            height={18}
                            locked={!unlocked}
                            animate={false}
                          />
                        </div>
                      );
                    })}
                  </div>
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
                      {isEn
                        ? `${lineageInfo.nameEn} · Trait`
                        : `${lineageInfo.nameZh} · 特性`}
                    </span>
                  </span>
                  <span
                    className="text-[10px] sm:text-[11px] font-mono font-bold shrink-0 leading-none whitespace-nowrap"
                    style={{ color: inspectedForm.glowColor }}
                  >
                    {isEn ? 'Bite' : '咬合'} T{inspectedStats.biteTier}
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
                    {isEn ? 'Bite Tier' : '咬合等级'}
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
                    {isEn ? 'Max HP' : '生命上限'}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#5eead4] mt-0.5 leading-none whitespace-nowrap">
                    {inspectedStats.maxHp}
                  </div>
                </div>

                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {isEn ? 'Speed' : '游速加成'}
                  </div>
                  <div className="font-mono font-bold text-[10px] sm:text-[11px] text-[#67e8f9] mt-0.5 leading-none whitespace-nowrap">
                    +{effectiveSpeedBonusPct}%
                  </div>
                </div>

                <div className="px-0.5 min-w-0">
                  <div className="text-[8.5px] sm:text-[9.5px] font-semibold text-[#8ab4cc] leading-none whitespace-nowrap">
                    {isEn ? 'Score' : '得分倍率'}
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
                    <span>{isEn ? 'Mastery' : '王冠奖励'}</span>
                  </span>
                  <span className="font-mono font-bold text-[#8ab4cc] whitespace-nowrap">
                    {isEn ? 'Best' : '最高分'}:{' '}
                    <strong className="text-[#ffd873]">
                      {inspectedBestScore.toLocaleString()}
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
                              {!isEn
                                ? mTier.tier === 1
                                  ? '铜冠'
                                  : mTier.tier === 2
                                  ? '银冠'
                                  : '金冠'
                                : mTier.tier === 1
                                ? 'Brz'
                                : mTier.tier === 2
                                ? 'Slv'
                                : 'Gld'}
                            </span>
                          </span>
                          <span className="text-[8px] sm:text-[8.5px] font-mono text-[#7ca4be]">
                            {formatCompactMilestoneScore(
                              mTier.scoreThreshold,
                              isEn
                            )}
                          </span>
                        </div>

                        {/* Bottom Row: Full-Width Coin + Gene Reward Readout */}
                        <div className="text-[8.5px] sm:text-[9px] font-mono font-bold leading-none whitespace-nowrap">
                          {claimed ? (
                            <span className="text-[#5eead4]">
                              {isEn ? 'CLAIMED' : '已达成'}
                            </span>
                          ) : (
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[#ffd873] flex items-center gap-0.5">
                                +{mTier.coinReward}
                                <UiAtlasIcon iconKey="UI_ICON_COIN" size={8} />
                              </span>
                              <span className="text-[#5bf0d5] flex items-center gap-0.5">
                                +{mTier.geneReward}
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
                      title={
                        isEn
                          ? `Jump to prerequisite shark: ${unlockCheck.bestParentNameEn}`
                          : `点击跳转至前置鲨鱼：${unlockCheck.bestParentNameZh}`
                      }
                      className={`w-full min-w-0 flex items-center justify-between gap-1.5 font-bold leading-none whitespace-nowrap transition cursor-pointer ${
                        unlockCheck.parentMet
                          ? 'text-[#5eead4] hover:text-white'
                          : 'text-[#fda4af] hover:text-white'
                      }`}
                    >
                      <span className="underline decoration-current/40 underline-offset-2 overflow-hidden">
                        {isEn
                          ? `${unlockCheck.bestParentNameEn} ≥ Lv.${inspectedForm.reqParentUpgradeLevel}`
                          : `${unlockCheck.bestParentNameZh} ≥ Lv.${inspectedForm.reqParentUpgradeLevel}`}
                      </span>
                      <span className="font-mono text-[9px] sm:text-[9.5px] opacity-90 shrink-0">
                        {unlockCheck.parentMet
                          ? isEn
                            ? 'Met'
                            : '已达标'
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
                          {`Lv.${inspectedForm.reqMaxInRunLevel}${
                            unlockCheck.levelMet ? '' : `(${maxLvRecord})`
                          }`}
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
                              {`${inspectedForm.reqMaxDepth}m${
                                unlockCheck.depthMet ? '' : `(${maxDepthRecord}m)`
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
                          {inspectedForm.unlockCoins.toLocaleString()}
                        </span>
                        <span
                          className={`flex items-center gap-0.5 ${
                            unlockCheck.genesMet
                              ? 'text-[#5bf0d5]'
                              : 'text-[#fda4af]'
                          }`}
                        >
                          <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          {inspectedForm.unlockGenes.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Row 1: Body Reinforcement Level + Breakthrough Hint */}
                    <div className="w-full flex items-center justify-between gap-1.5 leading-none whitespace-nowrap">
                      <span className="text-[#cde4f2] font-bold flex items-center gap-1">
                        <span>{isEn ? 'Body Lv.' : '躯体强化'}</span>
                        <strong className="font-mono text-[#67e8f9]">
                          Lv.{inspectedUpgradeLv}/10
                        </strong>
                      </span>
                      <span className="font-mono text-[9px] sm:text-[9.5px] text-[#8ab4cc]">
                        {inspectedUpgradeLv >= 10
                          ? isEn
                            ? 'MAX Tier'
                            : '已满级突破'
                          : isEn
                          ? 'Lv.5 / Lv.10 Bite+1'
                          : 'Lv.5 / Lv.10 咬合+1'}
                      </span>
                    </div>

                    {/* Row 2: Full-Width 10-Segment Sci-Fi Reinforcement Progress Bar */}
                    <div
                      className="w-full flex items-center gap-1"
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
                  </>
                )}
              </div>

              {/* 5. Pinned Bottom Action Button Bar (Upgrade / Deploy / Evolve — Strictly Fixed Button Sizes & Bezel-Safe px-[9.5%] Padding) */}
              <div className="w-full min-w-0 shrink-0 z-20">
                {trialLockedInRun ? (
                  <div className="w-full h-8 sm:h-9 px-3 rounded-md bg-[#061322]/90 border border-[#ffd873]/30 font-bold text-[10px] sm:text-[11px] flex items-center justify-center text-[#ffd873] whitespace-nowrap overflow-hidden">
                    {isEn
                      ? 'Trial Preview Only (Spend currency after run)'
                      : '试玩模式仅预览图谱（本局结束后可消费金币/基因）'}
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
                            ? isEn
                              ? 'MAX'
                              : '已满级'
                            : isEn
                            ? `${
                                upgradeGeneCost > 0 ? 'BRK' : 'UPG'
                              } Lv.${inspectedUpgradeLv + 1}`
                            : `${
                                upgradeGeneCost > 0 ? '突破' : '强化'
                              } Lv.${inspectedUpgradeLv + 1}`}
                        </span>
                      </span>
                      {inspectedUpgradeLv < 10 && (
                        <span className="font-mono flex items-center gap-1 text-[9px] sm:text-[10px] shrink-0">
                          <span className="flex items-center gap-0.5">
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                            {upgradeCost.toLocaleString()}
                          </span>
                          {upgradeGeneCost > 0 && (
                            <span className="flex items-center gap-0.5 text-[#04241b] bg-[#5bf0d5] px-1 py-0.5 rounded-xs text-[8.5px] sm:text-[9px] leading-none">
                              <UiAtlasIcon iconKey="UI_ICON_GENE" size={9} />
                              {upgradeGeneCost.toLocaleString()}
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
                          ? isEn
                            ? 'Active'
                            : '出战中'
                          : isEn
                          ? 'Deploy'
                          : '出战'}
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
                            ? isEn
                              ? 'Evolve'
                              : '立即进化'
                            : isEn
                            ? 'Locked'
                            : '条件未满'}
                        </span>
                      </span>
                      <span className="font-mono flex items-center gap-1 text-[9px] sm:text-[10px] shrink-0">
                        <span className="flex items-center gap-0.5">
                          <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                          {inspectedForm.unlockCoins.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          {inspectedForm.unlockGenes.toLocaleString()}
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
                            <span>{isEn ? `+${drop.coins}` : `补给+${drop.coins}`}</span>
                            <UiAtlasIcon iconKey="UI_ICON_COIN" size={10} />
                            <span>+{drop.genes}</span>
                            <UiAtlasIcon iconKey="UI_ICON_GENE" size={10} />
                          </button>
                        );
                      })()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

