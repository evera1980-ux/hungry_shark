import { PreyTierConfig } from './config';
import {
  computePreyMotionZoomScaleFromInvZoom,
  computeSmoothedPreyVisualOrientation,
  formatMetricNumber,
  getEffectivePreyTier,
  getEffectiveSharkBiteTierAgainstPrey,
  getPreyRelativeVisualScale,
  isLethalNemesisEncounter,
  NemesisPursuitState,
  PreyReactiveIntent,
} from './rules';
import { getSharkFormById } from './sharkEvolutionConfig';
import { spriteSheetManager } from './spriteSheetManager';
import { infiniteWorldManager } from './infiniteWorldManager';
import {
  PREY_140_ELONGATED_IDS,
  PREY_140_PUFFER_IDS,
  PREY_140_RIGID_IDS,
  PREY_140_SHARK_LIKE_IDS,
} from './preyDatabase140';

export interface RenderSharkParams {
  x: number;
  y: number;
  angle: number;
  scale: number;
  swimPhase: number;
  biteAnim: number; // 0..1 (1 = wide open snap)
  isBoosting: boolean;
  frenzyTimer: number;
  hitFlashTimer: number;
  invulnerableTimer?: number;
  sharkFormId?: string;
  morphFlashTimer?: number;
  /** Normalized angular turning rate in [-1, 1] for dynamic spinal C-bend & tail whip */
  turnRate?: number;
  /** Continuous horizontal facing factor in [-1, 1] (+1 = right, -1 = left) for smooth 2.5D U-turns */
  facingScaleX?: number;
}

export type SwimGaitType =
  | 'SHARK_APEX'
  | 'CARANGIFORM'
  | 'ANGUILLIFORM'
  | 'MEDUSOID_JET'
  | 'PUFFER_BUOYANT'
  | 'RIGID_PROPULSION';

const ANGUILLIFORM_IDS = new Set<string>([
  'electric_eel',
  'green_moray_eel',
  'abyssal_viperfish',
  'abyssal_gulper_eel',
]);

const MEDUSOID_JET_IDS = new Set<string>([
  'gene_jelly',
  'vampire_squid',
  'giant_humboldt_squid',
  'cthulhu_kraken',
  'kraken_abyss_tentacle',
]);

const PUFFER_BUOYANT_IDS = new Set<string>([
  'gold_puffer',
  'venom_lionfish',
  'rainbow_seahorse',
  'trench_blobfish',
]);

const RIGID_PROPULSION_IDS = new Set<string>([
  'probe_sub',
  'cyber_mine',
  'reef_hermit_crab',
  'giant_isopod',
  'abyssal_king_crab',
  'diver_snorkel_mask',
  'sunken_atlantean_idol',
  'radioactive_slime_hazard',
  'megalodon_tooth_fossil',
  'fusion_plasma_core',
]);

/**
 * Classifies each marine species into one of 5 authentic biomechanical swimming gaits.
 */
const swimGaitBySpeciesIdCache = new Map<string, SwimGaitType>();

export function getPreySwimGait(config: PreyTierConfig): SwimGaitType {
  const cached = swimGaitBySpeciesIdCache.get(config.id);
  if (cached) return cached;

  let gait: SwimGaitType = 'CARANGIFORM';
  if (
    PREY_140_SHARK_LIKE_IDS.has(config.id) ||
    config.id === 'cyber_mecha_shark_boss'
  ) {
    gait = 'SHARK_APEX';
  } else if (
    PREY_140_ELONGATED_IDS.has(config.id) ||
    ANGUILLIFORM_IDS.has(config.id)
  ) {
    gait = 'ANGUILLIFORM';
  } else if (MEDUSOID_JET_IDS.has(config.id)) {
    gait = 'MEDUSOID_JET';
  } else if (
    PREY_140_PUFFER_IDS.has(config.id) ||
    PUFFER_BUOYANT_IDS.has(config.id) ||
    config.behavior === 'PUFFER_INFLATE'
  ) {
    gait = 'PUFFER_BUOYANT';
  } else if (
    PREY_140_RIGID_IDS.has(config.id) ||
    RIGID_PROPULSION_IDS.has(config.id) ||
    config.isHazard
  ) {
    gait = 'RIGID_PROPULSION';
  }

  swimGaitBySpeciesIdCache.set(config.id, gait);
  return gait;
}

/**
 * Computes the vertical spine displacement and local vertical scale for a normalized slice
 * at `u` in [0, 1], where u = 0 is the snout/head (right side of sprite) and u = 1 is the tail tip (left side).
 * Supports dynamic `turnBend` in [-1, 1] so the snout leads into turns while the posterior spine
 * and caudal fin curve into a realistic C-arc and whip harder to generate turning torque.
 */
