import Foundation
import SwiftUI
import UIKit
import QuartzCore

public enum OnboardingStep: String, Sendable {
    case EAT_SMALL_FISH
    case HOLD_BOOST
    case HANDS_ON_UPGRADE
    case CELEBRATE
    case DONE
}

@MainActor
public final class GameViewModel: ObservableObject {
    @Published public var save: SharkMetaSaveData
    @Published public var gameState: String = "title" // "title", "playing", "paused", "gameover"
    @Published public var inRunLevel: Int = 1
    @Published public var biteTier: Int = 1
    @Published public var frenzyActive: Bool = false
    @Published public var showEvolutionAtlas: Bool = false
    @Published public var showPreyAtlas: Bool = false
    @Published public var showMissionsSheet: Bool = false
    @Published public var showDiamondShop: Bool = false
    @Published public var shopInitialTab: String = "GENE_BUNDLES"
    @Published public var goldOverdriveUseCount: Int = 0
    @Published public var geneSurgeUseCount: Int = 0

    // Isolated high-frequency HUD telemetry store (throttled ~18Hz, observed only by leaf HUD views — iOS-P1-1)
    public let telemetry = HudTelemetryStore()

    // Simulation-rate backing fields (NON-@Published so 60Hz OceanGameScene ticks & consecutive prey kills do ZERO root ContentView diffs!)
    public var score: Int = 0
    public var xp: Int = 0
    public var xpRequired: Int = 140
    public var hp: Double = 100
    public var maxHp: Double = 100
    public var ghostHpPct: Double = 100
    public var energy: Double = 100
    public var maxEnergy: Double = 100
    public var depthMeters: Int = 22
    public var deepDivePromptMeters: Int? = nil
    public var comboCount: Int = 0
    public var comboTimer: Double = 0
    public var frenzyTimer: Double = 0

    // Batched in-run currency, depth & retention delta buffers (prevents mutating @Published `save` & running JSONEncoder on every prey kill / coin pickup!)
    private var pendingBankedCoinsDelta: Int = 0
    private var pendingBankedGenesDelta: Int = 0
    private var pendingDepthMetersForSave: Double = 0
    private var pendingRetentionDelta = RunRetentionDelta()
    private var hasPendingRetentionDelta: Bool = false
    private var lastSaveMutationFlushTime: TimeInterval = 0
    private var lastDiskPersistTime: TimeInterval = 0
    private var isDiskPersistDirty: Bool = false

    // Cached ComputedSharkStats (invalidated when level, shark, upgrade, frenzy, difficulty, or unlocked count changes)
    private var cachedCurrentStats: ComputedSharkStats? = nil
    private var cachedStatsKey: String = ""

    public var liveBankedCoins: Int {
        save.bankedCoins + pendingBankedCoinsDelta
    }

    public var liveBankedGenes: Int {
        save.bankedGenes + pendingBankedGenesDelta
    }

    // Golden Mutant Charge & Economy Runtime State
    @Published public var goldenMutantCharge: Int = 0
    @Published public var announcedCrownTier: Int = 0
    @Published public var crownHudToastText: String? = nil

    public var runSurvivalElapsedSec: Double = 0.0
    public var globalDifficultyMultiplier: Double = 1.0
    public var frenzyCooldownRemaining: Double = 0.0
    public var genePityMissStreak: Int = 0
    public var pendingSkillInvulnSec: Double = 0.0
    public var pendingInterstitialCheck: Bool = false

    public var trialConfig: TrialSharkAdConfig {
        DomainConfigs.adsAndMonetization.placements.TRIAL_SHARK
    }

    public var currentSupplyDropReward: SupplyDropRowRewardConfig {
        let maxRow = DomainConfigs.maxUnlockedRow(unlockedSharkIds: save.unlockedSharkIds)
        return DomainConfigs.supplyDropReward(forMaxUnlockedRow: maxRow)
    }

    public var goldenMutantNeed: Int {
        let cfg = DomainConfigs.economyPredation.frenzy
        let reduction = currentStats.goldenMutantReduction
        return max(cfg.minChargeFloor, cfg.goldenChargeRequired - reduction)
    }

    // 3-Step Interactive Onboarding Tutorial
    @Published public var onboardingStep: OnboardingStep = .EAT_SMALL_FISH
    @Published public var onboardingEatCount: Int = 0
    public var onboardingBoostSeconds: Double = 0
    @Published public var onboardingHandsOnUpgraded: Bool = false
    public var onboardingCelebrationTimer: Double = 0

    // GameOver Revive & Settlement (run counters are non-@Published during combat and read when gameover/paused modals open)
    @Published public var reviveOffered: Bool = false
    private var reviveUsedInCurrentRun: Bool = false
    private var hasSettledCurrentRun: Bool = false
    public var runSurvivalSec: Int = 0
    public var runCoinsEarned: Int = 0
    public var runGenesEarned: Int = 0
    public var runPeakCombo: Int = 0
    public var runMaxDepth: Int = 22
    @Published public var settlementDoubled: Bool = false
    @Published public var lastMasterySettlement: MasterySettlementResult? = nil
    @Published public var trialSharkIdForRun: String? = nil

    // Ad Unavailable / Cooldown Alert Notice (Zero simulated 3s ad on iOS!)
    @Published public var adUnavailableMessage: String? = nil

    // Non-Published real-time input state (Zero SwiftUI re-render during joystick drag!)
    public var joyDx: CGFloat = 0
    public var joyDy: CGFloat = 0
    public var joyActive: Bool = false
    public var isBoostingHeld: Bool = false
    public var lastRenderedSpriteKey: String = ""
    @Published public var runSequenceId: Int = 0

    public func resetInputState() {
        joyDx = 0
        joyDy = 0
        joyActive = false
        isBoostingHeld = false
    }

    /// Immediately flushes all simulation telemetry into the isolated `telemetry` store.
    public func flushTelemetryImmediate(timestamp: TimeInterval = CACurrentMediaTime()) {
        telemetry.pushImmediate(
            hp: hp,
            maxHp: maxHp,
            ghostHpPct: ghostHpPct,
            energy: energy,
            maxEnergy: maxEnergy,
            depthMeters: depthMeters,
            deepDivePromptMeters: deepDivePromptMeters,
            comboCount: comboCount,
            frenzyActive: frenzyActive,
            frenzyTimer: frenzyTimer,
            onboardingBoostSeconds: onboardingBoostSeconds,
            score: score,
            xp: xp,
            xpRequired: xpRequired,
            bankedCoins: liveBankedCoins,
            bankedGenes: liveBankedGenes,
            timestamp: timestamp
        )
    }

