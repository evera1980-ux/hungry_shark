import Foundation
import CoreGraphics
import simd

public enum PreyMutationVariant: String, Codable, Sendable {
    case NONE
    case GOLDEN_SWARM
    case ABYSS_BEHEMOTH
}

public enum EncounterOutcome: String, Sendable {
    case DEVOUR
    case ARMOR_CRUSH
    case NEED_BOOST
    case DAMAGE
    case LETHAL_NEMESIS
}

public enum NemesisPursuitState: String, Codable, Sendable {
    case NONE
    case WARNING_LOCK
    case PURSUING
    case DISENGAGING
}

public enum PreyReactiveIntent: String, Sendable {
    case ROAM
    case EVADE_DODGE
    case ACTIVE_ATTACK
    case HAZARD_DRIFT
}

public struct IndividualPreyKinematicsState: Sendable {
    public let speedMultiplier: Double
    public let roamAngle: Double
    public let roamTurnTimer: Double
    public let burstCadenceFreq: Double
    public let evadeJukeSign: Double
    public let attackCooldownTimer: Double
    public let evadeBurstTimer: Double

    public init(
        speedMultiplier: Double,
        roamAngle: Double,
        roamTurnTimer: Double,
        burstCadenceFreq: Double,
        evadeJukeSign: Double,
        attackCooldownTimer: Double,
        evadeBurstTimer: Double
    ) {
        self.speedMultiplier = speedMultiplier
        self.roamAngle = roamAngle
        self.roamTurnTimer = roamTurnTimer
        self.burstCadenceFreq = burstCadenceFreq
        self.evadeJukeSign = evadeJukeSign
        self.attackCooldownTimer = attackCooldownTimer
        self.evadeBurstTimer = evadeBurstTimer
    }
}

public struct PreyReactiveKinematicsInput: Sendable {
    public let dt: Double
    public let preyX: Double
    public let preyY: Double
    public let preyVx: Double
    public let preyVy: Double
    public let preyPhase: Double
    public let baseSpeed: Double
    public let behavior: PreyBehavior
    public let isHazard: Bool
    public let isBoss: Bool
    public let minDepth: Double
    public let maxDepth: Double
    public let effectivePreyTier: Int
    public let effectiveSharkBiteTier: Int
    public let sharkX: Double
    public let sharkY: Double
    public let sharkVx: Double
    public let sharkVy: Double
    public let deltaXToShark: Double
    public let distToShark: Double
    public let invZoom: Double
    public let frenzyActive: Bool
    public let isBoosting: Bool
    public let inJawSuctionZone: Bool
    public let isTutorialGentle: Bool
    public let speedMultiplier: Double
    public let roamAngle: Double
    public let roamTurnTimer: Double
    public let burstCadenceFreq: Double
    public let evadeJukeSign: Double
    public let attackCooldownTimer: Double
    public let evadeBurstTimer: Double
    public let telegraphTimer: Double
    public let inflateRatio: Double
    public let prevIntent: PreyReactiveIntent?
    public let uidSeed: Double

    public init(
        dt: Double,
        preyX: Double,
        preyY: Double,
        preyVx: Double,
        preyVy: Double,
        preyPhase: Double,
        baseSpeed: Double,
        behavior: PreyBehavior,
        isHazard: Bool = false,
        isBoss: Bool = false,
        minDepth: Double,
        maxDepth: Double,
        effectivePreyTier: Int,
        effectiveSharkBiteTier: Int,
        sharkX: Double,
        sharkY: Double,
        sharkVx: Double = 0.0,
        sharkVy: Double = 0.0,
        deltaXToShark: Double? = nil,
        distToShark: Double? = nil,
        invZoom: Double = 1.0,
        frenzyActive: Bool = false,
        isBoosting: Bool = false,
        inJawSuctionZone: Bool = false,
        isTutorialGentle: Bool = false,
        speedMultiplier: Double = 1.0,
        roamAngle: Double? = nil,
        roamTurnTimer: Double = 1.8,
        burstCadenceFreq: Double = 0.75,
        evadeJukeSign: Double = 1.0,
        attackCooldownTimer: Double = 0.0,
        evadeBurstTimer: Double = 0.0,
        telegraphTimer: Double = 0.0,
        inflateRatio: Double = 0.0,
        prevIntent: PreyReactiveIntent? = nil,
        uidSeed: Double = 0.0
    ) {
        self.dt = dt
        self.preyX = preyX
        self.preyY = preyY
        self.preyVx = preyVx
        self.preyVy = preyVy
        self.preyPhase = preyPhase
        self.baseSpeed = baseSpeed
        self.behavior = behavior
        self.isHazard = isHazard
        self.isBoss = isBoss
        self.minDepth = minDepth
        self.maxDepth = maxDepth
        self.effectivePreyTier = effectivePreyTier
        self.effectiveSharkBiteTier = effectiveSharkBiteTier
        self.sharkX = sharkX
        self.sharkY = sharkY
        self.sharkVx = sharkVx
        self.sharkVy = sharkVy
        let computedDx = deltaXToShark ?? (sharkX - preyX)
        self.deltaXToShark = computedDx
        self.distToShark = distToShark ?? hypot(computedDx, sharkY - preyY)
        self.invZoom = invZoom
        self.frenzyActive = frenzyActive
        self.isBoosting = isBoosting
        self.inJawSuctionZone = inJawSuctionZone
        self.isTutorialGentle = isTutorialGentle
        self.speedMultiplier = speedMultiplier
        self.roamAngle = roamAngle ?? atan2(preyVy, abs(preyVx) > 0.0001 ? preyVx : 1.0)
        self.roamTurnTimer = roamTurnTimer
        self.burstCadenceFreq = burstCadenceFreq
        self.evadeJukeSign = evadeJukeSign
        self.attackCooldownTimer = attackCooldownTimer
        self.evadeBurstTimer = evadeBurstTimer
        self.telegraphTimer = telegraphTimer
        self.inflateRatio = inflateRatio
        self.prevIntent = prevIntent
        self.uidSeed = uidSeed
    }
}

public struct PreyReactiveKinematicsResult: Sendable {
    public let vx: Double
    public let vy: Double
    public let angle: Double
    public let intent: PreyReactiveIntent
    public let isInflated: Bool
    public let inflateRatio: Double
    public let telegraphTimer: Double
    public let speedMultiplier: Double
    public let roamAngle: Double
    public let roamTurnTimer: Double
    public let burstCadenceFreq: Double
    public let evadeJukeSign: Double
    public let attackCooldownTimer: Double
    public let evadeBurstTimer: Double
}

public struct NemesisThreatStepInput: Sendable {
    public let dt: Double
    public let worldY: Double
    public let sharkBiteTier: Int
    public let comboCount: Int
    public let prevThreatHeat: Double
    public let prevSameLayerDwellSec: Double
    public let prevLayerIndex: Int
    public let cooldownTimer: Double
    public let hasActiveNemesis: Bool

    public init(
        dt: Double,
        worldY: Double,
        sharkBiteTier: Int,
        comboCount: Int,
        prevThreatHeat: Double,
        prevSameLayerDwellSec: Double,
        prevLayerIndex: Int,
        cooldownTimer: Double,
        hasActiveNemesis: Bool
    ) {
        self.dt = dt
        self.worldY = worldY
        self.sharkBiteTier = sharkBiteTier
        self.comboCount = comboCount
        self.prevThreatHeat = prevThreatHeat
        self.prevSameLayerDwellSec = prevSameLayerDwellSec
        self.prevLayerIndex = prevLayerIndex
        self.cooldownTimer = cooldownTimer
        self.hasActiveNemesis = hasActiveNemesis
    }
}

public struct NemesisThreatStepOutput: Sendable {
    public let threatHeat: Double
    public let sameLayerDwellSec: Double
    public let currentLayerIndex: Int
    public let cooldownTimer: Double
    public let shouldSpawnNemesis: Bool
    public let targetNemesisTier: Int
}

public struct ParallaxLayerGrowthScales: Sendable {
    public let growthProgress: Double
    public let waterScale: Double
    public let farScale: Double
    public let midScale: Double
    public let ambientScale: Double
    public let nearScale: Double
    public let particleScale: Double
}

public struct ComputedSharkStats: Sendable {
    public let level: Int
    public let scale: Double
    public let worldScale: Double
    public let relativePreyScale: Double
    public let cameraZoom: Double
    public let maxHp: Double
    public let maxEnergy: Double
    public let moveSpeed: Double
    public let boostSpeed: Double
    public let biteTier: Int
    public let normalBiteTier: Int
    public let hpDrainPerSec: Double
    public let boostDrainPerSec: Double
    public let magnetRadius: Double
    public let devourHealMultiplier: Double
    public let frenzyDurationBonus: Double
    public let jawSuctionMultiplier: Double
    public let scoreMultiplier: Double
    public let coinYieldMultiplier: Double
    public let geneYieldMultiplier: Double
    public let bossRewardMultiplier: Double
    public let specialPreyScoreMultiplier: Double
    public let damageTakenMultiplier: Double
    public let mineDamageTakenMultiplier: Double
    public let knockbackMultiplier: Double
    public let boostRegenMultiplier: Double
    public let killEnergyBonus: Int
    public let maxComboBonus: Double
    public let goldenMutantReduction: Int
    public let canEatMines: Bool
    public let realBodyLengthM: Double
    public let cruiseSpeedMps: Double
    public let boostSpeedMps: Double
    public let viewportScale: Double
    public let minSpawnablePreyLengthM: Double
    public let parallaxScales: ParallaxLayerGrowthScales
}

public struct UnlockCheckResult: Sendable {
    public let isUnlocked: Bool
    public let canUnlockNow: Bool
    public let parentForm: SharkFormConfig?
    public let parentUnlocked: Bool
    public let parentUpgradeLevel: Int
    public let reqParentUpgradeLevel: Int
    public let parentLevelMet: Bool
    public let currentBestInRunLevel: Int
    public let reqMaxInRunLevel: Int
    public let inRunLevelMet: Bool
    public let currentMaxDepth: Double
    public let reqMaxDepth: Double
    public let depthMet: Bool
    public let coinsMet: Bool
    public let genesMet: Bool
}

public struct MasteryRewardTierConfig: Sendable {
    public let tier: Int
    public let labelZh: String
    public let labelEn: String
    public let targetScore: Int
    public let rewardCoins: Int
    public let rewardGenes: Int
}

public struct SharkMasteryConfig: Sendable {
    public let sharkId: String
    public let tiers: [MasteryRewardTierConfig]
}

public struct MasterySettlementResult: Sendable {
    public let sharkId: String
    public let previousBestScore: Int
    public let newBestScore: Int
    public let isNewRecord: Bool
    public let previousMasteryTier: Int
    public let newMasteryTier: Int
    public let newlyClaimedTiers: [MasteryRewardTierConfig]
    public let totalBonusCoins: Int
    public let totalBonusGenes: Int
}

public struct GlobalAtlasBonuses: Sendable {
    public let unlockedCount: Int
    public let totalMasteryCrowns: Int
    public let hpMultiplier: Double
    public let speedBonus: Double
    public let rewardMultiplier: Double
    public let scoreMultiplierBonus: Double
}

public struct HuntingHeatBuff: Sendable {
    public let heatLevel: Int
    public let speedMultiplier: Double
    public let scoreMultiplier: Double
    public let magnetRadiusBonus: Double
    public let energyRegenBonus: Double
    public let labelKey: String
}

public struct PredationSettlementMetrics: Sendable {
    public let hpDelta: Double
    public let xpGain: Int
    public let scoreGain: Int
    public let coinGain: Int
    public let geneGain: Int
    public let failDamage: Double
    public let knockbackForce: Double
    public let floatTextKey: String
    public let isCrit: Bool
    public let isLethalNemesisKill: Bool
}

public struct DailyMissionSlotState: Codable, Sendable, Equatable {
    public var slotIndex: Int
    public var templateId: String
    public var target: Int
    public var progress: Int
    public var rewardDiamonds: Int
    public var rewardCoins: Int
    public var rewardGenes: Int
    public var claimed: Bool

    public init(
        slotIndex: Int,
        templateId: String,
        target: Int,
        progress: Int,
        rewardDiamonds: Int = 0,
        rewardCoins: Int = 0,
        rewardGenes: Int = 0,
        claimed: Bool
    ) {
        self.slotIndex = slotIndex
        self.templateId = templateId
        self.target = target
        self.progress = progress
        self.rewardDiamonds = rewardDiamonds
        self.rewardCoins = rewardCoins
        self.rewardGenes = rewardGenes
        self.claimed = claimed
    }

    private enum CodingKeys: String, CodingKey {
        case slotIndex, templateId, target, progress, rewardDiamonds, rewardCoins, rewardGenes, claimed
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.slotIndex = try c.decode(Int.self, forKey: .slotIndex)
        self.templateId = try c.decode(String.self, forKey: .templateId)
        self.target = try c.decode(Int.self, forKey: .target)
        self.progress = try c.decode(Int.self, forKey: .progress)
        self.rewardDiamonds = try c.decodeIfPresent(Int.self, forKey: .rewardDiamonds) ?? 0
        self.rewardCoins = try c.decodeIfPresent(Int.self, forKey: .rewardCoins) ?? 0
        self.rewardGenes = try c.decodeIfPresent(Int.self, forKey: .rewardGenes) ?? 0
        self.claimed = try c.decode(Bool.self, forKey: .claimed)
    }
}

public struct DailyMissionSaveState: Codable, Sendable, Equatable {
    public var dateKey: String
    public var generationIndex: Int
    public var slots: [DailyMissionSlotState]
    public var bonusChestDiamonds: Int
    public var bonusChestCoins: Int
    public var bonusChestGenes: Int
    public var bonusChestClaimed: Bool
    public var freeRefreshCountUsed: Int
    public var adRefreshCountUsed: Int
    public var currentRunDepthM: Int
    public var currentRunLevel: Int
    public var currentRunMaxCombo: Int

    public init(
        dateKey: String,
        generationIndex: Int,
        slots: [DailyMissionSlotState],
        bonusChestDiamonds: Int = 0,
        bonusChestCoins: Int = 0,
        bonusChestGenes: Int = 0,
        bonusChestClaimed: Bool,
        freeRefreshCountUsed: Int,
        adRefreshCountUsed: Int,
        currentRunDepthM: Int,
        currentRunLevel: Int,
        currentRunMaxCombo: Int
    ) {
        self.dateKey = dateKey
        self.generationIndex = generationIndex
        self.slots = slots
        self.bonusChestDiamonds = bonusChestDiamonds
        self.bonusChestCoins = bonusChestCoins
        self.bonusChestGenes = bonusChestGenes
        self.bonusChestClaimed = bonusChestClaimed
        self.freeRefreshCountUsed = freeRefreshCountUsed
        self.adRefreshCountUsed = adRefreshCountUsed
        self.currentRunDepthM = currentRunDepthM
        self.currentRunLevel = currentRunLevel
        self.currentRunMaxCombo = currentRunMaxCombo
    }

    private enum CodingKeys: String, CodingKey {
        case dateKey, generationIndex, slots, bonusChestDiamonds, bonusChestCoins, bonusChestGenes, bonusChestClaimed
        case freeRefreshCountUsed, adRefreshCountUsed, currentRunDepthM, currentRunLevel, currentRunMaxCombo
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.dateKey = try c.decode(String.self, forKey: .dateKey)
        self.generationIndex = try c.decode(Int.self, forKey: .generationIndex)
        self.slots = try c.decode([DailyMissionSlotState].self, forKey: .slots)
        self.bonusChestDiamonds = try c.decodeIfPresent(Int.self, forKey: .bonusChestDiamonds) ?? 0
        self.bonusChestCoins = try c.decodeIfPresent(Int.self, forKey: .bonusChestCoins) ?? 0
        self.bonusChestGenes = try c.decodeIfPresent(Int.self, forKey: .bonusChestGenes) ?? 0
        self.bonusChestClaimed = try c.decode(Bool.self, forKey: .bonusChestClaimed)
        self.freeRefreshCountUsed = try c.decode(Int.self, forKey: .freeRefreshCountUsed)
        self.adRefreshCountUsed = try c.decode(Int.self, forKey: .adRefreshCountUsed)
        self.currentRunDepthM = try c.decode(Int.self, forKey: .currentRunDepthM)
        self.currentRunLevel = try c.decode(Int.self, forKey: .currentRunLevel)
        self.currentRunMaxCombo = try c.decode(Int.self, forKey: .currentRunMaxCombo)
    }
}

public struct AchievementSaveState: Codable, Sendable, Equatable {
    public var claimedTierByAchievementId: [String: Int]
}

public struct LifetimeCareerStatsSaveState: Codable, Sendable, Equatable {
    public var totalPreyEaten: Int
    public var totalBountiesCompleted: Int
    public var totalGoldenEaten: Int
    public var totalArmorCrushed: Int
    public var totalBehemothsEaten: Int
    public var totalFrenziesTriggered: Int
    public var totalTerracesShattered: Int
    public var maxComboReached: Int

    public static func empty() -> LifetimeCareerStatsSaveState {
        LifetimeCareerStatsSaveState(
            totalPreyEaten: 0,
            totalBountiesCompleted: 0,
            totalGoldenEaten: 0,
            totalArmorCrushed: 0,
            totalBehemothsEaten: 0,
            totalFrenziesTriggered: 0,
            totalTerracesShattered: 0,
            maxComboReached: 0
        )
    }
}

public struct RunRetentionDelta: Sendable {
    public var preyEatenDelta: Int = 0
    public var bountiesCompletedDelta: Int = 0
    public var goldenEatenDelta: Int = 0
    public var armorCrushedDelta: Int = 0
    public var behemothsEatenDelta: Int = 0
    public var frenziesTriggeredDelta: Int = 0
    public var terracesShatteredDelta: Int = 0
    public var currentRunDepthM: Int = 0
    public var currentRunLevel: Int = 1
    public var currentRunMaxCombo: Int = 0
    public var preySpeciesEatenDelta: [String: Int]? = nil

    public init(
        preyEatenDelta: Int = 0,
        bountiesCompletedDelta: Int = 0,
        goldenEatenDelta: Int = 0,
        armorCrushedDelta: Int = 0,
        behemothsEatenDelta: Int = 0,
        frenziesTriggeredDelta: Int = 0,
        terracesShatteredDelta: Int = 0,
        currentRunDepthM: Int = 0,
        currentRunLevel: Int = 1,
        currentRunMaxCombo: Int = 0,
        preySpeciesEatenDelta: [String: Int]? = nil
    ) {
        self.preyEatenDelta = preyEatenDelta
        self.bountiesCompletedDelta = bountiesCompletedDelta
        self.goldenEatenDelta = goldenEatenDelta
        self.armorCrushedDelta = armorCrushedDelta
        self.behemothsEatenDelta = behemothsEatenDelta
        self.frenziesTriggeredDelta = frenziesTriggeredDelta
        self.terracesShatteredDelta = terracesShatteredDelta
        self.currentRunDepthM = currentRunDepthM
        self.currentRunLevel = currentRunLevel
        self.currentRunMaxCombo = currentRunMaxCombo
        self.preySpeciesEatenDelta = preySpeciesEatenDelta
    }
}