export function computeSpineSliceDeformation(
  u: number,
  phase: number,
  gait: SwimGaitType,
  drawH: number,
  intensity: number = 1.0,
  biteAnim: number = 0,
  turnBend: number = 0
): { dy: number; scaleY: number } {
  const clampedU = Math.max(0, Math.min(1, u));
  const clampedTurn = Math.max(-1, Math.min(1, turnBend));
  const absTurn = Math.abs(clampedTurn);

  // C1-continuous spinal turning C-arc: snout (u < 0.32) leads into the turn,
  // pectoral fulcrum (u ≈ 0.22) pivots, and posterior body/tail (u -> 1) trails along the turning arc
  const headTurnLead =
    clampedU < 0.32
      ? clampedTurn * drawH * 0.068 * Math.pow(1 - clampedU / 0.32, 2)
      : 0;
  const tailTurnTrail = -clampedTurn * drawH * 0.25 * Math.pow(clampedU, 1.72);
  const turnArcDy = headTurnLead + tailTurnTrail;
  const turnAmpBoost = 1 + absTurn * 0.42;
  const bankRollScaleY = 1 - absTurn * 0.055 * (1 - clampedU * 0.65);

  switch (gait) {
    case 'SHARK_APEX': {
      // Anterior 42% (snout, jaws, gills, dorsal torso) stays sleek and cohesive;
      // posterior 58% (caudal peduncle + crescent tail fin) whips with a smooth C1 envelope
      const envelope = 0.015 * clampedU + 0.985 * Math.pow(clampedU, 2.25);
      const waveNumber = 2.15;
      const theta = phase - clampedU * waveNumber;
      const baseAmp =
        drawH * (0.118 * intensity * turnAmpBoost + biteAnim * 0.042);
      // C1-smooth head counter-nod during bite snap (zero derivative at u = 0.28)
      const biteHeadSnap =
        clampedU < 0.28
          ? -biteAnim * drawH * 0.032 * Math.pow(1 - clampedU / 0.28, 2)
          : 0;
      const dy =
        Math.sin(theta) * baseAmp * envelope + biteHeadSnap + turnArcDy;
      const tailFlare =
        clampedU > 0.65
          ? 1 +
            Math.pow((clampedU - 0.65) / 0.35, 1.5) *
              (0.055 + absTurn * 0.035) *
              Math.cos(theta * 2)
          : 1.0;
      return { dy, scaleY: tailFlare * bankRollScaleY };
    }

    case 'ANGUILLIFORM': {
      // Eels & sea-serpents: sleek shark-like steady head with smooth posterior S-glide
      const envelope = 0.02 * clampedU + 0.98 * Math.pow(clampedU, 1.95);
      const waveNumber = 2.55;
      const theta = phase - clampedU * waveNumber;
      const dy =
        Math.sin(theta) * drawH * 0.086 * intensity * envelope +
        turnArcDy * 0.38;
      return { dy, scaleY: bankRollScaleY };
    }

    case 'MEDUSOID_JET': {
      // Squids, Jellyfish & Kraken: steady mantle/bell with gentle trailing tentacle sweep
      const envelope = 0.015 * clampedU + 0.985 * Math.pow(clampedU, 2.15);
      const waveNumber = 2.05;
      const theta = phase - clampedU * waveNumber;
      const dy =
        Math.sin(theta) * drawH * 0.072 * intensity * envelope +
        turnArcDy * 0.32;
      return {
        dy,
        scaleY: 1 + Math.sin(theta) * 0.022 * envelope,
      };
    }

    case 'PUFFER_BUOYANT': {
      // Pufferfish, Lionfish, Seahorse: steady round body with gentle rear caudal fin flutter
      const envelope = 0.012 * clampedU + 0.988 * Math.pow(clampedU, 2.35);
      const waveNumber = 2.1;
      const theta = phase - clampedU * waveNumber;
      const flutterDy =
        Math.sin(theta) * drawH * 0.058 * intensity * envelope +
        turnArcDy * 0.28;
      return { dy: flutterDy, scaleY: 1.0 };
    }

    case 'RIGID_PROPULSION': {
      // Submarines, Crabs & Relics: rigid hull/carapace with subtle rear propeller/leg vibration
      const rearVib =
        clampedU > 0.78
          ? Math.sin(phase * 3.2) *
            drawH *
            0.018 *
            Math.pow((clampedU - 0.78) / 0.22, 1.5)
          : 0;
      return { dy: rearVib, scaleY: 1.0 };
    }

    case 'CARANGIFORM':
    default: {
      // Standard pelagic & reef fish: shark-like steady anterior torso + sleek posterior tail sweep
      const envelope = 0.015 * clampedU + 0.985 * Math.pow(clampedU, 2.25);
      const waveNumber = 2.15;
      const theta = phase - clampedU * waveNumber;
      const dy =
        Math.sin(theta) * drawH * 0.076 * intensity * envelope +
        turnArcDy * 0.35;
      const tailFlare =
        clampedU > 0.68
          ? 1 +
            Math.pow((clampedU - 0.68) / 0.32, 1.5) * 0.032 * Math.cos(theta * 2)
          : 1.0;
      return { dy, scaleY: tailFlare * bankRollScaleY };
    }
  }
}

/**
 * Helper to draw a sliced sprite frame while preserving its true tight-cropped aspect ratio
 * so elongated creatures (Moray Eel, Electric Eel, Barracuda, Sea-Dragon) and vertical/winged creatures
 * (Seahorse, Jellyfish, Kraken Tentacle, Valkyrie Shark) are never squashed or stretched.
 */
