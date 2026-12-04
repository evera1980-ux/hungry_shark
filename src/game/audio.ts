export type BgmThemeId =
  | 'TITLE_OVERTURE'
  | 'SHALLOW_CRUISE'
  | 'ABYSS_SONAR'
  | 'GOLDEN_FRENZY';

export interface BgmThemeMeta {
  id: BgmThemeId;
  bpm: number;
  nameZh: string;
  nameEn: string;
  subtitleZh: string;
  subtitleEn: string;
  filterCutoffHz: number;
}

export const BGM_THEME_META: Record<BgmThemeId, BgmThemeMeta> = {
  TITLE_OVERTURE: {
    id: 'TITLE_OVERTURE',
    bpm: 92,
    nameZh: '深海回响序曲',
    nameEn: 'Abyssal Echo Overture',
    subtitleZh: '主界面 · 幽蓝生物发光和弦与远洋声呐',
    subtitleEn: 'Title Theme · Bioluminescent Pads & Distant Sonar',
    filterCutoffHz: 2400,
  },
  SHALLOW_CRUISE: {
    id: 'SHALLOW_CRUISE',
    bpm: 108,
    nameZh: '阳光珊瑚巡航',
    nameEn: 'Sunlit Reef Cruise',
    subtitleZh: '0~2000m 浅海 · 灵动水晶马林巴与轻快海流律动',
    subtitleEn: '0~2000m Shallow · Crystal Marimba & Reef Groove',
    filterCutoffHz: 3400,
  },
  ABYSS_SONAR: {
    id: 'ABYSS_SONAR',
    bpm: 96,
    nameZh: '冥渊声呐脉冲',
    nameEn: 'Hadal Sonar Pulse',
    subtitleZh: '2000m+ 暮光与深渊 · 深海高压低频与声呐回波',
    subtitleEn: '2000m+ Twilight & Abyss · Sub-Bass Drone & Sonar Ping',
    filterCutoffHz: 1550,
  },
  GOLDEN_FRENZY: {
    id: 'GOLDEN_FRENZY',
    bpm: 136,
    nameZh: '黄金狂暴超频',
    nameEn: 'Golden Overdrive Frenzy',
    subtitleZh: '狂暴状态 · 高能电子鼓点与赛博猎杀琶音',
    subtitleEn: 'Frenzy Mode · High-Octane Cyber Beats & Lead Arp',
    filterCutoffHz: 2650,
  },
};

export interface BgmStateInput {
  gameState: 'title' | 'playing' | 'paused' | 'gameover';
  depthMeters: number;
  frenzyTimer: number;
  isAdPlaying?: boolean;
  isModalPaused?: boolean;
  muted?: boolean;
}

export interface ResolvedBgmDecision {
  theme: BgmThemeId;
  shouldPlay: boolean;
}

/**
 * Pure deterministic resolver for the 4-Theme Adaptive Deep-Sea Sci-Fi BGM system.
 * - Immediately pauses BGM when muted, during any ad overlay, in pause/atlas/mission modals, or on GameOver.
 * - Crossfades automatically between Title Overture, Shallow Cruise (0~2000m), Abyss Sonar (2000m+), and Golden Frenzy.
 */
