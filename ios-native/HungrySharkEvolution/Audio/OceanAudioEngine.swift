import Foundation
import AVFoundation
import QuartzCore

/// Native `AVAudioEngine` Zero-Asset Procedural Synthesizer & 3-Layer Depth Ambient Audio Engine (`iOS-P1-4`).
/// - Uses `.ambient` with `[.mixWithOthers]` so the iOS hardware mute switch silences game audio
///   while allowing players' background music (Apple Music / Spotify) to continue mixing seamlessly.
/// - Handles `AVAudioSession.interruptionNotification` (calls, ads, Siri) and route changes safely.
@MainActor
public final class OceanAudioEngine {
    public static let shared = OceanAudioEngine()

    private let sampleRate: Double = 44100.0
    private let audioFormat = AVAudioFormat(standardFormatWithSampleRate: 44100.0, channels: 1)!

    private let engine = AVAudioEngine()
    private let sfxMixer = AVAudioMixerNode()
    private let ambientMixer = AVAudioMixerNode()

    private struct SfxVoice {
        let player: AVAudioPlayerNode
        let varispeed: AVAudioUnitVarispeed
    }

    private var sfxVoices: [SfxVoice] = []
    private var nextVoiceIndex: Int = 0

    private let bgmThemePlayer = AVAudioPlayerNode()
    private var activeBgmThemeKey: String? = nil
    private var bgmFadeInStartTime: TimeInterval = 0
    private var engineStartTimestamp: TimeInterval = 0
    private var hasPrimedSilentBuffers: Bool = false
    private var isPrewarmingBgmBuffers: Bool = false

    private var buffers: [String: AVAudioPCMBuffer] = [:]
    private let boostPulseVariantCount: Int = 16

    private var isEngineConfigured: Bool = false
    private var isEngineRunning: Bool = false
    private var isMuted: Bool = false
    private var isBackgrounded: Bool = false
    private var isInterrupted: Bool = false

    private var lastBoostPulseTime: TimeInterval = 0
    private var lastRockShatterTime: TimeInterval = 0
    private var lastAmbientUpdateTime: TimeInterval = 0
    private var lastUiTickTime: TimeInterval = 0
    private var lastWheelTickTime: TimeInterval = 0
    private var lastHitTime: TimeInterval = 0
    private var lastBiteTime: TimeInterval = 0
    private var lastCoinTime: TimeInterval = 0

    private var observers: [NSObjectProtocol] = []

    private init() {
        registerSessionObservers()
    }

    // MARK: - Lifecycle & Audio Session Compliance