function drawNaturalAspectFrame(
  ctx: CanvasRenderingContext2D,
  frame: HTMLCanvasElement | undefined,
  baseSize: number,
  offsetX: number = 0,
  offsetY: number = 0,
  inflateY: number = 1.0
): void {
  if (!frame || frame.width === 0 || frame.height === 0) return;
  const rawAspect = frame.width / Math.max(1, frame.height);
  const clampedAspect = Math.max(0.42, Math.min(2.65, rawAspect));

  // Keep constant visual area (drawW * drawH ≈ baseSize²) while matching exact aspect ratio
  const sqrtAspect = Math.sqrt(clampedAspect);
  const drawW = baseSize * sqrtAspect;
  const drawH = (baseSize / sqrtAspect) * inflateY;

  ctx.drawImage(
    frame,
    offsetX - drawW / 2,
    offsetY - drawH / 2,
    drawW,
    drawH
  );
}

export type SpriteTintVariant =
  | 'NONE'
  | 'GOLD'
  | 'ABYSS'
  | 'FLASH'
  | 'LOCKED'
  | 'SILHOUETTE'
  | 'AGGRO';

const MAX_TINTED_FRAME_CACHE_ENTRIES = 128;
const tintedFrameCache = new Map<
  HTMLCanvasElement,
  Partial<Record<SpriteTintVariant, HTMLCanvasElement>>
>();

/**
 * Returns a pre-baked tinted offscreen canvas for Golden Frenzy / Golden Mutant ('GOLD'),
 * Abyss Behemoth ('ABYSS'), Damage/Morph Hit-Flash ('FLASH'), Locked Shark Preview ('LOCKED'),
 * or Pure Black Silhouette ('SILHOUETTE').
 * Uses a bounded LRU cache (max 24 base frames) and releases evicted offscreen canvas
 * backing stores (`width = 0; height = 0`) so GPU/RAM memory never accumulates across 48 sharks & 140 preys.
 */
export function getPrebakedTintedFrame(
  frame: HTMLCanvasElement | undefined,
  variant: SpriteTintVariant
): HTMLCanvasElement | undefined {
  if (!frame || variant === 'NONE' || frame.width === 0 || frame.height === 0) {
    return frame;
  }

  let cacheEntry = tintedFrameCache.get(frame);
  if (cacheEntry) {
    // Refresh LRU order
    tintedFrameCache.delete(frame);
    tintedFrameCache.set(frame, cacheEntry);
    const existing = cacheEntry[variant];
    if (existing && existing.width > 0) return existing;
  } else {
    if (tintedFrameCache.size >= MAX_TINTED_FRAME_CACHE_ENTRIES) {
      const oldestKey = tintedFrameCache.keys().next().value;
      if (oldestKey !== undefined) {
        const evicted = tintedFrameCache.get(oldestKey);
        tintedFrameCache.delete(oldestKey);
        if (evicted) {
          for (const k of Object.keys(evicted) as SpriteTintVariant[]) {
            const c = evicted[k];
            if (c) {
              c.width = 0;
              c.height = 0;
            }
          }
        }
      }
    }
    cacheEntry = {};
    tintedFrameCache.set(frame, cacheEntry);
  }

  if (typeof document === 'undefined') return frame;
  const out = document.createElement('canvas');
  out.width = frame.width;
  out.height = frame.height;
  const oCtx = out.getContext('2d');
  if (!oCtx) return frame;

  if (variant === 'SILHOUETTE') {
    oCtx.drawImage(frame, 0, 0);
    oCtx.globalCompositeOperation = 'source-in';
    oCtx.fillStyle = '#020813';
    oCtx.fillRect(0, 0, out.width, out.height);
    oCtx.globalCompositeOperation = 'source-over';
    cacheEntry[variant] = out;
    return out;
  }

  // Bake the CSS filter once onto the single sprite frame (never inside the 60Hz slice loop!)
  if (variant === 'FLASH') {
    oCtx.filter = 'brightness(1.85) contrast(1.2)';
  } else if (variant === 'GOLD') {
    oCtx.filter = 'sepia(0.85) saturate(3.2) hue-rotate(5deg) brightness(1.15)';
  } else if (variant === 'ABYSS') {
    oCtx.filter = 'hue-rotate(255deg) saturate(1.6) contrast(1.1)';
  } else if (variant === 'LOCKED') {
    oCtx.filter = 'brightness(0.55) saturate(0.35) contrast(1.1)';
  } else if (variant === 'AGGRO') {
    oCtx.filter = 'sepia(0.85) saturate(4.4) hue-rotate(-36deg) brightness(1.16)';
  }
  oCtx.drawImage(frame, 0, 0);
  oCtx.filter = 'none';

  cacheEntry[variant] = out;
  return out;
}