public struct SharkMetaSaveData: Codable, Sendable {
    public var selectedSharkId: String
    public var unlockedSharkIds: [String]
    public var sharkUpgradeLevels: [String: Int]
    public var sharkBestScores: [String: Int]
    public var sharkMasteryTiers: [String: Int]
    public var bankedCoins: Int
    public var bankedGenes: Int
    public var bestInRunLevel: Int
    public var maxDepthReached: Double
    public var totalRuns: Int
    public var onboardingGiftClaimed: Bool
    public var language: String
    public var soundEnabled: Bool
    public var dailyMissions: DailyMissionSaveState?
    public var achievements: AchievementSaveState?
    public var lifetimeStats: LifetimeCareerStatsSaveState?
    public var goldOverdriveCoinDateKey: String?
    public var goldOverdriveCoinCountToday: Int?
    public var goldOverdriveAdQualified: Bool?
    public var preyEatenCounts: [String: Int]
    public var bankedDiamonds: Int
    public var claimedPreyGoldGeneIds: [String]
    public var firstRechargeClaimedIds: [String]

    public init(
        selectedSharkId: String,
        unlockedSharkIds: [String],
        sharkUpgradeLevels: [String: Int],
        sharkBestScores: [String: Int] = [:],
        sharkMasteryTiers: [String: Int] = [:],
        bankedCoins: Int,
        bankedGenes: Int,
        bestInRunLevel: Int,
        maxDepthReached: Double,
        totalRuns: Int,
        onboardingGiftClaimed: Bool = false,
        language: String,
        soundEnabled: Bool,
        dailyMissions: DailyMissionSaveState? = nil,
        achievements: AchievementSaveState? = nil,
        lifetimeStats: LifetimeCareerStatsSaveState? = nil,
        goldOverdriveCoinDateKey: String? = nil,
        goldOverdriveCoinCountToday: Int? = nil,
        goldOverdriveAdQualified: Bool? = nil,
        preyEatenCounts: [String: Int] = ["PREY-001": 1],
        bankedDiamonds: Int? = nil,
        claimedPreyGoldGeneIds: [String] = [],
        firstRechargeClaimedIds: [String] = []
    ) {
        self.selectedSharkId = selectedSharkId
        self.unlockedSharkIds = unlockedSharkIds
        self.sharkUpgradeLevels = sharkUpgradeLevels
        self.sharkBestScores = sharkBestScores
        self.sharkMasteryTiers = sharkMasteryTiers
        self.bankedCoins = bankedCoins
        self.bankedGenes = bankedGenes
        self.bestInRunLevel = bestInRunLevel
        self.maxDepthReached = maxDepthReached
        self.totalRuns = totalRuns
        self.onboardingGiftClaimed = onboardingGiftClaimed
        self.language = language
        self.soundEnabled = soundEnabled
        self.dailyMissions = dailyMissions
        self.achievements = achievements
        self.lifetimeStats = lifetimeStats
        self.goldOverdriveCoinDateKey = goldOverdriveCoinDateKey
        self.goldOverdriveCoinCountToday = goldOverdriveCoinCountToday
        self.goldOverdriveAdQualified = goldOverdriveAdQualified
        self.preyEatenCounts = preyEatenCounts
        self.bankedDiamonds = bankedDiamonds ?? (DomainConfigs.adsAndMonetization.diamondShopConfig?.starterDiamonds ?? 120)
        self.claimedPreyGoldGeneIds = claimedPreyGoldGeneIds
        self.firstRechargeClaimedIds = firstRechargeClaimedIds
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let defaults = DomainConfigs.worldAndProgression.starterSaveDefaults
        let decodedSelected = (try? c.decode(String.self, forKey: .selectedSharkId)) ?? defaults.selectedSharkId
        let decodedUnlocked = (try? c.decode([String].self, forKey: .unlockedSharkIds)) ?? defaults.unlockedSharkIds
        let decodedUpgrades = (try? c.decode([String: Int].self, forKey: .sharkUpgradeLevels)) ?? defaults.sharkUpgradeLevels
        let decodedTotalRuns = (try? c.decode(Int.self, forKey: .totalRuns)) ?? defaults.totalRunsPlayed
        self.selectedSharkId = decodedSelected
        self.unlockedSharkIds = decodedUnlocked
        self.sharkUpgradeLevels = decodedUpgrades
        self.sharkBestScores = (try? c.decode([String: Int].self, forKey: .sharkBestScores)) ?? [:]
        self.sharkMasteryTiers = (try? c.decode([String: Int].self, forKey: .sharkMasteryTiers)) ?? [:]
        self.bankedCoins = (try? c.decode(Int.self, forKey: .bankedCoins)) ?? defaults.bankedCoins
        self.bankedGenes = (try? c.decode(Int.self, forKey: .bankedGenes)) ?? defaults.bankedGenes
        self.bestInRunLevel = (try? c.decode(Int.self, forKey: .bestInRunLevel)) ?? defaults.bestInRunLevel
        self.maxDepthReached = (try? c.decode(Double.self, forKey: .maxDepthReached)) ?? Double(defaults.bestDepthReached)
        self.totalRuns = decodedTotalRuns
        if let decodedClaimed = try? c.decode(Bool.self, forKey: .onboardingGiftClaimed) {
            self.onboardingGiftClaimed = decodedClaimed
        } else {
            let legacyOnboardingDone = UserDefaults.standard.bool(forKey: "deepsea_evolution_onboarding_v2_done")
            self.onboardingGiftClaimed = legacyOnboardingDone
                || decodedTotalRuns > 0
                || decodedUnlocked.count > 1
                || (decodedUpgrades[defaults.selectedSharkId] ?? 1) > 1
        }
        self.language = (try? c.decode(String.self, forKey: .language)) ?? "en"
        self.soundEnabled = (try? c.decode(Bool.self, forKey: .soundEnabled)) ?? true
        self.dailyMissions = try? c.decode(DailyMissionSaveState.self, forKey: .dailyMissions)
        self.achievements = try? c.decode(AchievementSaveState.self, forKey: .achievements)
        self.lifetimeStats = try? c.decode(LifetimeCareerStatsSaveState.self, forKey: .lifetimeStats)
        self.goldOverdriveCoinDateKey = try? c.decode(String.self, forKey: .goldOverdriveCoinDateKey)
        self.goldOverdriveCoinCountToday = try? c.decode(Int.self, forKey: .goldOverdriveCoinCountToday)
        self.goldOverdriveAdQualified = try? c.decode(Bool.self, forKey: .goldOverdriveAdQualified)
        if let decodedPreyCounts = try? c.decode([String: Int].self, forKey: .preyEatenCounts) {
            var merged = decodedPreyCounts
            merged["PREY-001"] = max(1, merged["PREY-001"] ?? 0)
            self.preyEatenCounts = merged
        } else {
            self.preyEatenCounts = ["PREY-001": 1]
        }
        let starterDiamonds = DomainConfigs.adsAndMonetization.diamondShopConfig?.starterDiamonds ?? 120
        self.bankedDiamonds = max(0, (try? c.decode(Int.self, forKey: .bankedDiamonds)) ?? starterDiamonds)
        self.claimedPreyGoldGeneIds = (try? c.decode([String].self, forKey: .claimedPreyGoldGeneIds)) ?? []
        self.firstRechargeClaimedIds = (try? c.decode([String].self, forKey: .firstRechargeClaimedIds)) ?? []
    }

    public static func createDefault() -> SharkMetaSaveData {
        let defaults = DomainConfigs.worldAndProgression.starterSaveDefaults
        let starterDiamonds = DomainConfigs.adsAndMonetization.diamondShopConfig?.starterDiamonds ?? 120
        var save = SharkMetaSaveData(
            selectedSharkId: defaults.selectedSharkId,
            unlockedSharkIds: defaults.unlockedSharkIds,
            sharkUpgradeLevels: defaults.sharkUpgradeLevels,
            sharkBestScores: [:],
            sharkMasteryTiers: [:],
            bankedCoins: defaults.bankedCoins,
            bankedGenes: defaults.bankedGenes,
            bestInRunLevel: defaults.bestInRunLevel,
            maxDepthReached: Double(defaults.bestDepthReached),
            totalRuns: defaults.totalRunsPlayed,
            onboardingGiftClaimed: defaults.onboardingGiftClaimed,
            language: "en",
            soundEnabled: true,
            preyEatenCounts: ["PREY-001": 1],
            bankedDiamonds: starterDiamonds,
            claimedPreyGoldGeneIds: [],
            firstRechargeClaimedIds: []
        )
        save = GameRules.ensureRetentionStateInitialized(save: save)
        return save
    }
}

public struct PermanentProgressRunContext: Sendable, Equatable {
    public let isTrial: Bool
    public let activeInRun: Bool
    public let sandboxOrCheatMode: Bool

    public init(isTrial: Bool, activeInRun: Bool = true, sandboxOrCheatMode: Bool = false) {
        self.isTrial = isTrial
        self.activeInRun = activeInRun
        self.sandboxOrCheatMode = sandboxOrCheatMode
    }
}

public struct PermanentProgressEligibility: Sendable, Equatable {
    public let eligible: Bool
    public let allowRunRecords: Bool
    public let allowSharkMasteryAndCrown: Bool
    public let allowSharkUnlockAndUpgrade: Bool
    public let allowAchievements: Bool
    public let allowMissions: Bool
    public let allowEncyclopediaDiscovery: Bool
    public let allowRunCountIncrement: Bool
    public let allowTrialCurrencyCarryOver: Bool
    public let allowDoubleSettlementAd: Bool
}

public enum GameRules {
    /// Unified permanent-progress eligibility gate matching Web `isEligibleForPermanentProgress`.
    /// Approved policy (D1 + D2):
    /// - Trial currency from pickups/bounty is kept (allowTrialCurrencyCarryOver = true).
    /// - Trial double-settlement ad and ALL permanent progression mutations/records are strictly blocked.
    public static func isEligibleForPermanentProgress(_ runContext: PermanentProgressRunContext) -> Bool {
        return !runContext.isTrial && !runContext.sandboxOrCheatMode
    }

    public static func getPermanentProgressEligibility(_ runContext: PermanentProgressRunContext) -> PermanentProgressEligibility {
        let eligible = isEligibleForPermanentProgress(runContext)
        return PermanentProgressEligibility(
            eligible: eligible,
            allowRunRecords: eligible,
            allowSharkMasteryAndCrown: eligible,
            allowSharkUnlockAndUpgrade: eligible || !runContext.activeInRun,
            allowAchievements: eligible,
            allowMissions: eligible,
            allowEncyclopediaDiscovery: eligible,
            allowRunCountIncrement: eligible,
            allowTrialCurrencyCarryOver: !runContext.sandboxOrCheatMode,
            allowDoubleSettlementAd: eligible
        )
    }

    @discardableResult
    public static func recordFormalRunStarted(runContext: PermanentProgressRunContext, save: inout SharkMetaSaveData) -> Bool {
        let eligibility = getPermanentProgressEligibility(runContext)
        guard eligibility.allowRunCountIncrement else { return false }
        save.totalRuns += 1
        return true
    }

    @discardableResult
    public static func recordPermanentRunProgress(
        save: inout SharkMetaSaveData,
        runContext: PermanentProgressRunContext,
        inRunLevel: Int,
        maxDepthMeters: Double
    ) -> Bool {
        let eligibility = getPermanentProgressEligibility(runContext)
        guard eligibility.allowRunRecords else { return false }
        var changed = false
        if inRunLevel > save.bestInRunLevel {
            save.bestInRunLevel = inRunLevel
            changed = true
        }
        if maxDepthMeters > save.maxDepthReached {
            save.maxDepthReached = maxDepthMeters
            changed = true
        }
        return changed
    }

    @discardableResult
    public static func claimOnboardingStarterTopUp(save: inout SharkMetaSaveData) -> Bool {
        guard !save.onboardingGiftClaimed else { return false }
        save.onboardingGiftClaimed = true
        // Anchor starter top-up strictly to Lv.1 starter shark cost (22C), never high-tier active shark cost
        if let starterForm = GameConfigGenerated.sharkForms.first {
            let firstCost = getSharkUpgradeCoinCost(form: starterForm, currentLevel: 1)
            if save.bankedCoins < firstCost {
                save.bankedCoins = firstCost
            }
        }
        return true
    }

    public static var sharkBaseDrawSize: Double {
        DomainConfigs.worldAndProgression.world.sharkBaseDrawSizeIos
    }
    public static var preyRadiusToDrawSize: Double {
        DomainConfigs.worldAndProgression.world.preyRadiusToDrawSize
    }
    public static var sharkEquivalentRadius: Double {
        sharkBaseDrawSize / max(1.0, preyRadiusToDrawSize)
    }
    public static var defaultPreySizeMultiplier: Double {
        DomainConfigs.worldAndProgression.world.defaultPreySizeMultiplier
    }
    /// True 2D camera zoom lower bound at 45m+ Leviathan tier (1:1 parity with Web CAMERA_ZOOM_MIN)
    public static var cameraZoomMin: Double {
        DomainConfigs.worldAndProgression.world.cameraZoomMin
    }
    /// Hard safety floor for render zoom projection
    public static var minRenderZoomFloor: Double {
        DomainConfigs.worldAndProgression.world.minRenderZoomFloor
    }

    /// Computes true 2D camera zoom from shark's real body length (0.8m -> 1.00, 45m+ -> 0.22)
    public static func computeTrueCameraZoom(realBodyLengthM: Double) -> Double {
        let safeLen = realBodyLengthM.isFinite ? max(0.8, realBodyLengthM) : 0.8
        let t = max(0.0, min(1.0, log(safeLen / 0.8) / log(45.0 / 0.8)))
        let zoom = cameraZoomMin + (1.0 - cameraZoomMin) * pow(1.0 - t, 1.35)
        return (zoom * 1000.0).rounded() / 1000.0
    }

    /// XP required to advance from `level` to `level + 1` (matches shared/configs/world_and_progression_config.json)
    public static func getXpRequiredForLevel(_ level: Int) -> Int {
        let xpCfg = DomainConfigs.worldAndProgression.inRunLevelProgression.xpCurve
        if level <= 1 { return Int(xpCfg.base.rounded()) }
        let l = Double(level - 1)
        return Int((xpCfg.base + l * xpCfg.linearStep + pow(l, xpCfg.exponent) * xpCfg.powerStep).rounded())
    }

    /// Dynamic Gold Frenzy cost (loaded from shared/configs/economy_predation_config.json)
    public static func getGoldOverdriveCost(useCount: Int, generationRow: Int) -> Int {
        let cfg = DomainConfigs.economyPredation.activeSkills.goldOverdrive
        let n = Double(max(0, useCount))
        let rowMult = 1.0 + Double(max(0, generationRow)) * cfg.rowScale
        return Int(((cfg.baseCost + n * cfg.useLinear + n * n * cfg.useQuad) * rowMult).rounded())
    }

    public enum GoldOverdriveMode: String, Sendable {
        case COIN
        case AD_QUALIFIED
        case AD_REQUIRED
    }

    public struct GoldOverdriveAvailability: Sendable {
        public let mode: GoldOverdriveMode
        public let coinLimitPerDay: Int
        public let coinUsedToday: Int
        public let remainingCoinUsesToday: Int
        public let adQualified: Bool
        public let requiresAd: Bool
        public let coinCost: Int
        public let canAffordCoin: Bool
        public let canTriggerNow: Bool
    }

    public static func getGoldOverdriveAvailability(
        save: SharkMetaSaveData,
        useCount: Int,
        generationRow: Int,
        todayDateKey: String = getLocalDateKey(),
        isFrenzyActive: Bool = false
    ) -> GoldOverdriveAvailability {
        let cfg = DomainConfigs.economyPredation.activeSkills.goldOverdrive
        let coinLimitPerDay = max(0, cfg.dailyCoinLimit)
        let coinUsedToday = save.goldOverdriveCoinDateKey == todayDateKey
            ? max(0, save.goldOverdriveCoinCountToday ?? 0)
            : 0
        let remainingCoinUsesToday = max(0, coinLimitPerDay - coinUsedToday)
        let adQualified = save.goldOverdriveAdQualified ?? false
        let coinCost = getGoldOverdriveCost(useCount: useCount, generationRow: generationRow)
        let canAffordCoin = save.bankedCoins >= coinCost
        let blockedByFrenzy = cfg.blockWhileFrenzy && isFrenzyActive

        let mode: GoldOverdriveMode
        if adQualified {
            mode = .AD_QUALIFIED
        } else if remainingCoinUsesToday > 0 || !cfg.requireAdAfterDailyCoinLimit {
            mode = .COIN
        } else {
            mode = .AD_REQUIRED
        }

        let canTriggerNow = !blockedByFrenzy && (mode == .COIN ? canAffordCoin : true)
        return GoldOverdriveAvailability(
            mode: mode,
            coinLimitPerDay: coinLimitPerDay,
            coinUsedToday: coinUsedToday,
            remainingCoinUsesToday: remainingCoinUsesToday,
            adQualified: adQualified,
            requiresAd: mode == .AD_REQUIRED,
            coinCost: coinCost,
            canAffordCoin: canAffordCoin,
            canTriggerNow: canTriggerNow
        )
    }

    public static func consumeGoldOverdriveActivation(
        save: SharkMetaSaveData,
        mode: GoldOverdriveMode,
        coinCost: Int,
        todayDateKey: String = getLocalDateKey()
    ) -> SharkMetaSaveData {
        var next = save
        switch mode {
        case .AD_QUALIFIED:
            next.goldOverdriveAdQualified = false
        case .COIN:
            let prevCount = save.goldOverdriveCoinDateKey == todayDateKey
                ? max(0, save.goldOverdriveCoinCountToday ?? 0)
                : 0
            next.bankedCoins = max(0, save.bankedCoins - coinCost)
            next.goldOverdriveCoinDateKey = todayDateKey
            next.goldOverdriveCoinCountToday = prevCount + 1
        case .AD_REQUIRED:
            break
        }
        return next
    }

    /// Dynamic Gene Surge cost (loaded from shared/configs/economy_predation_config.json)
    public static func getGeneSurgeCost(level: Int, useCount: Int, generationRow: Int) -> Int {
        let cfg = DomainConfigs.economyPredation.activeSkills.geneSurge
        let lv = Double(max(1, level))
        let n = Double(max(0, useCount))
        let rowMult = 1.0 + Double(max(0, generationRow)) * cfg.rowScale
        return Int(((cfg.baseCost + (lv - 1.0) * cfg.levelLinear + n * cfg.useLinear + n * n * cfg.useQuad) * rowMult).rounded())
    }

    /// Body upgrade coin cost (Lv.1 -> Lv.10)
    public static func getSharkUpgradeCoinCost(form: SharkFormConfig, currentLevel: Int) -> Int {
        let cfg = DomainConfigs.worldAndProgression.upgradeProgression
        let lv = max(1, min(cfg.maxUpgradeLevel - 1, currentLevel))
        return Int((Double(form.baseUpgradeCoinCost) * pow(cfg.coinCostExponent, Double(lv - 1))).rounded())
    }