    /// Throttled telemetry sync (~18Hz) called by `OceanGameScene.update(_:)`.
    public func syncTelemetryThrottled(timestamp: TimeInterval) {
        telemetry.syncThrottled(
            hp: hp,
            maxHp: maxHp,
            ghostHpPct: ghostHpPct,
            energy: energy,
            maxEnergy: maxEnergy,
            depthMeters: depthMeters,
            deepDivePromptMeters: deepDivePromptMeters,
            comboCount: comboCount,
            frenzyActive: frenzyActive,
            frenzyTimer: frenzyTimer,
            onboardingBoostSeconds: onboardingBoostSeconds,
            score: score,
            xp: xp,
            xpRequired: xpRequired,
            bankedCoins: liveBankedCoins,
            bankedGenes: liveBankedGenes,
            timestamp: timestamp
        )
        // Batch-commit queued coin/gene pickups, depth & retention progress into `save` at most ~3.5Hz (every 0.28s)
        // and persist JSON to UserDefaults at most every 3.0s during active hunting.
        if timestamp - lastSaveMutationFlushTime >= 0.28 {
            lastSaveMutationFlushTime = timestamp
            let shouldWriteDisk = isDiskPersistDirty && (timestamp - lastDiskPersistTime >= 3.0)
            flushPendingSaveMutations(persistToDisk: shouldWriteDisk)
        }
    }

    /// O(1) in-run pickup currency accumulator (avoids mutating `@Published var save` on every single coin collected).
    public func collectPickupCurrency(coins: Int, genes: Int) {
        if coins > 0 {
            pendingBankedCoinsDelta += coins
            runCoinsEarned += coins
            isDiskPersistDirty = true
        }
        if genes > 0 {
            pendingBankedGenesDelta += genes
            runGenesEarned += genes
            isDiskPersistDirty = true
        }
    }

    /// O(1) in-run depth accumulator (avoids mutating `@Published var save` on every meter of diving).
    public func recordInRunDepthReached(_ newDepthMeters: Int) {
        depthMeters = newDepthMeters
        if newDepthMeters > runMaxDepth {
            runMaxDepth = newDepthMeters
            pendingDepthMetersForSave = max(pendingDepthMetersForSave, Double(newDepthMeters))
        }
    }

    /// O(1) in-run retention delta accumulator (avoids running `recordRunRetentionProgress` & `JSONEncoder` on every prey kill).
    public func queueRetentionDelta(_ delta: RunRetentionDelta) {
        var mergedSpeciesDelta = pendingRetentionDelta.preySpeciesEatenDelta
        if let incomingSpecies = delta.preySpeciesEatenDelta {
            var dict = mergedSpeciesDelta ?? [:]
            for (preyId, count) in incomingSpecies where count > 0 {
                dict[preyId, default: 0] += count
            }
            mergedSpeciesDelta = dict
        }
        pendingRetentionDelta = RunRetentionDelta(
            preyEatenDelta: pendingRetentionDelta.preyEatenDelta + delta.preyEatenDelta,
            bountiesCompletedDelta: pendingRetentionDelta.bountiesCompletedDelta + delta.bountiesCompletedDelta,
            goldenEatenDelta: pendingRetentionDelta.goldenEatenDelta + delta.goldenEatenDelta,
            armorCrushedDelta: pendingRetentionDelta.armorCrushedDelta + delta.armorCrushedDelta,
            behemothsEatenDelta: pendingRetentionDelta.behemothsEatenDelta + delta.behemothsEatenDelta,
            frenziesTriggeredDelta: pendingRetentionDelta.frenziesTriggeredDelta + delta.frenziesTriggeredDelta,
            terracesShatteredDelta: pendingRetentionDelta.terracesShatteredDelta + delta.terracesShatteredDelta,
            currentRunDepthM: max(pendingRetentionDelta.currentRunDepthM, delta.currentRunDepthM),
            currentRunLevel: max(pendingRetentionDelta.currentRunLevel, delta.currentRunLevel),
            currentRunMaxCombo: max(pendingRetentionDelta.currentRunMaxCombo, delta.currentRunMaxCombo),
            preySpeciesEatenDelta: mergedSpeciesDelta
        )
        hasPendingRetentionDelta = true
        isDiskPersistDirty = true
    }

    /// Commits any buffered coin/gene pickups, depth records, and retention deltas into `save` in a single struct assignment.
    public func flushPendingSaveMutations(persistToDisk: Bool = true) {
        let hasCurrency = pendingBankedCoinsDelta != 0 || pendingBankedGenesDelta != 0
        let hasDepth = pendingDepthMetersForSave > 0
        let hasLiveRunLevel = (gameState == "playing" || gameState == "paused") && isEligibleForPermanentProgress && inRunLevel > save.bestInRunLevel
        let hasRetention = hasPendingRetentionDelta

        if hasCurrency || hasDepth || hasLiveRunLevel || hasRetention {
            var nextSave = save
            if pendingBankedCoinsDelta != 0 {
                nextSave.bankedCoins += pendingBankedCoinsDelta
                pendingBankedCoinsDelta = 0
            }
            if pendingBankedGenesDelta != 0 {
                nextSave.bankedGenes += pendingBankedGenesDelta
                pendingBankedGenesDelta = 0
            }
            if hasDepth || hasLiveRunLevel {
                _ = GameRules.recordPermanentRunProgress(
                    save: &nextSave,
                    runContext: permanentProgressContext,
                    inRunLevel: inRunLevel,
                    maxDepthMeters: max(Double(runMaxDepth), pendingDepthMetersForSave)
                )
                pendingDepthMetersForSave = 0
            }
            if hasRetention {
                let deltaToApply = pendingRetentionDelta
                pendingRetentionDelta = RunRetentionDelta()
                hasPendingRetentionDelta = false
                nextSave = GameRules.recordRunRetentionProgress(
                    save: nextSave,
                    runContext: permanentProgressContext,
                    delta: deltaToApply
                )
            }
            save = nextSave
            isDiskPersistDirty = true
        }

        if persistToDisk && isDiskPersistDirty {
            persistSave()
        }
    }

    private let userDefaults: UserDefaults
    private let saveKey: String
    private let onboardingDoneKey: String