/**
 * Continuous Affine-Sheared Ribbon Spine Renderer.
 * Preserves the exact bounding footprint (drawW × drawH) of drawNaturalAspectFrame
 * while warping the sprite along a C1-smooth spinal curve (including dynamic turning C-bend).
 * Each vertical strip shares exact boundary deformations (def0 at left edge, def1 at right edge)
 * and applies an affine Y-shear (`shearY = (def1.dy - def0.dy) / sliceDstW`) with locked
 * UV-to-destination seam padding, completely eliminating stair-step segmentation artifacts.
 */
export function drawUndulatingSpriteFrame(
  ctx: CanvasRenderingContext2D,
  frame: HTMLCanvasElement | undefined,
  baseSize: number,
  phase: number,
  gait: SwimGaitType,
  offsetX: number = 0,
  offsetY: number = 0,
  inflateY: number = 1.0,
  intensity: number = 1.0,
  biteAnim: number = 0,
  turnBend: number = 0
): void {
  if (!frame || frame.width === 0 || frame.height === 0) return;

  // Rigid objects or small distant sprites can fast-path when no spinal bending is needed
  if (
    (gait === 'RIGID_PROPULSION' && baseSize < 48) ||
    (baseSize < 20 && Math.abs(turnBend) < 0.08)
  ) {
    drawNaturalAspectFrame(ctx, frame, baseSize, offsetX, offsetY, inflateY);
    return;
  }

  const rawAspect = frame.width / Math.max(1, frame.height);
  const clampedAspect = Math.max(0.42, Math.min(2.65, rawAspect));
  const sqrtAspect = Math.sqrt(clampedAspect);
  const drawW = baseSize * sqrtAspect;
  const drawH = (baseSize / sqrtAspect) * inflateY;

  // Adaptive biomechanical slice LOD: 18 strips for hero player shark, 6..12 strips for prey species
  const sliceCount =
    gait === 'SHARK_APEX'
      ? baseSize >= 72
        ? 18
        : 12
      : baseSize >= 92
      ? 12
      : baseSize >= 52
      ? 10
      : baseSize >= 28
      ? 8
      : 6;
  const srcW = frame.width;
  const srcH = frame.height;
  const sliceSrcW = srcW / sliceCount;
  const sliceDstW = drawW / sliceCount;
  const startDstX = offsetX - drawW / 2;
  const srcPerDstRatio = srcW / Math.max(1e-4, drawW);
  const dstPerSrcRatio = drawW / Math.max(1e-4, srcW);

  // Evaluate left-most boundary (i = 0 => t0 = 0 => tail tip u0 = 1) once, then reuse right boundary as next left boundary
  let def0 = computeSpineSliceDeformation(
    1.0,
    phase,
    gait,
    drawH,
    intensity,
    biteAnim,
    turnBend
  );

  for (let i = 0; i < sliceCount; i++) {
    // Right boundary of slice i: t1 = (i + 1) / sliceCount => u1 = 1 - t1
    const u1 = 1 - (i + 1) / sliceCount;
    const def1 = computeSpineSliceDeformation(
      u1,
      phase,
      gait,
      drawH,
      intensity,
      biteAnim,
      turnBend
    );

    const sx = i * sliceSrcW;
    // Proportional UV & destination sub-pixel overlap prevents anti-aliasing hairline seams without texture ghosting
    const padDst = i < sliceCount - 1 ? 0.55 : 0;
    const sw = Math.min(sliceSrcW + padDst * srcPerDstRatio, srcW - sx);
    const dw = sw * dstPerSrcRatio;

    const avgScaleY = 0.5 * (def0.scaleY + def1.scaleY);
    const dh = drawH * avgScaleY;
    const dx = startDstX + i * sliceDstW;
    const centerY0 = offsetY + def0.dy;
    const shearY = (def1.dy - def0.dy) / Math.max(1e-4, sliceDstW);

    // Apply local affine shear+translate and immediately invert it after drawImage to avoid per-slice ctx.save/restore overhead
    ctx.transform(1, shearY, 0, 1, dx, centerY0);
    ctx.drawImage(frame, sx, 0, sw, srcH, 0, -dh / 2, dw, dh);
    ctx.transform(1, -shearY, 0, 1, -dx, shearY * dx - centerY0);

    def0 = def1;
  }
}

/**
 * Draw the player's evolved Shark Form (1 of 48 forms from /assets/aistudio/sharks_ec921c3b.png),
 * preserving natural aspect ratio, multi-slice sinusoidal spine wave deformation,
 * hydrodynamic turning C-bend, smooth 2.5D horizontal foreshortening flip, and upright dorsal orientation.
 */