    private func registerSessionObservers() {
        let nc = NotificationCenter.default

        let interruptionObs = nc.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { [weak self] notification in
            let typeRaw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            let optionsRaw = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            Task { @MainActor [weak self] in
                guard let self = self, let typeRaw = typeRaw,
                      let type = AVAudioSession.InterruptionType(rawValue: typeRaw) else { return }
                switch type {
                case .began:
                    self.isInterrupted = true
                    self.pauseEngineInternal()
                case .ended:
                    self.isInterrupted = false
                    let options = AVAudioSession.InterruptionOptions(rawValue: optionsRaw)
                    if options.contains(.shouldResume) || !self.isBackgrounded {
                        self.resumeEngineIfAllowed()
                    }
                @unknown default:
                    break
                }
            }
        }
        observers.append(interruptionObs)

        let routeObs = nc.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.resumeEngineIfAllowed()
            }
        }
        observers.append(routeObs)

        let configObs = nc.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: engine,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self = self else { return }
                self.isEngineRunning = false
                self.hasPrimedSilentBuffers = false
                self.activeBgmThemeKey = nil
                self.resumeEngineIfAllowed()
            }
        }
        observers.append(configObs)
    }

    /// Pre-synthesizes the 4 adaptive BGM loop buffers on a background thread and silently primes the audio graph
    /// during `StartupLoadingView` so transitioning into the Title Screen has zero main-thread DSP stall and zero DAC cold-start pop.
    public func prewarmAudioEngineAsync() {
        if !isEngineConfigured {
            configureAudioGraphAndBuffers()
        }
        _ = ensureEngineRunning()

        let missingThemes = ["TITLE_OVERTURE", "SHALLOW_CRUISE", "ABYSS_SONAR", "GOLDEN_FRENZY"].filter {
            buffers[$0] == nil
        }
        guard !missingThemes.isEmpty, !isPrewarmingBgmBuffers else { return }
        isPrewarmingBgmBuffers = true
        let sr = sampleRate

        Task.detached(priority: .userInitiated) {
            var generated: [(String, [Float])] = []
            for key in missingThemes {
                let samples = Self.synthesizeAdaptiveBgmSamples(themeKey: key, sampleRate: sr)
                generated.append((key, samples))
            }
            await MainActor.run {
                let engineRef = OceanAudioEngine.shared
                for (key, samples) in generated where engineRef.buffers[key] == nil {
                    if let pcm = engineRef.makeBufferFromSamples(samples) {
                        engineRef.buffers[key] = pcm
                    }
                }
                engineRef.isPrewarmingBgmBuffers = false
            }
        }
    }

    public func setMuted(_ muted: Bool) {
        isMuted = muted
        if muted {
            pauseEngineInternal()
        } else {
            resumeEngineIfAllowed()
        }
    }

    public func handleAppBackgrounded() {
        isBackgrounded = true
        pauseEngineInternal()
    }

    public func handleAppForegrounded(soundEnabled: Bool) {
        isBackgrounded = false
        isMuted = !soundEnabled
        isInterrupted = false
        if !isMuted {
            resumeEngineIfAllowed()
        }
    }

    private func pauseEngineInternal() {
        guard isEngineConfigured else { return }
        bgmThemePlayer.volume = 0.0
        bgmThemePlayer.pause()
        activeBgmThemeKey = nil
        for v in sfxVoices {
            v.player.volume = 0.0
            v.player.stop()
        }
        if engine.isRunning {
            engine.mainMixerNode.outputVolume = 0.0
            engine.pause()
        }
        isEngineRunning = false
    }

    private func resumeEngineIfAllowed() {
        guard !isMuted && !isBackgrounded && !isInterrupted else { return }
        _ = ensureEngineRunning()
    }

    @discardableResult
    private func ensureEngineRunning() -> Bool {
        guard !isMuted && !isBackgrounded && !isInterrupted else { return false }

        if !isEngineConfigured {
            configureAudioGraphAndBuffers()
        }

        if engine.isRunning {
            isEngineRunning = true
            let elapsedSinceStart = CACurrentMediaTime() - engineStartTimestamp
            if elapsedSinceStart >= 0.075 && engine.mainMixerNode.outputVolume < 0.99 {
                let ramp = Float(min(1.0, (elapsedSinceStart - 0.075) / 0.12))
                engine.mainMixerNode.outputVolume = ramp
            }
            return true
        }

        do {
            // Mute mainMixerNode before waking up the iOS RemoteIO hardware DAC & AVAudioUnitVarispeed converters
            engine.mainMixerNode.outputVolume = 0.0
            bgmThemePlayer.volume = 0.0
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
            engine.prepare()
            try engine.start()
            engineStartTimestamp = CACurrentMediaTime()
            isEngineRunning = true
            primeAudioNodesSilentlyIfNeeded()
            return true
        } catch {
            isEngineRunning = false
            return false
        }
    }

    /// Pushes a 256-sample zero buffer through `bgmThemePlayer` and every `AVAudioUnitVarispeed` voice while `mainMixerNode.outputVolume == 0.0`
    /// so internal CoreAudio converter ring buffers initialize in complete hardware silence.
    private func primeAudioNodesSilentlyIfNeeded() {
        guard !hasPrimedSilentBuffers, engine.isRunning, let silentBuf = buffers["__silence_prime__"] else { return }
        hasPrimedSilentBuffers = true
        bgmThemePlayer.volume = 0.0
        bgmThemePlayer.scheduleBuffer(silentBuf, at: nil, options: [], completionHandler: nil)
        bgmThemePlayer.play()
        for v in sfxVoices {
            v.player.volume = 0.0
            v.player.scheduleBuffer(silentBuf, at: nil, options: [], completionHandler: nil)
            v.player.play()
        }
    }

    private func configureAudioGraphAndBuffers() {
        guard !isEngineConfigured else { return }

        engine.attach(sfxMixer)
        engine.attach(ambientMixer)
        sfxMixer.outputVolume = 0.92
        ambientMixer.outputVolume = 0.76

        engine.connect(sfxMixer, to: engine.mainMixerNode, format: audioFormat)
        engine.connect(ambientMixer, to: engine.mainMixerNode, format: audioFormat)
        engine.mainMixerNode.outputVolume = 0.0

        sfxVoices.removeAll()
        for _ in 0..<6 {
            let player = AVAudioPlayerNode()
            player.volume = 0.0
            let varispeed = AVAudioUnitVarispeed()
            varispeed.rate = 1.0
            engine.attach(player)
            engine.attach(varispeed)
            engine.connect(player, to: varispeed, format: audioFormat)
            engine.connect(varispeed, to: sfxMixer, format: audioFormat)
            sfxVoices.append(SfxVoice(player: player, varispeed: varispeed))
        }

        bgmThemePlayer.volume = 0.0
        engine.attach(bgmThemePlayer)
        engine.connect(bgmThemePlayer, to: ambientMixer, format: audioFormat)

        if let silentBuf = allocateBuffer(duration: 256.0 / sampleRate),
           let ch = silentBuf.floatChannelData?[0] {
            for i in 0..<Int(silentBuf.frameLength) {
                ch[i] = 0.0
            }
            buffers["__silence_prime__"] = silentBuf
        }

        synthesizeAllBuffers()
        isEngineConfigured = true
    }

    private func pauseAmbientLoops() {
        guard isEngineConfigured else { return }
        bgmThemePlayer.volume = 0.0
        if activeBgmThemeKey != nil {
            bgmThemePlayer.pause()
            activeBgmThemeKey = nil
        }
    }

    private func ensureBgmThemePlaying(themeKey: String, depthMeters: Double, now: TimeInterval) {
        if buffers[themeKey] == nil {
            if isPrewarmingBgmBuffers {
                // Wait a few frames for the background thread to finish synthesizing rather than stalling @MainActor
                return
            }
            buffers[themeKey] = makeWebAdaptiveBgmLoopBuffer(themeKey: themeKey)
        }
        guard let buf = buffers[themeKey] else { return }

        // Mirror Web src/game/audio.ts dynamic volume & depth attenuation
        let targetVol: Double
        if themeKey == "ABYSS_SONAR" {
            let depthRatio = min(1.0, max(0.0, (depthMeters - 2000.0) / 14000.0))
            targetVol = 0.72 - depthRatio * 0.12
        } else if themeKey == "GOLDEN_FRENZY" {
            targetVol = 0.66
        } else if themeKey == "TITLE_OVERTURE" {
            targetVol = 0.68
        } else {
            targetVol = 0.76
        }

        if activeBgmThemeKey != themeKey || !bgmThemePlayer.isPlaying {
            // Keep volume strictly at 0.0 on the exact render frame that stop() + scheduleBuffer() + play() executes!
            // Never set a non-zero volume on the same synchronous turn as play(), which causes an AVAudioPlayerNode step pop.
            bgmThemePlayer.volume = 0.0
            bgmThemePlayer.stop()
            bgmThemePlayer.scheduleBuffer(buf, at: nil, options: .loops, completionHandler: nil)
            if engine.isRunning {
                bgmThemePlayer.play()
            }
            activeBgmThemeKey = themeKey
            bgmFadeInStartTime = now
            return
        }

        // Hold 0.0 volume for the first 55ms after play() so the player node's first CoreAudio render block settles silently,
        // then glide along a C1-continuous raised-cosine S-curve over 0.68s to targetVol.
        let elapsed = max(0.0, now - bgmFadeInStartTime)
        let silentPrimeGuardSec = 0.055
        let fadeInDurationSec = 0.68
        if elapsed < silentPrimeGuardSec {
            bgmThemePlayer.volume = 0.0
        } else if elapsed < silentPrimeGuardSec + fadeInDurationSec {
            let u = min(1.0, (elapsed - silentPrimeGuardSec) / fadeInDurationSec)
            let smoothCurve = 0.5 - 0.5 * cos(.pi * u)
            bgmThemePlayer.volume = Float(targetVol * smoothCurve)
        } else {
            let currentVol = Double(bgmThemePlayer.volume)
            let smoothedVol = currentVol + (targetVol - currentVol) * 0.12
            bgmThemePlayer.volume = Float(smoothedVol)
        }
    }

    // MARK: - 4-Theme Adaptive Deep-Sea Sci-Fi Swimming & BGM Mixer (1:1 Parity with Web src/game/audio.ts)

    /// Resolves and plays the exact same 4-Theme Adaptive Deep-Sea Sci-Fi audio (`TITLE_OVERTURE`,
    /// `SHALLOW_CRUISE`, `ABYSS_SONAR`, `GOLDEN_FRENZY`) as Web `src/game/audio.ts`.
    public func updateAmbientDepth(
        worldY: Double,
        isPlaying: Bool,
        isPaused: Bool,
        gameState: String? = nil,
        frenzyTimer: Double = 0.0
    ) {
        let effectiveState = gameState ?? (isPlaying ? "playing" : "paused")
        let shouldPlay = !isMuted &&
            !isBackgrounded &&
            !isInterrupted &&
            !isPaused &&
            (effectiveState == "title" || (effectiveState == "playing" && isPlaying))

        if !shouldPlay {
            pauseAmbientLoops()
            return
        }

        let now = CACurrentMediaTime()
        guard now - lastAmbientUpdateTime >= 0.014 else { return }
        lastAmbientUpdateTime = now

        guard ensureEngineRunning() else { return }

        let depthM = GameRules.worldYToMeterDepth(max(0.0, worldY))
        let themeKey: String
        if effectiveState == "title" {
            themeKey = "TITLE_OVERTURE"
        } else if frenzyTimer > 0.0 {
            themeKey = "GOLDEN_FRENZY"
        } else if depthM >= 2000.0 {
            themeKey = "ABYSS_SONAR"
        } else {
            themeKey = "SHALLOW_CRUISE"
        }

        ensureBgmThemePlaying(themeKey: themeKey, depthMeters: depthM, now: now)
    }

    // MARK: - Gameplay & UI Sound Effects (1:1 Parity with Web src/game/audio.ts)

    public func playBite(tier: Int, combo: Int) {
        let now = CACurrentMediaTime()
        guard now - lastBiteTime >= 0.052 else { return }
        lastBiteTime = now
        let clampedTier = max(1, min(8, tier))
        let key = clampedTier >= 4 ? "bite_heavy" : "bite_light"
        let comboPitch = Float(1.0 + Double(min(9, max(0, combo))) * 0.04)
        let jitter = Float.random(in: 0.97...1.03)
        playBuffer(key: key, volume: 0.85, rate: comboPitch * jitter)
    }

    /// 1:1 Web `playBoostPulse()` (`src/game/audio.ts`):
    /// Pure sine wave (`osc.type = 'sine'`, zero white noise), random base frequency `f ∈ [190, 350] Hz`,
    /// exponential ramp `f -> f * 1.65` in `0.09s`, exponential gain `0.09 -> 0.001` in `0.095s`, throttled at `0.11s`.
    public func playBoostPulse() {
        let now = CACurrentMediaTime()
        guard now - lastBoostPulseTime >= 0.11 else { return }
        lastBoostPulseTime = now
        let variantIdx = Int.random(in: 0..<boostPulseVariantCount)
        playBuffer(
            key: "boost_pulse_\(variantIdx)",
            volume: 0.88,
            rate: Float.random(in: 0.985...1.015)
        )
    }

    public func playArmorCrush(broken: Bool) {
        if broken {
            playBuffer(key: "armor_crush", volume: 0.95, rate: 1.0)
        } else {
            playBuffer(key: "armor_crack", volume: 0.80, rate: Float.random(in: 0.95...1.05))
        }
    }

    public func playRockShatter() {
        let now = CACurrentMediaTime()
        guard now - lastRockShatterTime >= 0.13 else { return }
        lastRockShatterTime = now
        playBuffer(key: "rock_shatter", volume: 0.95, rate: Float.random(in: 0.93...1.05))
    }

    public func playHit() {
        let now = CACurrentMediaTime()
        guard now - lastHitTime >= 0.12 else { return }
        lastHitTime = now
        playBuffer(key: "hit", volume: 0.92, rate: 1.0)
    }

    public func playCoin(isGene: Bool = false) {
        let now = CACurrentMediaTime()
        guard now - lastCoinTime >= 0.052 else { return }
        lastCoinTime = now
        playBuffer(key: isGene ? "gene" : "coin", volume: 0.68, rate: Float.random(in: 0.98...1.04))
    }

    public func playEvolution() {
        playBuffer(key: "evolution", volume: 0.95, rate: 1.0)
    }

    public func playFrenzy() {
        playBuffer(key: "frenzy", volume: 0.96, rate: 1.0)
    }

    public func playUiTick() {
        let now = CACurrentMediaTime()
        guard now - lastUiTickTime >= 0.025 else { return }
        lastUiTickTime = now
        playBuffer(key: "ui_tick", volume: 0.46, rate: 1.0)
    }

    public func playWheelDetentTick(speedRatio: Double = 0.0) {
        let now = CACurrentMediaTime()
        guard now - lastWheelTickTime >= 0.022 else { return }
        lastWheelTickTime = now
        let rate = Float(0.95 + min(1.0, max(0.0, speedRatio)) * 0.25)
        playBuffer(key: "wheel_detent", volume: 0.36, rate: rate)
    }

    public func playNemesisRoar() {
        playBuffer(key: "nemesis_roar", volume: 0.96, rate: 1.0)
    }

    public func playNemesisHeartbeat() {
        playBuffer(key: "nemesis_heartbeat", volume: 0.94, rate: 1.0)
    }

    private func playBuffer(key: String, volume: Float, rate: Float) {
        guard !isMuted && !isBackgrounded && !isInterrupted else { return }
        guard ensureEngineRunning(), let buf = buffers[key], !sfxVoices.isEmpty else { return }

        var chosenIndex = nextVoiceIndex
        for offset in 0..<sfxVoices.count {
            let idx = (nextVoiceIndex + offset) % sfxVoices.count
            if !sfxVoices[idx].player.isPlaying {
                chosenIndex = idx
                break
            }
        }
        nextVoiceIndex = (chosenIndex + 1) % sfxVoices.count

        let voice = sfxVoices[chosenIndex]
        voice.player.stop()
        voice.varispeed.rate = max(0.5, min(2.0, rate))
        voice.player.volume = max(0.0, min(1.0, volume))
        voice.player.scheduleBuffer(buf, at: nil, options: .interrupts, completionHandler: nil)
        if engine.isRunning {
            voice.player.play()
        }
    }

    // MARK: - Procedural Waveform Synthesis (Exact 1:1 Parity with Web src/game/audio.ts)

    private func synthesizeAllBuffers() {
        buffers["bite_light"] = makeBiteBuffer(startHz: 290.0, endHz: 55.0, popStartHz: 460.0)
        buffers["bite_heavy"] = makeBiteBuffer(startHz: 185.0, endHz: 55.0, popStartHz: 620.0)
        for idx in 0..<boostPulseVariantCount {
            let ratio = Double(idx) / Double(max(1, boostPulseVariantCount - 1))
            let startHz = 190.0 + ratio * 160.0
            buffers["boost_pulse_\(idx)"] = makeWebBoostPulseBuffer(startHz: startHz)
        }
        buffers["armor_crack"] = makeArmorBuffer(broken: false)
        buffers["armor_crush"] = makeArmorBuffer(broken: true)
        buffers["rock_shatter"] = makeRockShatterBuffer()
        buffers["hit"] = makeHitBuffer()
        buffers["coin"] = makeDualChimeBuffer(f1: 880.0, f2: 1318.5, duration: 0.16)
        buffers["gene"] = makeDualChimeBuffer(f1: 1046.5, f2: 1567.98, duration: 0.19)
        buffers["evolution"] = makeArpeggioBuffer(notes: [261.63, 329.63, 392.0, 523.25, 659.25], stagger: 0.055, noteDur: 0.38)
        buffers["frenzy"] = makeArpeggioBuffer(notes: [392.0, 493.88, 587.33, 783.99, 987.77], stagger: 0.042, noteDur: 0.26)
        buffers["ui_tick"] = makeSweepBuffer(duration: 0.036, startHz: 780.0, endHz: 420.0, peakAmp: 0.28, isTriangle: false)
        buffers["wheel_detent"] = makeSweepBuffer(duration: 0.016, startHz: 1120.0, endHz: 340.0, peakAmp: 0.22, isTriangle: true)
        buffers["nemesis_roar"] = makeNemesisRoarBuffer()
        buffers["nemesis_heartbeat"] = makeNemesisHeartbeatBuffer()
    }

    private func makeNemesisRoarBuffer() -> AVAudioPCMBuffer? {
        let duration = 0.72
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var sawPhase = 0.0
        var triPhase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let prog = min(1.0, t / 0.68)
            let sawHz = 86.0 * pow(31.0 / 86.0, prog)
            let triHz = 128.0 * pow(44.0 / 128.0, prog)
            sawPhase += sawHz / sampleRate
            triPhase += triHz / sampleRate
            let env: Double
            if t < 0.08 {
                env = 0.001 + (0.34 - 0.001) * (t / 0.08)
            } else {
                env = 0.34 * pow(0.001 / 0.34, min(1.0, (t - 0.08) / 0.64))
            }
            let raw = sawWave(sawPhase) * 0.6 + triWave(triPhase) * 0.4
            ch[i] = Float(max(-0.95, min(0.95, raw * env * 1.4)))
        }
        return buf
    }

    private func makeNemesisHeartbeatBuffer() -> AVAudioPCMBuffer? {
        let duration = 0.36
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var phase1 = 0.0
        var phase2 = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            var sample = 0.0
            if t <= 0.14 {
                let hz = 92.0 * pow(32.0 / 92.0, min(1.0, t / 0.12))
                phase1 += hz / sampleRate
                let env = 0.32 * pow(0.001 / 0.32, min(1.0, t / 0.135))
                sample += sin(2.0 * .pi * phase1) * env
            }
            if t >= 0.145 && t <= 0.285 {
                let lt = t - 0.145
                let hz = 78.0 * pow(32.0 / 78.0, min(1.0, lt / 0.12))
                phase2 += hz / sampleRate
                let env = 0.26 * pow(0.001 / 0.26, min(1.0, lt / 0.135))
                sample += sin(2.0 * .pi * phase2) * env
            }
            ch[i] = Float(max(-0.95, min(0.95, sample * 1.5)))
        }
        return buf
    }

    private func allocateBuffer(duration: Double) -> AVAudioPCMBuffer? {
        let frameCount = AVAudioFrameCount(max(1, Int((duration * sampleRate).rounded())))
        guard let buf = AVAudioPCMBuffer(pcmFormat: audioFormat, frameCapacity: frameCount) else {
            return nil
        }
        buf.frameLength = frameCount
        return buf
    }

    private func triWave(_ phase: Double) -> Double {
        let p = phase - floor(phase)
        return 1.0 - 4.0 * abs(p - 0.5)
    }

    private func sawWave(_ phase: Double) -> Double {
        let p = phase - floor(phase)
        return 2.0 * p - 1.0
    }

    private func midiToHz(_ midi: Int) -> Double {
        return 440.0 * pow(2.0, Double(midi - 69) / 12.0)
    }

    /// Exact 1:1 Web `playBite(tier)` (`src/game/audio.ts`):
    /// 1. Triangle crunch transient (`startHz -> 55Hz` in `0.13s`, gain `0.26 -> 0.001` in `0.14s`)
    /// 2. Crisp sine bubble pop overtone starting at `t = 0.03s` (`popStartHz -> 980Hz` in `0.09s`, gain `0.16 -> 0.001`)
    private func makeBiteBuffer(startHz: Double, endHz: Double, popStartHz: Double) -> AVAudioPCMBuffer? {
        let duration = 0.14
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var crunchPhase = 0.0
        var popPhase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let crunchProg = min(1.0, t / 0.13)
            let crunchHz = startHz * pow(endHz / startHz, crunchProg)
            crunchPhase += crunchHz / sampleRate
            let crunchEnv = 0.26 * pow(0.001 / 0.26, min(1.0, t / 0.14))

            var popSample = 0.0
            if t >= 0.03 && t <= 0.13 {
                let localT = t - 0.03
                let pProg = min(1.0, localT / 0.09)
                let popHz = popStartHz * pow(980.0 / popStartHz, pProg)
                popPhase += popHz / sampleRate
                let popEnv = 0.16 * pow(0.001 / 0.16, min(1.0, localT / 0.10))
                popSample = sin(2.0 * .pi * popPhase) * popEnv
            }
            let sample = (triWave(crunchPhase) * crunchEnv + popSample) * 1.65
            ch[i] = Float(max(-0.95, min(0.95, sample)))
        }
        return buf
    }

    /// Exact 1:1 Web `playBoostPulse()` (`src/game/audio.ts`):
    /// Pure sine wave (`osc.type = 'sine'`, ZERO white noise), start frequency `f ∈ [190, 350] Hz`,
    /// exponential frequency ramp `f -> f * 1.65` in `0.09s`, exponential gain ramp `0.09 -> 0.001` in `0.095s`.
    private func makeWebBoostPulseBuffer(startHz f: Double) -> AVAudioPCMBuffer? {
        let duration = 0.095
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var phase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let freqProg = min(1.0, t / 0.09)
            let hz = f * pow(1.65, freqProg)
            phase += hz / sampleRate
            let gainProg = min(1.0, t / duration)
            let env = 0.09 * pow(0.001 / 0.09, gainProg)
            let sample = sin(2.0 * .pi * phase) * env * 3.2
            ch[i] = Float(max(-0.95, min(0.95, sample)))
        }
        return buf
    }

    private func makeArmorBuffer(broken: Bool) -> AVAudioPCMBuffer? {
        let duration = broken ? 0.23 : 0.14
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var clangPhase = 0.0
        var modPhase = 0.0
        var subPhase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let prog = min(1.0, t / duration)
            let clangHz = (broken ? 520.0 : 660.0) * pow(0.32, prog)
            clangPhase += clangHz / sampleRate
            modPhase += (clangHz * 1.41) / sampleRate
            let fmClang = sin(2.0 * .pi * clangPhase + sin(2.0 * .pi * modPhase) * 2.1) * exp(-t * 24.0) * 0.38

            var sub = 0.0
            if broken {
                let subHz = 135.0 * pow(38.0 / 135.0, prog)
                subPhase += subHz / sampleRate
                sub = triWave(subPhase) * exp(-t * 15.0) * 0.44
            }
            ch[i] = Float(max(-0.95, min(0.95, fmClang + sub)))
        }
        return buf
    }

    /// Exact 1:1 Web `playRockShatter()` (`src/game/audio.ts`):
    /// Pure sawtooth sub-bass fracture (`118 -> 34Hz` in `0.24s`) + triangle limestone crack at `t = 0.015s` (`340 -> 88Hz`), zero white noise.
    private func makeRockShatterBuffer() -> AVAudioPCMBuffer? {
        let duration = 0.26
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var subPhase = 0.0
        var crackPhase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let subHz = 128.0 * pow(34.0 / 128.0, min(1.0, t / 0.24))
            subPhase += subHz / sampleRate
            let subEnv = 0.24 * pow(0.001 / 0.24, min(1.0, t / 0.26))

            var crack = 0.0
            if t >= 0.015 && t <= 0.15 {
                let localT = t - 0.015
                let crackHz = 380.0 * pow(88.0 / 380.0, min(1.0, localT / 0.125))
                crackPhase += crackHz / sampleRate
                let crackEnv = 0.16 * pow(0.001 / 0.16, min(1.0, localT / 0.135))
                crack = triWave(crackPhase) * crackEnv
            }

            let sample = (sawWave(subPhase) * subEnv + crack) * 1.6
            ch[i] = Float(max(-0.95, min(0.95, sample)))
        }
        return buf
    }

    private func makeHitBuffer() -> AVAudioPCMBuffer? {
        let duration = 0.25
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var phase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let hz = 165.0 + (72.0 - 165.0) * min(1.0, t / 0.24)
            phase += hz / sampleRate
            let env = 0.24 * pow(0.001 / 0.24, min(1.0, t / duration))
            ch[i] = Float(max(-0.95, min(0.95, sawWave(phase) * env * 1.5)))
        }
        return buf
    }

    private func makeDualChimeBuffer(f1: Double, f2: Double, duration: Double) -> AVAudioPCMBuffer? {
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var phase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let hz = t < 0.045 ? f1 : f2
            phase += hz / sampleRate
            let env = 0.14 * pow(0.001 / 0.14, min(1.0, t / duration))
            let sample = sin(2.0 * .pi * phase) * env * 1.9
            ch[i] = Float(max(-0.95, min(0.95, sample)))
        }
        return buf
    }

    private func makeArpeggioBuffer(notes: [Double], stagger: Double, noteDur: Double) -> AVAudioPCMBuffer? {
        let totalDur = Double(max(0, notes.count - 1)) * stagger + noteDur + 0.02
        guard let buf = allocateBuffer(duration: totalDur), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var raw = [Double](repeating: 0.0, count: n)
        for (idx, freq) in notes.enumerated() {
            let startIdx = Int((Double(idx) * stagger * sampleRate).rounded())
            let lenSamples = Int((noteDur * sampleRate).rounded())
            var phase = 0.0
            let isTri = idx % 2 == 0
            for j in 0..<lenSamples {
                let dst = startIdx + j
                if dst >= n { break }
                let localT = Double(j) / sampleRate
                let hz = freq * pow(1.03, min(1.0, localT / max(0.01, noteDur)))
                phase += hz / sampleRate
                let env = 0.15 * pow(0.001 / 0.15, min(1.0, localT / max(0.01, noteDur)))
                let wave = isTri ? triWave(phase) : sin(2.0 * .pi * phase)
                raw[dst] += wave * env * 1.5
            }
        }
        for i in 0..<n {
            ch[i] = Float(max(-0.95, min(0.95, raw[i])))
        }
        return buf
    }

    private func makeSweepBuffer(duration: Double, startHz: Double, endHz: Double, peakAmp: Double, isTriangle: Bool) -> AVAudioPCMBuffer? {
        guard let buf = allocateBuffer(duration: duration), let ch = buf.floatChannelData?[0] else { return nil }
        let n = Int(buf.frameLength)
        var phase = 0.0
        for i in 0..<n {
            let t = Double(i) / sampleRate
            let hz = startHz * pow(endHz / startHz, min(1.0, t / duration))
            phase += hz / sampleRate
            let env = min(1.0, t / 0.003) * exp(-t * (4.5 / duration))
            let wave = isTriangle ? triWave(phase) : sin(2.0 * .pi * phase)
            ch[i] = Float(max(-0.95, min(0.95, wave * env * peakAmp)))
        }
        return buf
    }

    private func makeBufferFromSamples(_ samples: [Float]) -> AVAudioPCMBuffer? {
        guard !samples.isEmpty,
              let buf = AVAudioPCMBuffer(pcmFormat: audioFormat, frameCapacity: AVAudioFrameCount(samples.count)),
              let ch = buf.floatChannelData?[0] else {
            return nil
        }
        buf.frameLength = AVAudioFrameCount(samples.count)
        for i in 0..<samples.count {
            ch[i] = samples[i]
        }
        return buf
    }

    /// Synthesizes the exact 4-bar (`64`-step) loop for each of the 4 Web themes (`TITLE_OVERTURE`,
    /// `SHALLOW_CRUISE`, `ABYSS_SONAR`, `GOLDEN_FRENZY`) from `src/game/audio.ts`, including pad chords,
    /// sub-bass, crystal marimba / sonar ping arpeggios, hydro-pulse percussion, underwater echo delay, and low-pass filter.
    private func makeWebAdaptiveBgmLoopBuffer(themeKey: String) -> AVAudioPCMBuffer? {
        let samples = Self.synthesizeAdaptiveBgmSamples(themeKey: themeKey, sampleRate: sampleRate)
        return makeBufferFromSamples(samples)
    }

    nonisolated private static func synthesizeAdaptiveBgmSamples(themeKey: String, sampleRate: Double) -> [Float] {
        let bpm: Double
        let cutoffHz: Double
        let chords: [[Int]]
        let arps: [[Int]]
        let basses: [[Int]]

        switch themeKey {
        case "TITLE_OVERTURE":
            bpm = 92.0
            cutoffHz = 2400.0
            chords = [
                [50, 57, 60, 64],
                [46, 53, 57, 62],
                [43, 50, 53, 58],
                [45, 52, 57, 61]
            ]
            arps = [
                [62, 0, 65, 0, 69, 0, 72, 0, 69, 0, 65, 0, 64, 0, 60, 0],
                [58, 0, 62, 0, 65, 0, 69, 0, 65, 0, 62, 0, 60, 0, 57, 0],
                [55, 0, 58, 0, 62, 0, 65, 0, 67, 0, 62, 0, 58, 0, 55, 0],
                [57, 0, 61, 0, 64, 0, 69, 0, 67, 0, 64, 0, 61, 0, 57, 0]
            ]
            basses = [
                [38, 0, 0, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0, 0, 0],
                [34, 0, 0, 0, 0, 0, 34, 0, 0, 0, 41, 0, 0, 0, 0, 0],
                [31, 0, 0, 0, 0, 0, 31, 0, 0, 0, 38, 0, 0, 0, 0, 0],
                [33, 0, 0, 0, 0, 0, 33, 0, 0, 0, 40, 0, 0, 0, 0, 0]
            ]
        case "ABYSS_SONAR":
            bpm = 96.0
            cutoffHz = 1550.0
            chords = [
                [48, 55, 60, 63],
                [49, 56, 60, 65],
                [43, 50, 55, 58],
                [41, 48, 53, 56]
            ]
            arps = [
                [84, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 75, 0, 0, 0],
                [85, 0, 0, 0, 0, 0, 80, 0, 0, 0, 0, 0, 72, 0, 0, 0],
                [82, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 74, 0, 0, 0],
                [80, 0, 0, 0, 0, 0, 77, 0, 0, 0, 0, 0, 72, 0, 0, 0]
            ]
            basses = [
                [36, 0, 0, 0, 0, 0, 0, 0, 36, 0, 0, 0, 43, 0, 0, 0],
                [37, 0, 0, 0, 0, 0, 0, 0, 37, 0, 0, 0, 44, 0, 0, 0],
                [31, 0, 0, 0, 0, 0, 0, 0, 31, 0, 0, 0, 38, 0, 0, 0],
                [29, 0, 0, 0, 0, 0, 0, 0, 29, 0, 0, 0, 36, 0, 0, 0]
            ]
        case "GOLDEN_FRENZY":
            bpm = 136.0
            cutoffHz = 2650.0
            chords = [
                [50, 57, 62, 65],
                [46, 53, 58, 62],
                [48, 55, 60, 64],
                [45, 52, 57, 61]
            ]
            arps = [
                [62, 65, 69, 74, 62, 65, 69, 76, 62, 65, 69, 74, 77, 76, 74, 69],
                [58, 62, 65, 70, 58, 62, 65, 74, 58, 62, 65, 70, 74, 72, 70, 65],
                [60, 64, 67, 72, 60, 64, 67, 76, 60, 64, 67, 72, 76, 74, 72, 67],
                [57, 61, 64, 69, 57, 61, 64, 73, 57, 61, 64, 69, 76, 73, 69, 64]
            ]
            basses = [
                [38, 38, 50, 38, 38, 50, 38, 45, 38, 38, 50, 38, 41, 41, 45, 50],
                [34, 34, 46, 34, 34, 46, 34, 41, 34, 34, 46, 34, 38, 38, 41, 46],
                [36, 36, 48, 36, 36, 48, 36, 43, 36, 36, 48, 36, 40, 40, 43, 48],
                [33, 33, 45, 33, 33, 45, 33, 40, 33, 33, 45, 33, 37, 37, 40, 45]
            ]
        default: // "SHALLOW_CRUISE"
            bpm = 108.0
            cutoffHz = 3400.0
            chords = [
                [53, 57, 60, 64],
                [55, 59, 62, 64],
                [52, 55, 59, 62],
                [57, 60, 64, 67]
            ]
            arps = [
                [65, 69, 72, 0, 76, 72, 69, 65, 67, 0, 72, 76, 0, 72, 69, 0],
                [67, 71, 74, 0, 79, 74, 71, 67, 69, 0, 74, 76, 0, 74, 71, 0],
                [64, 67, 71, 0, 74, 71, 67, 64, 67, 0, 71, 74, 0, 71, 67, 0],
                [69, 72, 76, 0, 79, 76, 72, 69, 72, 0, 76, 79, 0, 76, 72, 69]
            ]
            basses = [
                [41, 0, 0, 41, 0, 0, 48, 0, 41, 0, 0, 45, 0, 0, 48, 0],
                [43, 0, 0, 43, 0, 0, 50, 0, 43, 0, 0, 47, 0, 0, 50, 0],
                [40, 0, 0, 40, 0, 0, 47, 0, 40, 0, 0, 43, 0, 0, 47, 0],
                [45, 0, 0, 45, 0, 0, 52, 0, 45, 0, 0, 48, 0, 0, 52, 0]
            ]
        }

        let stepDur = 60.0 / bpm / 4.0
        let totalSteps = 64
        let totalDur = Double(totalSteps) * stepDur
        let n = max(1, Int((totalDur * sampleRate).rounded()))
        var dry = [Double](repeating: 0.0, count: n)
        var delaySend = [Double](repeating: 0.0, count: n)

        func midiToHzLocal(_ midi: Int) -> Double {
            440.0 * pow(2.0, Double(midi - 69) / 12.0)
        }

        func triWaveLocal(_ phase: Double) -> Double {
            let f = phase - floor(phase)
            return f < 0.5 ? (f * 4.0 - 1.0) : (3.0 - f * 4.0)
        }

        func sawWaveLocal(_ phase: Double) -> Double {
            let f = phase - floor(phase)
            return 2.0 * f - 1.0
        }

        func addVoice(
            startTime: Double,
            duration: Double,
            startHz: Double,
            endHz: Double,
            peakGain: Double,
            endGain: Double,
            attackDur: Double,
            waveType: Int, // 0: sine, 1: triangle, 2: sawtooth
            sendToDelay: Bool
        ) {
            let startSample = Int((startTime * sampleRate).rounded())
            let count = max(1, Int((duration * sampleRate).rounded()))
            let attackSamples = max(1, Int((attackDur * sampleRate).rounded()))
            let releaseTailSamples = min(max(1, Int((0.008 * sampleRate).rounded())), max(1, count / 4))
            var phase = 0.0
            let safeEndGain = max(0.0001, endGain)
            let safePeak = max(0.0002, peakGain)
            for j in 0..<count {
                let u = Double(j) / Double(count)
                let hz = startHz == endHz ? startHz : startHz * pow(endHz / startHz, u)
                phase += hz / sampleRate
                var env: Double
                if j < attackSamples {
                    let aU = Double(j) / Double(attackSamples)
                    env = safePeak * (0.5 - 0.5 * cos(.pi * aU))
                } else {
                    let decayU = Double(j - attackSamples) / Double(max(1, count - attackSamples))
                    env = safePeak * pow(safeEndGain / safePeak, decayU)
                }
                if j >= count - releaseTailSamples {
                    let rU = Double(count - 1 - j) / Double(releaseTailSamples)
                    env *= (0.5 - 0.5 * cos(.pi * rU))
                }
                let w: Double
                if waveType == 1 {
                    w = triWaveLocal(phase)
                } else if waveType == 2 {
                    w = sawWaveLocal(phase)
                } else {
                    w = sin(2.0 * .pi * phase)
                }
                let s = w * env
                let idx = (startSample + j) % n
                dry[idx] += s
                if sendToDelay {
                    delaySend[idx] += s * 0.28
                }
            }
        }

        let padVoiceGain = themeKey == "ABYSS_SONAR" ? 0.055 : (themeKey == "TITLE_OVERTURE" ? 0.060 : (themeKey == "GOLDEN_FRENZY" ? 0.038 : 0.048))
        // Warm triangle bass across all themes prevents harsh sawtooth speaker buzz on phone speakers
        let bassWave = 1
        let bassHold = themeKey == "GOLDEN_FRENZY" ? stepDur * 0.88 : stepDur * 2.6

        for bar in 0..<4 {
            let chord = chords[bar]
            let barStart = Double(bar * 16) * stepDur
            let padDur = stepDur * 16.0
            let padAttack = min(0.65, padDur * 0.28)
            for (vIdx, midi) in chord.enumerated() {
                let detune = 1.0 + (Double(vIdx) - 1.5) * 0.0018
                let hz = midiToHzLocal(midi) * detune
                addVoice(
                    startTime: barStart,
                    duration: padDur,
                    startHz: hz,
                    endHz: hz,
                    peakGain: padVoiceGain,
                    endGain: 0.0008,
                    attackDur: padAttack,
                    waveType: vIdx % 2 == 0 ? 0 : 1,
                    sendToDelay: vIdx == chord.count - 1
                )
            }

            for step in 0..<16 {
                let stepTime = barStart + Double(step) * stepDur
                let bassMidi = basses[bar][step]
                if bassMidi > 0 {
                    let bHz = midiToHzLocal(bassMidi)
                    let isFrenzyKickBeat = themeKey == "GOLDEN_FRENZY" && (step % 4 == 0)
                    let stepBassPeak = themeKey == "GOLDEN_FRENZY" ? (isFrenzyKickBeat ? 0.068 : 0.118) : (themeKey == "ABYSS_SONAR" ? 0.21 : 0.15)
                    addVoice(
                        startTime: stepTime,
                        duration: bassHold,
                        startHz: bHz,
                        endHz: bHz,
                        peakGain: stepBassPeak,
                        endGain: 0.001,
                        attackDur: 0.018,
                        waveType: bassWave,
                        sendToDelay: false
                    )
                }

                let arpMidi = arps[bar][step]
                if arpMidi > 0 {
                    let aHz = midiToHzLocal(arpMidi)
                    if themeKey == "ABYSS_SONAR" {
                        addVoice(
                            startTime: stepTime,
                            duration: 0.48,
                            startHz: aHz,
                            endHz: aHz * 0.985,
                            peakGain: 0.11,
                            endGain: 0.0008,
                            attackDur: 0.008,
                            waveType: 0,
                            sendToDelay: true
                        )
                    } else {
                        let aDur = themeKey == "GOLDEN_FRENZY" ? stepDur * 1.12 : stepDur * 1.95
                        let aPeak = themeKey == "GOLDEN_FRENZY" ? 0.088 : 0.095
                        let aWave = themeKey == "GOLDEN_FRENZY" ? 1 : 0
                        addVoice(
                            startTime: stepTime,
                            duration: aDur,
                            startHz: aHz,
                            endHz: aHz,
                            peakGain: aPeak,
                            endGain: 0.0008,
                            attackDur: 0.012,
                            waveType: aWave,
                            sendToDelay: true
                        )
                    }
                }

                // Percussion step matching schedulePercussionStep in Web src/game/audio.ts
                if themeKey == "GOLDEN_FRENZY" {
                    if step % 4 == 0 {
                        addVoice(
                            startTime: stepTime,
                            duration: 0.12,
                            startHz: 122.0,
                            endHz: 42.0,
                            peakGain: 0.155,
                            endGain: 0.001,
                            attackDur: 0.006,
                            waveType: 0,
                            sendToDelay: false
                        )
                    }
                    if step % 2 == 1 {
                        addVoice(
                            startTime: stepTime,
                            duration: 0.035,
                            startHz: 2100.0,
                            endHz: 1100.0,
                            peakGain: 0.024,
                            endGain: 0.0008,
                            attackDur: 0.003,
                            waveType: 0,
                            sendToDelay: false
                        )
                    }
                } else if themeKey == "SHALLOW_CRUISE" {
                    if step == 0 || step == 8 {
                        addVoice(
                            startTime: stepTime,
                            duration: 0.10,
                            startHz: 96.0,
                            endHz: 42.0,
                            peakGain: 0.11,
                            endGain: 0.001,
                            attackDur: 0.004,
                            waveType: 0,
                            sendToDelay: false
                        )
                    } else if step == 4 || step == 12 {
                        addVoice(
                            startTime: stepTime,
                            duration: 0.05,
                            startHz: 520.0,
                            endHz: 1180.0,
                            peakGain: 0.032,
                            endGain: 0.0008,
                            attackDur: 0.003,
                            waveType: 0,
                            sendToDelay: true
                        )
                    }
                } else if themeKey == "ABYSS_SONAR" && step == 0 {
                    addVoice(
                        startTime: stepTime,
                        duration: 0.24,
                        startHz: 72.0,
                        endHz: 28.0,
                        peakGain: 0.16,
                        endGain: 0.001,
                        attackDur: 0.005,
                        waveType: 0,
                        sendToDelay: false
                    )
                }
            }
        }

        // Underwater feedback delay network (delay = 0.34s, feedback = 0.36, lowpass = 1450Hz) wrapped cleanly across loop
        let delaySamples = max(1, Int((0.34 * sampleRate).rounded()))
        var delayLine = delaySend
        let delayAlpha = min(1.0, (2.0 * .pi * 1450.0) / (sampleRate + 2.0 * .pi * 1450.0))
        var delayLP = 0.0
        for pass in 0..<2 {
            var nextDelayLine = [Double](repeating: 0.0, count: n)
            for i in 0..<n {
                let prevIdx = (i - delaySamples + n) % n
                let echoed = delayLine[prevIdx] * 0.36
                delayLP += delayAlpha * (echoed - delayLP)
                nextDelayLine[i] = delaySend[i] + delayLP
                if pass == 1 {
                    dry[i] += delayLP
                }
            }
            delayLine = nextDelayLine
        }

        // Master 2-pole Butterworth-style low-pass filter at theme cutoffHz + 45Hz high-pass DC/sub-rumble block + tanh soft-limiter
        // Pre-warm filter states over 16384 samples (~0.37s > 10 time-constants of 45Hz HPF) so sample 0 has zero DC transient
        let masterAlpha = min(1.0, (2.0 * .pi * cutoffHz) / (sampleRate + 2.0 * .pi * cutoffHz))
        let hpAlpha = sampleRate / (sampleRate + 2.0 * .pi * 45.0)
        var lpState1 = 0.0
        var lpState2 = 0.0
        var hpPrevIn = 0.0
        var hpState = 0.0
        let warmupCount = min(n, 16384)
        for i in (n - warmupCount)..<n {
            lpState1 += masterAlpha * (dry[i] - lpState1)
            lpState2 += masterAlpha * (lpState1 - lpState2)
            hpState = hpAlpha * (hpState + lpState2 - hpPrevIn)
            hpPrevIn = lpState2
        }
        var output = [Float](repeating: 0.0, count: n)
        let seamSamples = max(1, Int((0.025 * sampleRate).rounded()))
        for i in 0..<n {
            lpState1 += masterAlpha * (dry[i] - lpState1)
            lpState2 += masterAlpha * (lpState1 - lpState2)
            hpState = hpAlpha * (hpState + lpState2 - hpPrevIn)
            hpPrevIn = lpState2
            var softLimited = tanh(hpState * 0.92) * 0.80
            if i < seamSamples {
                let u = Double(i) / Double(seamSamples)
                softLimited *= (0.5 - 0.5 * cos(.pi * u))
            } else if i >= n - seamSamples {
                let u = Double(n - 1 - i) / Double(seamSamples)
                softLimited *= (0.5 - 0.5 * cos(.pi * u))
            }
            output[i] = Float(softLimited)
        }
        return output
    }
}