    public init(
        userDefaults: UserDefaults = .standard,
        saveKey: String = "deepsea_evolution_48_meta_save_v2",
        onboardingDoneKey: String = "deepsea_evolution_onboarding_v2_done",
        preloadAds: Bool = true
    ) {
        self.userDefaults = userDefaults
        self.saveKey = saveKey
        self.onboardingDoneKey = onboardingDoneKey
        GADInfoPlistRuntimePatch.installIfNeeded()
        if let data = userDefaults.data(forKey: saveKey),
           let decoded = try? JSONDecoder().decode(SharkMetaSaveData.self, from: data) {
            self.save = GameRules.ensureRetentionStateInitialized(save: decoded)
        } else {
            self.save = SharkMetaSaveData.createDefault()
        }
        persistSave()
        if userDefaults.bool(forKey: onboardingDoneKey) {
            self.onboardingStep = .DONE
        }
        OceanAudioEngine.shared.setMuted(!self.save.soundEnabled)
        recomputeCurrentSharkStats()
        if preloadAds {
            if GoogleAdMobManager.isAdsFeatureEnabled {
                GoogleAdMobManager.shared.startSDKAndPreload()
            }
            StoreKitIAPManager.shared.onUnfinishedTransactionVerified = { [weak self] tierId, txId in
                guard let self = self else { return }
                _ = self.creditVerifiedStoreKitDiamondPurchase(tierId: tierId, transactionId: txId)
            }
            StoreKitIAPManager.shared.bootstrapStoreKitIfNeeded()
            GameCenterManager.shared.authenticateLocalPlayerIfNeeded(initialSave: self.save)
        }
    }

    public func persistSave() {
        if pendingBankedCoinsDelta != 0 || pendingBankedGenesDelta != 0 || pendingDepthMetersForSave > 0 || hasPendingRetentionDelta {
            var nextSave = save
            if pendingBankedCoinsDelta != 0 {
                nextSave.bankedCoins += pendingBankedCoinsDelta
                pendingBankedCoinsDelta = 0
            }
            if pendingBankedGenesDelta != 0 {
                nextSave.bankedGenes += pendingBankedGenesDelta
                pendingBankedGenesDelta = 0
            }
            if pendingDepthMetersForSave > 0 {
                _ = GameRules.recordPermanentRunProgress(
                    save: &nextSave,
                    runContext: permanentProgressContext,
                    inRunLevel: inRunLevel,
                    maxDepthMeters: pendingDepthMetersForSave
                )
                pendingDepthMetersForSave = 0
            }
            if hasPendingRetentionDelta {
                let deltaToApply = pendingRetentionDelta
                pendingRetentionDelta = RunRetentionDelta()
                hasPendingRetentionDelta = false
                nextSave = GameRules.recordRunRetentionProgress(
                    save: nextSave,
                    runContext: permanentProgressContext,
                    delta: deltaToApply
                )
            }
            save = nextSave
        }
        isDiskPersistDirty = false
        lastDiskPersistTime = CACurrentMediaTime()
        if let data = try? JSONEncoder().encode(save) {
            userDefaults.set(data, forKey: saveKey)
        }
        DevEconomyAuditLogger.shared.auditSaveSnapshot(
            save,
            activeSharkId: activeSharkId,
            inRunLevel: inRunLevel,
            depthMeters: depthMeters,
            isTrial: isActiveTrialInRun
        )
    }

    // MARK: - Bilingual I18N (en / zh, default: en)
    private static let supportedLangMap: [String: String] = ["zh": "zh", "en": "en"]
    private static let nextLanguageMap: [String: String] = ["zh": "en", "en": "zh"]
    private static let i18nTables: [String: [String: String]] = [
        "zh": GameConfigGenerated.i18nZh,
        "en": GameConfigGenerated.i18nEn
    ]

    public var lang: String {
        Self.supportedLangMap[save.language] ?? "en"
    }

    public func t(_ key: String, _ params: [String: String] = [:]) -> String {
        let dict = Self.i18nTables[lang] ?? GameConfigGenerated.i18nEn
        var text = dict[key] ?? GameConfigGenerated.i18nEn[key] ?? GameConfigGenerated.i18nZh[key] ?? key
        for (k, v) in params {
            text = text.replacingOccurrences(of: "{\(k)}", with: v)
        }
        // Guarantee no uninterpolated {var} placeholder ever leaks into the UI
        if text.contains("{"), let regex = try? NSRegularExpression(pattern: "\\{[a-zA-Z0-9_]+\\}") {
            let range = NSRange(text.startIndex..<text.endIndex, in: text)
            text = regex.stringByReplacingMatches(in: text, options: [], range: range, withTemplate: "").trimmingCharacters(in: .whitespaces)
        }
        return text
    }

    public func toggleLanguage() {
        save.language = Self.nextLanguageMap[lang] ?? "en"
        persistSave()
        playUiTick()
    }

    public func toggleMute() {
        save.soundEnabled.toggle()
        OceanAudioEngine.shared.setMuted(!save.soundEnabled)
        persistSave()
        playUiTick()
    }

    public func playUiTick() {
        HapticFeedbackManager.shared.playLight(minInterval: 0.03)
        if save.soundEnabled {
            OceanAudioEngine.shared.playUiTick()
        }
    }

    public func playSuccessSound() {
        HapticFeedbackManager.shared.playNotification(.success, minInterval: 0.06)
        if save.soundEnabled {
            OceanAudioEngine.shared.playCoin(isGene: true)
        }
    }

    // MARK: - Unified Permanent-Progress Eligibility Gate (D1 + D2)
    public var isActiveTrialInRun: Bool {
        (gameState == "playing" || gameState == "paused") && trialSharkIdForRun != nil
    }

    public var permanentProgressContext: PermanentProgressRunContext {
        PermanentProgressRunContext(
            isTrial: trialSharkIdForRun != nil,
            activeInRun: gameState == "playing" || gameState == "paused"
        )
    }

    public var permanentProgressEligibility: PermanentProgressEligibility {
        GameRules.getPermanentProgressEligibility(permanentProgressContext)
    }

    public var isEligibleForPermanentProgress: Bool {
        GameRules.isEligibleForPermanentProgress(permanentProgressContext)
    }

    // MARK: - Active Shark & Computed Stats
    public var activeSharkId: String {
        trialSharkIdForRun ?? save.selectedSharkId
    }

    public var activeSharkForm: SharkFormConfig {
        GameConfigGenerated.sharkForms.first(where: { $0.id == activeSharkId })
            ?? GameConfigGenerated.sharkForms[0]
    }

    public var activeUpgradeLevel: Int {
        if trialSharkIdForRun != nil {
            let trialLv = DomainConfigs.adsAndMonetization.placements.TRIAL_SHARK.trialUpgradeLevel
            return max(trialLv, save.sharkUpgradeLevels[activeSharkId] ?? trialLv)
        }
        return save.sharkUpgradeLevels[activeSharkId] ?? 1
    }