    /// Body upgrade gene cost (only at Bite Tier breakthrough gates Lv.4->5 and Lv.9->10)
    public static func getSharkUpgradeGeneCost(form: SharkFormConfig, currentLevel: Int) -> Int {
        let cfg = DomainConfigs.worldAndProgression.upgradeProgression
        let refGenes = Double(max(cfg.geneUnlockMinRef, form.unlockGenes))
        if currentLevel == 4 {
            return Int((refGenes * cfg.geneCostGateLv4.refMult + cfg.geneCostGateLv4.flatBonus).rounded())
        }
        if currentLevel == 9 {
            return Int((refGenes * cfg.geneCostGateLv9.refMult + cfg.geneCostGateLv9.flatBonus).rounded())
        }
        return 0
    }

    /// Returns linear (`index - 1`) and vertical (`(row - 1) * 8 + col`) parent shark candidates
    public static func getParentCandidatesForForm(_ form: SharkFormConfig) -> [SharkFormConfig] {
        guard form.index > 0 else { return [] }
        let upgCfg = DomainConfigs.worldAndProgression.upgradeProgression
        var candidates: [SharkFormConfig] = [GameConfigGenerated.sharkForms[form.index - 1]]
        if upgCfg.allowVerticalParentUnlock && form.row > 0 {
            let verticalIdx = (form.row - 1) * 8 + form.col
            if verticalIdx >= 0 && verticalIdx < GameConfigGenerated.sharkForms.count && verticalIdx != form.index - 1 {
                candidates.append(GameConfigGenerated.sharkForms[verticalIdx])
            }
        }
        return candidates
    }

    /// Evaluates whether a shark form can be unlocked right now
    public static func evaluateSharkUnlock(form: SharkFormConfig, save: SharkMetaSaveData) -> UnlockCheckResult {
        let isUnlocked = save.unlockedSharkIds.contains(form.id)
        let parents = getParentCandidatesForForm(form)
        var parentForm: SharkFormConfig? = parents.first
        var parentUnlocked = form.index == 0
        var parentUpgradeLevel = form.index == 0 ? DomainConfigs.worldAndProgression.upgradeProgression.maxUpgradeLevel : 0
        var parentLevelMet = form.index == 0

        if !parents.isEmpty {
            var bestRank = -1
            for p in parents {
                let pUnlocked = save.unlockedSharkIds.contains(p.id)
                let pLv = pUnlocked ? (save.sharkUpgradeLevels[p.id] ?? 1) : 0
                let rank = pUnlocked ? (100 + pLv) : pLv
                if rank > bestRank {
                    bestRank = rank
                    parentForm = p
                    parentUnlocked = pUnlocked
                    parentUpgradeLevel = pLv
                }
                if pUnlocked && pLv >= form.reqParentUpgradeLevel {
                    parentLevelMet = true
                }
            }
            if parentLevelMet, let qualifiedParent = parents.first(where: {
                save.unlockedSharkIds.contains($0.id) && (save.sharkUpgradeLevels[$0.id] ?? 1) >= form.reqParentUpgradeLevel
            }) {
                parentForm = qualifiedParent
                parentUnlocked = true
                parentUpgradeLevel = save.sharkUpgradeLevels[qualifiedParent.id] ?? 1
            }
        }

        let inRunLevelMet = save.bestInRunLevel >= form.reqMaxInRunLevel
        let depthMet = save.maxDepthReached >= form.reqMaxDepth
        let coinsMet = save.bankedCoins >= form.unlockCoins
        let genesMet = save.bankedGenes >= form.unlockGenes

        let canUnlockNow = !isUnlocked && parentUnlocked && parentLevelMet && inRunLevelMet && depthMet && coinsMet && genesMet

        return UnlockCheckResult(
            isUnlocked: isUnlocked,
            canUnlockNow: canUnlockNow,
            parentForm: parentForm,
            parentUnlocked: parentUnlocked,
            parentUpgradeLevel: parentUpgradeLevel,
            reqParentUpgradeLevel: form.reqParentUpgradeLevel,
            parentLevelMet: parentLevelMet,
            currentBestInRunLevel: save.bestInRunLevel,
            reqMaxInRunLevel: form.reqMaxInRunLevel,
            inRunLevelMet: inRunLevelMet,
            currentMaxDepth: save.maxDepthReached,
            reqMaxDepth: form.reqMaxDepth,
            depthMet: depthMet,
            coinsMet: coinsMet,
            genesMet: genesMet
        )
    }

    public static func evaluateSharkUnlockForRun(
        form: SharkFormConfig,
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext
    ) -> UnlockCheckResult {
        let base = evaluateSharkUnlock(form: form, save: save)
        let eligibility = getPermanentProgressEligibility(runContext)
        guard eligibility.allowSharkUnlockAndUpgrade else {
            return UnlockCheckResult(
                isUnlocked: base.isUnlocked,
                canUnlockNow: false,
                parentForm: base.parentForm,
                parentUnlocked: base.parentUnlocked,
                parentUpgradeLevel: base.parentUpgradeLevel,
                reqParentUpgradeLevel: base.reqParentUpgradeLevel,
                parentLevelMet: base.parentLevelMet,
                currentBestInRunLevel: base.currentBestInRunLevel,
                reqMaxInRunLevel: base.reqMaxInRunLevel,
                inRunLevelMet: base.inRunLevelMet,
                currentMaxDepth: base.currentMaxDepth,
                reqMaxDepth: base.reqMaxDepth,
                depthMet: base.depthMet,
                coinsMet: base.coinsMet,
                genesMet: base.genesMet
            )
        }
        return base
    }

    /// Returns the immediate next locked shark form in the 48-shark chain (or nil if all 48 are unlocked)
    public static func getNextEvolutionTarget(save: SharkMetaSaveData) -> (form: SharkFormConfig, check: UnlockCheckResult)? {
        for form in GameConfigGenerated.sharkForms {
            if !save.unlockedSharkIds.contains(form.id) {
                return (form, evaluateSharkUnlock(form: form, save: save))
            }
        }
        return nil
    }

    /// Loads 3-tier score mastery milestones & one-time crown rewards from shared/configs/crown_mastery_config.json
    public static func getSharkMasteryConfig(form: SharkFormConfig) -> SharkMasteryConfig {
        let entries = DomainConfigs.crownBySharkId[form.id]
            ?? DomainConfigs.crownMastery.sharks.first?.tiers
            ?? []
        return SharkMasteryConfig(
            sharkId: form.id,
            tiers: entries.map { entry in
                MasteryRewardTierConfig(
                    tier: entry.tier,
                    labelZh: entry.nameZh,
                    labelEn: entry.nameEn,
                    targetScore: entry.scoreThreshold,
                    rewardCoins: entry.coinReward,
                    rewardGenes: entry.geneReward
                )
            }
        )
    }

    /// Evaluates a completed run's score against the active shark's mastery milestones.
    /// Enforces `isEligibleForPermanentProgress(runContext)` & `allowInTrial` so Trial runs NEVER claim crowns or overwrite personal bests.
    public static func settleSharkScoreMastery(
        sharkId: String,
        runScore: Int,
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext = PermanentProgressRunContext(isTrial: false)
    ) -> MasterySettlementResult {
        let form = GameConfigGenerated.sharkForms.first(where: { $0.id == sharkId }) ?? GameConfigGenerated.sharkForms[0]
        let config = getSharkMasteryConfig(form: form)
        let prevBest = save.sharkBestScores[sharkId] ?? 0
        let prevTier = save.sharkMasteryTiers[sharkId] ?? 0
        let trialBlocked = runContext.isTrial && !DomainConfigs.crownMastery.allowInTrial

        guard isEligibleForPermanentProgress(runContext) && !trialBlocked else {
            return MasterySettlementResult(
                sharkId: sharkId,
                previousBestScore: prevBest,
                newBestScore: prevBest,
                isNewRecord: false,
                previousMasteryTier: prevTier,
                newMasteryTier: prevTier,
                newlyClaimedTiers: [],
                totalBonusCoins: 0,
                totalBonusGenes: 0
            )
        }

        let cleanScore = max(0, runScore)
        let newBest = max(prevBest, cleanScore)
        let isNewRecord = cleanScore > prevBest && cleanScore > 0

        var newTier = prevTier
        var newlyClaimedTiers: [MasteryRewardTierConfig] = []
        var totalBonusCoins = 0
        var totalBonusGenes = 0

        for tConfig in config.tiers {
            if newBest >= tConfig.targetScore && tConfig.tier > prevTier {
                newTier = max(newTier, tConfig.tier)
                newlyClaimedTiers.append(tConfig)
                totalBonusCoins += tConfig.rewardCoins
                totalBonusGenes += tConfig.rewardGenes
            }
        }

        return MasterySettlementResult(
            sharkId: sharkId,
            previousBestScore: prevBest,
            newBestScore: newBest,
            isNewRecord: isNewRecord,
            previousMasteryTier: prevTier,
            newMasteryTier: newTier,
            newlyClaimedTiers: newlyClaimedTiers,
            totalBonusCoins: totalBonusCoins,
            totalBonusGenes: totalBonusGenes
        )
    }

    /// Computes global collection & mastery crown bonuses across all 48 sharks from shared/configs/world_and_progression_config.json
    public static func getGlobalAtlasBonuses(save: SharkMetaSaveData) -> GlobalAtlasBonuses {
        let atlasCfg = DomainConfigs.worldAndProgression.atlasPassives
        let unlockedCount = max(1, save.unlockedSharkIds.count)
        let extraUnlocked = Double(max(0, unlockedCount - 1))
        let totalMasteryCrowns = save.sharkMasteryTiers.values.reduce(0) { $0 + max(0, min(3, $1)) }
        let crowns = Double(totalMasteryCrowns)

        return GlobalAtlasBonuses(
            unlockedCount: unlockedCount,
            totalMasteryCrowns: totalMasteryCrowns,
            hpMultiplier: 1.0 + extraUnlocked * atlasCfg.extraSharkHpBonusPerShark + crowns * atlasCfg.crownHpBonusPerCrown,
            speedBonus: extraUnlocked * atlasCfg.extraSharkSpeedBonusPerShark,
            rewardMultiplier: 1.0 + extraUnlocked * atlasCfg.extraSharkRewardBonusPerShark + crowns * atlasCfg.crownRewardBonusPerCrown,
            scoreMultiplierBonus: crowns * atlasCfg.crownScoreBonusPerCrown
        )
    }

    /// Computes Hunting Heat streak buff from combo count (read from shared/configs/economy_predation_config.json)
    public static func computeHuntingHeatBuff(comboCount: Int) -> HuntingHeatBuff {
        let cleanCombo = max(0, comboCount)
        let tiers = DomainConfigs.economyPredation.huntingHeatTiers.tiers
        var active = tiers[0]
        for tier in tiers {
            if cleanCombo >= tier.minCombo {
                active = tier
            }
        }
        return HuntingHeatBuff(
            heatLevel: active.level,
            speedMultiplier: 1.0,
            scoreMultiplier: active.scoreMult,
            magnetRadiusBonus: active.magnetBonus,
            energyRegenBonus: active.energyRegenPerSec,
            labelKey: "hud_heat_lv\(min(3, active.level))"
        )
    }

    /// Optical Far / Mid / Near background shrinking ratios driven by true camera zoom (`cameraZoom`: 1.00 -> 0.22)
    public static func getParallaxLayerGrowthScalesFromZoom(cameraZoom: Double) -> ParallaxLayerGrowthScales {
        let clampedZoom = max(cameraZoomMin, min(1.0, cameraZoom.isFinite ? cameraZoom : 1.0))
        let growthProgress = min(1.0, max(0.0, (1.0 - clampedZoom) / (1.0 - cameraZoomMin)))
        return ParallaxLayerGrowthScales(
            growthProgress: growthProgress,
            waterScale: 1.0 - growthProgress * 0.09,
            farScale: 1.0 - growthProgress * 0.132,
            midScale: 1.0 - growthProgress * 0.27,
            ambientScale: 1.0 - growthProgress * 0.33,
            nearScale: 1.0 - growthProgress * 0.42,
            particleScale: 1.0 - growthProgress * 0.27
        )
    }

    /// Legacy relativePreyScale wrapper (retained for compatibility)
    public static func getParallaxLayerGrowthScales(relativePreyScale: Double) -> ParallaxLayerGrowthScales {
        let clampedRel = max(0.015, min(1.0, relativePreyScale.isFinite ? relativePreyScale : 1.0))
        let growthProgress = min(1.0, max(0.0, (1.0 - clampedRel) / (1.0 - 0.015)))
        return ParallaxLayerGrowthScales(
            growthProgress: growthProgress,
            waterScale: 1.0 - growthProgress * 0.09,
            farScale: 1.0 - growthProgress * 0.132,
            midScale: 1.0 - growthProgress * 0.27,
            ambientScale: 1.0 - growthProgress * 0.33,
            nearScale: 1.0 - growthProgress * 0.42,
            particleScale: 1.0 - growthProgress * 0.27
        )
    }

    public struct BiomePlaneTransitionMetrics: Sendable {
        public let waterAlpha: Double
        public let farAlpha: Double
        public let midAlpha: Double
        public let nearAlpha: Double
        public let farWeight: Double
        public let midWeight: Double
        public let nearWeight: Double
        public let farTransitionOffsetY: Double
        public let midTransitionOffsetY: Double
        public let nearTransitionOffsetY: Double
    }

    public struct ParallaxBiomeTransitionState: Sendable {
        public let shallow: BiomePlaneTransitionMetrics
        public let twilight: BiomePlaneTransitionMetrics
        public let abyss: BiomePlaneTransitionMetrics
        public let particleShallowWeight: Double
        public let particleTwilightWeight: Double
        public let particleAbyssWeight: Double
    }

    /// C2-continuous 5th-order Perlin smoothstep 6t^5 - 15t^4 + 10t^3 with zero 1st & 2nd derivatives at endpoints
    public static func quinticSmoothstep(edge0: Double, edge1: Double, x: Double) -> Double {
        guard x.isFinite else { return 0.0 }
        let span = max(1e-6, edge1 - edge0)
        let t = max(0.0, min(1.0, (x - edge0) / span))
        return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
    }

    public static func quinticSmoothstep(_ edge0: Double, _ edge1: Double, _ x: Double) -> Double {
        return quinticSmoothstep(edge0: edge0, edge1: edge1, x: x)
    }

    private static func compensateUnderLayerAlpha(_ rawWeight: Double) -> Double {
        if rawWeight <= 0.0001 { return 0.0 }
        if rawWeight >= 0.9999 { return 1.0 }
        return min(1.0, pow(rawWeight, 0.62))
    }

    // Piecewise Ocean Depth Conversion (World Y pixels <-> Real Ocean Meters)
    public static let depthStops: [(worldY: Double, meters: Double)] = [
        (0.0, 0.0),
        (2000.0, 200.0),
        (6000.0, 1000.0),
        (10000.0, 4000.0),
        (16000.0, 6000.0),
        (20000.0, 11000.0)
    ]

    public static func worldYToMeterDepth(_ worldY: Double) -> Double {
        let y = max(0.0, worldY)
        for i in 0..<(depthStops.count - 1) {
            let s0 = depthStops[i]
            let s1 = depthStops[i + 1]
            if y <= s1.worldY {
                let t = (y - s0.worldY) / (s1.worldY - s0.worldY)
                return (s0.meters + t * (s1.meters - s0.meters)).rounded()
            }
        }
        let last = depthStops[depthStops.count - 1]
        let prev = depthStops[depthStops.count - 2]
        let rate = (last.meters - prev.meters) / (last.worldY - prev.worldY)
        return (last.meters + (y - last.worldY) * rate).rounded()
    }

    public static func meterDepthToWorldY(_ depthMeters: Double) -> Double {
        let m = max(0.0, depthMeters)
        for i in 0..<(depthStops.count - 1) {
            let s0 = depthStops[i]
            let s1 = depthStops[i + 1]
            if m <= s1.meters {
                let t = (m - s0.meters) / (s1.meters - s0.meters)
                return (s0.worldY + t * (s1.worldY - s0.worldY)).rounded()
            }
        }
        let last = depthStops[depthStops.count - 1]
        let prev = depthStops[depthStops.count - 2]
        let rate = (last.worldY - prev.worldY) / (last.meters - prev.meters)
        return (last.worldY + (m - last.meters) * rate).rounded()
    }

    /// Staggered per-plane C2-smooth biome transition state (1:1 parity with Web src/game/rules.ts)
    public static func computeParallaxBiomeTransitionState(depthMeters: Double) -> ParallaxBiomeTransitionState {
        let d = depthMeters.isFinite ? max(0.0, depthMeters) : 0.0

        let t01Water = quinticSmoothstep(edge0: 280.0, edge1: 760.0, x: d)
        let t01Far = quinticSmoothstep(edge0: 330.0, edge1: 740.0, x: d)
        let t01Mid = quinticSmoothstep(edge0: 390.0, edge1: 720.0, x: d)
        let t01Near = quinticSmoothstep(edge0: 440.0, edge1: 700.0, x: d)

        let t12Water = quinticSmoothstep(edge0: 880.0, edge1: 1420.0, x: d)
        let t12Far = quinticSmoothstep(edge0: 930.0, edge1: 1400.0, x: d)
        let t12Mid = quinticSmoothstep(edge0: 990.0, edge1: 1380.0, x: d)
        let t12Near = quinticSmoothstep(edge0: 1040.0, edge1: 1360.0, x: d)

        let w0Far = 1.0 - t01Far
        let w0Mid = 1.0 - t01Mid
        let w0Near = 1.0 - t01Near

        let w1Far = t01Far * (1.0 - t12Far)
        let w1Mid = t01Mid * (1.0 - t12Mid)
        let w1Near = t01Near * (1.0 - t12Near)

        let alpha1Far = t12Far > 0.0001 ? t01Far * compensateUnderLayerAlpha(1.0 - t12Far) : t01Far
        let alpha1Mid = t12Mid > 0.0001 ? t01Mid * compensateUnderLayerAlpha(1.0 - t12Mid) : t01Mid
        let alpha1Near = t12Near > 0.0001 ? t01Near * compensateUnderLayerAlpha(1.0 - t12Near) : t01Near

        let w2Far = t12Far
        let w2Mid = t12Mid
        let w2Near = t12Near

        let p01 = quinticSmoothstep(edge0: 360.0, edge1: 680.0, x: d)
        let p12 = quinticSmoothstep(edge0: 980.0, edge1: 1320.0, x: d)
        let particleShallowWeight = 1.0 - p01
        let particleTwilightWeight = p01 * (1.0 - p12)
        let particleAbyssWeight = p12

        return ParallaxBiomeTransitionState(
            shallow: BiomePlaneTransitionMetrics(
                waterAlpha: (1.0 - t01Water) * 0.92,
                farAlpha: compensateUnderLayerAlpha(w0Far) * 0.94,
                midAlpha: compensateUnderLayerAlpha(w0Mid),
                nearAlpha: compensateUnderLayerAlpha(w0Near),
                farWeight: w0Far,
                midWeight: w0Mid,
                nearWeight: w0Near,
                farTransitionOffsetY: t01Far * 14.0,
                midTransitionOffsetY: t01Mid * 24.0,
                nearTransitionOffsetY: t01Near * 36.0
            ),
            twilight: BiomePlaneTransitionMetrics(
                waterAlpha: t01Water * (1.0 - t12Water) * 0.46,
                farAlpha: alpha1Far * 0.94,
                midAlpha: alpha1Mid,
                nearAlpha: alpha1Near,
                farWeight: w1Far,
                midWeight: w1Mid,
                nearWeight: w1Near,
                farTransitionOffsetY: (1.0 - t01Far) * 18.0 + t12Far * 14.0,
                midTransitionOffsetY: (1.0 - t01Mid) * 32.0 + t12Mid * 24.0,
                nearTransitionOffsetY: (1.0 - t01Near) * 48.0 + t12Near * 36.0
            ),
            abyss: BiomePlaneTransitionMetrics(
                waterAlpha: t12Water * 0.52,
                farAlpha: w2Far * 0.94,
                midAlpha: w2Mid,
                nearAlpha: w2Near,
                farWeight: w2Far,
                midWeight: w2Mid,
                nearWeight: w2Near,
                farTransitionOffsetY: (1.0 - t12Far) * 20.0,
                midTransitionOffsetY: (1.0 - t12Mid) * 36.0,
                nearTransitionOffsetY: (1.0 - t12Near) * 54.0
            ),
            particleShallowWeight: particleShallowWeight,
            particleTwilightWeight: particleTwilightWeight,
            particleAbyssWeight: particleAbyssWeight
        )
    }