export function resolveActiveBgmTheme(
  input: BgmStateInput
): ResolvedBgmDecision {
  const theme: BgmThemeId =
    input.gameState === 'title'
      ? 'TITLE_OVERTURE'
      : input.frenzyTimer > 0
      ? 'GOLDEN_FRENZY'
      : input.depthMeters >= 2000
      ? 'ABYSS_SONAR'
      : 'SHALLOW_CRUISE';

  const shouldPlay =
    !input.muted &&
    !input.isAdPlaying &&
    !input.isModalPaused &&
    (input.gameState === 'title' || input.gameState === 'playing');

  return { theme, shouldPlay };
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 4-Bar Chord Progressions (MIDI note numbers) per Theme
const THEME_CHORDS: Record<BgmThemeId, number[][]> = {
  // D Dorian: Dm9 -> Bbmaj7 -> Gm9 -> Asus4
  TITLE_OVERTURE: [
    [50, 57, 60, 64],
    [46, 53, 57, 62],
    [43, 50, 53, 58],
    [45, 52, 57, 61],
  ],
  // F Lydian / D Minor: Fmaj9 -> G6 -> Em7 -> Am9
  SHALLOW_CRUISE: [
    [53, 57, 60, 64],
    [55, 59, 62, 64],
    [52, 55, 59, 62],
    [57, 60, 64, 67],
  ],
  // C Phrygian / Abyssal Dark: Cm(b9) -> DbMaj7(#11) -> Gm(b6) -> Fm7
  ABYSS_SONAR: [
    [48, 55, 60, 63],
    [49, 56, 60, 65],
    [43, 50, 55, 58],
    [41, 48, 53, 56],
  ],
  // D Minor Cyber Overdrive: Dm -> Bb -> C -> Asus4/A7
  GOLDEN_FRENZY: [
    [50, 57, 62, 65],
    [46, 53, 58, 62],
    [48, 55, 60, 64],
    [45, 52, 57, 61],
  ],
};

// 16-Step Arpeggio / Melodic Motifs (0 = rest) per Theme
const THEME_ARP_PATTERNS: Record<BgmThemeId, number[][]> = {
  TITLE_OVERTURE: [
    [62, 0, 65, 0, 69, 0, 72, 0, 69, 0, 65, 0, 64, 0, 60, 0],
    [58, 0, 62, 0, 65, 0, 69, 0, 65, 0, 62, 0, 60, 0, 57, 0],
    [55, 0, 58, 0, 62, 0, 65, 0, 67, 0, 62, 0, 58, 0, 55, 0],
    [57, 0, 61, 0, 64, 0, 69, 0, 67, 0, 64, 0, 61, 0, 57, 0],
  ],
  SHALLOW_CRUISE: [
    [65, 69, 72, 0, 76, 72, 69, 65, 67, 0, 72, 76, 0, 72, 69, 0],
    [67, 71, 74, 0, 79, 74, 71, 67, 69, 0, 74, 76, 0, 74, 71, 0],
    [64, 67, 71, 0, 74, 71, 67, 64, 67, 0, 71, 74, 0, 71, 67, 0],
    [69, 72, 76, 0, 79, 76, 72, 69, 72, 0, 76, 79, 0, 76, 72, 69],
  ],
  ABYSS_SONAR: [
    [84, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 75, 0, 0, 0],
    [85, 0, 0, 0, 0, 0, 80, 0, 0, 0, 0, 0, 72, 0, 0, 0],
    [82, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 74, 0, 0, 0],
    [80, 0, 0, 0, 0, 0, 77, 0, 0, 0, 0, 0, 72, 0, 0, 0],
  ],
  GOLDEN_FRENZY: [
    [62, 65, 69, 74, 62, 65, 69, 76, 62, 65, 69, 74, 77, 76, 74, 69],
    [58, 62, 65, 70, 58, 62, 65, 74, 58, 62, 65, 70, 74, 72, 70, 65],
    [60, 64, 67, 72, 60, 64, 67, 76, 60, 64, 67, 72, 76, 74, 72, 67],
    [57, 61, 64, 69, 57, 61, 64, 73, 57, 61, 64, 69, 76, 73, 69, 64],
  ],
};

// 16-Step Sub-Bass Patterns (0 = rest) per Theme
const THEME_BASS_PATTERNS: Record<BgmThemeId, number[][]> = {
  TITLE_OVERTURE: [
    [38, 0, 0, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0, 0, 0],
    [34, 0, 0, 0, 0, 0, 34, 0, 0, 0, 41, 0, 0, 0, 0, 0],
    [31, 0, 0, 0, 0, 0, 31, 0, 0, 0, 38, 0, 0, 0, 0, 0],
    [33, 0, 0, 0, 0, 0, 33, 0, 0, 0, 40, 0, 0, 0, 0, 0],
  ],
  SHALLOW_CRUISE: [
    [41, 0, 0, 41, 0, 0, 48, 0, 41, 0, 0, 45, 0, 0, 48, 0],
    [43, 0, 0, 43, 0, 0, 50, 0, 43, 0, 0, 47, 0, 0, 50, 0],
    [40, 0, 0, 40, 0, 0, 47, 0, 40, 0, 0, 43, 0, 0, 47, 0],
    [45, 0, 0, 45, 0, 0, 52, 0, 45, 0, 0, 48, 0, 0, 52, 0],
  ],
  ABYSS_SONAR: [
    [36, 0, 0, 0, 0, 0, 0, 0, 36, 0, 0, 0, 43, 0, 0, 0],
    [37, 0, 0, 0, 0, 0, 0, 0, 37, 0, 0, 0, 44, 0, 0, 0],
    [31, 0, 0, 0, 0, 0, 0, 0, 31, 0, 0, 0, 38, 0, 0, 0],
    [29, 0, 0, 0, 0, 0, 0, 0, 29, 0, 0, 0, 36, 0, 0, 0],
  ],
  GOLDEN_FRENZY: [
    [38, 38, 50, 38, 38, 50, 38, 45, 38, 38, 50, 38, 41, 41, 45, 50],
    [34, 34, 46, 34, 34, 46, 34, 41, 34, 34, 46, 34, 38, 38, 41, 46],
    [36, 36, 48, 36, 36, 48, 36, 43, 36, 36, 48, 36, 40, 40, 43, 48],
    [33, 33, 45, 33, 33, 45, 33, 40, 33, 33, 45, 33, 37, 37, 40, 45],
  ],
};

class SoundSystem {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;
  private lastBoostSoundTime: number = 0;
  private lastRockShatterSoundTime: number = 0;

  // BGM Synthesizer Graph & Lookahead Sequencer State
  private bgmMasterGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmDelaySendGain: GainNode | null = null;
  private bgmSchedulerTimer: number | null = null;
  private bgmActiveTheme: BgmThemeId = 'TITLE_OVERTURE';
  private bgmShouldPlay: boolean = false;
  private bgmCurrentDepthM: number = 120;
  private bgmStepIndex: number = 0;
  private bgmBarIndex: number = 0;
  private bgmNextNoteTime: number = 0;
  private gestureListenersBound: boolean = false;
  private hasUserGesture: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindFirstGestureUnlock();
    }
  }

  private bindFirstGestureUnlock(): void {
    if (this.gestureListenersBound || typeof window === 'undefined') return;
    this.gestureListenersBound = true;
    const unlock = () => {
      this.hasUserGesture = true;
      if (!this.muted) {
        const ctx = this.getContext();
        if (ctx && this.bgmShouldPlay) {
          this.ensureBgmSchedulerRunning();
        }
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.hasUserGesture && !this.ctx) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.initBgmBus(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initBgmBus(ctx: AudioContext): void {
    if (this.bgmMasterGain) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.Q.setValueAtTime(0.707, ctx.currentTime);

    // Underwater Stereo Echo Network
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.34, ctx.currentTime);

    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.36, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1450, ctx.currentTime);

    const delaySend = ctx.createGain();
    delaySend.gain.setValueAtTime(0.28, ctx.currentTime);

    filter.connect(master);
    delaySend.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(master);
    master.connect(ctx.destination);

    this.bgmMasterGain = master;
    this.bgmFilter = filter;
    this.bgmDelaySendGain = delaySend;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.fadeBgmOutAndStop();
    } else if (this.bgmShouldPlay) {
      const ctx = this.getContext();
      if (ctx) {
        this.ensureBgmSchedulerRunning();
      }
    }
    return this.muted;
  }

  public getActiveBgmTheme(): BgmThemeMeta {
    return BGM_THEME_META[this.bgmActiveTheme];
  }

  public isBgmPlaying(): boolean {
    return (
      !this.muted &&
      this.bgmShouldPlay &&
      this.bgmSchedulerTimer !== null &&
      this.ctx?.state === 'running'
    );
  }

  /**
   * Synchronizes the 4-Theme Adaptive Deep-Sea BGM Engine with live gameplay state (~10Hz or on state change).
   */
  public updateBgmState(input: BgmStateInput): void {
    this.bgmCurrentDepthM = input.depthMeters;
    const decision = resolveActiveBgmTheme({
      ...input,
      muted: this.muted || Boolean(input.muted),
    });

    const themeChanged = decision.theme !== this.bgmActiveTheme;
    this.bgmActiveTheme = decision.theme;
    this.bgmShouldPlay = decision.shouldPlay;

    if (!decision.shouldPlay) {
      this.fadeBgmOutAndStop();
      return;
    }

    if (!this.ctx) {
      // Wait for first user gesture to instantiate AudioContext per browser autoplay policy
      return;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.ensureBgmSchedulerRunning();

    // Smoothly morph filter cutoff based on theme & ocean depth pressure
    if (this.bgmFilter && this.bgmMasterGain) {
      const now = this.ctx.currentTime;
      const meta = BGM_THEME_META[this.bgmActiveTheme];
      const depthDarkening =
        this.bgmActiveTheme === 'ABYSS_SONAR'
          ? Math.max(0.55, 1 - Math.min(12000, Math.max(0, input.depthMeters - 2000)) / 24000)
          : 1.0;
      const targetCutoff = Math.max(680, meta.filterCutoffHz * depthDarkening);
      this.bgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.35);

      const targetMasterVol =
        this.bgmActiveTheme === 'GOLDEN_FRENZY'
          ? 0.185
          : this.bgmActiveTheme === 'TITLE_OVERTURE'
          ? 0.18
          : 0.21;
      this.bgmMasterGain.gain.setTargetAtTime(targetMasterVol, now, 0.25);

      if (themeChanged) {
        // Align bar transition smoothly when theme shifts
        this.bgmStepIndex = this.bgmStepIndex % 16;
      }
    }
  }

  private ensureBgmSchedulerRunning(): void {
    if (this.muted || !this.bgmShouldPlay || typeof window === 'undefined') {
      return;
    }
    const ctx = this.ctx ?? this.getContext();
    if (!ctx) return;
    this.initBgmBus(ctx);

    if (this.bgmMasterGain) {
      const targetVol =
        this.bgmActiveTheme === 'GOLDEN_FRENZY'
          ? 0.185
          : this.bgmActiveTheme === 'TITLE_OVERTURE'
          ? 0.18
          : 0.21;
      this.bgmMasterGain.gain.setTargetAtTime(
        targetVol,
        ctx.currentTime,
        0.25
      );
    }

    if (this.bgmSchedulerTimer !== null) return;
    this.bgmNextNoteTime = ctx.currentTime + 0.05;
    this.bgmSchedulerTimer = window.setInterval(() => {
      this.scheduleBgmLookahead();
    }, 45);
  }

  private fadeBgmOutAndStop(): void {
    if (this.bgmSchedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmSchedulerTimer);
      this.bgmSchedulerTimer = null;
    }
    if (this.ctx && this.bgmMasterGain) {
      try {
        this.bgmMasterGain.gain.setTargetAtTime(
          0.0001,
          this.ctx.currentTime,
          0.08
        );
      } catch {
        // Ignore AudioParam errors on closed context
      }
    }
  }

  private scheduleBgmLookahead(): void {
    if (!this.ctx || this.muted || !this.bgmShouldPlay) return;
    if (this.ctx.state !== 'running') return;

    const meta = BGM_THEME_META[this.bgmActiveTheme];
    const secondsPerBeat = 60.0 / meta.bpm;
    const stepDuration = secondsPerBeat * 0.25; // 16th note
    const lookaheadWindow = 0.14;

    if (this.bgmNextNoteTime < this.ctx.currentTime - 0.2) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.02;
    }

    let stepsScheduled = 0;
    while (
      this.bgmNextNoteTime < this.ctx.currentTime + lookaheadWindow &&
      stepsScheduled < 4
    ) {
      this.triggerBgmStep(
        this.ctx,
        this.bgmActiveTheme,
        this.bgmBarIndex,
        this.bgmStepIndex,
        this.bgmNextNoteTime,
        stepDuration
      );
      this.bgmNextNoteTime += stepDuration;
      this.bgmStepIndex = (this.bgmStepIndex + 1) % 16;
      if (this.bgmStepIndex === 0) {
        this.bgmBarIndex = (this.bgmBarIndex + 1) % 4;
      }
      stepsScheduled++;
    }
  }

  private triggerBgmStep(
    ctx: AudioContext,
    theme: BgmThemeId,
    barIdx: number,
    stepIdx: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.bgmFilter || !this.bgmDelaySendGain) return;

    // 1. Lush Bioluminescent Chord Pad Swell on Step 0 of every bar (or Step 8 in Frenzy)
    if (stepIdx === 0) {
      const chord = THEME_CHORDS[theme][barIdx % 4];
      const padDur = stepDur * 15.5;
      this.schedulePadChord(ctx, chord, time, padDur, theme);
    }

    // 2. Sub-Bass Pulse / Cyber Bassline (sidechain-ducked on kick downbeats in GOLDEN_FRENZY)
    const bassMidi = THEME_BASS_PATTERNS[theme][barIdx % 4][stepIdx];
    if (bassMidi > 0) {
      const bassDur =
        theme === 'GOLDEN_FRENZY'
          ? stepDur * 0.88
          : theme === 'SHALLOW_CRUISE'
          ? stepDur * 2.2
          : stepDur * 4.8;
      this.scheduleSubBassNote(
        ctx,
        midiToHz(bassMidi),
        time,
        bassDur,
        theme,
        stepIdx
      );
    }

    // 3. Melodic Arpeggio / Crystal Marimba / Deep Sonar Ping
    const arpMidi = THEME_ARP_PATTERNS[theme][barIdx % 4][stepIdx];
    if (arpMidi > 0) {
      this.scheduleArpOrSonarNote(
        ctx,
        midiToHz(arpMidi),
        time,
        stepDur,
        theme
      );
    }

    // 4. Hydro-Percussion & Frenzy Drum Groove
    this.schedulePercussionStep(ctx, theme, stepIdx, time);
  }

  private schedulePadChord(
    ctx: AudioContext,
    midiNotes: number[],
    time: number,
    duration: number,
    theme: BgmThemeId
  ): void {
    if (!this.bgmFilter || !this.bgmDelaySendGain) return;
    const perVoiceGain =
      theme === 'ABYSS_SONAR'
        ? 0.055
        : theme === 'TITLE_OVERTURE'
        ? 0.06
        : theme === 'GOLDEN_FRENZY'
        ? 0.038
        : 0.048;

    for (let i = 0; i < midiNotes.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const detuneFactor = 1 + (i - 1.5) * 0.0018;
      osc.frequency.setValueAtTime(midiToHz(midiNotes[i]) * detuneFactor, time);

      const attack = Math.min(0.65, duration * 0.28);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(perVoiceGain, time + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

      osc.connect(gain);
      gain.connect(this.bgmFilter);
      if (i === midiNotes.length - 1) {
        gain.connect(this.bgmDelaySendGain);
      }
      this.startAndCleanupNode(osc, gain, time, time + duration + 0.02);
    }
  }

  private scheduleSubBassNote(
    ctx: AudioContext,
    freqHz: number,
    time: number,
    duration: number,
    theme: BgmThemeId,
    stepIdx: number = 0
  ): void {
    if (!this.bgmFilter) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    // Warm triangle bass across all themes prevents harsh sawtooth speaker buzz on phone speakers
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqHz, time);

    const isFrenzyKickBeat = theme === 'GOLDEN_FRENZY' && stepIdx % 4 === 0;
    const peak =
      theme === 'GOLDEN_FRENZY'
        ? isFrenzyKickBeat
          ? 0.068
          : 0.118
        : theme === 'ABYSS_SONAR'
        ? 0.21
        : 0.15;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.bgmFilter);
    this.startAndCleanupNode(osc, gain, time, time + duration + 0.02);
  }

  private scheduleArpOrSonarNote(
    ctx: AudioContext,
    freqHz: number,
    time: number,
    stepDur: number,
    theme: BgmThemeId
  ): void {
    if (!this.bgmFilter || !this.bgmDelaySendGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (theme === 'ABYSS_SONAR') {
      // Haunting submarine sonar ping with long underwater echo tail
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqHz, time);
      osc.frequency.exponentialRampToValueAtTime(freqHz * 0.985, time + 0.45);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.11, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.48);
      osc.connect(gain);
      gain.connect(this.bgmFilter);
      gain.connect(this.bgmDelaySendGain);
      this.startAndCleanupNode(osc, gain, time, time + 0.5);
      return;
    }

    const dur =
      theme === 'GOLDEN_FRENZY' ? stepDur * 1.12 : stepDur * 1.95;
    osc.type = theme === 'GOLDEN_FRENZY' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freqHz, time);

    const peak = theme === 'GOLDEN_FRENZY' ? 0.088 : 0.095;
    gain.gain.setValueAtTime(0.0005, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(gain);
    gain.connect(this.bgmFilter);
    gain.connect(this.bgmDelaySendGain);
    this.startAndCleanupNode(osc, gain, time, time + dur + 0.02);
  }

  private schedulePercussionStep(
    ctx: AudioContext,
    theme: BgmThemeId,
    stepIdx: number,
    time: number
  ): void {
    if (!this.bgmFilter) return;

    if (theme === 'GOLDEN_FRENZY') {
      // Smooth hydro-electronic four-on-the-floor kick on 0, 4, 8, 12 (6ms soft attack avoids speaker click/clipping)
      if (stepIdx % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(122, time);
        kick.frequency.exponentialRampToValueAtTime(42, time + 0.11);
        kGain.gain.setValueAtTime(0.001, time);
        kGain.gain.linearRampToValueAtTime(0.155, time + 0.006);
        kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
        kick.connect(kGain);
        kGain.connect(this.bgmFilter);
        this.startAndCleanupNode(kick, kGain, time, time + 0.13);
      }
      // Off-beat silky high-hat shimmer (soft sine sweep 2100Hz -> 1100Hz)
      if (stepIdx % 2 === 1) {
        const hat = ctx.createOscillator();
        const hGain = ctx.createGain();
        hat.type = 'sine';
        hat.frequency.setValueAtTime(2100, time);
        hat.frequency.exponentialRampToValueAtTime(1100, time + 0.03);
        hGain.gain.setValueAtTime(0.0008, time);
        hGain.gain.linearRampToValueAtTime(0.024, time + 0.003);
        hGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.035);
        hat.connect(hGain);
        hGain.connect(this.bgmFilter);
        this.startAndCleanupNode(hat, hGain, time, time + 0.04);
      }
    } else if (theme === 'SHALLOW_CRUISE') {
      // Soft hydro-pulse heartbeat on step 0 & 8, gentle water droplet tick on 4 & 12
      if (stepIdx === 0 || stepIdx === 8) {
        const pulse = ctx.createOscillator();
        const pGain = ctx.createGain();
        pulse.type = 'sine';
        pulse.frequency.setValueAtTime(96, time);
        pulse.frequency.exponentialRampToValueAtTime(42, time + 0.09);
        pGain.gain.setValueAtTime(0.11, time);
        pGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
        pulse.connect(pGain);
        pGain.connect(this.bgmFilter);
        this.startAndCleanupNode(pulse, pGain, time, time + 0.11);
      } else if (stepIdx === 4 || stepIdx === 12) {
        const drop = ctx.createOscillator();
        const dGain = ctx.createGain();
        drop.type = 'sine';
        drop.frequency.setValueAtTime(520, time);
        drop.frequency.exponentialRampToValueAtTime(1180, time + 0.045);
        dGain.gain.setValueAtTime(0.032, time);
        dGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.05);
        drop.connect(dGain);
        dGain.connect(this.bgmFilter);
        if (this.bgmDelaySendGain) {
          dGain.connect(this.bgmDelaySendGain);
        }
        this.startAndCleanupNode(drop, dGain, time, time + 0.055);
      }
    } else if (theme === 'ABYSS_SONAR' && stepIdx === 0) {
      // Deep trench tectonic sub-thump on beat 1
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(72, time);
      thump.frequency.exponentialRampToValueAtTime(28, time + 0.22);
      tGain.gain.setValueAtTime(0.16, time);
      tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
      thump.connect(tGain);
      tGain.connect(this.bgmFilter);
      this.startAndCleanupNode(thump, tGain, time, time + 0.25);
    }
  }

  private startAndCleanupNode(
    osc: OscillatorNode,
    gain: GainNode,
    startTime: number,
    stopTime: number
  ): void {
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected errors
      }
    };
    osc.start(startTime);
    osc.stop(stopTime);
  }

  private connectAndSchedule(
    ctx: AudioContext,
    osc: OscillatorNode,
    gain: GainNode,
    startTime: number,
    stopTime: number
  ): void {
    osc.connect(gain);
    gain.connect(ctx.destination);
    this.startAndCleanupNode(osc, gain, startTime, stopTime);
  }

  /** Crisp devour crunch + bubble pop scaled to prey tier */
  public playBite(tier: number = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crunch transient (triangle + frequency drop)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq =
      Math.max(110, 320 - tier * 22) * (0.94 + Math.random() * 0.12);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.13);

    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    this.connectAndSchedule(ctx, osc, gain, now, now + 0.14);

    // 2. Crisp bubble pop overtone
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(420 + tier * 40, now + 0.03);
    pop.frequency.exponentialRampToValueAtTime(980, now + 0.12);

    popGain.gain.setValueAtTime(0.16, now + 0.03);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    this.connectAndSchedule(ctx, pop, popGain, now + 0.03, now + 0.13);
  }

  /** Underwater boost bubble & turbine stream */
  public playBoostPulse(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBoostSoundTime < 0.11) return;
    this.lastBoostSoundTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f = 190 + Math.random() * 160;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.65, now + 0.09);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    this.connectAndSchedule(ctx, osc, gain, now, now + 0.095);
  }

  /** Sci-fi evolution harmonic chord arpeggio */
  public playEvolution(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [261.63, 329.63, 392.0, 523.25, 659.25];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const start = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, start + 0.38);

      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);

      this.connectAndSchedule(ctx, osc, gain, start, start + 0.4);
    });
  }

  /** Submarine hit / mine warning alarm */
  public playHit(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.linearRampToValueAtTime(72, now + 0.24);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    this.connectAndSchedule(ctx, osc, gain, now, now + 0.25);
  }

  /** Gold coin & gene crystal pickup chime */
  public playCoin(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1318.5, now + 0.045);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    this.connectAndSchedule(ctx, osc, gain, now, now + 0.16);
  }

  /** iPhone Alarm Picker (UIPickerView) mechanical ratchet detent tick sound */
  public playWheelDetentTick(speedRatio: number = 0.5): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clampedSpeed = Math.max(0.15, Math.min(1.5, speedRatio));

    // Short damped mechanical escapement click (1180Hz -> 360Hz in 14ms)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 1080 + clampedSpeed * 180;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.015);

    const peakGain = Math.min(0.14, 0.055 + clampedSpeed * 0.045);
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.016);

    this.connectAndSchedule(ctx, osc, gain, now, now + 0.017);
  }

  /** Heavy underwater rock & coral terrace shatter crunch for giant sharks */
  public playRockShatter(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastRockShatterSoundTime < 0.13) return;
    this.lastRockShatterSoundTime = now;

    // 1. Sub-bass rock fracture impact rumble
    const rumble = ctx.createOscillator();
    const rumbleGain = ctx.createGain();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(118 + Math.random() * 24, now);
    rumble.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    rumbleGain.gain.setValueAtTime(0.24, now);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    this.connectAndSchedule(ctx, rumble, rumbleGain, now, now + 0.26);

    // 2. Coral & limestone crack overtone
    const crack = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(340 + Math.random() * 90, now + 0.015);
    crack.frequency.exponentialRampToValueAtTime(88, now + 0.14);
    crackGain.gain.setValueAtTime(0.16, now + 0.015);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    this.connectAndSchedule(ctx, crack, crackGain, now + 0.015, now + 0.15);
  }

  /** Deep-sea sub-bass Leviathan roar telegraph when an Apex Nemesis locks onto the player */
  public playNemesisRoar(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sub-bass abyssal growl sweep (86Hz -> 31Hz over 0.72s)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(86, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.25);
    sub.frequency.exponentialRampToValueAtTime(31, now + 0.72);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    this.connectAndSchedule(ctx, sub, subGain, now, now + 0.76);

    // 2. Detuned resonant harmonic overtone (128Hz -> 44Hz)
    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(128, now + 0.02);
    overtone.frequency.exponentialRampToValueAtTime(44, now + 0.68);
    overGain.gain.setValueAtTime(0.001, now + 0.02);
    overGain.gain.linearRampToValueAtTime(0.22, now + 0.09);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    this.connectAndSchedule(ctx, overtone, overGain, now + 0.02, now + 0.72);
  }

  /** Dual-thump sub-bass heartbeat when close-call bullet-time slow motion triggers */
  public playNemesisHeartbeat(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const offsets = [0, 0.16];
    offsets.forEach((offset, idx) => {
      const thump = ctx.createOscillator();
      const gain = ctx.createGain();
      thump.type = 'sine';
      const start = now + offset;
      thump.frequency.setValueAtTime(idx === 0 ? 92 : 78, start);
      thump.frequency.exponentialRampToValueAtTime(32, start + 0.12);
      gain.gain.setValueAtTime(idx === 0 ? 0.3 : 0.24, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
      this.connectAndSchedule(ctx, thump, gain, start, start + 0.14);
    });
  }
}

export const soundFX = new SoundSystem();