    public var globalAtlasBonuses: GlobalAtlasBonuses {
        GameRules.getGlobalAtlasBonuses(save: save)
    }

    public var currentStats: ComputedSharkStats {
        let key = "\(inRunLevel)|\(activeSharkId)|\(activeUpgradeLevel)|\(frenzyActive)|\(Int((globalDifficultyMultiplier * 1000).rounded()))|\(save.unlockedSharkIds.count)|\(save.sharkMasteryTiers.count)"
        if let cached = cachedCurrentStats, cachedStatsKey == key {
            return cached
        }
        let computed = GameRules.computeEvolvedSharkStats(
            inRunLevel: inRunLevel,
            sharkFormId: activeSharkId,
            upgradeLevel: activeUpgradeLevel,
            frenzyActive: frenzyActive,
            globalDifficultyMultiplier: globalDifficultyMultiplier,
            unlockedCount: save.unlockedSharkIds.count,
            totalCrownCount: globalAtlasBonuses.totalMasteryCrowns
        )
        cachedStatsKey = key
        cachedCurrentStats = computed
        return computed
    }

    public var huntingHeatBuff: HuntingHeatBuff {
        GameRules.computeHuntingHeatBuff(comboCount: comboCount)
    }

    public func recomputeCurrentSharkStats() {
        cachedCurrentStats = nil
        cachedStatsKey = ""
        let st = currentStats
        maxHp = st.maxHp
        maxEnergy = st.maxEnergy
        biteTier = st.biteTier
        xpRequired = GameRules.getXpRequiredForLevel(inRunLevel)
        if hp > maxHp { hp = maxHp }
        if energy > maxEnergy { energy = maxEnergy }
        flushTelemetryImmediate()
    }

    // MARK: - Run Lifecycle
    public var nextShowcaseSharkForm: SharkFormConfig {
        DomainConfigs.trialTargetSharkForm(unlockedSharkIds: save.unlockedSharkIds)
    }

    public func startNewRun(trialSharkId: String? = nil) {
        flushPendingSaveMutations(persistToDisk: false)
        resetInputState()
        trialSharkIdForRun = trialSharkId
        hasSettledCurrentRun = false
        let tCfg = DomainConfigs.adsAndMonetization.placements.TRIAL_SHARK
        inRunLevel = trialSharkId != nil ? tCfg.trialInRunLevel : 1
        xp = 0
        score = 0
        comboCount = 0
        comboTimer = 0
        runSurvivalElapsedSec = 0.0
        globalDifficultyMultiplier = 1.0
        frenzyCooldownRemaining = 0.0
        genePityMissStreak = 0
        pendingSkillInvulnSec = 0.0
        announcedCrownTier = 0
        crownHudToastText = nil
        goldenMutantCharge = 0
        let trialStartFrenzy = (trialSharkId != nil && tCfg.initialFrenzyDurationSec > 0) ? tCfg.initialFrenzyDurationSec : 0.0
        frenzyActive = trialStartFrenzy > 0.0
        frenzyTimer = trialStartFrenzy
        goldOverdriveUseCount = 0
        geneSurgeUseCount = 0
        runSurvivalSec = 0
        runCoinsEarned = 0
        runGenesEarned = 0
        runPeakCombo = 0
        reviveOffered = false
        reviveUsedInCurrentRun = false
        settlementDoubled = false
        lastMasterySettlement = nil
        deepDivePromptMeters = nil

        cachedCurrentStats = nil
        cachedStatsKey = ""
        let st = currentStats
        let initSpawnY = max(220.0, (22.0 * st.worldScale + 95.0).rounded())
        let initDepthM = Int(GameRules.worldYToMeterDepth(initSpawnY).rounded())
        depthMeters = initDepthM
        runMaxDepth = initDepthM
        maxHp = st.maxHp
        hp = st.maxHp
        ghostHpPct = 100
        maxEnergy = st.maxEnergy
        energy = st.maxEnergy
        biteTier = st.biteTier
        xpRequired = GameRules.getXpRequiredForLevel(inRunLevel)

        let runCtx = PermanentProgressRunContext(isTrial: trialSharkId != nil, activeInRun: true)
        GameRules.recordFormalRunStarted(runContext: runCtx, save: &save)
        persistSave()
        flushTelemetryImmediate()
        SpriteAtlasManager.shared.prewarmSharkWindow(selectedSharkId: activeSharkId)
        runSequenceId += 1
        gameState = "playing"
        playUiTick()
    }

    public func pauseGame(silent: Bool = false) {
        guard gameState == "playing" else { return }
        resetInputState()
        flushPendingSaveMutations(persistToDisk: true)
        flushTelemetryImmediate()
        gameState = "paused"
        if !silent {
            playUiTick()
        }
    }

    public func resumeGame() {
        guard gameState == "paused" else { return }
        resetInputState()
        gameState = "playing"
        playUiTick()
    }

    public func returnToTitle() {
        resetInputState()
        flushPendingSaveMutations(persistToDisk: false)
        trialSharkIdForRun = nil
        deepDivePromptMeters = nil
        gameState = "title"
        recomputeCurrentSharkStats()
        persistSave()
        flushTelemetryImmediate()
        playUiTick()
    }

    public func triggerGameOver() {
        guard gameState != "gameover" else { return }
        resetInputState()
        deepDivePromptMeters = nil
        flushPendingSaveMutations(persistToDisk: false)
        flushTelemetryImmediate()
        gameState = "gameover"
        if !reviveUsedInCurrentRun {
            reviveOffered = true
        } else {
            reviveOffered = false
            finalizeRunSettlement()
        }
        persistSave()
        if save.soundEnabled {
            OceanAudioEngine.shared.playHit()
        }
    }

    public func declineRevive() {
        resetInputState()
        reviveOffered = false
        finalizeRunSettlement()
        playUiTick()
    }