    /// Computes evolved shark stats for any of the 48 shark forms from DomainConfigs
    public static func computeEvolvedSharkStats(
        inRunLevel: Int,
        sharkFormId: String,
        upgradeLevel: Int = 1,
        frenzyActive: Bool = false,
        globalDifficultyMultiplier: Double = 1.0,
        unlockedCount: Int = 1,
        totalCrownCount: Int = 0
    ) -> ComputedSharkStats {
        let form = GameConfigGenerated.sharkForms.first(where: { $0.id == sharkFormId })
            ?? GameConfigGenerated.sharkForms[0]
        let worldCfg = DomainConfigs.worldAndProgression.world
        let upgCfg = DomainConfigs.worldAndProgression.upgradeProgression
        let lvlCfg = DomainConfigs.worldAndProgression.inRunLevelProgression
        let atlasCfg = DomainConfigs.worldAndProgression.atlasPassives
        let diffCfg = DomainConfigs.worldAndProgression.timeDifficulty
        let frenzyCfg = DomainConfigs.economyPredation.frenzy
        let linPassive = DomainConfigs.worldAndProgression.lineagePassives[form.lineage.rawValue]
        let traits = DomainConfigs.sharkTraitsById[form.id] ?? DomainConfigs.defaultTraits()

        let upLv = max(1, min(upgCfg.maxUpgradeLevel, upgradeLevel))
        let extraUnlocked = Double(max(0, unlockedCount - 1))
        let cleanCrowns = Double(max(0, totalCrownCount))

        let collectionHpMult = 1.0 + extraUnlocked * atlasCfg.extraSharkHpBonusPerShark + cleanCrowns * atlasCfg.crownHpBonusPerCrown
        let collectionSpeedBonus = extraUnlocked * atlasCfg.extraSharkSpeedBonusPerShark
        let collectionScoreMult = 1.0 + cleanCrowns * atlasCfg.crownScoreBonusPerCrown
        let collectionRewardMult = 1.0 + extraUnlocked * atlasCfg.extraSharkRewardBonusPerShark + cleanCrowns * atlasCfg.crownRewardBonusPerCrown

        let upgradeHpMult = 1.0 + Double(upLv - 1) * upgCfg.hpMultPerUpgradeLevel
        let upgradeSpeedBonus = Double(upLv - 1) * upgCfg.speedPerUpgradeLevel
        let upgradeDrainRed = Double(upLv - 1) * upgCfg.hpDrainReductionPerUpgradeLevel
        let upgradeBoostRed = Double(upLv - 1) * upgCfg.boostCostReductionPerUpgradeLevel

        var upgradeBiteBonus = 0
        var hpBreakthroughBonusPct = 0.0
        for node in upgCfg.biteTierNodes where upLv >= node.minUpgradeLevel {
            upgradeBiteBonus = max(upgradeBiteBonus, node.bonusTier)
            hpBreakthroughBonusPct = max(hpBreakthroughBonusPct, node.hpBreakthroughBonusPct)
        }

        var inRunBiteBonus = 0
        for node in lvlCfg.biteTierNodes where inRunLevel >= node.minLevel {
            inRunBiteBonus = max(inRunBiteBonus, node.bonusTier)
        }

        let genMaxBiteTier = min(upgCfg.maxBiteTier, form.baseBiteTier + upgCfg.maxBiteTierBonusOverBase)
        let rawBiteTier = min(genMaxBiteTier, form.baseBiteTier + upgradeBiteBonus + inRunBiteBonus)
        let normalBiteTier = min(upgCfg.maxBiteTier, rawBiteTier)
        let biteTier = frenzyActive ? upgCfg.maxBiteTier : normalBiteTier

        let scale = min(
            1.28,
            1.0 + Double(inRunLevel - 1) * lvlCfg.scalePerLevel + Double(form.row) * 0.025 + Double(upLv - 1) * 0.006
        )
        let realBodyLengthM = form.realBodyLengthM * (1.0 + Double(inRunLevel - 1) * 0.025)
        let relativePreyScale = max(0.015, min(1.0, 0.8 / realBodyLengthM))
        let cameraZoom = computeTrueCameraZoom(realBodyLengthM: realBodyLengthM)
        let worldScale = ((scale / cameraZoom) * 1000.0).rounded() / 1000.0

        let hpDrainReduction = min(0.58, form.hpDrainReduction + upgradeDrainRed)
        let boostCostReduction = min(0.68, form.boostCostReduction + upgradeBoostRed)

        let totalSpeedBonus = form.speedBonus + upgradeSpeedBonus + collectionSpeedBonus + Double(inRunLevel - 1) * lvlCfg.speedPerLevel
        let lengthGrowthFactor = pow(realBodyLengthM / 0.8, 0.08)
        let baseSpeed = worldCfg.baseSharkSpeed * lengthGrowthFactor * (1.0 + totalSpeedBonus)
        let moveSpeed = frenzyActive ? baseSpeed * 1.35 : baseSpeed
        let boostSpeed = moveSpeed * worldCfg.boostSpeedMultiplier

        let metabolicBaseDrain = (worldCfg.baseHpDrainPerSec + Double(inRunLevel - 1) * lvlCfg.hpDrainGrowthPerLevel)
            * (1.0 + max(0.0, globalDifficultyMultiplier - 1.0) * diffCfg.hpDrainScalingFactor)
        let hpDrainPerSec = frenzyActive ? 0.0 : metabolicBaseDrain * (1.0 - hpDrainReduction)
        let boostDrainPerSec = frenzyActive ? 0.0 : worldCfg.baseBoostDrainPerSec * (1.0 - boostCostReduction)

        let magnetRadius = (worldCfg.baseMagnetRadius + form.magnetBonus + Double(upLv - 1) * upgCfg.magnetPerUpgradeLevel + Double(inRunLevel - 1) * lvlCfg.magnetPerLevel)
            * (frenzyActive ? frenzyCfg.magnetMultiplier : 1.0)
        let maxHp = ((form.baseHp + Double(inRunLevel - 1) * lvlCfg.hpPerLevelFlat) * upgradeHpMult * collectionHpMult * (1.0 + hpBreakthroughBonusPct)).rounded()
        let maxEnergy = (form.baseEnergy + Double(upLv - 1) * upgCfg.energyFlatPerUpgradeLevel + Double(inRunLevel - 1) * lvlCfg.energyPerLevelFlat).rounded()

        let frenzyDurationBonus = (linPassive?.frenzyDurationBonus ?? 0.0) + traits.frenzyDurationBonus
        let jawSuctionMultiplier = max(linPassive?.jawSuctionMult ?? 1.0, traits.jawSuctionMult)
        let baseRewardMult = 1.0 + extraUnlocked * atlasCfg.extraSharkRewardBonusPerShark + cleanCrowns * atlasCfg.crownRewardBonusPerCrown + Double(form.row) * upgCfg.rowYieldCoinBaseStep
        let coinYieldMultiplier = min(2.4, ((baseRewardMult * traits.coinYieldTraitMult) * 100.0).rounded() / 100.0)
        let geneYieldMultiplier = min(2.4, ((baseRewardMult * (linPassive?.geneYieldMult ?? 1.0) * traits.geneYieldTraitMult) * 100.0).rounded() / 100.0)
        let scoreMultiplier = form.scoreMult * collectionScoreMult

        let cruiseSpeedMps = form.cruiseSpeedMps * (1.0 + totalSpeedBonus)
        let boostSpeedMps = cruiseSpeedMps * (frenzyActive ? 2.6 : 2.2)
        let viewportScale = (120.0 * scale) / realBodyLengthM
        let minSpawnablePreyLengthM = realBodyLengthM * worldCfg.minSpawnablePreyLengthRatio

        return ComputedSharkStats(
            level: inRunLevel,
            scale: scale,
            worldScale: worldScale,
            relativePreyScale: relativePreyScale,
            cameraZoom: cameraZoom,
            maxHp: maxHp,
            maxEnergy: maxEnergy,
            moveSpeed: moveSpeed,
            boostSpeed: boostSpeed,
            biteTier: biteTier,
            normalBiteTier: normalBiteTier,
            hpDrainPerSec: hpDrainPerSec,
            boostDrainPerSec: boostDrainPerSec,
            magnetRadius: magnetRadius,
            devourHealMultiplier: form.devourHealMult,
            frenzyDurationBonus: frenzyDurationBonus,
            jawSuctionMultiplier: jawSuctionMultiplier,
            scoreMultiplier: scoreMultiplier,
            coinYieldMultiplier: coinYieldMultiplier,
            geneYieldMultiplier: geneYieldMultiplier,
            bossRewardMultiplier: traits.bossRewardMult,
            specialPreyScoreMultiplier: traits.specialPreyScoreMult,
            damageTakenMultiplier: traits.damageTakenMult,
            mineDamageTakenMultiplier: traits.mineDamageTakenMult,
            knockbackMultiplier: traits.knockbackMult,
            boostRegenMultiplier: traits.boostRegenMult,
            killEnergyBonus: traits.killEnergyBonus,
            maxComboBonus: traits.maxComboBonus,
            goldenMutantReduction: traits.goldenMutantReduction,
            canEatMines: traits.canEatMines,
            realBodyLengthM: realBodyLengthM,
            cruiseSpeedMps: cruiseSpeedMps,
            boostSpeedMps: boostSpeedMps,
            viewportScale: viewportScale,
            minSpawnablePreyLengthM: minSpawnablePreyLengthM,
            parallaxScales: getParallaxLayerGrowthScalesFromZoom(cameraZoom: cameraZoom)
        )
    }

    /// 100% 真实尺寸物理比例：在统一世界坐标系中以 `sharkStats.worldScale` 为基准严格保持 (preyLengthM / sharkLengthM) 线性比例
    public static func getPreyRelativeVisualScale(
        prey: PreyTierConfig,
        sharkStats: ComputedSharkStats,
        mutationVariant: PreyMutationVariant = .NONE,
        isNemesis: Bool = false
    ) -> Double {
        let sharkParityScale = (sharkEquivalentRadius * sharkStats.worldScale) / max(1.0, prey.radius)
        let sharkLengthM = max(0.6, sharkStats.realBodyLengthM)
        let preyLengthM = max(0.05, (prey.bodyLengthCm > 0 ? prey.bodyLengthCm : prey.radius * 2.5) / 100.0)
        let realRatio = preyLengthM / sharkLengthM

        let behemothScale = DomainConfigs.economyPredation.mutations.abyssBehemoth.visualScaleMult
        let nemesisScale = DomainConfigs.economyPredation.nemesisPursuit.nemesisVisualScaleMult
        let behemothMult = isNemesis
            ? nemesisScale
            : (mutationVariant == .ABYSS_BEHEMOTH ? behemothScale : 1.0)
        let bossMult = prey.isBoss ? 1.2 : 1.0
        let targetRatio = realRatio * behemothMult * bossMult

        return sharkParityScale * targetRatio * defaultPreySizeMultiplier
    }

    /// Checks whether any non-hazard prey species meeting `minPreyLengthCm` inhabits `worldY` (for P1-2 shallow-depletion guidance)
    public static func hasViablePreyAtDepth(worldY: Double, minPreyLengthCm: Double) -> Bool {
        let isShallow = worldY <= 520.0
        for p in GameConfigGenerated.preyTiers {
            if p.isHazard { continue }
            if isShallow && (p.isBoss || p.behavior == .EEL_CHARGER || p.behavior == .SUB_PATROL) { continue }
            guard worldY >= p.minDepth && worldY <= p.maxDepth else { continue }
            let lenCm = p.bodyLengthCm > 0 ? p.bodyLengthCm : p.radius * 2.5
            if lenCm >= minPreyLengthCm {
                return true
            }
        }
        return false
    }

    /// Returns the shallowest worldY depth where prey >= `minPreyLengthCm` inhabit (nil if no species qualifies)
    public static func getMinViableWorldYForShark(minPreyLengthCm: Double) -> Double? {
        var best: Double? = nil
        for p in GameConfigGenerated.preyTiers {
            if p.isHazard { continue }
            let lenCm = p.bodyLengthCm > 0 ? p.bodyLengthCm : p.radius * 2.5
            if lenCm >= minPreyLengthCm {
                if let cur = best {
                    best = min(cur, p.minDepth)
                } else {
                    best = p.minDepth
                }
            }
        }
        return best
    }

    public static func getEffectivePreyTier(
        prey: PreyTierConfig,
        mutationVariant: PreyMutationVariant = .NONE,
        isNemesis: Bool = false,
        nemesisTierOverride: Int? = nil
    ) -> Int {
        if isNemesis {
            if let overrideTier = nemesisTierOverride, overrideTier > 0 {
                return min(54, max(1, overrideTier))
            }
            return min(54, prey.tier + DomainConfigs.economyPredation.nemesisPursuit.nemesisTierOffset)
        }
        if mutationVariant == .ABYSS_BEHEMOTH {
            return min(50, prey.tier + DomainConfigs.economyPredation.mutations.abyssBehemoth.effectiveTierOffset)
        }
        return prey.tier
    }

    public static func getEffectiveSharkBiteTierAgainstPrey(
        sharkStats: ComputedSharkStats,
        frenzyActive: Bool,
        isNemesis: Bool = false
    ) -> Int {
        let baseNormal = sharkStats.normalBiteTier
        if !frenzyActive {
            return sharkStats.biteTier
        }
        if isNemesis {
            return min(54, baseNormal + DomainConfigs.economyPredation.nemesisPursuit.frenzyBiteTierBonus)
        }
        return max(48, sharkStats.biteTier)
    }

    public static func isLethalNemesisEncounter(
        sharkStats: ComputedSharkStats,
        prey: PreyTierConfig,
        frenzyActive: Bool,
        mutationVariant: PreyMutationVariant = .NONE,
        isNemesis: Bool = false,
        nemesisTierOverride: Int? = nil
    ) -> Bool {
        guard isNemesis else { return false }
        let effectivePreyTier = getEffectivePreyTier(
            prey: prey,
            mutationVariant: mutationVariant,
            isNemesis: true,
            nemesisTierOverride: nemesisTierOverride
        )
        let effectiveSharkBiteTier = getEffectiveSharkBiteTierAgainstPrey(
            sharkStats: sharkStats,
            frenzyActive: frenzyActive,
            isNemesis: true
        )
        return (effectivePreyTier - effectiveSharkBiteTier) >= DomainConfigs.economyPredation.nemesisPursuit.lethalTierDelta
    }

    public static func getRequiredArmorHits(
        prey: PreyTierConfig,
        mutationVariant: PreyMutationVariant = .NONE
    ) -> Int {
        let cfg = DomainConfigs.economyPredation.armorCrush
        if prey.isBoss || mutationVariant == .ABYSS_BEHEMOTH {
            return cfg.bossOrBehemothHitsRequired
        }
        return cfg.normalHitsRequired
    }

    /// Collision encounter resolution (DEVOUR vs ARMOR_CRUSH vs NEED_BOOST vs DAMAGE vs LETHAL_NEMESIS)
    public static func resolvePreyEncounter(
        prey: PreyTierConfig,
        sharkStats: ComputedSharkStats,
        isBoosting: Bool,
        frenzyActive: Bool,
        mutationVariant: PreyMutationVariant = .NONE,
        isNemesis: Bool = false,
        nemesisTierOverride: Int? = nil
    ) -> EncounterOutcome {
        if frenzyActive && !isNemesis { return .DEVOUR }
        if prey.isHazard {
            return (sharkStats.canEatMines || frenzyActive) ? .DEVOUR : .DAMAGE
        }
        let crushCfg = DomainConfigs.economyPredation.armorCrush
        let effectiveTier = getEffectivePreyTier(
            prey: prey,
            mutationVariant: mutationVariant,
            isNemesis: isNemesis,
            nemesisTierOverride: nemesisTierOverride
        )
        let effectiveSharkBiteTier = getEffectiveSharkBiteTierAgainstPrey(
            sharkStats: sharkStats,
            frenzyActive: frenzyActive,
            isNemesis: isNemesis
        )
        let tierDiff = effectiveTier - effectiveSharkBiteTier
        if tierDiff <= 0 {
            return .DEVOUR
        }
        if isNemesis && tierDiff >= DomainConfigs.economyPredation.nemesisPursuit.lethalTierDelta {
            return .LETHAL_NEMESIS
        }
        if tierDiff >= crushCfg.armorBandMinDelta && tierDiff <= crushCfg.armorBandMaxDelta {
            return isBoosting ? .ARMOR_CRUSH : .NEED_BOOST
        }
        return .DAMAGE
    }