export function drawSharkWithOrgans(
  ctx: CanvasRenderingContext2D,
  params: RenderSharkParams
): void {
  const {
    x,
    y,
    angle,
    scale,
    swimPhase,
    biteAnim,
    isBoosting,
    frenzyTimer,
    hitFlashTimer,
    invulnerableTimer = 0,
    sharkFormId = 'shark_00_clown_fry',
    morphFlashTimer = 0,
    turnRate = 0,
    facingScaleX,
  } = params;

  const sharkForm = getSharkFormById(sharkFormId);

  ctx.save();
  ctx.translate(x, y);

  // Normalize angle to [-PI, PI]
  const normAngle = Math.atan2(Math.sin(angle), Math.cos(angle));
  // Smooth 2.5D horizontal facing transition (+1 = right, -1 = left) so U-turns and vertical crossings never pop in 1 frame
  const rawFacing =
    typeof facingScaleX === 'number'
      ? facingScaleX
      : Math.cos(normAngle) < 0
      ? -1
      : 1;
  const signX = rawFacing >= 0 ? 1 : -1;
  const absFacing = Math.max(0, Math.min(1, Math.abs(rawFacing)));
  // flipProgress is 0 during normal swimming and peaks at 1.0 during the midpoint of a horizontal whip-turn
  const flipProgress = 1 - absFacing;
  const perspectiveScaleX = 0.42 + 0.58 * Math.pow(absFacing, 0.8);
  const perspectiveScaleY = 1 - flipProgress * 0.075;

  // Unified continuous elevation pitch in [-PI/2, +PI/2] (identical to normAngle when facing right and PI - normAngle when facing left)
  const horizonPitch = Math.atan2(
    Math.sin(normAngle),
    Math.abs(Math.cos(normAngle))
  );

  // Combine steering turnRate with automatic U-turn whip C-bend during horizontal flips
  const flipWhipSign =
    Math.abs(turnRate) > 0.05
      ? Math.sign(turnRate)
      : Math.sin(normAngle) >= 0
      ? 1
      : -1;
  const flipWhipBend = Math.sin(flipProgress * Math.PI) * 0.68 * flipWhipSign;
  const effectiveTurnBend = Math.max(
    -1,
    Math.min(1, turnRate + flipWhipBend)
  );

  ctx.scale(signX * perspectiveScaleX, perspectiveScaleY);
  ctx.rotate(horizonPitch + effectiveTurnBend * 0.085);
  ctx.scale(scale, scale);

  // Invulnerability (i-frames) natural body flicker after taking damage (no outer circle)
  if (invulnerableTimer > 0) {
    const blinkOn = Math.floor(invulnerableTimer * 18) % 2 === 0;
    ctx.globalAlpha = blinkOn ? 0.55 : 0.92;
  }

  // Subtle hydro-yaw + bite lunge coupled with multi-slice spinal wave propulsion
  const bodyYaw = Math.sin(swimPhase) * 0.028;
  const lungeX = biteAnim * 7.5;
  const stretchX =
    1 +
    Math.sin(swimPhase * 2) * 0.018 +
    (isBoosting ? 0.048 : 0) +
    biteAnim * 0.045;
  const squashY = 1 - Math.sin(swimPhase * 2) * 0.015 + biteAnim * 0.05;
  const swimIntensity = isBoosting || frenzyTimer > 0 ? 1.32 : 1.0;

  ctx.rotate(bodyYaw);

  // Pure 48-Form Shark Evolution Body Sprite (No outer circles or bolted-on clutter!)
  const rawSharkFrame = spriteSheetManager.getSharkFormFrame(sharkForm.spriteKey);
  const sharkTintVariant: SpriteTintVariant =
    hitFlashTimer > 0 || morphFlashTimer > 0.55
      ? 'FLASH'
      : frenzyTimer > 0
      ? 'GOLD'
      : 'NONE';
  const sharkFrame = getPrebakedTintedFrame(rawSharkFrame, sharkTintVariant);

  ctx.translate(lungeX, 0);
  ctx.scale(stretchX, squashY);
  drawUndulatingSpriteFrame(
    ctx,
    sharkFrame,
    96,
    swimPhase,
    'SHARK_APEX',
    0,
    0,
    1.0,
    swimIntensity,
    biteAnim,
    effectiveTurnBend
  );

  ctx.restore();
}

import { PreyMutationVariant } from './infiniteProgressionManager';

export interface PreyEntity {
  uid: number;
  config: PreyTierConfig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  phase: number;
  telegraphTimer: number;
  isInflated: boolean;
  scaleMultiplier?: number;
  mutationVariant?: PreyMutationVariant;
  armorHp?: number;
  devoured?: boolean;
  isNemesis?: boolean;
  nemesisState?: NemesisPursuitState;
  nemesisEffectiveTier?: number;
  nemesisPursuitTimer?: number;
  nemesisOffScreenTimer?: number;
  nemesisHasEnteredScreen?: boolean;
  nemesisBulletTimeTriggered?: boolean;
  speedMultiplier?: number;
  roamAngle?: number;
  roamTurnTimer?: number;
  burstCadenceFreq?: number;
  evadeJukeSign?: number;
  attackCooldownTimer?: number;
  evadeBurstTimer?: number;
  reactiveIntent?: PreyReactiveIntent;
  visualFacingDir?: number;
  visualPitch?: number;
  schoolId?: number;
}

/**
 * Draw any of the 140 Ocean Prey species + Cyber Mine using sprites from SpriteSheetManager,
 * preserving each species' authentic aspect ratio, upright dorsal orientation, and species-specific biomechanical swimming gait.
 */