    public func finalizeRunSettlement() {
        guard !hasSettledCurrentRun else { return }
        hasSettledCurrentRun = true
        flushPendingSaveMutations(persistToDisk: false)

        let activeId = activeSharkId
        let eligibility = permanentProgressEligibility
        let settlement = GameRules.settleSharkScoreMastery(
            sharkId: activeId,
            runScore: score,
            save: save,
            runContext: permanentProgressContext
        )

        if eligibility.allowSharkMasteryAndCrown {
            save.sharkBestScores[activeId] = settlement.newBestScore
            save.sharkMasteryTiers[activeId] = settlement.newMasteryTier
            if settlement.totalBonusCoins > 0 {
                save.bankedCoins += settlement.totalBonusCoins
            }
            if settlement.totalBonusGenes > 0 {
                save.bankedGenes += settlement.totalBonusGenes
            }
        }
        save = GameRules.recordRunRetentionProgress(
            save: save,
            runContext: permanentProgressContext,
            delta: RunRetentionDelta(
                currentRunDepthM: runMaxDepth,
                currentRunLevel: inRunLevel,
                currentRunMaxCombo: runPeakCombo
            )
        )
        lastMasterySettlement = settlement
        persistSave()
        GameCenterManager.shared.syncAllProgressToGameCenter(
            save: save,
            runContext: permanentProgressContext,
            latestRunScore: score
        )
        if GoogleAdMobManager.isAdsFeatureEnabled && eligibility.allowRunRecords && GoogleAdMobManager.shared.canShowInterstitial(totalRunsCompleted: save.totalRuns) {
            pendingInterstitialCheck = true
        }
    }

    public func checkCrownMilestoneHudNotice() {
        guard DomainConfigs.crownMastery.hudUnlockNotificationOnly,
              permanentProgressEligibility.allowSharkMasteryAndCrown else { return }
        let activeId = activeSharkId
        let prevTier = save.sharkMasteryTiers[activeId] ?? 0
        let seenTier = max(prevTier, announcedCrownTier)
        let config = GameRules.getSharkMasteryConfig(form: activeSharkForm)
        for tierDef in config.tiers where tierDef.tier > seenTier && score >= tierDef.targetScore {
            announcedCrownTier = tierDef.tier
            let title = self.t("crown_tier_name_\(tierDef.tier)")
            crownHudToastText = self.t("toast_crown_settlement_pending", ["title": title])
        }
    }

    public func updateTimeDifficulty(elapsedSec: Double) {
        let diffCfg = DomainConfigs.worldAndProgression.timeDifficulty
        guard elapsedSec > 0, diffCfg.intervalSec > 0 else {
            globalDifficultyMultiplier = 1.0
            return
        }
        let steps = floor(elapsedSec / diffCfg.intervalSec)
        let nextMult = min(diffCfg.maxDifficultyMultiplier, 1.0 + steps * diffCfg.ratePerInterval)
        if abs(nextMult - globalDifficultyMultiplier) > 0.0001 {
            globalDifficultyMultiplier = nextMult
        }
    }

    // MARK: - In-Run Skills & Upgrades
    public var goldOverdriveAvailability: GameRules.GoldOverdriveAvailability {
        let raw = GameRules.getGoldOverdriveAvailability(
            save: save,
            useCount: goldOverdriveUseCount,
            generationRow: activeSharkForm.row,
            isFrenzyActive: frenzyActive
        )
        if !GoogleAdMobManager.isAdsFeatureEnabled && raw.mode == .AD_REQUIRED {
            let skillCfg = DomainConfigs.economyPredation.activeSkills.goldOverdrive
            let blockedByFrenzy = skillCfg.blockWhileFrenzy && frenzyActive
            return GameRules.GoldOverdriveAvailability(
                mode: .COIN,
                coinLimitPerDay: raw.coinLimitPerDay,
                coinUsedToday: raw.coinUsedToday,
                remainingCoinUsesToday: raw.remainingCoinUsesToday,
                adQualified: false,
                requiresAd: false,
                coinCost: raw.coinCost,
                canAffordCoin: raw.canAffordCoin,
                canTriggerNow: !blockedByFrenzy && raw.canAffordCoin
            )
        }
        return raw
    }

    public func triggerGoldFrenzy() {
        flushPendingSaveMutations(persistToDisk: false)
        let skillCfg = DomainConfigs.economyPredation.activeSkills.goldOverdrive
        guard !frenzyActive || !skillCfg.blockWhileFrenzy else { return }
        let avail = goldOverdriveAvailability
        if avail.mode == .AD_REQUIRED {
            guard GoogleAdMobManager.isAdsFeatureEnabled else { return }
            showRewardedAd(kind: .GOLD_FRENZY)
            return
        }
        guard avail.canTriggerNow else { return }
        save = GameRules.consumeGoldOverdriveActivation(
            save: save,
            mode: avail.mode,
            coinCost: avail.coinCost
        )
        activateGoldOverdriveFrenzy(skillCfg: skillCfg)
    }

    private func activateGoldOverdriveFrenzy(skillCfg: GoldOverdriveSkillConfig) {
        goldOverdriveUseCount += 1
        recordRetentionDelta(RunRetentionDelta(
            frenziesTriggeredDelta: 1,
            currentRunDepthM: runMaxDepth,
            currentRunLevel: inRunLevel,
            currentRunMaxCombo: runPeakCombo
        ))
        frenzyActive = true
        frenzyCooldownRemaining = 0.0
        recomputeCurrentSharkStats()
        frenzyTimer = skillCfg.durationSec + currentStats.frenzyDurationBonus
        let healAmt = (maxHp * skillCfg.healMaxHpPct).rounded()
        hp = min(maxHp, hp + healAmt)
        ghostHpPct = max(0, min(100, (hp / max(1, maxHp)) * 100.0))
        energy = max(energy, min(maxEnergy, maxEnergy * skillCfg.energyRestorePct))
        pendingSkillInvulnSec = max(pendingSkillInvulnSec, skillCfg.invulnDurationSec)
        flushTelemetryImmediate()
        persistSave()
        HapticFeedbackManager.shared.playHeavy(minInterval: 0.08)
        if save.soundEnabled {
            OceanAudioEngine.shared.playFrenzy()
        }
    }

    public func triggerGeneSurge() {
        flushPendingSaveMutations(persistToDisk: false)
        let form = activeSharkForm
        let skillCfg = DomainConfigs.economyPredation.activeSkills.geneSurge
        let cost = GameRules.getGeneSurgeCost(level: inRunLevel, useCount: geneSurgeUseCount, generationRow: form.row)
        guard save.bankedGenes >= cost else { return }
        save.bankedGenes -= cost
        geneSurgeUseCount += 1
        let bonusXp = Int((Double(xpRequired) * skillCfg.xpGrantRatio).rounded())
        _ = addXp(bonusXp)
        let healAmt = max(Double(skillCfg.healMinFlat), (maxHp * skillCfg.healMaxHpPct).rounded())
        hp = min(maxHp, hp + healAmt)
        energy = max(energy, min(maxEnergy, maxEnergy * skillCfg.energyRestorePct))
        flushTelemetryImmediate()
        persistSave()
        playSuccessSound()
    }