    /// Config-driven predation economy & pity-counter settlement matching Web `rules.ts` 1:1.
    public static func computePredationSettlement(
        prey: PreyTierConfig,
        sharkStats: ComputedSharkStats,
        encounter: EncounterOutcome,
        frenzyActive: Bool,
        isBoosting: Bool,
        mutationVariant: PreyMutationVariant,
        globalDifficultyMultiplier: Double,
        comboScoreMultiplier: Double,
        genePityMissStreak: inout Int,
        isNemesis: Bool = false,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PredationSettlementMetrics {
        let frenzyCfg = DomainConfigs.economyPredation.frenzy
        let crushCfg = DomainConfigs.economyPredation.armorCrush
        let mutCfg = DomainConfigs.economyPredation.mutations
        let xpCfg = DomainConfigs.economyPredation.xpMultipliers
        let geneDropCfg = DomainConfigs.economyPredation.predationGeneDrop
        let combatCfg = DomainConfigs.economyPredation.combat
        let nemCfg = DomainConfigs.economyPredation.nemesisPursuit

        if encounter == .LETHAL_NEMESIS {
            let instantKillDamage = max(999999.0, (sharkStats.maxHp * 2.0).rounded())
            return PredationSettlementMetrics(
                hpDelta: -instantKillDamage,
                xpGain: 0,
                scoreGain: 0,
                coinGain: 0,
                geneGain: 0,
                failDamage: instantKillDamage,
                knockbackForce: (combatCfg.predatorKnockbackForce * 1.45 * sharkStats.knockbackMultiplier).rounded(),
                floatTextKey: "float_nemesis_instant_kill",
                isCrit: false,
                isLethalNemesisKill: true
            )
        }

        let isArmorCrush = encounter == .ARMOR_CRUSH && !frenzyActive
        if encounter == .DEVOUR || encounter == .ARMOR_CRUSH {
            let isCrit = frenzyActive || isBoosting || isArmorCrush || isNemesis || prey.tier >= 10 || mutationVariant != .NONE
            let frenzyCoinMult = frenzyActive ? frenzyCfg.coinMultiplier : 1.0
            let frenzyGeneMult = frenzyActive ? frenzyCfg.geneMultiplier : 1.0
            let frenzyScoreMult = frenzyActive ? frenzyCfg.scoreMultiplier : 1.0

            let crushCoinMult = isArmorCrush ? crushCfg.coinMult : 1.0
            let crushGeneMult = isArmorCrush ? crushCfg.geneMult : 1.0
            let crushScoreMult = isArmorCrush ? crushCfg.scoreMult : 1.0

            let mutCoinMult: Double = isNemesis
                ? nemCfg.counterKillCoinMult
                : (mutationVariant == .GOLDEN_SWARM
                    ? mutCfg.golden.coinMult
                    : (mutationVariant == .ABYSS_BEHEMOTH ? mutCfg.abyssBehemoth.coinMult : 1.0))
            let mutGeneMult: Double = isNemesis
                ? nemCfg.counterKillGeneMult
                : (mutationVariant == .ABYSS_BEHEMOTH
                    ? mutCfg.abyssBehemoth.geneMult
                    : (mutationVariant == .GOLDEN_SWARM ? mutCfg.golden.geneMult : 1.0))
            let mutScoreMult: Double = isNemesis
                ? nemCfg.counterKillScoreMult
                : (mutationVariant == .GOLDEN_SWARM
                    ? mutCfg.golden.scoreMult
                    : (mutationVariant == .ABYSS_BEHEMOTH ? mutCfg.abyssBehemoth.scoreMult : 1.0))

            let xpMult: Double
            if frenzyActive {
                xpMult = xpCfg.frenzy
            } else if isNemesis {
                xpMult = xpCfg.behemoth * 1.5
            } else if mutationVariant == .GOLDEN_SWARM {
                xpMult = xpCfg.golden
            } else if isArmorCrush {
                xpMult = xpCfg.armorCrush
            } else if mutationVariant == .ABYSS_BEHEMOTH {
                xpMult = xpCfg.behemoth
            } else {
                xpMult = xpCfg.normal
            }

            let xpGain = prey.xpValue > 0 ? max(1, Int((Double(prey.xpValue) * xpMult).rounded())) : 0
            let bossBonus = prey.isBoss ? sharkStats.bossRewardMultiplier : 1.0
            let goldenSpecialBonus = mutationVariant == .GOLDEN_SWARM ? sharkStats.specialPreyScoreMultiplier : 1.0

            let rawScore = Double(prey.scoreValue) * frenzyScoreMult * crushScoreMult * mutScoreMult
                * sharkStats.scoreMultiplier * bossBonus * goldenSpecialBonus * comboScoreMultiplier
            let scoreGain = max(0, Int(rawScore.rounded()))

            let applySharkYields = !isArmorCrush || crushCfg.applySharkYieldMultipliers
            let coinYield = applySharkYields ? sharkStats.coinYieldMultiplier : 1.0
            let geneYield = applySharkYields ? sharkStats.geneYieldMultiplier : 1.0

            let rawCoins = Double(prey.coinValue) * frenzyCoinMult * crushCoinMult * mutCoinMult * bossBonus
            let coinGain = rawCoins > 0 ? max(1, Int((rawCoins * coinYield).rounded())) : 0

            var geneGain = 0
            let specialGeneMult = frenzyGeneMult * crushGeneMult * mutGeneMult * bossBonus
            let rawGeneBase = Double(prey.geneValue) * specialGeneMult
            if rawGeneBase > 0 && prey.geneValue > 0 {
                let isSpecial = isNemesis || prey.isBoss || isArmorCrush || mutationVariant == .GOLDEN_SWARM || mutationVariant == .ABYSS_BEHEMOTH
                if isSpecial && geneDropCfg.specialGuaranteed {
                    genePityMissStreak = 0
                    let dampedBaseGene = Double(max(1, prey.geneValue)).squareRoot()
                    geneGain = max(geneDropCfg.minGenesWhenGuaranteed, Int((dampedBaseGene * specialGeneMult * geneYield).rounded()))
                } else {
                    let isLowTier = prey.tier <= geneDropCfg.lowTierMaxTier
                    let chance = isLowTier ? geneDropCfg.lowTierChance : geneDropCfg.highTierChance
                    let pityLimit = isLowTier ? geneDropCfg.lowTierPityMissLimit : geneDropCfg.highTierPityMissLimit
                    if genePityMissStreak >= pityLimit || rng() < chance {
                        genePityMissStreak = 0
                        let ordinaryCap = isLowTier ? 1 : 2
                        geneGain = min(ordinaryCap, max(geneDropCfg.minGenesWhenGuaranteed, Int(geneYield.rounded())))
                    } else {
                        genePityMissStreak += 1
                    }
                }
            }

            let floatTextKey: String
            if isNemesis { floatTextKey = "float_nemesis_counter_kill" }
            else if prey.isBoss { floatTextKey = "float_boss_kill" }
            else if prey.isHazard { floatTextKey = "float_mine_crunch" }
            else if isArmorCrush { floatTextKey = "float_armor_crush" }
            else if frenzyActive || mutationVariant == .GOLDEN_SWARM { floatTextKey = "float_gold_rush" }
            else if isCrit { floatTextKey = "float_crit" }
            else { floatTextKey = "float_devour" }

            return PredationSettlementMetrics(
                hpDelta: (prey.hpRestore * sharkStats.devourHealMultiplier).rounded(),
                xpGain: xpGain,
                scoreGain: scoreGain,
                coinGain: coinGain,
                geneGain: geneGain,
                failDamage: 0,
                knockbackForce: 0,
                floatTextKey: floatTextKey,
                isCrit: isCrit,
                isLethalNemesisKill: false
            )
        }

        let crushBand = encounter == .NEED_BOOST
        let behemothFailMult = (isNemesis || mutationVariant == .ABYSS_BEHEMOTH) ? mutCfg.abyssBehemoth.failDamageMult : 1.0
        let maxHpPenalty: Double = prey.isHazard
            ? (sharkStats.maxHp * 0.14).rounded()
            : ((isNemesis || prey.tier >= 30 || mutationVariant == .ABYSS_BEHEMOTH) ? (sharkStats.maxHp * 0.08).rounded() : 0.0)
        let needBoostDamping = crushBand ? combatCfg.armorFailDamageFactor : 1.0
        let mineExtraMult = prey.isHazard ? 1.4 : 1.0
        let rawFail = (prey.damageOnFail * needBoostDamping * mineExtraMult * behemothFailMult * max(1.0, globalDifficultyMultiplier)).rounded() + maxHpPenalty
        let armorMit = sharkStats.damageTakenMultiplier * (prey.isHazard ? sharkStats.mineDamageTakenMultiplier : 1.0)
        let scaledFail = max(1.0, (rawFail * armorMit).rounded())
        let knockback = ((prey.isHazard ? combatCfg.mineKnockbackForce : (crushBand ? 260.0 : combatCfg.predatorKnockbackForce)) * sharkStats.knockbackMultiplier).rounded()

        return PredationSettlementMetrics(
            hpDelta: -scaledFail,
            xpGain: 0,
            scoreGain: 0,
            coinGain: 0,
            geneGain: 0,
            failDamage: scaledFail,
            knockbackForce: knockback,
            floatTextKey: prey.isHazard ? "float_mine_hit" : (crushBand ? "float_need_boost" : "float_too_big"),
            isCrit: false,
            isLethalNemesisKill: false
        )
    }

    // MARK: - Apex Nemesis Threat Heat & Layer Target Tier (1:1 Parity with Web src/game/rules.ts)

    public static func getOceanDepthLayerIndex(worldY: Double) -> Int {
        let sanctuaryY = DomainConfigs.economyPredation.nemesisPursuit.shallowSanctuaryMaxY
        if worldY <= sanctuaryY { return 0 }
        if worldY <= 2000.0 { return 1 }
        if worldY <= 6000.0 { return 2 }
        if worldY <= 10000.0 { return 3 }
        if worldY <= 16000.0 { return 4 }
        return 5
    }

    public static func computeTargetDepthBaseTier(worldY: Double) -> Double {
        let depth = max(25.0, worldY)
        let sanctuaryY = DomainConfigs.economyPredation.nemesisPursuit.shallowSanctuaryMaxY
        if depth <= sanctuaryY {
            return 1.0 + ((depth - 25.0) / max(1.0, sanctuaryY - 25.0)) * 8.5
        } else if depth <= 2000.0 {
            return 9.5 + ((depth - sanctuaryY) / max(1.0, 2000.0 - sanctuaryY)) * 6.5
        } else if depth <= 6000.0 {
            return 16.0 + ((depth - 2000.0) / 4000.0) * 10.0
        } else if depth <= 10000.0 {
            return 26.0 + ((depth - 6000.0) / 4000.0) * 10.0
        } else if depth <= 16000.0 {
            return 36.0 + ((depth - 10000.0) / 6000.0) * 7.0
        }
        return 43.0 + min(1.0, (depth - 16000.0) / 4000.0) * 5.0
    }

    public static func computeNemesisTargetTierForDepth(worldY: Double) -> Int {
        let cfg = DomainConfigs.economyPredation.nemesisPursuit
        let layerIdx = getOceanDepthLayerIndex(worldY: worldY)
        if layerIdx <= 0 { return 0 }
        let baseTier = computeTargetDepthBaseTier(worldY: worldY)
        let rawNemesisTier = Int((baseTier + Double(cfg.nemesisTierOffset)).rounded())
        let layerCap = layerIdx < cfg.layerMaxNemesisTier.count ? cfg.layerMaxNemesisTier[layerIdx] : 54
        return max(10, min(layerCap, rawNemesisTier))
    }

    public static func computeNemesisThreatHeatStep(_ input: NemesisThreatStepInput) -> NemesisThreatStepOutput {
        let cfg = DomainConfigs.economyPredation.nemesisPursuit
        let safeDt = max(0.0, input.dt)
        let nextCooldown = max(0.0, input.cooldownTimer - safeDt)
        let layerIdx = getOceanDepthLayerIndex(worldY: input.worldY)
        let targetNemesisTier = computeNemesisTargetTierForDepth(worldY: input.worldY)

        if !cfg.enabled {
            return NemesisThreatStepOutput(
                threatHeat: 0,
                sameLayerDwellSec: 0,
                currentLayerIndex: layerIdx,
                cooldownTimer: nextCooldown,
                shouldSpawnNemesis: false,
                targetNemesisTier: targetNemesisTier
            )
        }

        if layerIdx == 0 {
            let decayed = max(0.0, input.prevThreatHeat - cfg.heatGain.shallowDecayPerSec * safeDt)
            return NemesisThreatStepOutput(
                threatHeat: decayed,
                sameLayerDwellSec: 0,
                currentLayerIndex: 0,
                cooldownTimer: nextCooldown,
                shouldSpawnNemesis: false,
                targetNemesisTier: 0
            )
        }

        var threatHeat = input.prevThreatHeat
        var sameLayerDwellSec = input.prevSameLayerDwellSec
        if input.prevLayerIndex != layerIdx {
            sameLayerDwellSec = safeDt
        } else {
            sameLayerDwellSec += safeDt
        }

        if input.hasActiveNemesis || nextCooldown > 0 {
            return NemesisThreatStepOutput(
                threatHeat: min(cfg.triggerThreshold - 1.0, threatHeat),
                sameLayerDwellSec: sameLayerDwellSec,
                currentLayerIndex: layerIdx,
                cooldownTimer: nextCooldown,
                shouldSpawnNemesis: false,
                targetNemesisTier: targetNemesisTier
            )
        }

        let heatBuff = computeHuntingHeatBuff(comboCount: input.comboCount)
        let comboRate = cfg.heatGain.basePerSec + Double(heatBuff.heatLevel) * cfg.heatGain.perHeatLevelPerSec
        let dwellOverflow = max(0.0, sameLayerDwellSec - cfg.heatGain.sameLayerDwellGraceSec)
        let dwellRate = dwellOverflow > 0.0
            ? cfg.heatGain.sameLayerDwellBonusPerSec * min(2.4, 1.0 + dwellOverflow / 14.0)
            : 0.0
        let depthBaseTier = computeTargetDepthBaseTier(worldY: input.worldY)
        let overDepthMult = (depthBaseTier - Double(input.sharkBiteTier)) >= Double(cfg.heatGain.overDepthTierDeltaThreshold)
            ? cfg.heatGain.overDepthRateMultiplier
            : 1.0

        let heatDelta = (comboRate + dwellRate) * overDepthMult * safeDt
        let nextHeat = min(cfg.triggerThreshold, threatHeat + heatDelta)

        if nextHeat >= cfg.triggerThreshold {
            return NemesisThreatStepOutput(
                threatHeat: 0,
                sameLayerDwellSec: 0,
                currentLayerIndex: layerIdx,
                cooldownTimer: cfg.baseCooldownSec,
                shouldSpawnNemesis: true,
                targetNemesisTier: targetNemesisTier
            )
        }

        return NemesisThreatStepOutput(
            threatHeat: nextHeat,
            sameLayerDwellSec: sameLayerDwellSec,
            currentLayerIndex: layerIdx,
            cooldownTimer: nextCooldown,
            shouldSpawnNemesis: false,
            targetNemesisTier: targetNemesisTier
        )
    }

    /// Continuous bathymetric water color interpolation across 0m ~ 20,000m (1:1 parity with Web parallaxBackground.ts)
    public static func sampleBathymetricWaterRGB(depthMeters: Double) -> SIMD3<Double> {
        let stops: [(depth: Double, r: Double, g: Double, b: Double)] = [
            (-220, 56, 189, 248),
            (-10, 125, 211, 252),
            (0, 14, 184, 218),
            (140, 6, 148, 194),
            (340, 3, 105, 161),
            (520, 18, 68, 138),
            (780, 17, 38, 92),
            (1150, 10, 18, 48),
            (1800, 9, 8, 28),
            (3200, 14, 7, 24),
            (6500, 18, 6, 18),
            (12000, 22, 5, 12),
            (20000, 10, 2, 8)
        ]
        if depthMeters <= stops[0].depth {
            return SIMD3(stops[0].r / 255.0, stops[0].g / 255.0, stops[0].b / 255.0)
        }
        let last = stops[stops.count - 1]
        if depthMeters >= last.depth {
            return SIMD3(last.r / 255.0, last.g / 255.0, last.b / 255.0)
        }
        for i in 0..<(stops.count - 1) {
            let a = stops[i]
            let b = stops[i + 1]
            if depthMeters >= a.depth && depthMeters <= b.depth {
                let rawT = (depthMeters - a.depth) / max(1.0, b.depth - a.depth)
                let t = rawT * rawT * (3.0 - 2.0 * rawT)
                return SIMD3(
                    (a.r + (b.r - a.r) * t) / 255.0,
                    (a.g + (b.g - a.g) * t) / 255.0,
                    (a.b + (b.b - a.b) * t) / 255.0
                )
            }
        }
        return SIMD3(6.0 / 255.0, 148.0 / 255.0, 194.0 / 255.0)
    }

    // MARK: - P2-1 Phase C: Daily Missions & Milestone Achievements Engine

    public static func getLocalDateKey(now: Date = Date()) -> String {
        let comps = Calendar.current.dateComponents([.year, .month, .day], from: now)
        let y = comps.year ?? 2026
        let m = comps.month ?? 1
        let d = comps.day ?? 1
        return String(format: "%04d-%02d-%02d", y, m, d)
    }

    private static let cachedValidDailyTemplateIds: Set<String> = {
        Set(DomainConfigs.retentionMissionsAchievements.dailyMissions.templates.map { $0.id })
    }()

    public static func getMaxUnlockedGenerationAndLength(save: SharkMetaSaveData) -> (generationIndex: Int, maxRow: Int, maxBodyLengthM: Double) {
        var maxRow = 0
        var maxBodyLengthM = 0.8
        let unlockedSet = Set(save.unlockedSharkIds)
        for form in GameConfigGenerated.sharkForms where unlockedSet.contains(form.id) {
            if form.row > maxRow { maxRow = form.row }
            if form.realBodyLengthM > maxBodyLengthM { maxBodyLengthM = form.realBodyLengthM }
        }
        let generationIndex = max(1, min(6, maxRow + 1))
        return (generationIndex, maxRow, maxBodyLengthM)
    }

    public static func getGenerationDailyRewardConfig(generationIndex: Int) -> DailyGenerationRewardConfig {
        let table = DomainConfigs.retentionMissionsAchievements.dailyMissions.generationRewards
        let idx = max(0, min(table.count - 1, generationIndex - 1))
        return table[idx]
    }

    public static func generateDailyMissions(forDate dateKey: String, save: SharkMetaSaveData) -> DailyMissionSaveState {
        let (generationIndex, _, maxBodyLengthM) = getMaxUnlockedGenerationAndLength(save: save)
        let genReward = getGenerationDailyRewardConfig(generationIndex: generationIndex)
        let genArrayIdx = max(0, min(5, generationIndex - 1))

        let slotRewardSpecs: [(diamonds: Int, coins: Int, genes: Int)] = [
            (genReward.slot1Diamonds, 0, 0),
            (genReward.slot2Diamonds, 0, 0),
            (genReward.slot3Diamonds, 0, 0)
        ]

        let allTemplates = DomainConfigs.retentionMissionsAchievements.dailyMissions.templates
        var usedTemplateIds = Set<String>()
        var slots: [DailyMissionSlotState] = []

        for slotIdx in 0..<3 {
            let poolNumber = slotIdx + 1
            var eligible = allTemplates.filter {
                $0.slotPool == poolNumber &&
                !usedTemplateIds.contains($0.id) &&
                generationIndex >= $0.minRequiredGen &&
                maxBodyLengthM >= $0.minRequiredBodyLengthM
            }
            if eligible.isEmpty {
                eligible = allTemplates.filter {
                    !usedTemplateIds.contains($0.id) &&
                    generationIndex >= $0.minRequiredGen &&
                    maxBodyLengthM >= $0.minRequiredBodyLengthM
                }
            }
            let chosen = eligible.randomElement() ?? allTemplates[0]
            usedTemplateIds.insert(chosen.id)
            let target = chosen.targetsByGen.indices.contains(genArrayIdx)
                ? chosen.targetsByGen[genArrayIdx]
                : (chosen.targetsByGen.first ?? 10)

            slots.append(
                DailyMissionSlotState(
                    slotIndex: slotIdx,
                    templateId: chosen.id,
                    target: max(1, target),
                    progress: 0,
                    rewardDiamonds: slotRewardSpecs[slotIdx].diamonds,
                    rewardCoins: slotRewardSpecs[slotIdx].coins,
                    rewardGenes: slotRewardSpecs[slotIdx].genes,
                    claimed: false
                )
            )
        }

        return DailyMissionSaveState(
            dateKey: dateKey,
            generationIndex: generationIndex,
            slots: slots,
            bonusChestDiamonds: genReward.bonusChestDiamonds,
            bonusChestCoins: 0,
            bonusChestGenes: 0,
            bonusChestClaimed: false,
            freeRefreshCountUsed: 0,
            adRefreshCountUsed: 0,
            currentRunDepthM: 0,
            currentRunLevel: 0,
            currentRunMaxCombo: 0
        )
    }

    public static func ensureRetentionStateInitialized(save: SharkMetaSaveData, dateKey: String? = nil) -> SharkMetaSaveData {
        let todayKey = dateKey ?? getLocalDateKey()
        var next = save
        if next.lifetimeStats == nil {
            next.lifetimeStats = .empty()
        }
        if next.achievements == nil {
            next.achievements = AchievementSaveState(claimedTierByAchievementId: [:])
        }
        let validIds = cachedValidDailyTemplateIds
        let hasInvalidTemplate = next.dailyMissions?.slots.contains(where: { !validIds.contains($0.templateId) }) ?? true
        if next.dailyMissions == nil || next.dailyMissions?.dateKey != todayKey || (next.dailyMissions?.slots.count ?? 0) != 3 || hasInvalidTemplate {
            next.dailyMissions = generateDailyMissions(forDate: todayKey, save: next)
        } else if var dm = next.dailyMissions {
            // Auto-migrate existing daily missions created under schemaVersion 1 (missing diamond rewards)
            let genReward = getGenerationDailyRewardConfig(generationIndex: dm.generationIndex)
            let slotDiamonds = [genReward.slot1Diamonds, genReward.slot2Diamonds, genReward.slot3Diamonds]
            var needsMigration = dm.bonusChestDiamonds <= 0
            for i in dm.slots.indices {
                if dm.slots[i].rewardDiamonds <= 0 {
                    needsMigration = true
                    dm.slots[i].rewardDiamonds = slotDiamonds.indices.contains(i) ? slotDiamonds[i] : slotDiamonds[0]
                    dm.slots[i].rewardCoins = 0
                    dm.slots[i].rewardGenes = 0
                }
            }
            if needsMigration {
                dm.bonusChestDiamonds = genReward.bonusChestDiamonds
                dm.bonusChestCoins = 0
                dm.bonusChestGenes = 0
                next.dailyMissions = dm
            }
        }
        return next
    }

    public static func getAchievementMetricValue(save: SharkMetaSaveData, metric: String) -> Int {
        let stats = save.lifetimeStats ?? .empty()
        switch metric {
        case "UNLOCKED_SHARKS_COUNT":
            return max(1, save.unlockedSharkIds.count)
        case "TOTAL_UPGRADE_LEVELS":
            return save.unlockedSharkIds.reduce(0) { acc, id in
                acc + max(1, min(10, save.sharkUpgradeLevels[id] ?? 1))
            }
        case "TOTAL_MASTERY_CROWNS":
            return save.sharkMasteryTiers.values.reduce(0) { acc, v in
                acc + max(0, min(3, v))
            }
        case "LIFETIME_PREY_EATEN", "TOTAL_PREY_EATEN":
            return stats.totalPreyEaten
        case "LIFETIME_BOUNTIES_COMPLETED", "TOTAL_BOUNTIES_COMPLETED":
            return stats.totalBountiesCompleted
        case "LIFETIME_GOLDEN_EATEN", "TOTAL_GOLDEN_EATEN":
            return stats.totalGoldenEaten
        case "LIFETIME_ARMOR_CRUSHED", "TOTAL_ARMOR_CRUSHED":
            return stats.totalArmorCrushed
        case "LIFETIME_BEHEMOTHS_EATEN", "TOTAL_BEHEMOTHS_EATEN":
            return stats.totalBehemothsEaten
        case "LIFETIME_FRENZIES_TRIGGERED", "TOTAL_FRENZIES_TRIGGERED":
            return stats.totalFrenziesTriggered
        case "BEST_COMBO_REACHED", "MAX_COMBO_REACHED":
            return stats.maxComboReached
        case "BEST_DEPTH_REACHED_M", "BEST_DEPTH_M":
            return Int(save.maxDepthReached.rounded())
        case "LIFETIME_TERRACES_SHATTERED", "TOTAL_TERRACES_SHATTERED":
            return stats.totalTerracesShattered
        default:
            return 0
        }
    }

    public static func recordRunRetentionProgress(
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext,
        delta: RunRetentionDelta,
        dateKey: String? = nil
    ) -> SharkMetaSaveData {
        let eligibility = getPermanentProgressEligibility(runContext)
        if !eligibility.allowMissions && !eligibility.allowAchievements {
            return save
        }
        var synced = ensureRetentionStateInitialized(save: save, dateKey: dateKey)
        guard var stats = synced.lifetimeStats, var dm = synced.dailyMissions else {
            return synced
        }

        if delta.preyEatenDelta > 0 { stats.totalPreyEaten += delta.preyEatenDelta }
        if delta.bountiesCompletedDelta > 0 { stats.totalBountiesCompleted += delta.bountiesCompletedDelta }
        if delta.goldenEatenDelta > 0 { stats.totalGoldenEaten += delta.goldenEatenDelta }
        if delta.armorCrushedDelta > 0 { stats.totalArmorCrushed += delta.armorCrushedDelta }
        if delta.behemothsEatenDelta > 0 { stats.totalBehemothsEaten += delta.behemothsEatenDelta }
        if delta.frenziesTriggeredDelta > 0 { stats.totalFrenziesTriggered += delta.frenziesTriggeredDelta }
        if delta.terracesShatteredDelta > 0 { stats.totalTerracesShattered += delta.terracesShatteredDelta }
        if delta.currentRunMaxCombo > stats.maxComboReached {
            stats.maxComboReached = delta.currentRunMaxCombo
        }

        dm.currentRunDepthM = max(dm.currentRunDepthM, delta.currentRunDepthM)
        dm.currentRunLevel = max(dm.currentRunLevel, delta.currentRunLevel)
        dm.currentRunMaxCombo = max(dm.currentRunMaxCombo, delta.currentRunMaxCombo)

        let templates = DomainConfigs.retentionMissionsAchievements.dailyMissions.templates
        for i in dm.slots.indices {
            var slot = dm.slots[i]
            guard let tmpl = templates.first(where: { $0.id == slot.templateId }) else { continue }
            var nextProgress = slot.progress
            switch tmpl.metric {
            case "DEVOUR_COUNT": nextProgress += max(0, delta.preyEatenDelta)
            case "RUN_DEPTH_M": nextProgress = max(nextProgress, delta.currentRunDepthM)
            case "RUN_LEVEL": nextProgress = max(nextProgress, delta.currentRunLevel)
            case "BOUNTY_COMPLETED": nextProgress += max(0, delta.bountiesCompletedDelta)
            case "ARMOR_CRUSH_COUNT": nextProgress += max(0, delta.armorCrushedDelta)
            case "GOLDEN_EATEN_COUNT": nextProgress += max(0, delta.goldenEatenDelta)
            case "FRENZY_TRIGGERED_COUNT": nextProgress += max(0, delta.frenziesTriggeredDelta)
            case "RUN_MAX_COMBO": nextProgress = max(nextProgress, delta.currentRunMaxCombo)
            case "BEHEMOTH_EATEN_COUNT": nextProgress += max(0, delta.behemothsEatenDelta)
            case "TERRACE_SHATTER_COUNT": nextProgress += max(0, delta.terracesShatteredDelta)
            default: break
            }
            slot.progress = min(slot.target, nextProgress)
            dm.slots[i] = slot
        }

        synced.lifetimeStats = stats
        synced.dailyMissions = dm

        if eligibility.allowEncyclopediaDiscovery, let speciesDelta = delta.preySpeciesEatenDelta {
            for (preyId, countDelta) in speciesDelta where countDelta > 0 {
                synced.preyEatenCounts[preyId, default: 0] += countDelta
            }
        }
        return synced
    }

    public static func claimDailyMissionReward(save: SharkMetaSaveData, slotIndex: Int) -> (updatedSave: SharkMetaSaveData, claimed: Bool, diamonds: Int, coins: Int, genes: Int) {
        var synced = ensureRetentionStateInitialized(save: save)
        guard var dm = synced.dailyMissions,
              let idx = dm.slots.firstIndex(where: { $0.slotIndex == slotIndex }) else {
            return (synced, false, 0, 0, 0)
        }
        var slot = dm.slots[idx]
        guard !slot.claimed && slot.progress >= slot.target else {
            return (synced, false, 0, 0, 0)
        }
        slot.claimed = true
        dm.slots[idx] = slot
        synced.dailyMissions = dm
        var stats = synced.lifetimeStats ?? .empty()
        stats.totalBountiesCompleted += 1
        synced.lifetimeStats = stats
        synced.bankedDiamonds += slot.rewardDiamonds
        return (synced, true, slot.rewardDiamonds, 0, 0)
    }

    public static func claimDailyBonusChest(save: SharkMetaSaveData) -> (updatedSave: SharkMetaSaveData, claimed: Bool, diamonds: Int, coins: Int, genes: Int) {
        var synced = ensureRetentionStateInitialized(save: save)
        guard var dm = synced.dailyMissions,
              !dm.bonusChestClaimed,
              !dm.slots.isEmpty,
              dm.slots.allSatisfy({ $0.progress >= $0.target }) else {
            return (synced, false, 0, 0, 0)
        }
        dm.bonusChestClaimed = true
        synced.dailyMissions = dm
        synced.bankedDiamonds += dm.bonusChestDiamonds
        return (synced, true, dm.bonusChestDiamonds, 0, 0)
    }

    public static func refreshDailyMissionSlot(save: SharkMetaSaveData, slotIndex: Int, useRewardedAd: Bool) -> (updatedSave: SharkMetaSaveData, refreshed: Bool) {
        var synced = ensureRetentionStateInitialized(save: save)
        guard var dm = synced.dailyMissions,
              let idx = dm.slots.firstIndex(where: { $0.slotIndex == slotIndex }) else {
            return (synced, false)
        }
        let slot = dm.slots[idx]
        if slot.claimed || slot.progress >= slot.target {
            return (synced, false)
        }
        let cfg = DomainConfigs.retentionMissionsAchievements.dailyMissions
        if useRewardedAd {
            if dm.adRefreshCountUsed >= cfg.adRefreshesPerDay { return (synced, false) }
        } else {
            if dm.freeRefreshCountUsed >= cfg.freeRefreshesPerDay { return (synced, false) }
        }

        let (generationIndex, _, maxBodyLengthM) = getMaxUnlockedGenerationAndLength(save: synced)
        let genArrayIdx = max(0, min(5, generationIndex - 1))
        let activeIds = Set(dm.slots.map { $0.templateId })
        var candidates = cfg.templates.filter {
            !activeIds.contains($0.id) &&
            generationIndex >= $0.minRequiredGen &&
            maxBodyLengthM >= $0.minRequiredBodyLengthM
        }
        let poolPreferred = candidates.filter { $0.slotPool == slotIndex + 1 }
        if !poolPreferred.isEmpty { candidates = poolPreferred }
        guard let replacement = candidates.randomElement() else {
            return (synced, false)
        }
        let target = replacement.targetsByGen.indices.contains(genArrayIdx)
            ? replacement.targetsByGen[genArrayIdx]
            : (replacement.targetsByGen.first ?? 10)
        var initialProgress = 0
        if replacement.metric == "RUN_DEPTH_M" { initialProgress = min(target, dm.currentRunDepthM) }
        else if replacement.metric == "RUN_LEVEL" { initialProgress = min(target, dm.currentRunLevel) }
        else if replacement.metric == "RUN_MAX_COMBO" { initialProgress = min(target, dm.currentRunMaxCombo) }

        dm.slots[idx] = DailyMissionSlotState(
            slotIndex: slot.slotIndex,
            templateId: replacement.id,
            target: max(1, target),
            progress: initialProgress,
            rewardDiamonds: slot.rewardDiamonds,
            rewardCoins: 0,
            rewardGenes: 0,
            claimed: false
        )
        if useRewardedAd { dm.adRefreshCountUsed += 1 }
        else { dm.freeRefreshCountUsed += 1 }
        synced.dailyMissions = dm
        return (synced, true)
    }

    public static func claimAchievementReward(save: SharkMetaSaveData, achievementId: String) -> (updatedSave: SharkMetaSaveData, claimed: Bool, diamonds: Int, coins: Int, genes: Int) {
        var synced = ensureRetentionStateInitialized(save: save)
        guard var achState = synced.achievements,
              let achCfg = DomainConfigs.retentionMissionsAchievements.achievements.items.first(where: { $0.id == achievementId }) else {
            return (synced, false, 0, 0, 0)
        }
        let currentClaimedTier = achState.claimedTierByAchievementId[achievementId] ?? 0
        guard currentClaimedTier < achCfg.tiers.count else {
            return (synced, false, 0, 0, 0)
        }
        let nextTierSpec = achCfg.tiers[currentClaimedTier]
        let metricVal = getAchievementMetricValue(save: synced, metric: achCfg.metric)
        guard metricVal >= nextTierSpec.target else {
            return (synced, false, 0, 0, 0)
        }
        achState.claimedTierByAchievementId[achievementId] = nextTierSpec.tier
        synced.achievements = achState
        synced.bankedDiamonds += nextTierSpec.rewardDiamonds
        return (synced, true, nextTierSpec.rewardDiamonds, 0, 0)
    }

    public static func claimAllReadyRetentionRewards(save: SharkMetaSaveData) -> (updatedSave: SharkMetaSaveData, diamonds: Int, coins: Int, genes: Int, count: Int) {
        var current = ensureRetentionStateInitialized(save: save)
        var totalDiamonds = 0
        var count = 0

        for slotIdx in 0..<3 {
            let res = claimDailyMissionReward(save: current, slotIndex: slotIdx)
            if res.claimed {
                current = res.updatedSave
                totalDiamonds += res.diamonds
                count += 1
            }
        }
        let chestRes = claimDailyBonusChest(save: current)
        if chestRes.claimed {
            current = chestRes.updatedSave
            totalDiamonds += chestRes.diamonds
            count += 1
        }
        for ach in DomainConfigs.retentionMissionsAchievements.achievements.items {
            var guardCount = 0
            while guardCount < 5 {
                guardCount += 1
                let res = claimAchievementReward(save: current, achievementId: ach.id)
                if res.claimed {
                    current = res.updatedSave
                    totalDiamonds += res.diamonds
                    count += 1
                } else {
                    break
                }
            }
        }
        return (current, totalDiamonds, 0, 0, count)
    }

    public static func getUnclaimedRetentionBadgeCount(save: SharkMetaSaveData) -> (dailyReady: Int, achievementsReady: Int, totalReady: Int) {
        let synced = ensureRetentionStateInitialized(save: save)
        var dailyReady = 0
        if let dm = synced.dailyMissions {
            for slot in dm.slots where !slot.claimed && slot.progress >= slot.target {
                dailyReady += 1
            }
            if !dm.bonusChestClaimed && !dm.slots.isEmpty && dm.slots.allSatisfy({ $0.progress >= $0.target }) {
                dailyReady += 1
            }
        }
        var achReady = 0
        if let achState = synced.achievements {
            for ach in DomainConfigs.retentionMissionsAchievements.achievements.items {
                let claimedTier = achState.claimedTierByAchievementId[ach.id] ?? 0
                let val = getAchievementMetricValue(save: synced, metric: ach.metric)
                for idx in claimedTier..<ach.tiers.count {
                    if val >= ach.tiers[idx].target {
                        achReady += 1
                    } else {
                        break
                    }
                }
            }
        }
        return (dailyReady, achReady, dailyReady + achReady)
    }

    // MARK: - Prey Ecological Atlas 3-Stage Mastery (10 / 99 / 199) & 2D Gold Frame Gene Exchange (1:1 Parity with Web src/game/preyDatabase140.ts)

    public static var preyAtlasStage1Threshold: Int {
        DomainConfigs.preyEcology.atlasMasteryConfig?.stageThresholds.stage1ImageAndDesc ?? 10
    }
    public static var preyAtlasUnlockThreshold: Int {
        preyAtlasStage1Threshold
    }
    public static var preyAtlasStage2Threshold: Int {
        DomainConfigs.preyEcology.atlasMasteryConfig?.stageThresholds.stage2SilverFrame ?? 99
    }
    public static var preyAtlasStage3Threshold: Int {
        DomainConfigs.preyEcology.atlasMasteryConfig?.stageThresholds.stage3GoldFrame ?? 199
    }

    public static func getPreySpeciesEatenCount(preyId: String, preyEatenCounts: [String: Int]) -> Int {
        return max(0, preyEatenCounts[preyId] ?? 0)
    }

    public static func getPreyAtlasStage(preyId: String, preyEatenCounts: [String: Int]) -> Int {
        let eaten = getPreySpeciesEatenCount(preyId: preyId, preyEatenCounts: preyEatenCounts)
        if eaten >= preyAtlasStage3Threshold { return 3 }
        if eaten >= preyAtlasStage2Threshold { return 2 }
        if eaten >= preyAtlasStage1Threshold { return 1 }
        return 0
    }

    public static func isPreySpeciesUnlocked(preyId: String, preyEatenCounts: [String: Int]) -> Bool {
        return getPreyAtlasStage(preyId: preyId, preyEatenCounts: preyEatenCounts) >= 1
    }

    public static func getUnlockedPreySpeciesCount(preyEatenCounts: [String: Int]) -> Int {
        var count = 0
        for (preyId, eaten) in preyEatenCounts where preyId != "cyber_mine" && eaten >= preyAtlasStage1Threshold {
            count += 1
        }
        return count
    }

    public static func getPreyAtlasStageCounts(preyEatenCounts: [String: Int]) -> (stage1Count: Int, stage2Count: Int, stage3Count: Int, totalSpecies: Int) {
        let nonHazard = GameConfigGenerated.preyTiers.filter { !$0.isHazard && $0.id != "cyber_mine" }
        var s1 = 0
        var s2 = 0
        var s3 = 0
        for prey in nonHazard {
            let st = getPreyAtlasStage(preyId: prey.id, preyEatenCounts: preyEatenCounts)
            if st >= 1 { s1 += 1 }
            if st >= 2 { s2 += 1 }
            if st >= 3 { s3 += 1 }
        }
        return (s1, s2, s3, nonHazard.count)
    }

    public struct PreySchoolingHabitInfo: Sendable {
        public let habitKey: String
        public let multiplier: Double
        public let labelI18nKey: String
    }

    public static func getPreySchoolingHabitInfo(prey: PreyTierConfig) -> PreySchoolingHabitInfo {
        let multCfg = DomainConfigs.preyEcology.atlasMasteryConfig?.schoolingDifficultyMultipliers
        let groupSize = max(0, prey.schoolingGroupSize)
        if groupSize >= (multCfg?.megaSchoolMinSize ?? 30) {
            return PreySchoolingHabitInfo(
                habitKey: "MEGA_SCHOOL",
                multiplier: multCfg?.megaSchoolMult ?? 1.0,
                labelI18nKey: "prey_atlas_habit_mega_school"
            )
        }
        if groupSize >= (multCfg?.mediumSchoolMinSize ?? 12) {
            return PreySchoolingHabitInfo(
                habitKey: "MEDIUM_SCHOOL",
                multiplier: multCfg?.mediumSchoolMult ?? 1.2,
                labelI18nKey: "prey_atlas_habit_medium_school"
            )
        }
        if groupSize >= (multCfg?.smallGroupMinSize ?? 2) {
            return PreySchoolingHabitInfo(
                habitKey: "SMALL_GROUP",
                multiplier: multCfg?.smallGroupMult ?? 1.45,
                labelI18nKey: "prey_atlas_habit_small_group"
            )
        }
        if prey.isBoss || prey.bodyLengthCm >= 350.0 {
            return PreySchoolingHabitInfo(
                habitKey: "SOLITARY_APEX",
                multiplier: multCfg?.solitaryApexMult ?? 2.2,
                labelI18nKey: "prey_atlas_habit_solitary_apex"
            )
        }
        return PreySchoolingHabitInfo(
            habitKey: "SOLITARY",
            multiplier: multCfg?.solitaryMult ?? 1.85,
            labelI18nKey: "prey_atlas_habit_solitary"
        )
    }

    public static func computePreyGoldBaseByTier(tier: Int) -> Int {
        let clampedTier = max(1, min(48, tier))
        if let bands = DomainConfigs.preyEcology.atlasMasteryConfig?.goldGeneBaseByTierBand, !bands.isEmpty {
            let band = bands.first(where: { clampedTier >= $0.minTier && clampedTier <= $0.maxTier }) ?? bands[bands.count - 1]
            let span = max(1, band.maxTier - band.minTier)
            let t = max(0.0, min(1.0, Double(clampedTier - band.minTier) / Double(span)))
            return Int((Double(band.minBase) + t * Double(band.maxBase - band.minBase)).rounded())
        }
        return 8 + clampedTier * 2
    }

    public struct PreyGoldGeneRewardBreakdown: Sendable {
        public let baseGenesByTier: Int
        public let schoolingMultiplier: Double
        public let habitI18nKey: String
        public let totalGenes: Int
    }

    public static func computePreyGoldGeneReward(prey: PreyTierConfig) -> PreyGoldGeneRewardBreakdown {
        let baseGenes = computePreyGoldBaseByTier(tier: prey.tier)
        let habit = getPreySchoolingHabitInfo(prey: prey)
        let total = max(8, Int((Double(baseGenes) * habit.multiplier).rounded()))
        return PreyGoldGeneRewardBreakdown(
            baseGenesByTier: baseGenes,
            schoolingMultiplier: habit.multiplier,
            habitI18nKey: habit.labelI18nKey,
            totalGenes: total
        )
    }

    public static func isPreyGoldGeneClaimed(preyId: String, save: SharkMetaSaveData) -> Bool {
        return save.claimedPreyGoldGeneIds.contains(preyId)
    }

    public static func canClaimPreyGoldGene(preyId: String, save: SharkMetaSaveData) -> Bool {
        guard preyId != "cyber_mine" else { return false }
        let stage = getPreyAtlasStage(preyId: preyId, preyEatenCounts: save.preyEatenCounts)
        return stage >= 3 && !isPreyGoldGeneClaimed(preyId: preyId, save: save)
    }

    public static func getUnclaimedPreyGoldGeneSummary(save: SharkMetaSaveData) -> (readyCount: Int, totalGenes: Int) {
        let claimedSet = Set(save.claimedPreyGoldGeneIds)
        var readyCount = 0
        var totalGenes = 0
        for prey in GameConfigGenerated.preyTiers where !prey.isHazard && prey.id != "cyber_mine" {
            let eaten = getPreySpeciesEatenCount(preyId: prey.id, preyEatenCounts: save.preyEatenCounts)
            if eaten >= preyAtlasStage3Threshold && !claimedSet.contains(prey.id) {
                readyCount += 1
                totalGenes += computePreyGoldGeneReward(prey: prey).totalGenes
            }
        }
        return (readyCount, totalGenes)
    }

    public static func claimPreyGoldGeneReward(
        prey: PreyTierConfig,
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext = PermanentProgressRunContext(isTrial: false, activeInRun: false)
    ) -> (updatedSave: SharkMetaSaveData, claimed: Bool, genesGranted: Int) {
        let eligibility = getPermanentProgressEligibility(runContext)
        guard eligibility.allowEncyclopediaDiscovery,
              !prey.isHazard,
              canClaimPreyGoldGene(preyId: prey.id, save: save) else {
            return (save, false, 0)
        }
        let reward = computePreyGoldGeneReward(prey: prey)
        var next = save
        next.bankedGenes += reward.totalGenes
        if !next.claimedPreyGoldGeneIds.contains(prey.id) {
            next.claimedPreyGoldGeneIds.append(prey.id)
        }
        return (next, true, reward.totalGenes)
    }

    public static func claimAllPreyGoldGeneRewards(
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext = PermanentProgressRunContext(isTrial: false, activeInRun: false)
    ) -> (updatedSave: SharkMetaSaveData, claimedCount: Int, totalGenesGranted: Int) {
        let eligibility = getPermanentProgressEligibility(runContext)
        guard eligibility.allowEncyclopediaDiscovery else {
            return (save, 0, 0)
        }
        var claimedSet = Set(save.claimedPreyGoldGeneIds)
        var nextClaimedIds = save.claimedPreyGoldGeneIds
        var claimedCount = 0
        var totalGenes = 0
        for prey in GameConfigGenerated.preyTiers where !prey.isHazard && prey.id != "cyber_mine" {
            let eaten = getPreySpeciesEatenCount(preyId: prey.id, preyEatenCounts: save.preyEatenCounts)
            if eaten >= preyAtlasStage3Threshold && !claimedSet.contains(prey.id) {
                let reward = computePreyGoldGeneReward(prey: prey)
                claimedSet.insert(prey.id)
                nextClaimedIds.append(prey.id)
                claimedCount += 1
                totalGenes += reward.totalGenes
            }
        }
        guard claimedCount > 0 else {
            return (save, 0, 0)
        }
        var next = save
        next.bankedGenes += totalGenes
        next.claimedPreyGoldGeneIds = nextClaimedIds
        return (next, claimedCount, totalGenes)
    }

    public static func getDiamondGeneBundles() -> [DiamondGeneBundleConfig] {
        DomainConfigs.adsAndMonetization.diamondShopConfig?.geneBundles ?? []
    }

    public static func getDiamondRechargeTiers() -> [DiamondRechargeTierConfig] {
        DomainConfigs.adsAndMonetization.diamondShopConfig?.rechargeTiers ?? []
    }

    public static func isFirstRechargeAvailable(tierId: String, save: SharkMetaSaveData) -> Bool {
        guard let tier = DomainConfigs.adsAndMonetization.diamondShopConfig?.rechargeTiers.first(where: { $0.id == tierId }) else {
            return false
        }
        return tier.firstRechargeMultiplier > 1 && !save.firstRechargeClaimedIds.contains(tier.id)
    }

    public static func rechargeDiamonds(tierId: String, save: SharkMetaSaveData) -> (updatedSave: SharkMetaSaveData, success: Bool, diamondsAdded: Int, wasFirstRechargeDouble: Bool) {
        guard let tier = DomainConfigs.adsAndMonetization.diamondShopConfig?.rechargeTiers.first(where: { $0.id == tierId }) else {
            return (save, false, 0, false)
        }
        let firstAvailable = tier.firstRechargeMultiplier > 1 && !save.firstRechargeClaimedIds.contains(tier.id)
        let diamondsAdded = firstAvailable
            ? tier.diamonds * max(2, tier.firstRechargeMultiplier)
            : (tier.diamonds + max(0, tier.bonusDiamonds))
        var next = save
        next.bankedDiamonds = max(0, save.bankedDiamonds) + diamondsAdded
        if firstAvailable {
            next.firstRechargeClaimedIds.append(tier.id)
        }
        return (next, true, diamondsAdded, firstAvailable)
    }

    public static func purchaseGeneBundleWithDiamonds(bundleId: String, save: SharkMetaSaveData) -> (updatedSave: SharkMetaSaveData, success: Bool, insufficientDiamonds: Bool, diamondsSpent: Int, genesAdded: Int) {
        guard let bundle = DomainConfigs.adsAndMonetization.diamondShopConfig?.geneBundles.first(where: { $0.id == bundleId }) else {
            return (save, false, false, 0, 0)
        }
        if save.bankedDiamonds < bundle.diamondCost {
            return (save, false, true, 0, 0)
        }
        let genesAdded = bundle.genes
        var next = save
        next.bankedDiamonds -= bundle.diamondCost
        next.bankedGenes += genesAdded
        return (next, true, false, bundle.diamondCost, genesAdded)
    }

    // MARK: - Prey Reactive Kinematics & Tier AI (1:1 Parity with Web src/game/rules.ts)

    public static func computePreyMotionZoomScaleFromInvZoom(_ invZoom: Double = 1.0) -> Double {
        let safeInv = invZoom.isFinite ? invZoom : 1.0
        return max(1.0, safeInv * 0.85)
    }

    private static func applySoftHabitatBoundarySteer(
        rawAngle: Double,
        preyY: Double,
        minDepth: Double,
        maxDepth: Double,
        margin: Double = 80.0
    ) -> Double {
        var dx = cos(rawAngle)
        var dy = sin(rawAngle)
        if preyY < minDepth + margin && dy < 0.0 {
            let clearance = max(0.0, min(1.0, (preyY - minDepth) / margin))
            dy *= clearance
            if abs(dx) < 0.25 {
                dx = (dx >= 0.0 ? 1.0 : -1.0) * 0.25
            }
        } else if preyY > maxDepth - margin && dy > 0.0 {
            let clearance = max(0.0, min(1.0, (maxDepth - preyY) / margin))
            dy *= clearance
            if abs(dx) < 0.25 {
                dx = (dx >= 0.0 ? 1.0 : -1.0) * 0.25
            }
        }
        return atan2(dy, abs(dx) > 0.0001 ? dx : 1.0)
    }

    private static func steerVelocityAlongSmoothArc(
        curVx: Double,
        curVy: Double,
        fallbackAngle: Double,
        targetAngle: Double,
        targetSpeed: Double,
        dt: Double,
        turnAgility: Double,
        maxTurnRadPerSec: Double,
        speedAgility: Double
    ) -> (vx: Double, vy: Double, angle: Double) {
        let curSpeed = hypot(curVx, curVy)
        let curAngle = curSpeed > 2.0 ? atan2(curVy, curVx) : fallbackAngle
        var angleDiff = targetAngle - curAngle
        while angleDiff > Double.pi { angleDiff -= Double.pi * 2.0 }
        while angleDiff < -Double.pi { angleDiff += Double.pi * 2.0 }

        let maxStep = maxTurnRadPerSec * dt
        let rawStep = angleDiff * min(1.0, dt * turnAgility)
        let clampedStep = max(-maxStep, min(maxStep, rawStep))
        let nextAngle = atan2(sin(curAngle + clampedStep), cos(curAngle + clampedStep))
        let nextSpeed = curSpeed > 0.5
            ? curSpeed + (targetSpeed - curSpeed) * min(1.0, dt * speedAgility)
            : targetSpeed
        return (cos(nextAngle) * nextSpeed, sin(nextAngle) * nextSpeed, nextAngle)
    }

    public static func getEffectiveSchoolSpawnCount(
        schoolingGroupSize: Int,
        bodyLengthCm: Double = 20.0,
        tier: Int = 1
    ) -> Int {
        guard schoolingGroupSize > 0 else { return 1 }
        let rules = DomainConfigs.preyEcology.spawnerRules
        let maxAllowed = rules.maxSchoolSpawnSize
        if bodyLengthCm > rules.baitBallMaxBodyLengthCm || tier > rules.baitBallMaxTier {
            return max(1, min(schoolingGroupSize, min(rules.predatorPackMaxCount, maxAllowed)))
        }
        return max(1, min(schoolingGroupSize, maxAllowed))
    }

    public static func canSpawnSchoolCandidate(
        schoolingGroupSize: Int,
        activeSchoolCount: Int,
        activeMegaSchoolCount: Int,
        megaSchoolCooldownTimer: Double,
        bodyLengthCm: Double = 20.0,
        tier: Int = 1
    ) -> Bool {
        let count = getEffectiveSchoolSpawnCount(
            schoolingGroupSize: schoolingGroupSize,
            bodyLengthCm: bodyLengthCm,
            tier: tier
        )
        if count <= 1 { return true }
        let rules = DomainConfigs.preyEcology.spawnerRules
        if activeSchoolCount >= rules.maxActiveSchools { return false }
        if count >= rules.megaSchoolThreshold {
            return activeMegaSchoolCount < rules.maxActiveMegaSchools && megaSchoolCooldownTimer <= 0.0
        }
        return true
    }

    /// Pure config-driven school mutation sanitizer (1:1 parity with Web `resolveSchoolMemberMutation`).
    public static func resolveSchoolMemberMutation(
        anchorRolledMutation: PreyMutationVariant,
        schoolSize: Int,
        memberIndex: Int,
        currentGoldenCountInSchool: Int,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PreyMutationVariant {
        let rules = DomainConfigs.preyEcology.spawnerRules
        if schoolSize <= 1 {
            return anchorRolledMutation
        }
        let sanitizedAnchor: PreyMutationVariant =
            (!rules.allowBehemothInSchool && anchorRolledMutation == .ABYSS_BEHEMOTH)
            ? .NONE
            : anchorRolledMutation
        if memberIndex <= 0 {
            if sanitizedAnchor == .GOLDEN_SWARM && currentGoldenCountInSchool >= rules.maxGoldenMatesPerSchool {
                return .NONE
            }
            return sanitizedAnchor
        }
        if currentGoldenCountInSchool < rules.maxGoldenMatesPerSchool &&
           rng() < rules.schoolMateGoldenMutationProb {
            return .GOLDEN_SWARM
        }
        return .NONE
    }

    public struct SchoolFlockingResult: Sendable {
        public let vx: Double
        public let vy: Double
        public let roamAngle: Double
    }

    /// Zero-GC Boids-lite collective school steering (Alignment + Cohesion + Separation), 100% config-driven.
    public static func computeSchoolFlockingVelocity(
        dt: Double,
        preyX: Double,
        preyY: Double,
        preyVx: Double,
        preyVy: Double,
        centroidX: Double,
        centroidY: Double,
        avgVx: Double,
        avgVy: Double,
        memberCount: Int,
        sepDx: Double,
        sepDy: Double,
        bodyRadius: Double,
        baseSpeed: Double,
        motionZoom: Double,
        isFleeing: Bool
    ) -> SchoolFlockingResult {
        let clampedDt = max(0.001, min(0.05, dt))
        if memberCount <= 1 {
            return SchoolFlockingResult(
                vx: preyVx,
                vy: preyVy,
                roamAngle: atan2(preyVy, abs(preyVx) > 0.001 ? preyVx : 1.0)
            )
        }

        let rules = DomainConfigs.preyEcology.spawnerRules
        var vx = preyVx
        var vy = preyVy

        let isMegaSchool = memberCount >= rules.megaSchoolThreshold
        let alignCoeff = isFleeing
            ? rules.flockingAlignRateFleeing
            : (isMegaSchool ? rules.flockingAlignRateMega : rules.flockingAlignRateNormal)
        let alignRate = min(1.0, clampedDt * alignCoeff)
        vx += (avgVx - vx) * alignRate
        vy += (avgVy - vy) * alignRate

        let dxCenter = centroidX - preyX
        let dyCenter = centroidY - preyY
        let distCenter = hypot(dxCenter, dyCenter)
        let idealSpread = isMegaSchool
            ? max(28.0, bodyRadius * 1.35 * sqrt(Double(memberCount)))
            : max(24.0, bodyRadius * 2.1 * (1.0 + sqrt(Double(memberCount)) * 0.28))
        let scaledBaseSpeed = max(18.0, baseSpeed * max(1.0, motionZoom))
        if distCenter > idealSpread && distCenter > 0.001 {
            let excessRatio = min(2.2, (distCenter - idealSpread) / idealSpread)
            let cohCoeff = isFleeing
                ? rules.flockingCohesionRateFleeing
                : (isMegaSchool ? rules.flockingCohesionRateMega : rules.flockingCohesionRateNormal)
            let cohStrength = scaledBaseSpeed * cohCoeff * excessRatio * clampedDt * 2.6
            vx += (dxCenter / distCenter) * cohStrength
            vy += (dyCenter / distCenter) * cohStrength
        }

        if isMegaSchool && !isFleeing && distCenter > 6.0 {
            let invD = 1.0 / distCenter
            let tangX = -dyCenter * invD
            let tangY = dxCenter * invD
            let swirlWeight = min(1.0, clampedDt * 2.2) * scaledBaseSpeed * rules.flockingSwirlRate
            vx += tangX * swirlWeight
            vy += tangY * swirlWeight
        }

        if sepDx != 0.0 || sepDy != 0.0 {
            let sepStrength = scaledBaseSpeed * rules.flockingSeparationStrength * clampedDt * 3.0
            vx += sepDx * sepStrength
            vy += sepDy * sepStrength
        }

        let speed = hypot(vx, vy)
        let minSpd = scaledBaseSpeed * rules.flockingMinSpeedRatio
        let maxSpd = scaledBaseSpeed * (isFleeing ? rules.flockingMaxSpeedRatioFleeing : rules.flockingMaxSpeedRatioNormal)
        if speed > 0.001 {
            let clamped = max(minSpd, min(maxSpd, speed))
            let scale = clamped / speed
            vx *= scale
            vy *= scale
        }

        return SchoolFlockingResult(
            vx: vx,
            vy: vy,
            roamAngle: atan2(vy, abs(vx) > 0.001 ? vx : 1.0)
        )
    }

    public static func computeSmoothedPreyVisualOrientation(
        curFacingDir: Double,
        curPitch: Double,
        vx: Double,
        vy: Double,
        motionZoom: Double,
        dt: Double,
        isPursuing: Bool = false,
        targetDx: Double? = nil,
        targetDy: Double? = nil
    ) -> (visualFacingDir: Double, visualPitch: Double) {
        let speed = hypot(vx, vy)
        var nextFacingDir: Double = curFacingDir >= 0.0 ? 1.0 : -1.0

        if isPursuing {
            let aimX: Double
            let aimY: Double
            if let tdx = targetDx, let tdy = targetDy, hypot(tdx, tdy) > 1.0 {
                aimX = tdx
                aimY = tdy
            } else {
                aimX = vx
                aimY = vy
            }
            let aimMag = max(1.0, hypot(aimX, aimY))
            let pursuitFlipDeadzone = max(10.0 * motionZoom, aimMag * 0.085)
            let velFlipDeadzone = max(10.0 * motionZoom, speed * 0.12)
            let isMovingStronglyOpposite = (aimX * vx < 0.0) && (abs(vx) > max(22.0 * motionZoom, speed * 0.35))

            if !isMovingStronglyOpposite && abs(aimX) > pursuitFlipDeadzone {
                nextFacingDir = aimX >= 0.0 ? 1.0 : -1.0
            } else if abs(vx) > velFlipDeadzone {
                nextFacingDir = vx >= 0.0 ? 1.0 : -1.0
            }

            let rawPursuitPitch = atan2(
                aimY,
                max(abs(aimX), aimMag * 0.14 + 8.0 * motionZoom)
            )
            let targetPitch = max(-1.28, min(1.28, rawPursuitPitch))
            let nextPitch = curPitch + (targetPitch - curPitch) * min(1.0, max(0.0, dt) * 10.5)
            return (nextFacingDir, nextPitch)
        }

        let flipDeadzone = max(14.0 * motionZoom, speed * 0.22)
        if abs(vx) > flipDeadzone {
            nextFacingDir = vx >= 0.0 ? 1.0 : -1.0
        }
        let targetPitch = max(
            -0.36,
            min(0.36, atan2(vy, max(abs(vx), speed * 0.45) + 28.0 * motionZoom) * 0.56)
        )
        let nextPitch = curPitch + (targetPitch - curPitch) * min(1.0, max(0.0, dt) * 7.5)
        return (nextFacingDir, nextPitch)
    }

    public static func rollIndividualPreyKinematics(
        preferredHorizontalDir: Double? = nil,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> IndividualPreyKinematicsState {
        let u = rng()
        let speedMultiplier = ((0.58 + u * 0.94) * 1000.0).rounded() / 1000.0
        let horizDir: Double
        if let pref = preferredHorizontalDir, pref != 0.0 {
            horizDir = pref > 0.0 ? 1.0 : -1.0
        } else {
            horizDir = rng() < 0.5 ? 1.0 : -1.0
        }
        let baseHorizAngle = horizDir > 0.0 ? 0.0 : Double.pi
        let pitchOffset = (rng() - 0.5) * 1.56
        let roamAngle = atan2(sin(baseHorizAngle + pitchOffset), cos(baseHorizAngle + pitchOffset))
        let roamTurnTimer = ((1.2 + rng() * 2.6) * 1000.0).rounded() / 1000.0
        let burstCadenceFreq = ((0.48 + rng() * 0.88) * 1000.0).rounded() / 1000.0
        let evadeJukeSign: Double = rng() < 0.5 ? -1.0 : 1.0
        return IndividualPreyKinematicsState(
            speedMultiplier: speedMultiplier,
            roamAngle: roamAngle,
            roamTurnTimer: roamTurnTimer,
            burstCadenceFreq: burstCadenceFreq,
            evadeJukeSign: evadeJukeSign,
            attackCooldownTimer: 0.0,
            evadeBurstTimer: 0.0
        )
    }

    public static func stepPreyReactiveKinematics(
        _ input: PreyReactiveKinematicsInput,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PreyReactiveKinematicsResult {
        let dt = max(0.0, input.dt)
        let motionZoom = computePreyMotionZoomScaleFromInvZoom(input.invZoom)
        let uidSeed = input.uidSeed

        var speedMultiplier = input.speedMultiplier > 0.0 ? input.speedMultiplier : 1.0
        var roamAngle = input.roamAngle
        var roamTurnTimer = input.roamTurnTimer
        let burstCadenceFreq = input.burstCadenceFreq > 0.0 ? input.burstCadenceFreq : 0.75
        var evadeJukeSign: Double = input.evadeJukeSign == -1.0 ? -1.0 : 1.0
        let attackCooldownTimer = max(0.0, input.attackCooldownTimer - dt)
        var evadeBurstTimer = max(0.0, input.evadeBurstTimer - dt)
        var telegraphTimer = max(0.0, input.telegraphTimer - dt)

        // 1. Naval mines / static hazards: subtle underwater bobbing & proximity telegraph
        if input.isHazard || input.behavior == .MINE_HAZARD {
            let vx = sin(input.preyPhase * 0.6 + uidSeed) * 10.0 * motionZoom
            let vy = cos(input.preyPhase * 0.9 + uidSeed) * 10.0 * motionZoom
            if input.distToShark < 155.0 * motionZoom {
                telegraphTimer = 0.4
            }
            let nextAng = atan2(vy, abs(vx) > 0.0001 ? vx : 1.0)
            return PreyReactiveKinematicsResult(
                vx: vx,
                vy: vy,
                angle: nextAng,
                intent: .HAZARD_DRIFT,
                isInflated: false,
                inflateRatio: 0.0,
                telegraphTimer: telegraphTimer,
                speedMultiplier: speedMultiplier,
                roamAngle: roamAngle,
                roamTurnTimer: roamTurnTimer,
                burstCadenceFreq: burstCadenceFreq,
                evadeJukeSign: evadeJukeSign,
                attackCooldownTimer: attackCooldownTimer,
                evadeBurstTimer: evadeBurstTimer
            )
        }

        let tierDelta = input.effectivePreyTier - input.effectiveSharkBiteTier
        let individualBaseSpeed = max(18.0 * motionZoom, input.baseSpeed * speedMultiplier * motionZoom)
        let isPuffer = input.behavior == .PUFFER_INFLATE
        let isInflated = isPuffer && input.distToShark < 210.0 * motionZoom
        let targetInflate = isInflated ? 1.0 : 0.0
        let nextInflateRatio = input.inflateRatio + (targetInflate - input.inflateRatio) * min(1.0, dt * 4.5)

        let toPreyX = -input.deltaXToShark
        let toPreyY = input.preyY - input.sharkY
        let sharkSpeed = hypot(input.sharkVx, input.sharkVy)
        let approachDot = (sharkSpeed > 15.0 && input.distToShark > 1.0)
            ? ((input.sharkVx * toPreyX + input.sharkVy * toPreyY) / (sharkSpeed * input.distToShark))
            : 0.0
        let isSharkApproaching = approachDot > 0.25

        // 2. HIGHER-TIER ACTIVE ATTACK (excl. boost armor-crush band ΔT <= 3 so threatened prey evade instead)
        let isArmorCrushThreat = input.isBoosting && tierDelta <= 3
        let canActivelyAttack = tierDelta >= 1 && !input.frenzyActive && !input.isTutorialGentle && !isArmorCrushThreat && attackCooldownTimer <= 0.0
        let aggroRange = (270.0 + min(240.0, Double(max(0, tierDelta)) * 26.0) +
            ((input.isBoss || input.behavior == .EEL_CHARGER || input.behavior == .HEAVY_CRUISER || input.behavior == .KRAKEN_BOSS) ? 75.0 : 0.0)) * motionZoom
        let effectiveAggroRange = aggroRange * (input.prevIntent == .ACTIVE_ATTACK ? 1.18 : 1.0)

        if canActivelyAttack && input.distToShark < effectiveAggroRange {
            let leadFactor = min(1.0, input.distToShark / (140.0 * motionZoom))
            let leadSec = leadFactor * min(0.18, input.distToShark / max(220.0 * motionZoom, individualBaseSpeed * 2.0))
            let targetDx = input.deltaXToShark + input.sharkVx * leadSec
            let targetDy = input.sharkY - input.preyY + input.sharkVy * leadSec
            let rawAttackAngle = atan2(targetDy, abs(targetDx) > 0.0001 ? targetDx : 1.0)
            let attackAngle = applySoftHabitatBoundarySteer(
                rawAngle: rawAttackAngle,
                preyY: input.preyY,
                minDepth: input.minDepth,
                maxDepth: input.maxDepth,
                margin: 70.0
            )

            let isCloseStrike = input.distToShark < aggroRange * 0.62
            let archetypeLungeBonus: Double = input.behavior == .EEL_CHARGER
                ? 0.35
                : ((input.behavior == .HEAVY_CRUISER || input.behavior == .KRAKEN_BOSS || input.isBoss) ? 0.24 : 0.14)
            let attackSpeedMult = 1.28 + min(0.38, Double(tierDelta) * 0.05) + (isCloseStrike ? archetypeLungeBonus : 0.0)
            let fullAttackSpeed = max(110.0 * motionZoom, individualBaseSpeed * attackSpeedMult)
            let curSpeed = hypot(input.preyVx, input.preyVy)
            let curHeading = curSpeed > 2.0 ? atan2(input.preyVy, input.preyVx) : roamAngle
            var headingDiff = attackAngle - curHeading
            while headingDiff > Double.pi { headingDiff -= Double.pi * 2.0 }
            while headingDiff < -Double.pi { headingDiff += Double.pi * 2.0 }
            let absHeadingDiff = abs(headingDiff)
            let turnBoost = 1.0 + 0.9 * (absHeadingDiff / Double.pi)
            let alignFactor = absHeadingDiff > Double.pi * 0.42
                ? max(0.22, 0.55 + 0.45 * cos(headingDiff))
                : 1.0
            let effectiveAttackSpeed = fullAttackSpeed * alignFactor

            let steered = steerVelocityAlongSmoothArc(
                curVx: input.preyVx,
                curVy: input.preyVy,
                fallbackAngle: roamAngle,
                targetAngle: attackAngle,
                targetSpeed: effectiveAttackSpeed,
                dt: dt,
                turnAgility: (isCloseStrike ? 6.2 : 4.8) * turnBoost,
                maxTurnRadPerSec: (isCloseStrike ? 5.6 : 4.5) * turnBoost,
                speedAgility: absHeadingDiff > Double.pi * 0.42 ? 8.5 : 5.5
            )
            if isCloseStrike && telegraphTimer <= 0.0 {
                telegraphTimer = 0.35
            }

            return PreyReactiveKinematicsResult(
                vx: steered.vx,
                vy: steered.vy,
                angle: steered.angle,
                intent: .ACTIVE_ATTACK,
                isInflated: isInflated,
                inflateRatio: nextInflateRatio,
                telegraphTimer: telegraphTimer,
                speedMultiplier: speedMultiplier,
                roamAngle: steered.angle,
                roamTurnTimer: 1.2,
                burstCadenceFreq: burstCadenceFreq,
                evadeJukeSign: evadeJukeSign,
                attackCooldownTimer: attackCooldownTimer,
                evadeBurstTimer: 0.0
            )
        }

        // 3. LOWER-TIER EVASIVE DODGE IN DANGER
        let isVulnerableToShark = tierDelta <= 0 || input.frenzyActive || isArmorCrushThreat
        let baseDangerRange = (input.isBoosting || input.frenzyActive ? 315.0 : 245.0) * (isSharkApproaching ? 1.24 : 1.0) * motionZoom
        let effectiveDangerRange = baseDangerRange * (input.prevIntent == .EVADE_DODGE ? 1.20 : 1.0)

        if isVulnerableToShark && !input.inJawSuctionZone && input.distToShark < effectiveDangerRange {
            if evadeBurstTimer <= 0.0 {
                evadeBurstTimer = ((1.15 + rng() * 0.80) * 1000.0).rounded() / 1000.0
                if input.prevIntent != .EVADE_DODGE {
                    let curSide = sin(atan2(input.preyVy, abs(input.preyVx) > 0.0001 ? input.preyVx : 1.0))
                    if abs(curSide) > 0.2 {
                        evadeJukeSign = curSide >= 0.0 ? 1.0 : -1.0
                    } else {
                        evadeJukeSign = rng() < 0.5 ? -1.0 : 1.0
                    }
                }
            }

            let dxAway = abs(-input.deltaXToShark) > 0.0001 ? -input.deltaXToShark : 1.0
            let awayFromSharkAngle = atan2(input.preyY - input.sharkY, dxAway)
            let jukeOffset = evadeJukeSign * 0.28
            let evadeAngle = applySoftHabitatBoundarySteer(
                rawAngle: awayFromSharkAngle + jukeOffset,
                preyY: input.preyY,
                minDepth: input.minDepth,
                maxDepth: input.maxDepth,
                margin: 85.0
            )

            let panicProximity = max(0.0, min(1.0, 1.0 - input.distToShark / max(1.0, baseDangerRange)))
            let dodgeSpeedMult = input.isTutorialGentle
                ? 0.65
                : (evadeBurstTimer > 0.20 ? 1.50 : 1.32) + panicProximity * 0.28
            let dodgeSpeed = max((input.isTutorialGentle ? 38.0 : 95.0) * motionZoom, individualBaseSpeed * dodgeSpeedMult)

            let steered = steerVelocityAlongSmoothArc(
                curVx: input.preyVx,
                curVy: input.preyVy,
                fallbackAngle: roamAngle,
                targetAngle: evadeAngle,
                targetSpeed: dodgeSpeed,
                dt: dt,
                turnAgility: 5.0,
                maxTurnRadPerSec: 4.4,
                speedAgility: 5.5
            )
            let evadeInflateRatio = isPuffer ? max(nextInflateRatio, min(1.0, input.inflateRatio + dt * 4.5)) : nextInflateRatio

            return PreyReactiveKinematicsResult(
                vx: steered.vx,
                vy: steered.vy,
                angle: steered.angle,
                intent: .EVADE_DODGE,
                isInflated: isPuffer ? true : isInflated,
                inflateRatio: evadeInflateRatio,
                telegraphTimer: telegraphTimer,
                speedMultiplier: speedMultiplier,
                roamAngle: steered.angle,
                roamTurnTimer: ((1.1 + rng() * 1.4) * 1000.0).rounded() / 1000.0,
                burstCadenceFreq: burstCadenceFreq,
                evadeJukeSign: evadeJukeSign,
                attackCooldownTimer: attackCooldownTimer,
                evadeBurstTimer: evadeBurstTimer
            )
        }

        // 4. FREE RANDOMIZED ROAMING
        roamTurnTimer -= dt
        if roamTurnTimer <= 0.0 {
            roamTurnTimer = ((1.5 + rng() * 2.8) * 1000.0).rounded() / 1000.0
            let speedDelta = (rng() - 0.5) * 0.32
            speedMultiplier = (max(0.58, min(1.52, speedMultiplier + speedDelta)) * 1000.0).rounded() / 1000.0

            let currentHorizDir: Double = cos(roamAngle) >= 0.0 ? 1.0 : -1.0
            let nextHorizDir: Double = rng() < 0.25 ? -currentHorizDir : currentHorizDir
            let baseHoriz = nextHorizDir > 0.0 ? 0.0 : Double.pi
            var nextPitch = (rng() - 0.5) * 1.16

            let depthSpan = max(80.0, input.maxDepth - input.minDepth)
            let depthNorm = (input.preyY - input.minDepth) / depthSpan
            if depthNorm < 0.18 {
                nextPitch = abs(nextPitch) * 0.8 + 0.12
            } else if depthNorm > 0.82 {
                nextPitch = -abs(nextPitch) * 0.8 - 0.12
            }
            roamAngle = atan2(sin(baseHoriz + nextPitch), cos(baseHoriz + nextPitch))
        }

        let cadenceWave = sin(input.preyPhase * burstCadenceFreq + uidSeed * 1.7)
        let weaveAngleOffset = sin(input.preyPhase * 0.38 + uidSeed) * 0.065
        let targetRoamHeading = applySoftHabitatBoundarySteer(
            rawAngle: roamAngle + weaveAngleOffset,
            preyY: input.preyY,
            minDepth: input.minDepth,
            maxDepth: input.maxDepth,
            margin: 65.0
        )
        let targetRoamSpeed = max(18.0 * motionZoom, input.baseSpeed * speedMultiplier * motionZoom) * (1.0 + 0.22 * cadenceWave)

        let steered = steerVelocityAlongSmoothArc(
            curVx: input.preyVx,
            curVy: input.preyVy,
            fallbackAngle: roamAngle,
            targetAngle: targetRoamHeading,
            targetSpeed: targetRoamSpeed,
            dt: dt,
            turnAgility: 2.6,
            maxTurnRadPerSec: 2.4,
            speedAgility: 3.2
        )

        return PreyReactiveKinematicsResult(
            vx: steered.vx,
            vy: steered.vy,
            angle: steered.angle,
            intent: .ROAM,
            isInflated: isInflated,
            inflateRatio: nextInflateRatio,
            telegraphTimer: telegraphTimer,
            speedMultiplier: speedMultiplier,
            roamAngle: roamAngle,
            roamTurnTimer: roamTurnTimer,
            burstCadenceFreq: burstCadenceFreq,
            evadeJukeSign: evadeJukeSign,
            attackCooldownTimer: attackCooldownTimer,
            evadeBurstTimer: evadeBurstTimer
        )
    }

    private static let metricUnits: [(threshold: Double, suffix: String)] = [
        (1e12, "T"),
        (1e9, "G"),
        (1e6, "M"),
        (1e3, "K")
    ]

    /// Formats any numeric value into compact Metric Notation (K / M / G / T), e.g. 18000 -> "18K", 43200 -> "43.2K".
    public static func formatMetricNumber(_ value: Double) -> String {
        guard value.isFinite else { return "0" }
        let sign = value < 0 ? "-" : ""
        let absVal = abs(value)
        if absVal < 1000.0 {
            let rounded = Int(absVal.rounded())
            if rounded >= 1000 { return "\(sign)1K" }
            return "\(sign)\(rounded)"
        }
        for i in 0..<metricUnits.count {
            let (threshold, suffix) = metricUnits[i]
            if absVal >= threshold {
                let scaled = ((absVal / threshold) * 10.0).rounded() / 10.0
                if scaled >= 1000.0 && i > 0 {
                    return "\(sign)1\(metricUnits[i - 1].suffix)"
                }
                let formatted: String
                if abs(scaled - scaled.rounded()) < 1e-9 {
                    formatted = "\(Int(scaled.rounded()))"
                } else {
                    formatted = String(format: "%.1f", scaled)
                }
                return "\(sign)\(formatted)\(suffix)"
            }
        }
        return "\(sign)\(Int(absVal.rounded()))"
    }

    public static func formatMetricNumber(_ value: Int) -> String {
        return formatMetricNumber(Double(value))
    }
}