export function drawPreyEntity(
  ctx: CanvasRenderingContext2D,
  prey: PreyEntity,
  sharkBiteTier: number,
  frenzyActive: boolean,
  _isBoosting: boolean = false,
  relativePreyScale: number = 1.0,
  sharkScale: number = 1.0,
  canEatMines: boolean = false,
  realBodyLengthM: number = 1.5,
  cameraZoom: number = 1.0
): void {
  const {
    config,
    x,
    y,
    vx,
    vy,
    angle,
    phase,
    telegraphTimer = 0,
    isInflated,
    mutationVariant = 'NONE',
    isNemesis = false,
    nemesisState = 'NONE',
    nemesisEffectiveTier,
    reactiveIntent,
    visualFacingDir,
    visualPitch,
  } = prey;
  const effectiveTier = getEffectivePreyTier(
    config,
    mutationVariant,
    isNemesis,
    nemesisEffectiveTier
  );
  const effectiveSharkBiteTier = getEffectiveSharkBiteTierAgainstPrey(
    { biteTier: sharkBiteTier, normalBiteTier: sharkBiteTier },
    frenzyActive,
    isNemesis
  );
  const canEatWithoutFrenzy = config.isHazard
    ? canEatMines
    : effectiveSharkBiteTier >= effectiveTier;
  const visualScale = getPreyRelativeVisualScale(
    config,
    {
      biteTier: sharkBiteTier,
      normalBiteTier: sharkBiteTier,
      relativePreyScale,
      scale: sharkScale,
      worldScale: sharkScale,
      canEatMines,
      realBodyLengthM,
    },
    mutationVariant,
    frenzyActive,
    isNemesis
  );
  // Keep inflated edible pufferfish strictly smaller than the shark (<= 0.72x shark size), while giant puffers preserve their menacing size even during Gold Frenzy
  const inflateMult = isInflated ? (canEatWithoutFrenzy ? 1.12 : 1.24) : 1.0;
  const r = config.radius * visualScale * inflateMult;

  ctx.save();
  ctx.translate(x, y);

  if (isNemesis && nemesisState !== 'DISENGAGING') {
    const isLethal = isLethalNemesisEncounter(
      { biteTier: sharkBiteTier, normalBiteTier: sharkBiteTier },
      config,
      frenzyActive,
      mutationVariant,
      true,
      nemesisEffectiveTier
    );
    const pulse = 0.75 + 0.25 * Math.sin(phase * 3.6);
    const ringRadius = r * 0.94;
    const auraGrad = ctx.createRadialGradient(
      0,
      0,
      ringRadius * 0.25,
      0,
      0,
      ringRadius * 1.12
    );
    if (isLethal) {
      auraGrad.addColorStop(0, 'rgba(239, 68, 68, 0.04)');
      auraGrad.addColorStop(0.75, `rgba(239, 68, 68, ${(0.18 * pulse).toFixed(3)})`);
      auraGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      auraGrad.addColorStop(0, 'rgba(245, 158, 11, 0.04)');
      auraGrad.addColorStop(0.75, `rgba(245, 158, 11, ${(0.18 * pulse).toFixed(3)})`);
      auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius * 1.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isLethal
      ? `rgba(248, 113, 113, ${(0.62 * pulse).toFixed(3)})`
      : `rgba(251, 191, 36, ${(0.62 * pulse).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, 2.5 * Math.sqrt(sharkScale));
    ctx.setLineDash([10 * Math.sqrt(sharkScale), 7 * Math.sqrt(sharkScale)]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pure natural creature rendering — zero artificial outer circles/rings or T{N} text labels!
  // Visual Size === Devourability Contract guarantees edible fish are <= 64% of shark size
  // and dangerous predators/hazards are >= 118% of shark size.
  const gait = getPreySwimGait(config);

  // Upright swimming orientation: smoothed pitch & flip deadzone hysteresis prevent vertical/mirror jitter
  const motionZoom = computePreyMotionZoomScaleFromInvZoom(
    1 / Math.max(0.14, cameraZoom)
  );
  const smoothedOrient =
    typeof visualFacingDir === 'number' && typeof visualPitch === 'number'
      ? { visualFacingDir, visualPitch }
      : computeSmoothedPreyVisualOrientation(
          undefined,
          undefined,
          vx,
          vy,
          angle,
          motionZoom,
          0
        );
  if (config.behavior !== 'DRIFT_SWARM' && config.behavior !== 'MINE_HAZARD') {
    if (smoothedOrient.visualFacingDir < 0) {
      ctx.scale(-1, 1);
    }
    ctx.rotate(smoothedOrient.visualPitch);
  }

  // Species-specific whole-body secondary motion coupled with spinal slice undulation
  const speedMag = Math.hypot(vx, vy);
  const speedRatio = Math.max(
    0.72,
    Math.min(1.22, speedMag / (Math.max(25, config.baseSpeed) * motionZoom))
  );
  const preyTurnBend =
    gait === 'RIGID_PROPULSION'
      ? 0
      : Math.max(-0.24, Math.min(0.24, smoothedOrient.visualPitch * 0.52));
  const swimPhase = phase * 2.55;
  const swimRock =
    gait === 'RIGID_PROPULSION'
      ? Math.sin(swimPhase * 0.55) * 0.022
      : Math.sin(swimPhase) * 0.012;
  ctx.rotate(swimRock);
  if (reactiveIntent === 'ACTIVE_ATTACK' && !isInflated) {
    const lungeStretch = telegraphTimer > 0 ? 1.09 : 1.05;
    ctx.scale(lungeStretch, 1 / Math.sqrt(lungeStretch));
  }

  const telegraphFlashActive =
    telegraphTimer > 0 && !isNemesis && !frenzyActive && Math.sin(phase * 10) > 0;
  const tintVariant: SpriteTintVariant =
    telegraphFlashActive
      ? 'AGGRO'
      : frenzyActive || mutationVariant === 'GOLDEN_MUTANT'
      ? 'GOLD'
      : mutationVariant === 'ABYSS_BEHEMOTH'
      ? 'ABYSS'
      : 'NONE';

  const rawPreyFrame = spriteSheetManager.getPreySprite(config);
  const preyFrame = getPrebakedTintedFrame(rawPreyFrame, tintVariant);
  const drawSize = r * 2.25;
  drawUndulatingSpriteFrame(
    ctx,
    preyFrame,
    drawSize,
    swimPhase,
    gait,
    0,
    0,
    isInflated ? 1.16 : 1.0,
    speedRatio,
    0,
    preyTurnBend
  );

  ctx.restore();
}

interface RadarMarker {
  prey: PreyEntity;
  kind: 'GOLDEN' | 'DANGER';
  worldDist: number;
  screenDx: number;
  screenDy: number;
}

/**
 * P1-2: Off-Screen Edge Radar Indicators (★ 黄金变异种 / ⚠️ 巨兽预警)
 * Draws sleek directional pods with miniature species icons and distance meters along the viewport border.
 */
export function drawOffScreenRadarIndicators(
  ctx: CanvasRenderingContext2D,
  preyList: PreyEntity[],
  camera: { x: number; y: number; zoom: number },
  viewW: number,
  viewH: number,
  sharkBiteTier: number,
  frenzyActive: boolean,
  nowMs: number = 0
): void {
  const halfW = viewW / 2;
  const halfH = viewH / 2;
  const radarRangeMult = 1 / Math.max(0.22, camera.zoom);
  const maxRadarDist = 1650 * radarRangeMult;
  const maxGoldenDist = 1250 * radarRangeMult;
  const maxDangerDist = 880 * radarRangeMult;
  const goldenMarkers: RadarMarker[] = [];
  const dangerMarkers: RadarMarker[] = [];

  for (const prey of preyList) {
    const worldDx = infiniteWorldManager.getShortestDeltaX(camera.x, prey.x);
    const worldDy = prey.y - camera.y;
    const sx = halfW + worldDx * camera.zoom;
    const sy = halfH + worldDy * camera.zoom;

    // Skip if already visible inside the main viewport
    if (sx >= 24 && sx <= viewW - 24 && sy >= 78 && sy <= viewH - 24) {
      continue;
    }

    const screenDx = sx - halfW;
    const screenDy = sy - halfH;
    const worldDist = Math.hypot(worldDx, worldDy);
    const isActiveNemesis =
      Boolean(prey.isNemesis) && prey.nemesisState !== 'DISENGAGING';
    if (
      worldDist > (isActiveNemesis ? maxRadarDist * 1.65 : maxRadarDist) ||
      worldDist < 40
    ) {
      continue;
    }

    const effectiveTier = getEffectivePreyTier(
      prey.config,
      prey.mutationVariant,
      Boolean(prey.isNemesis),
      prey.nemesisEffectiveTier
    );
    const effectiveSharkBiteTier = getEffectiveSharkBiteTierAgainstPrey(
      { biteTier: sharkBiteTier, normalBiteTier: sharkBiteTier },
      frenzyActive,
      Boolean(prey.isNemesis)
    );
    const canEat = effectiveSharkBiteTier >= effectiveTier;

    if (isActiveNemesis) {
      dangerMarkers.push({
        prey,
        kind: 'DANGER',
        worldDist: worldDist * 0.25, // top priority sort
        screenDx,
        screenDy,
      });
    } else if (
      prey.mutationVariant === 'GOLDEN_MUTANT' &&
      canEat &&
      !prey.config.isHazard &&
      worldDist < maxGoldenDist
    ) {
      goldenMarkers.push({
        prey,
        kind: 'GOLDEN',
        worldDist,
        screenDx,
        screenDy,
      });
    } else if (
      ((!frenzyActive &&
        !prey.config.isHazard &&
        effectiveTier >= sharkBiteTier + 4 &&
        prey.config.tier >= 18) ||
        prey.mutationVariant === 'ABYSS_BEHEMOTH') &&
      worldDist < maxDangerDist
    ) {
      dangerMarkers.push({
        prey,
        kind: 'DANGER',
        worldDist,
        screenDx,
        screenDy,
      });
    }
  }

  goldenMarkers.sort((a, b) => a.worldDist - b.worldDist);
  dangerMarkers.sort((a, b) => a.worldDist - b.worldDist);

  const selected: RadarMarker[] = [
    ...goldenMarkers.slice(0, 2),
    ...dangerMarkers.slice(0, 1),
  ];
  if (selected.length === 0) return;

  // Safe inner screen box that avoids the top HUD bar and bottom corner touch controls
  const isCompactHeight = viewH <= 430;
  const minX = 44;
  const maxX = viewW - 44;
  const minY = isCompactHeight ? 58 : 86;
  const maxY = viewH - 58;
  const rightSkillFanSafeTop = viewH - (isCompactHeight ? 182 : 222);
  const leftJoystickSafeTop = viewH - (isCompactHeight ? 148 : 170);

  const placedPositions: Array<{ x: number; y: number }> = [];

  for (const marker of selected) {
    const { prey, kind, screenDx, screenDy } = marker;
    const ang = Math.atan2(screenDy, screenDx);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);

    // Ray-box intersection from screen center (halfW, halfH) to [minX..maxX, minY..maxY]
    const tx =
      cos > 0.0001
        ? (maxX - halfW) / cos
        : cos < -0.0001
        ? (minX - halfW) / cos
        : Infinity;
    const ty =
      sin > 0.0001
        ? (maxY - halfH) / sin
        : sin < -0.0001
        ? (minY - halfH) / sin
        : Infinity;
    const t = Math.min(tx, ty);
    let edgeX = halfW + cos * t;
    let edgeY = halfH + sin * t;

    // Push out of bottom-left joystick & bottom-right skill fan + EVO button zones
    if (edgeX < 160 && edgeY > leftJoystickSafeTop) {
      edgeY = Math.max(minY, leftJoystickSafeTop);
    } else if (edgeX > viewW - 155 && edgeY > rightSkillFanSafeTop) {
      edgeY = Math.max(minY, rightSkillFanSafeTop);
    } else if (edgeX > viewW - 320 && edgeY > viewH - 88) {
      edgeX = Math.max(165, viewW - 325);
    }

    // Prevent two radar pods from overlapping along the same edge
    for (const prev of placedPositions) {
      if (Math.hypot(edgeX - prev.x, edgeY - prev.y) < 60) {
        if (Math.abs(sin) > Math.abs(cos)) {
          const candidateX = prev.x + 64 <= maxX - 24 ? prev.x + 64 : prev.x - 64;
          edgeX = Math.max(minX + 24, Math.min(maxX - 24, candidateX));
        } else {
          const candidateY = prev.y - 62;
          if (candidateY >= minY) {
            edgeY = candidateY;
          } else {
            const shiftDir = edgeX > halfW ? -1 : 1;
            edgeX = Math.max(minX + 24, Math.min(maxX - 24, prev.x + shiftDir * 64));
          }
        }
      }
    }
    placedPositions.push({ x: edgeX, y: edgeY });

    const isActiveNemesis =
      Boolean(prey.isNemesis) && prey.nemesisState !== 'DISENGAGING';
    const borderColor =
      kind === 'GOLDEN'
        ? '#fde047'
        : isActiveNemesis
        ? '#ef4444'
        : '#f43f5e';
    const trueWorldDist = Math.hypot(
      infiniteWorldManager.getShortestDeltaX(camera.x, prey.x),
      prey.y - camera.y
    );
    const distMeters = Math.max(5, Math.round(trueWorldDist / 12));
    const pulse =
      0.85 +
      0.15 *
        Math.sin(nowMs * (isActiveNemesis ? 0.016 : 0.008));

    ctx.save();
    ctx.translate(edgeX, edgeY);

    if (isActiveNemesis) {
      const ringAlpha = 0.25 + 0.25 * Math.sin(nowMs * 0.016);
      ctx.strokeStyle = `rgba(239, 68, 68, ${ringAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + 4 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outward directional chevron pointer
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = borderColor;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(19, -6);
    ctx.lineTo(19, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Circular dark-glass radar pod
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.2 * pulse;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Miniature species icon inside pod
    const preyFrame = spriteSheetManager.getPreySprite(prey.config);
    drawNaturalAspectFrame(ctx, preyFrame, 21, 0, -2);

    // Corner UI icon badge on radar pod
    const podBadgeKey = kind === 'DANGER' ? 'UI_ICON_DANGER_SKULL' : null;
    const podBadgeFrame = podBadgeKey
      ? spriteSheetManager.getUiIconFrame(podBadgeKey)
      : undefined;
    if (podBadgeFrame) {
      ctx.drawImage(podBadgeFrame, -20, -20, 15, 15);
    }

    // Distance pill label
    const effectiveRadarTier = getEffectivePreyTier(
      prey.config,
      prey.mutationVariant,
      Boolean(prey.isNemesis),
      prey.nemesisEffectiveTier
    );
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(-26, 13, 52, 14);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(-26, 13, 52, 14);
    ctx.fillStyle = borderColor;
    const distLabel = formatMetricNumber(distMeters);
    const labelText =
      kind === 'DANGER'
        ? `T${effectiveRadarTier} ${distLabel}m`
        : `${distLabel}m`;
    ctx.fillText(labelText, 0, 23);

    ctx.restore();
  }
}