    public func upgradeActiveSharkBody() {
        guard permanentProgressEligibility.allowSharkUnlockAndUpgrade else { return }
        _ = upgradeSharkForm(activeSharkForm)
        if onboardingStep == .HANDS_ON_UPGRADE {
            onboardingHandsOnUpgraded = true
            onboardingStep = .CELEBRATE
            onboardingCelebrationTimer = 3.2
            userDefaults.set(true, forKey: onboardingDoneKey)
        }
    }

    @discardableResult
    public func upgradeSharkForm(_ form: SharkFormConfig) -> Bool {
        flushPendingSaveMutations(persistToDisk: false)
        guard permanentProgressEligibility.allowSharkUnlockAndUpgrade else { return false }
        let curLv = save.sharkUpgradeLevels[form.id] ?? 1
        guard curLv < 10 else { return false }
        let coinCost = GameRules.getSharkUpgradeCoinCost(form: form, currentLevel: curLv)
        let geneCost = GameRules.getSharkUpgradeGeneCost(form: form, currentLevel: curLv)
        guard save.bankedCoins >= coinCost && save.bankedGenes >= geneCost else { return false }
        save.bankedCoins -= coinCost
        save.bankedGenes -= geneCost
        save.sharkUpgradeLevels[form.id] = curLv + 1
        let prevMaxHp = max(1.0, maxHp)
        let prevHpRatio = min(1.0, max(0.0, hp / prevMaxHp))
        recomputeCurrentSharkStats()
        if gameState == "playing" || gameState == "paused" {
            hp = min(maxHp, prevHpRatio * maxHp + maxHp * 0.08)
        } else {
            hp = maxHp
        }
        flushTelemetryImmediate()
        persistSave()
        GameCenterManager.shared.syncAllProgressToGameCenter(
            save: save,
            runContext: permanentProgressContext
        )
        HapticFeedbackManager.shared.playNotification(.success, minInterval: 0.06)
        if save.soundEnabled {
            OceanAudioEngine.shared.playEvolution()
        }
        return true
    }

    @discardableResult
    public func unlockSharkForm(_ form: SharkFormConfig) -> Bool {
        flushPendingSaveMutations(persistToDisk: false)
        guard permanentProgressEligibility.allowSharkUnlockAndUpgrade else { return false }
        let check = GameRules.evaluateSharkUnlockForRun(
            form: form,
            save: save,
            runContext: permanentProgressContext
        )
        guard check.canUnlockNow else { return false }
        save.bankedCoins -= form.unlockCoins
        save.bankedGenes -= form.unlockGenes
        if !save.unlockedSharkIds.contains(form.id) {
            save.unlockedSharkIds.append(form.id)
        }
        if save.sharkUpgradeLevels[form.id] == nil {
            save.sharkUpgradeLevels[form.id] = 1
        }
        save.selectedSharkId = form.id
        trialSharkIdForRun = nil
        let prevMaxHp = max(1.0, maxHp)
        let prevHpRatio = min(1.0, max(0.0, hp / prevMaxHp))
        let prevMaxEnergy = max(1.0, maxEnergy)
        let prevEnergyRatio = min(1.0, max(0.0, energy / prevMaxEnergy))
        recomputeCurrentSharkStats()
        if gameState == "playing" || gameState == "paused" {
            hp = min(maxHp, prevHpRatio * maxHp + maxHp * 0.20)
            energy = min(maxEnergy, prevEnergyRatio * maxEnergy + maxEnergy * 0.25)
        } else {
            hp = maxHp
            energy = maxEnergy
        }
        flushTelemetryImmediate()
        SpriteAtlasManager.shared.prewarmSharkWindow(selectedSharkId: form.id)
        persistSave()
        GameCenterManager.shared.syncAllProgressToGameCenter(
            save: save,
            runContext: permanentProgressContext
        )
        HapticFeedbackManager.shared.playNotification(.success, minInterval: 0.08)
        if save.soundEnabled {
            OceanAudioEngine.shared.playEvolution()
        }
        return true
    }

    public func selectSharkForm(_ form: SharkFormConfig) {
        flushPendingSaveMutations(persistToDisk: false)
        guard permanentProgressEligibility.allowSharkUnlockAndUpgrade else { return }
        guard save.unlockedSharkIds.contains(form.id) else { return }
        save.selectedSharkId = form.id
        trialSharkIdForRun = nil
        recomputeCurrentSharkStats()
        SpriteAtlasManager.shared.prewarmSharkWindow(selectedSharkId: form.id)
        persistSave()
        playUiTick()
    }

    public func evolveToNextReadySharkInRun() {
        flushPendingSaveMutations(persistToDisk: false)
        guard permanentProgressEligibility.allowSharkUnlockAndUpgrade else { return }
        guard let nextTarget = GameRules.getNextEvolutionTarget(save: save),
              nextTarget.check.canUnlockNow else { return }
        _ = unlockSharkForm(nextTarget.form)
    }

    @discardableResult
    public func addXp(_ amount: Int) -> Bool {
        let lvlCfg = DomainConfigs.worldAndProgression.inRunLevelProgression
        xp += amount
        var leveledUp = false
        while xp >= xpRequired {
            xp -= xpRequired
            inRunLevel += 1
            leveledUp = true
            if GameRules.recordPermanentRunProgress(
                save: &save,
                runContext: permanentProgressContext,
                inRunLevel: inRunLevel,
                maxDepthMeters: Double(runMaxDepth)
            ) {
                persistSave()
            }
            recomputeCurrentSharkStats()
            hp = min(maxHp, hp + maxHp * lvlCfg.levelUpHealMaxHpPct)
            energy = min(maxEnergy, energy + maxEnergy * lvlCfg.levelUpEnergyRestorePct)
            flushTelemetryImmediate()
            HapticFeedbackManager.shared.playNotification(.success, minInterval: 0.08)
            if save.soundEnabled {
                OceanAudioEngine.shared.playEvolution()
            }
        }
        return leveledUp
    }

    // MARK: - Onboarding Controls
    public func restartOnboardingTutorial() {
        userDefaults.set(false, forKey: onboardingDoneKey)
        onboardingStep = .EAT_SMALL_FISH
        onboardingEatCount = 0
        onboardingBoostSeconds = 0
        onboardingHandsOnUpgraded = false
        onboardingCelebrationTimer = 0
        if gameState == "paused" {
            gameState = "playing"
        }
        playUiTick()
    }

    public func skipOnboardingTutorial() {
        userDefaults.set(true, forKey: onboardingDoneKey)
        onboardingStep = .DONE
        playUiTick()
    }

    // MARK: - Google AdMob Rewarded Video (iOS Native Zero-Simulation)
    public func showRewardedAd(kind: SimRewardedAdKind) {
        guard GoogleAdMobManager.isAdsFeatureEnabled else { return }
        if kind == .DOUBLE_SETTLEMENT {
            guard permanentProgressEligibility.allowDoubleSettlementAd,
                  !settlementDoubled,
                  (runCoinsEarned > 0 || runGenesEarned > 0) else {
                return
            }
        } else if kind == .REVIVE {
            guard reviveOffered && !reviveUsedInCurrentRun else {
                return
            }
        }
        GoogleAdMobManager.shared.showRewardedAd(
            kind: kind,
            onReward: { [weak self] in
                self?.grantAdReward(for: kind)
            },
            onUnavailable: { [weak self] in
                guard let self = self else { return }
                self.adUnavailableMessage = self.t("ad_err_AD_UNAVAILABLE")
                self.playUiTick()
            },
            onCooldown: { [weak self] seconds in
                guard let self = self else { return }
                self.adUnavailableMessage = self.t("ad_err_COOLDOWN", ["sec": "\(seconds)"])
                self.playUiTick()
            }
        )
    }

    public func dismissAdUnavailableAlert() {
        adUnavailableMessage = nil
        playUiTick()
    }

    public func grantAdReward(for kind: SimRewardedAdKind) {
        let placements = DomainConfigs.adsAndMonetization.placements
        switch kind {
        case .REVIVE:
            let cfg = placements.REVIVE
            guard !reviveUsedInCurrentRun else { return }
            resetInputState()
            reviveUsedInCurrentRun = true
            reviveOffered = false
            frenzyActive = true
            frenzyCooldownRemaining = 0.0
            recomputeCurrentSharkStats()
            frenzyTimer = cfg.frenzyDurationSec + currentStats.frenzyDurationBonus
            hp = min(maxHp, max(hp, maxHp * cfg.hpRestorePct))
            ghostHpPct = 100
            energy = min(maxEnergy, max(energy, maxEnergy * cfg.energyRestorePct))
            pendingSkillInvulnSec = max(pendingSkillInvulnSec, cfg.invulnDurationSec)
            flushTelemetryImmediate()
            gameState = "playing"
        case .DOUBLE_SETTLEMENT:
            let cfg = placements.DOUBLE_SETTLEMENT
            guard permanentProgressEligibility.allowDoubleSettlementAd,
                  !settlementDoubled,
                  (runCoinsEarned > 0 || runGenesEarned > 0) else {
                return
            }
            settlementDoubled = true
            let extraFactor = max(0.0, cfg.multiplier - 1.0)
            let bonusCoins = Int((Double(runCoinsEarned) * extraFactor).rounded())
            let bonusGenes = Int((Double(runGenesEarned) * extraFactor).rounded())
            if bonusCoins > 0 {
                save.bankedCoins += bonusCoins
            }
            if bonusGenes > 0 {
                save.bankedGenes += bonusGenes
            }
            persistSave()
        case .SUPPLY_DROP:
            let drop = currentSupplyDropReward
            save.bankedCoins += drop.coins
            save.bankedGenes += drop.genes
            persistSave()
        case .TRIAL_SHARK:
            let showcase = nextShowcaseSharkForm
            startNewRun(trialSharkId: showcase.id)
        case .GOLD_FRENZY:
            flushPendingSaveMutations(persistToDisk: false)
            let skillCfg = DomainConfigs.economyPredation.activeSkills.goldOverdrive
            save.goldOverdriveAdQualified = true
            if !frenzyActive || !skillCfg.blockWhileFrenzy {
                save = GameRules.consumeGoldOverdriveActivation(
                    save: save,
                    mode: .AD_QUALIFIED,
                    coinCost: 0
                )
                activateGoldOverdriveFrenzy(skillCfg: skillCfg)
            } else {
                persistSave()
            }
        }
        playSuccessSound()
    }

    // MARK: - Daily Missions & Milestone Achievements Actions
    public func syncDailyMissionsIfDateChanged() {
        let currentKey = GameRules.getLocalDateKey()
        if save.dailyMissions?.dateKey != currentKey {
            save = GameRules.ensureRetentionStateInitialized(save: save, dateKey: currentKey)
            persistSave()
        }
    }

    public var unclaimedRetentionCount: Int {
        GameRules.getUnclaimedRetentionBadgeCount(save: save).totalReady
    }

    public func recordRetentionDelta(_ delta: RunRetentionDelta) {
        let next = GameRules.recordRunRetentionProgress(
            save: save,
            runContext: permanentProgressContext,
            delta: delta
        )
        save = next
        persistSave()
    }

    public func claimDailyMission(slotIndex: Int) {
        let res = GameRules.claimDailyMissionReward(save: save, slotIndex: slotIndex)
        if res.claimed {
            save = res.updatedSave
            persistSave()
            playSuccessSound()
        }
    }

    public func claimDailyBonusChest() {
        let res = GameRules.claimDailyBonusChest(save: save)
        if res.claimed {
            save = res.updatedSave
            persistSave()
            playSuccessSound()
        }
    }

    public func refreshDailyMission(slotIndex: Int, useRewardedAd: Bool) {
        if useRewardedAd {
            guard GoogleAdMobManager.isAdsFeatureEnabled else { return }
            GoogleAdMobManager.shared.showRewardedAd(
                kind: .SUPPLY_DROP,
                onReward: { [weak self] in
                    guard let self = self else { return }
                    let res = GameRules.refreshDailyMissionSlot(
                        save: self.save,
                        slotIndex: slotIndex,
                        useRewardedAd: true
                    )
                    if res.refreshed {
                        self.save = res.updatedSave
                        self.persistSave()
                        self.playUiTick()
                    }
                },
                onUnavailable: { [weak self] in
                    guard let self = self else { return }
                    self.adUnavailableMessage = self.t("ad_err_AD_UNAVAILABLE")
                },
                onCooldown: { [weak self] seconds in
                    guard let self = self else { return }
                    self.adUnavailableMessage = self.t("ad_err_COOLDOWN", ["sec": "\(seconds)"])
                }
            )
        } else {
            let res = GameRules.refreshDailyMissionSlot(
                save: save,
                slotIndex: slotIndex,
                useRewardedAd: false
            )
            if res.refreshed {
                save = res.updatedSave
                persistSave()
                playUiTick()
            }
        }
    }

    public func claimAchievement(achievementId: String) {
        let res = GameRules.claimAchievementReward(save: save, achievementId: achievementId)
        if res.claimed {
            save = res.updatedSave
            persistSave()
            GameCenterManager.shared.syncAllProgressToGameCenter(
                save: save,
                runContext: permanentProgressContext
            )
            playSuccessSound()
        }
    }

    public func claimAllRetentionRewards() {
        let res = GameRules.claimAllReadyRetentionRewards(save: save)
        if res.count > 0 {
            save = res.updatedSave
            persistSave()
            GameCenterManager.shared.syncAllProgressToGameCenter(
                save: save,
                runContext: permanentProgressContext
            )
            playSuccessSound()
        }
    }

    public var unclaimedPreyGoldGeneSummary: (readyCount: Int, totalGenes: Int) {
        GameRules.getUnclaimedPreyGoldGeneSummary(save: save)
    }

    public func claimPreyGoldGene(prey: PreyTierConfig) {
        flushPendingSaveMutations(persistToDisk: false)
        let res = GameRules.claimPreyGoldGeneReward(
            prey: prey,
            save: save,
            runContext: permanentProgressContext
        )
        if res.claimed {
            save = res.updatedSave
            persistSave()
            flushTelemetryImmediate()
            GameCenterManager.shared.syncAllProgressToGameCenter(
                save: save,
                runContext: permanentProgressContext
            )
            playSuccessSound()
        }
    }

    public func claimAllPreyGoldGenes() {
        flushPendingSaveMutations(persistToDisk: false)
        let res = GameRules.claimAllPreyGoldGeneRewards(
            save: save,
            runContext: permanentProgressContext
        )
        if res.claimedCount > 0 {
            save = res.updatedSave
            persistSave()
            flushTelemetryImmediate()
            GameCenterManager.shared.syncAllProgressToGameCenter(
                save: save,
                runContext: permanentProgressContext
            )
            playSuccessSound()
        }
    }

    public func openDiamondShop(tab: String = "GENE_BUNDLES") {
        playUiTick()
        shopInitialTab = tab
        showDiamondShop = true
    }

    public func buyGeneBundleWithDiamonds(bundleId: String) -> (purchased: Bool, reason: String?, genesGranted: Int, diamondCost: Int) {
        if isActiveTrialInRun {
            return (false, "TRIAL_LOCKED", 0, 0)
        }
        flushPendingSaveMutations(persistToDisk: false)
        let res = GameRules.purchaseGeneBundleWithDiamonds(bundleId: bundleId, save: save)
        if res.success {
            save = res.updatedSave
            persistSave()
            flushTelemetryImmediate()
            playSuccessSound()
            return (true, nil, res.genesAdded, res.diamondsSpent)
        }
        let reason = res.insufficientDiamonds ? "INSUFFICIENT_DIAMONDS" : "INVALID_BUNDLE"
        return (false, reason, 0, res.diamondsSpent)
    }

    public func rechargeDiamondsTier(tierId: String) -> (recharged: Bool, diamondsGranted: Int, wasFirstRechargeDouble: Bool) {
        if isActiveTrialInRun {
            return (false, 0, false)
        }
        flushPendingSaveMutations(persistToDisk: false)
        let res = GameRules.rechargeDiamonds(tierId: tierId, save: save)
        if res.success {
            save = res.updatedSave
            persistSave()
            flushTelemetryImmediate()
            playSuccessSound()
            return (true, res.diamondsAdded, res.wasFirstRechargeDouble)
        }
        return (false, 0, false)
    }

    /// Credits a verified StoreKit 2 diamond transaction once (deduplicated by `transactionId`).
    @discardableResult
    public func creditVerifiedStoreKitDiamondPurchase(tierId: String, transactionId: UInt64) -> (recharged: Bool, diamondsGranted: Int, wasFirstRechargeDouble: Bool) {
        if transactionId > 0 && StoreKitIAPManager.shared.isTransactionCredited(transactionId) {
            return (false, 0, false)
        }
        flushPendingSaveMutations(persistToDisk: false)
        let res = GameRules.rechargeDiamonds(tierId: tierId, save: save)
        if res.success {
            if transactionId > 0 {
                StoreKitIAPManager.shared.markTransactionCredited(transactionId)
            }
            save = res.updatedSave
            persistSave()
            flushTelemetryImmediate()
            playSuccessSound()
            return (true, res.diamondsAdded, res.wasFirstRechargeDouble)
        }
        return (false, 0, false)
    }

    /// Initiates a StoreKit 2 purchase flow for the given `DiamondRechargeTierConfig` and credits the save once verified.
    public func purchaseDiamondsViaStoreKit(tier: DiamondRechargeTierConfig) async -> (recharged: Bool, diamondsGranted: Int, toastKey: String, toastParams: [String: String]) {
        if isActiveTrialInRun {
            return (false, 0, "shop_toast_purchase_failed", [:])
        }
        let outcome = await StoreKitIAPManager.shared.purchaseDiamondTier(tier)
        switch outcome {
        case .purchased(let tierId, let txId):
            let credited = creditVerifiedStoreKitDiamondPurchase(tierId: tierId, transactionId: txId)
            if credited.recharged {
                return (true, credited.diamondsGranted, "shop_toast_recharged", ["diamonds": credited.diamondsGranted.formatted()])
            }
            return (false, 0, "shop_toast_purchase_failed", [:])
        case .userCancelled:
            return (false, 0, "shop_toast_purchase_cancelled", [:])
        case .pendingApproval:
            return (false, 0, "shop_toast_purchase_pending", [:])
        case .productUnavailable(_), .verificationFailed, .failed(_):
            return (false, 0, "shop_toast_purchase_failed", [:])
        }
    }

    /// Syncs with App Store and processes any unfinished consumable diamond transactions.
    public func restoreStoreKitDiamondPurchases() async -> (recoveredCount: Int, toastKey: String, toastParams: [String: String]) {
        let count = await StoreKitIAPManager.shared.syncAndRestoreTransactions()
        if count > 0 {
            return (count, "shop_toast_restored_ok", ["count": "\(count)"])
        }
        return (0, "shop_toast_restored_empty", [:])
    }

    public func openGameCenterDashboard(state: GameCenterManager.GKGameCenterViewControllerStateType = .default) {
        playUiTick()
        GameCenterManager.shared.syncAllProgressToGameCenter(
            save: save,
            runContext: PermanentProgressRunContext(isTrial: false, activeInRun: false)
        )
        _ = GameCenterManager.shared.presentDashboard(state: state)
    }
}
