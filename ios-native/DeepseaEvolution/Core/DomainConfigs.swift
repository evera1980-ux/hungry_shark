import Foundation

// MARK: - Domain Config Loader (100% Data-Driven from shared/configs/*.json — Zero Hardcoded Balance Data)

public struct WorldConfigTable: Decodable, Sendable {
    public let width: Double
    public let height: Double
    public let seaSurfaceY: Double
    public let maxDepthMeters: Double
    public let baseSharkSpeed: Double
    public let boostSpeedMultiplier: Double
    public let baseHpDrainPerSec: Double
    public let baseBoostDrainPerSec: Double
    public let baseBoostRegenPerSec: Double
    public let baseMagnetRadius: Double
    public let baseBiteTier: Int
    public let frenzyDuration: Double
    public let cameraZoomMin: Double
    public let minRenderZoomFloor: Double
    public let sharkBaseDrawSizeWeb: Double
    public let sharkBaseDrawSizeIos: Double
    public let preyRadiusToDrawSize: Double
    public let defaultPreySizeMultiplier: Double
    public let preyBaseLengthDenominatorCm: Double
    public let minSpawnablePreyLengthRatio: Double
    public let shallowSanctuaryDepthY: Double
    public let twilightStartDepthY: Double
    public let abyssStartDepthY: Double
}

public struct StarterSaveDefaultsConfig: Decodable, Sendable {
    public let version: Int
    public let bankedCoins: Int
    public let bankedGenes: Int
    public let selectedSharkId: String
    public let unlockedSharkIds: [String]
    public let sharkUpgradeLevels: [String: Int]
    public let bestInRunLevel: Int
    public let bestDepthReached: Int
    public let totalRunsPlayed: Int
    public let onboardingGiftClaimed: Bool
}

public struct GeneCostGateConfig: Decodable, Sendable {
    public let refMult: Double
    public let flatBonus: Double
}

public struct UpgradeBiteTierNodeConfig: Decodable, Sendable {
    public let minUpgradeLevel: Int
    public let bonusTier: Int
    public let hpBreakthroughBonusPct: Double
}

public struct UpgradeProgressionConfig: Decodable, Sendable {
    public let maxUpgradeLevel: Int
    public let coinCostExponent: Double
    public let geneUnlockMinRef: Int
    public let geneCostGateLv4: GeneCostGateConfig
    public let geneCostGateLv9: GeneCostGateConfig
    public let hpMultPerUpgradeLevel: Double
    public let energyFlatPerUpgradeLevel: Double
    public let speedPerUpgradeLevel: Double
    public let magnetPerUpgradeLevel: Double
    public let hpDrainReductionPerUpgradeLevel: Double
    public let boostCostReductionPerUpgradeLevel: Double
    public let devourHealPerUpgradeLevel: Double
    public let biteTierNodes: [UpgradeBiteTierNodeConfig]
    public let maxBiteTierBonusOverBase: Int
    public let maxBiteTier: Int
    public let allowVerticalParentUnlock: Bool
    public let maxParentReqCapByRow: [Int]
    public let unlockCoinsMultByRow: [Double]
    public let rowYieldCoinBaseStep: Double
    public let rowYieldGeneBaseStep: Double
}

public struct XpCurveConfig: Decodable, Sendable {
    public let base: Double
    public let linearStep: Double
    public let powerStep: Double
    public let exponent: Double
}

public struct InRunBiteTierNodeConfig: Decodable, Sendable {
    public let minLevel: Int
    public let bonusTier: Int
}

public struct InRunLevelProgressionConfig: Decodable, Sendable {
    public let xpCurve: XpCurveConfig
    public let biteTierNodes: [InRunBiteTierNodeConfig]
    public let hpPerLevelFlat: Double
    public let energyPerLevelFlat: Double
    public let speedPerLevel: Double
    public let magnetPerLevel: Double
    public let scalePerLevel: Double
    public let hpDrainGrowthPerLevel: Double
    public let devourHealPerLevel: Double
    public let levelUpHealMaxHpPct: Double
    public let levelUpEnergyRestorePct: Double
}

public struct AtlasPassivesConfig: Decodable, Sendable {
    public let extraSharkHpBonusPerShark: Double
    public let extraSharkSpeedBonusPerShark: Double
    public let extraSharkScoreBonusPerShark: Double
    public let extraSharkRewardBonusPerShark: Double
    public let crownScoreBonusPerCrown: Double
    public let crownHpBonusPerCrown: Double
    public let crownRewardBonusPerCrown: Double
}

public struct LineagePassiveConfig: Decodable, Sendable {
    public let jawSuctionMult: Double
    public let devourHealBonus: Double
    public let hpMult: Double
    public let speedMult: Double
    public let boostDrainMult: Double
    public let magnetFlatBonus: Double
    public let scoreMult: Double
    public let frenzyDurationBonus: Double
    public let armorBreakMult: Double
    public let geneYieldMult: Double
    public let synergyTag: String?
}

public struct TimeDifficultyConfig: Decodable, Sendable {
    public let intervalSec: Double
    public let ratePerInterval: Double
    public let maxDifficultyMultiplier: Double
    public let scoreScalingExponent: Double
    public let minScoreScalingFloor: Double
    public let hpDrainScalingFactor: Double
    public let spawnScoreScalingCap: Double
}

public struct WorldAndProgressionConfig: Decodable, Sendable {
    public let schemaVersion: Int
    public let world: WorldConfigTable
    public let starterSaveDefaults: StarterSaveDefaultsConfig
    public let upgradeProgression: UpgradeProgressionConfig
    public let inRunLevelProgression: InRunLevelProgressionConfig
    public let atlasPassives: AtlasPassivesConfig
    public let lineagePassives: [String: LineagePassiveConfig]
    public let timeDifficulty: TimeDifficultyConfig
}

public struct SharkTraitsConfig: Decodable, Sendable {
    public let coinYieldTraitMult: Double
    public let geneYieldTraitMult: Double
    public let bossRewardMult: Double
    public let specialPreyScoreMult: Double
    public let frenzyDurationBonus: Double
    public let jawSuctionMult: Double
    public let damageTakenMult: Double
    public let mineDamageTakenMult: Double
    public let knockbackMult: Double
    public let boostRegenMult: Double
    public let killEnergyBonus: Int
    public let maxComboBonus: Double
    public let goldenMutantReduction: Int
    public let canEatMines: Bool
}

public struct SharkConfigEntry: Decodable, Sendable {
    public let index: Int
    public let row: Int
    public let col: Int
    public let generation: Int
    public let id: String
    public let traits: SharkTraitsConfig
}

public struct SharkEvolutionConfigTable: Decodable, Sendable {
    public let schemaVersion: Int
    public let sharks: [SharkConfigEntry]
}

public struct SpawnerRulesConfig: Decodable, Sendable {
    public let maxActivePreys: Int
    public let spawnRadius: Double
    public let minSpawnRadius: Double
    public let cullRadiusMultiplier: Double
    public let shallowSanctuaryY: Double
    public let shallowProtectMaxY: Double
    public let tutorialShallowMaxY: Double
    public let bountySpawnBias: Double
    public let deepCompanionSpawnProb: Double
    public let deepCompanionMaxTier: Int
    public let predatorRollProb: Double
    public let predatorTierOffset: Double
    public let armorBandRollThreshold: Double
    public let armorBandTierOffset: Double
    public let minPreyLengthRatio: Double
    public let clusterTriggerBaseProb: Double
    public let clusterMaxTier: Int
    public let clusterMaxMates: Int
    public let maxSchoolSpawnSize: Int
    public let maxActiveSchools: Int
    public let maxActiveMegaSchools: Int
    public let megaSchoolThreshold: Int
    public let megaSchoolCooldownSec: Double
    public let normalSchoolSlotWeight: Int
    public let megaSchoolSlotWeight: Int
    public let baitBallMaxBodyLengthCm: Double
    public let baitBallMaxTier: Int
    public let predatorPackMaxCount: Int
    public let allowBehemothInSchool: Bool
    public let schoolMateGoldenMutationProb: Double
    public let maxGoldenMatesPerSchool: Int
    public let flockingSeparationMaxNeighbors: Int
    public let flockingSeparationRadiusMult: Double
    public let flockingSeparationMinRadiusPx: Double
    public let flockingAlignRateNormal: Double
    public let flockingAlignRateMega: Double
    public let flockingAlignRateFleeing: Double
    public let flockingCohesionRateNormal: Double
    public let flockingCohesionRateMega: Double
    public let flockingCohesionRateFleeing: Double
    public let flockingSwirlRate: Double
    public let flockingSeparationStrength: Double
    public let flockingMinSpeedRatio: Double
    public let flockingMaxSpeedRatioNormal: Double
    public let flockingMaxSpeedRatioFleeing: Double
    public let maxTotalEntities: Int
    public let infiniteScaleEarlySec: Double
    public let infiniteScaleEarlyRate: Double
    public let infiniteScaleLateRate: Double
    public let infiniteScaleLateCapExtra: Double
    public let spawnIntervalMinSec: Double
    public let spawnIntervalRangeSec: Double
}

public struct PreyAtlasStageThresholdsConfig: Decodable, Sendable {
    public let stage1ImageAndDesc: Int
    public let stage2SilverFrame: Int
    public let stage3GoldFrame: Int
}

public struct PreyGoldGeneTierBandConfig: Decodable, Sendable {
    public let minTier: Int
    public let maxTier: Int
    public let minBase: Int
    public let maxBase: Int

    public var minBaseGenes: Int { minBase }
    public var maxBaseGenes: Int { maxBase }
}

public struct PreySchoolingDifficultyMultipliersConfig: Decodable, Sendable {
    public let megaSchoolMinSize: Int
    public let megaSchoolMult: Double
    public let mediumSchoolMinSize: Int
    public let mediumSchoolMult: Double
    public let smallGroupMinSize: Int
    public let smallGroupMult: Double
    public let solitaryMult: Double
    public let solitaryApexMult: Double

    public var apexBossSolitaryMult: Double { solitaryApexMult }
}

public struct PreyAtlasMasteryConfig: Decodable, Sendable {
    public let stageThresholds: PreyAtlasStageThresholdsConfig
    public let goldGeneBaseByTierBand: [PreyGoldGeneTierBandConfig]
    public let schoolingDifficultyMultipliers: PreySchoolingDifficultyMultipliersConfig
}

public struct PreyEcologyConfigTable: Decodable, Sendable {
    public let schemaVersion: Int
    public let spawnerRules: SpawnerRulesConfig
    public let atlasMasteryConfig: PreyAtlasMasteryConfig?
}

public struct FrenzyEconomyConfig: Decodable, Sendable {
    public let goldenChargeRequired: Int
    public let minChargeFloor: Int
    public let initProtectionSec: Double
    public let cooldownSec: Double
    public let baseDurationSec: Double
    public let coinMultiplier: Double
    public let geneMultiplier: Double
    public let scoreMultiplier: Double
    public let allowFrenzyStackInflation: Bool
    public let speedBonus: Double
    public let boostSpeedBonus: Double
    public let magnetMultiplier: Double
    public let pickupMagnetMultiplier: Double
}

public struct GoldenMutationConfig: Decodable, Sendable {
    public let baseChance: Double
    public let scoreScaleCap: Double
    public let scoreScaleDivisor: Double
    public let maxChance: Double
    public let coinMult: Double
    public let geneMult: Double
    public let guaranteedGeneDrop: Bool
    public let scoreMult: Double
    public let xpMult: Double
    public let effectiveTierOffset: Int
}

public struct BehemothMutationConfig: Decodable, Sendable {
    public let enabled: Bool
    public let minPreyTier: Int
    public let minDepthMeters: Double
    public let baseChance: Double
    public let scoreScaleCap: Double
    public let scoreScaleDivisor: Double
    public let maxChance: Double
    public let coinMult: Double
    public let geneMult: Double
    public let guaranteedGeneDrop: Bool
    public let scoreMult: Double
    public let xpMult: Double
    public let effectiveTierOffset: Int
    public let failDamageMult: Double
    public let visualScaleMult: Double
    public let speedBoostMult: Double
}

public struct MutationsConfig: Decodable, Sendable {
    public let golden: GoldenMutationConfig
    public let abyssBehemoth: BehemothMutationConfig
}

public struct ArmorCrushConfig: Decodable, Sendable {
    public let normalHitsRequired: Int
    public let bossOrBehemothHitsRequired: Int
    public let coinMult: Double
    public let geneMult: Double
    public let guaranteedGeneDrop: Bool
    public let xpMult: Double
    public let scoreMult: Double
    public let applySharkYieldMultipliers: Bool
    public let countTowardBounty: Bool
    public let countTowardGoldenCharge: Bool
    public let armorBandMinDelta: Int
    public let armorBandMaxDelta: Int
}

public struct XpMultipliersConfig: Decodable, Sendable {
    public let normal: Double
    public let frenzy: Double
    public let armorCrush: Double
    public let golden: Double
    public let behemoth: Double
}

public struct PredationGeneDropConfig: Decodable, Sendable {
    public let lowTierMaxTier: Int
    public let lowTierChance: Double
    public let lowTierPityMissLimit: Int
    public let highTierMinTier: Int
    public let highTierChance: Double
    public let highTierPityMissLimit: Int
    public let specialGuaranteed: Bool
    public let minGenesWhenGuaranteed: Int
    public let removeOrdinaryFloor: Bool
}

public struct BountyEconomyConfig: Decodable, Sendable {
    public let requiredKills: Int
    public let baseCoins: Double
    public let coinsPerTier: Double
    public let baseGenes: Double
    public let genesPerTier: Double
    public let scoreBase: Double
    public let scoreTierMult: Double
    public let spawnBiasProbability: Double
    public let applySharkYieldMultipliers: Bool
    public let allowTrialBountyCoinsAndGenes: Bool
}

public struct PickupsEconomyConfig: Decodable, Sendable {
    public let lifetimeSec: Double
    public let blinkStartRemainingSec: Double
    public let collectRadiusWorldFactor: Double
    public let frenzyMagnetMultiplier: Double
    public let maxPooledPickups: Int
    public let maxCoinsPerPredation: Int
    public let coinScorePerUnit: Int
    public let geneScorePerUnit: Int
    public let coalesceRadiusWorldPx: Double
    public let coalescePoolOccupancyRatio: Double
    public let floatTextMergeWindowSec: Double
}

public struct HuntingHeatTierEntryConfig: Decodable, Sendable {
    public let level: Int
    public let minCombo: Int
    public let scoreMult: Double
    public let magnetBonus: Double
    public let energyRegenPerSec: Double
}

public struct HuntingHeatTiersConfig: Decodable, Sendable {
    public let comboWindowSec: Double
    public let comboScorePerStack: Double
    public let baseKillEnergyBonus: Int
    public let killEnergyPerTier: Double
    public let tiers: [HuntingHeatTierEntryConfig]
}

public struct GoldOverdriveSkillConfig: Decodable, Sendable {
    public let blockWhileFrenzy: Bool
    public let dailyCoinLimit: Int
    public let requireAdAfterDailyCoinLimit: Bool
    public let baseCost: Double
    public let useLinear: Double
    public let useQuad: Double
    public let rowScale: Double
    public let durationSec: Double
    public let healMaxHpPct: Double
    public let energyRestorePct: Double
    public let invulnDurationSec: Double
}

public struct GeneSurgeSkillConfig: Decodable, Sendable {
    public let baseCost: Double
    public let levelLinear: Double
    public let useLinear: Double
    public let useQuad: Double
    public let rowScale: Double
    public let xpGrantRatio: Double
    public let healMinFlat: Int
    public let healMaxHpPct: Double
    public let energyRestorePct: Double
    public let skipTutorialOnUse: Bool
}

public struct ActiveSkillsConfig: Decodable, Sendable {
    public let goldOverdrive: GoldOverdriveSkillConfig
    public let geneSurge: GeneSurgeSkillConfig
}

public struct CombatEconomyConfig: Decodable, Sendable {
    public let invulnerableAfterHitSec: Double
    public let deadlyFailBaseDamage: Double
    public let deadlyFailDamagePerDelta: Double
    public let armorFailDamageFactor: Double
    public let mineKnockbackForce: Double
    public let predatorKnockbackForce: Double
}

public struct NemesisHeatGainConfig: Decodable, Sendable {
    public let basePerSec: Double
    public let perHeatLevelPerSec: Double
    public let sameLayerDwellGraceSec: Double
    public let sameLayerDwellBonusPerSec: Double
    public let overDepthTierDeltaThreshold: Int
    public let overDepthRateMultiplier: Double
    public let shallowDecayPerSec: Double
}

public struct NemesisBulletTimeConfig: Decodable, Sendable {
    public let triggerDistMult: Double
    public let durationSec: Double
    public let timeScale: Double
}

public struct NemesisPursuitConfig: Decodable, Sendable {
    public let enabled: Bool
    public let lethalTierDelta: Int
    public let frenzyBiteTierBonus: Int
    public let nemesisTierOffset: Int
    public let nemesisVisualScaleMult: Double
    public let shallowSanctuaryMaxY: Double
    public let triggerThreshold: Double
    public let baseCooldownSec: Double
    public let warningDurationSec: Double
    public let pursuitSpeedRatio: Double
    public let turnRateRadPerSec: Double
    public let offScreenDisengageSec: Double
    public let maxPursuitDurationSec: Double
    public let escapeSurvivalScoreBase: Int
    public let escapeSurvivalScorePerTier: Int
    public let counterKillCoinMult: Double
    public let counterKillGeneMult: Double
    public let counterKillScoreMult: Double
    public let layerMaxNemesisTier: [Int]
    public let heatGain: NemesisHeatGainConfig
    public let bulletTime: NemesisBulletTimeConfig
}

public struct EconomyPredationConfig: Decodable, Sendable {
    public let schemaVersion: Int
    public let frenzy: FrenzyEconomyConfig
    public let mutations: MutationsConfig
    public let armorCrush: ArmorCrushConfig
    public let xpMultipliers: XpMultipliersConfig
    public let predationGeneDrop: PredationGeneDropConfig
    public let bounty: BountyEconomyConfig
    public let pickups: PickupsEconomyConfig
    public let huntingHeatTiers: HuntingHeatTiersConfig
    public let activeSkills: ActiveSkillsConfig
    public let combat: CombatEconomyConfig
    public let nemesisPursuit: NemesisPursuitConfig
}

public struct CrownTierConfigEntry: Decodable, Sendable {
    public let tier: Int
    public let badgeIcon: String
    public let nameZh: String
    public let nameEn: String
    public let scoreThreshold: Int
    public let coinReward: Int
    public let geneReward: Int
}

public struct CrownSharkEntryConfig: Decodable, Sendable {
    public let sharkId: String
    public let index: Int
    public let row: Int
    public let col: Int
    public let tiers: [CrownTierConfigEntry]
}

public struct CrownMasteryConfigTable: Decodable, Sendable {
    public let schemaVersion: Int
    public let settlementTiming: String
    public let allowInTrial: Bool
    public let allowDoubleSettlement: Bool
    public let hudUnlockNotificationOnly: Bool
    public let sharks: [CrownSharkEntryConfig]
}

public struct AdProvidersConfig: Decodable, Sendable {
    public let admobAppId: String
    public let admobRewardedAdUnitId: String
    public let admobInterstitialAdUnitId: String
    public let admobIosBackupRewardedAdUnitId: String
    public let h5ClientId: String
    public let imaVastTagUrl: String
    public let fallbackVideoStreamUrl: String
}

public struct DoubleSettlementAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
    public let multiplier: Double
    public let excludeCrownAndTrial: Bool
    public let minNetPositiveFloor: Int
}

public struct SupplyDropRowRewardConfig: Decodable, Sendable {
    public let row: Int
    public let generation: Int
    public let coins: Int
    public let genes: Int
}

public struct SupplyDropAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
    public let rewardsByMaxUnlockedRow: [SupplyDropRowRewardConfig]
}

public struct ReviveAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
    public let maxPerRun: Int
    public let hpRestorePct: Double
    public let energyRestorePct: Double
    public let frenzyDurationSec: Double
    public let invulnDurationSec: Double
    public let grantFrenzyStack: Bool
}

public struct TrialSharkAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
    public let targetMode: String
    public let fallbackSharkId: String
    public let trialUpgradeLevel: Int
    public let trialInRunLevel: Int
    public let initialFrenzyDurationSec: Double
}

public struct GoldFrenzyAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
}

public struct InterstitialAdConfig: Decodable, Sendable {
    public let enabled: Bool
    public let cooldownSec: Double
    public let dailyCap: Int
    public let starterProtectedRuns: Int
}

public struct AdPlacementsConfig: Decodable, Sendable {
    public let DOUBLE_SETTLEMENT: DoubleSettlementAdConfig
    public let SUPPLY_DROP: SupplyDropAdConfig
    public let REVIVE: ReviveAdConfig
    public let TRIAL_SHARK: TrialSharkAdConfig
    public let GOLD_FRENZY: GoldFrenzyAdConfig
    public let INTERSTITIAL: InterstitialAdConfig
}

public struct OnboardingStarterGiftConfig: Decodable, Sendable {
    public let enabled: Bool
    public let coins: Int
    public let genes: Int
    public let oneTimeOnly: Bool
}

public struct DiamondRechargeTierConfig: Decodable, Sendable {
    public let id: String
    public let appleProductId: String?
    public let diamonds: Int
    public let bonusDiamonds: Int
    public let firstRechargeMultiplier: Int
    public let priceKey: String
    public let nameKey: String
    public let badgeKey: String?
}

public struct DiamondGeneBundleConfig: Decodable, Sendable {
    public let id: String
    public let diamondCost: Int
    public let genes: Int
    public let bonusPct: Int
    public let nameKey: String
    public let descKey: String
    public let badgeKey: String?
}

public struct DiamondShopConfig: Decodable, Sendable {
    public let starterDiamonds: Int
    public let rechargeTiers: [DiamondRechargeTierConfig]
    public let geneBundles: [DiamondGeneBundleConfig]
}

public struct AdsAndMonetizationConfigTable: Decodable, Sendable {
    public let schemaVersion: Int
    public let providers: AdProvidersConfig
    public let placements: AdPlacementsConfig
    public let onboardingStarterGift: OnboardingStarterGiftConfig
    public let diamondShopConfig: DiamondShopConfig?
}

public struct DailyRewardSlotPairConfig: Decodable, Sendable {
    public let diamonds: Int
    public let coins: Int
    public let genes: Int

    private enum CodingKeys: String, CodingKey {
        case diamonds, coins, genes
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.diamonds = (try? c.decode(Int.self, forKey: .diamonds)) ?? 0
        self.coins = (try? c.decode(Int.self, forKey: .coins)) ?? 0
        self.genes = (try? c.decode(Int.self, forKey: .genes)) ?? 0
    }
}

public struct DailyGenerationRewardConfig: Decodable, Sendable {
    public let generation: Int
    public let row: Int
    public let nameZh: String
    public let nameEn: String
    public let slot1Diamonds: Int
    public let slot1Coins: Int
    public let slot1Genes: Int
    public let slot2Diamonds: Int
    public let slot2Coins: Int
    public let slot2Genes: Int
    public let slot3Diamonds: Int
    public let slot3Coins: Int
    public let slot3Genes: Int
    public let bonusChestDiamonds: Int
    public let bonusChestCoins: Int
    public let bonusChestGenes: Int
    public let totalDailyDiamonds: Int
    public let totalDailyCoins: Int
    public let totalDailyGenes: Int

    private enum CodingKeys: String, CodingKey {
        case generation, row, nameZh, nameEn
        case slot1, slot2, slot3, bonusChest
        case slot1Diamonds, slot1Coins, slot1Genes
        case slot2Diamonds, slot2Coins, slot2Genes
        case slot3Diamonds, slot3Coins, slot3Genes
        case bonusChestDiamonds, bonusChestCoins, bonusChestGenes
        case totalDailyDiamonds, totalDailyCoins, totalDailyGenes
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let gen = try c.decode(Int.self, forKey: .generation)
        self.generation = gen
        self.row = (try? c.decode(Int.self, forKey: .row)) ?? max(0, gen - 1)
        self.nameZh = (try? c.decode(String.self, forKey: .nameZh)) ?? "G\(gen)"
        self.nameEn = (try? c.decode(String.self, forKey: .nameEn)) ?? "G\(gen)"

        if let s1 = try? c.decode(DailyRewardSlotPairConfig.self, forKey: .slot1),
           let s2 = try? c.decode(DailyRewardSlotPairConfig.self, forKey: .slot2),
           let s3 = try? c.decode(DailyRewardSlotPairConfig.self, forKey: .slot3),
           let bc = try? c.decode(DailyRewardSlotPairConfig.self, forKey: .bonusChest) {
            self.slot1Diamonds = s1.diamonds
            self.slot1Coins = s1.coins
            self.slot1Genes = s1.genes
            self.slot2Diamonds = s2.diamonds
            self.slot2Coins = s2.coins
            self.slot2Genes = s2.genes
            self.slot3Diamonds = s3.diamonds
            self.slot3Coins = s3.coins
            self.slot3Genes = s3.genes
            self.bonusChestDiamonds = bc.diamonds
            self.bonusChestCoins = bc.coins
            self.bonusChestGenes = bc.genes
        } else {
            self.slot1Diamonds = (try? c.decode(Int.self, forKey: .slot1Diamonds)) ?? 3
            self.slot1Coins = (try? c.decode(Int.self, forKey: .slot1Coins)) ?? 0
            self.slot1Genes = (try? c.decode(Int.self, forKey: .slot1Genes)) ?? 0
            self.slot2Diamonds = (try? c.decode(Int.self, forKey: .slot2Diamonds)) ?? 4
            self.slot2Coins = (try? c.decode(Int.self, forKey: .slot2Coins)) ?? 0
            self.slot2Genes = (try? c.decode(Int.self, forKey: .slot2Genes)) ?? 0
            self.slot3Diamonds = (try? c.decode(Int.self, forKey: .slot3Diamonds)) ?? 6
            self.slot3Coins = (try? c.decode(Int.self, forKey: .slot3Coins)) ?? 0
            self.slot3Genes = (try? c.decode(Int.self, forKey: .slot3Genes)) ?? 0
            self.bonusChestDiamonds = (try? c.decode(Int.self, forKey: .bonusChestDiamonds)) ?? 7
            self.bonusChestCoins = (try? c.decode(Int.self, forKey: .bonusChestCoins)) ?? 0
            self.bonusChestGenes = (try? c.decode(Int.self, forKey: .bonusChestGenes)) ?? 0
        }
        self.totalDailyDiamonds = (try? c.decode(Int.self, forKey: .totalDailyDiamonds))
            ?? (self.slot1Diamonds + self.slot2Diamonds + self.slot3Diamonds + self.bonusChestDiamonds)
        self.totalDailyCoins = (try? c.decode(Int.self, forKey: .totalDailyCoins))
            ?? (self.slot1Coins + self.slot2Coins + self.slot3Coins + self.bonusChestCoins)
        self.totalDailyGenes = (try? c.decode(Int.self, forKey: .totalDailyGenes))
            ?? (self.slot1Genes + self.slot2Genes + self.slot3Genes + self.bonusChestGenes)
    }
}

public struct DailyMissionTemplateConfig: Decodable, Sendable {
    public let id: String
    public let slotPool: Int
    public let metric: String
    public let mode: String
    public let icon: String
    public let titleZh: String
    public let titleEn: String
    public let descZh: String
    public let descEn: String
    public let targetsByGen: [Int]
    public let minRequiredGen: Int
    public let minRequiredBodyLengthM: Double

    private enum CodingKeys: String, CodingKey {
        case id, slotPool, slotTier, metric, mode, icon, iconKey
        case titleZh, nameZh, titleEn, nameEn, descZh, descEn
        case targetsByGen, minRequiredGen, minRequiredBodyLengthM
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.id = try c.decode(String.self, forKey: .id)
        self.slotPool = (try? c.decode(Int.self, forKey: .slotTier))
            ?? (try? c.decode(Int.self, forKey: .slotPool))
            ?? 1
        self.metric = try c.decode(String.self, forKey: .metric)
        self.mode = (try? c.decode(String.self, forKey: .mode)) ?? "ACCUMULATE"
        self.icon = (try? c.decode(String.self, forKey: .iconKey))
            ?? (try? c.decode(String.self, forKey: .icon))
            ?? "UI_ICON_BOUNTY_TARGET"
        self.titleZh = (try? c.decode(String.self, forKey: .nameZh))
            ?? (try? c.decode(String.self, forKey: .titleZh))
            ?? ""
        self.titleEn = (try? c.decode(String.self, forKey: .nameEn))
            ?? (try? c.decode(String.self, forKey: .titleEn))
            ?? ""
        self.descZh = try c.decode(String.self, forKey: .descZh)
        self.descEn = try c.decode(String.self, forKey: .descEn)
        self.targetsByGen = try c.decode([Int].self, forKey: .targetsByGen)
        self.minRequiredGen = (try? c.decode(Int.self, forKey: .minRequiredGen)) ?? 1
        self.minRequiredBodyLengthM = (try? c.decode(Double.self, forKey: .minRequiredBodyLengthM)) ?? 0.0
    }
}

public struct DailyMissionsConfigSection: Decodable, Sendable {
    public let slotsPerDay: Int
    public let freeRefreshesPerDay: Int
    public let adRefreshesPerDay: Int
    public let generationRewards: [DailyGenerationRewardConfig]
    public let templates: [DailyMissionTemplateConfig]

    private enum CodingKeys: String, CodingKey {
        case slotsPerDay, freeRefreshesPerDay, adRefreshesPerDay
        case generationRewards, rewardsByGeneration, templates
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.slotsPerDay = (try? c.decode(Int.self, forKey: .slotsPerDay)) ?? 3
        self.freeRefreshesPerDay = (try? c.decode(Int.self, forKey: .freeRefreshesPerDay)) ?? 1
        self.adRefreshesPerDay = (try? c.decode(Int.self, forKey: .adRefreshesPerDay)) ?? 3
        if let rewards = try? c.decode([DailyGenerationRewardConfig].self, forKey: .rewardsByGeneration) {
            self.generationRewards = rewards
        } else {
            self.generationRewards = try c.decode([DailyGenerationRewardConfig].self, forKey: .generationRewards)
        }
        self.templates = try c.decode([DailyMissionTemplateConfig].self, forKey: .templates)
    }
}

public struct AchievementTierConfig: Decodable, Sendable {
    public let tier: Int
    public let tierNameZh: String
    public let tierNameEn: String
    public let target: Int
    public let rewardDiamonds: Int
    public let rewardCoins: Int
    public let rewardGenes: Int

    private enum CodingKeys: String, CodingKey {
        case tier, tierNameZh, titleZh, tierNameEn, titleEn, target
        case rewardDiamonds, diamondReward, rewardCoins, coinReward, rewardGenes, geneReward
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.tier = try c.decode(Int.self, forKey: .tier)
        self.tierNameZh = (try? c.decode(String.self, forKey: .titleZh))
            ?? (try? c.decode(String.self, forKey: .tierNameZh))
            ?? ""
        self.tierNameEn = (try? c.decode(String.self, forKey: .titleEn))
            ?? (try? c.decode(String.self, forKey: .tierNameEn))
            ?? ""
        self.target = try c.decode(Int.self, forKey: .target)
        self.rewardDiamonds = (try? c.decode(Int.self, forKey: .diamondReward))
            ?? (try? c.decode(Int.self, forKey: .rewardDiamonds))
            ?? 0
        self.rewardCoins = (try? c.decode(Int.self, forKey: .coinReward))
            ?? (try? c.decode(Int.self, forKey: .rewardCoins))
            ?? 0
        self.rewardGenes = (try? c.decode(Int.self, forKey: .geneReward))
            ?? (try? c.decode(Int.self, forKey: .rewardGenes))
            ?? 0
    }
}

public struct AchievementConfig: Decodable, Sendable {
    public let id: String
    public let category: String
    public let metric: String
    public let icon: String
    public let titleZh: String
    public let titleEn: String
    public let descZh: String
    public let descEn: String
    public let tiers: [AchievementTierConfig]

    private enum CodingKeys: String, CodingKey {
        case id, category, metric, icon, iconKey
        case titleZh, nameZh, titleEn, nameEn, descZh, descEn, tiers
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.id = try c.decode(String.self, forKey: .id)
        self.category = try c.decode(String.self, forKey: .category)
        self.metric = try c.decode(String.self, forKey: .metric)
        self.icon = (try? c.decode(String.self, forKey: .iconKey))
            ?? (try? c.decode(String.self, forKey: .icon))
            ?? "UI_ICON_SCORE_TROPHY"
        self.titleZh = (try? c.decode(String.self, forKey: .nameZh))
            ?? (try? c.decode(String.self, forKey: .titleZh))
            ?? ""
        self.titleEn = (try? c.decode(String.self, forKey: .nameEn))
            ?? (try? c.decode(String.self, forKey: .titleEn))
            ?? ""
        self.descZh = try c.decode(String.self, forKey: .descZh)
        self.descEn = try c.decode(String.self, forKey: .descEn)
        self.tiers = try c.decode([AchievementTierConfig].self, forKey: .tiers)
    }
}

public struct AchievementsConfigSection: Decodable, Sendable {
    public let totalBudgetDiamonds: Int
    public let totalBudgetCoins: Int
    public let totalBudgetGenes: Int
    public let items: [AchievementConfig]

    private enum CodingKeys: String, CodingKey {
        case totalBudgetDiamonds, totalBudgetCoins, totalBudgetGenes, items
    }

    public init(from decoder: Decoder) throws {
        if let single = try? decoder.singleValueContainer(),
           let arrayItems = try? single.decode([AchievementConfig].self) {
            self.items = arrayItems
            self.totalBudgetDiamonds = arrayItems.reduce(0) { acc, a in
                acc + a.tiers.reduce(0) { $0 + $1.rewardDiamonds }
            }
            self.totalBudgetCoins = arrayItems.reduce(0) { acc, a in
                acc + a.tiers.reduce(0) { $0 + $1.rewardCoins }
            }
            self.totalBudgetGenes = arrayItems.reduce(0) { acc, a in
                acc + a.tiers.reduce(0) { $0 + $1.rewardGenes }
            }
            return
        }
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let decodedItems = try c.decode([AchievementConfig].self, forKey: .items)
        self.items = decodedItems
        self.totalBudgetDiamonds = (try? c.decode(Int.self, forKey: .totalBudgetDiamonds))
            ?? decodedItems.reduce(0) { acc, a in acc + a.tiers.reduce(0) { $0 + $1.rewardDiamonds } }
        self.totalBudgetCoins = (try? c.decode(Int.self, forKey: .totalBudgetCoins))
            ?? decodedItems.reduce(0) { acc, a in acc + a.tiers.reduce(0) { $0 + $1.rewardCoins } }
        self.totalBudgetGenes = (try? c.decode(Int.self, forKey: .totalBudgetGenes))
            ?? decodedItems.reduce(0) { acc, a in acc + a.tiers.reduce(0) { $0 + $1.rewardGenes } }
    }
}

public struct RetentionConfigTable: Decodable, Sendable {
    public let schemaVersion: Int
    public let dailyMissions: DailyMissionsConfigSection
    public let achievements: AchievementsConfigSection
}

// MARK: - Singleton Registry

public enum DomainConfigs {
    private static func locateResourceURL(named name: String) -> URL {
        #if SWIFT_PACKAGE
        if let url = Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Assets") {
            return url
        }
        if let url = Bundle.module.url(forResource: name, withExtension: "json") {
            return url
        }
        #endif
        if let url = Bundle.main.url(forResource: name, withExtension: "json", subdirectory: "Assets") {
            return url
        }
        if let url = Bundle.main.url(forResource: name, withExtension: "json") {
            return url
        }
        if let url = Bundle.main.url(forResource: name, withExtension: "json", subdirectory: "Resources/Assets") {
            return url
        }
        let sourceDir = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        let devAssetURL = sourceDir
            .appendingPathComponent("Resources")
            .appendingPathComponent("Assets")
            .appendingPathComponent("\(name).json")
        if FileManager.default.fileExists(atPath: devAssetURL.path) {
            return devAssetURL
        }
        let sharedConfigURL = sourceDir
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("shared")
            .appendingPathComponent("configs")
            .appendingPathComponent("\(name).json")
        if FileManager.default.fileExists(atPath: sharedConfigURL.path) {
            return sharedConfigURL
        }
        fatalError("[DomainConfigs] Missing bundled \(name).json. Run `npm run sync:ios` first.")
    }

    private static func decodeJSON<T: Decodable>(_ name: String, as type: T.Type) -> T {
        let url = locateResourceURL(named: name)
        do {
            let data = try Data(contentsOf: url)
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            fatalError("[DomainConfigs] Failed to decode \(name).json at \(url.path): \(error)")
        }
    }

    public static let worldAndProgression: WorldAndProgressionConfig = decodeJSON(
        "world_and_progression_config",
        as: WorldAndProgressionConfig.self
    )
    public static let sharkEvolution: SharkEvolutionConfigTable = decodeJSON(
        "shark_evolution_config",
        as: SharkEvolutionConfigTable.self
    )
    public static let preyEcology: PreyEcologyConfigTable = decodeJSON(
        "prey_ecology_config",
        as: PreyEcologyConfigTable.self
    )
    public static let economyPredation: EconomyPredationConfig = decodeJSON(
        "economy_predation_config",
        as: EconomyPredationConfig.self
    )
    public static let crownMastery: CrownMasteryConfigTable = decodeJSON(
        "crown_mastery_config",
        as: CrownMasteryConfigTable.self
    )
    public static let adsAndMonetization: AdsAndMonetizationConfigTable = decodeJSON(
        "ads_and_monetization_config",
        as: AdsAndMonetizationConfigTable.self
    )
    public static let retentionMissionsAchievements: RetentionConfigTable = decodeJSON(
        "retention_missions_achievements_config",
        as: RetentionConfigTable.self
    )

    public static let sharkTraitsById: [String: SharkTraitsConfig] = Dictionary(
        uniqueKeysWithValues: sharkEvolution.sharks.map { ($0.id, $0.traits) }
    )

    public static let crownBySharkId: [String: [CrownTierConfigEntry]] = Dictionary(
        uniqueKeysWithValues: crownMastery.sharks.map { ($0.sharkId, $0.tiers) }
    )

    public static func defaultTraits() -> SharkTraitsConfig {
        SharkTraitsConfig(
            coinYieldTraitMult: 1.0,
            geneYieldTraitMult: 1.0,
            bossRewardMult: 1.0,
            specialPreyScoreMult: 1.0,
            frenzyDurationBonus: 0.0,
            jawSuctionMult: 1.0,
            damageTakenMult: 1.0,
            mineDamageTakenMult: 1.0,
            knockbackMult: 1.0,
            boostRegenMult: 1.0,
            killEnergyBonus: 0,
            maxComboBonus: 1.0,
            goldenMutantReduction: 0,
            canEatMines: false
        )
    }

    public static func supplyDropReward(forMaxUnlockedRow row: Int) -> SupplyDropRowRewardConfig {
        let table = adsAndMonetization.placements.SUPPLY_DROP.rewardsByMaxUnlockedRow
        let idx = max(0, min(table.count - 1, row))
        return table[idx]
    }

    public static func maxUnlockedRow(unlockedSharkIds: [String]) -> Int {
        let unlockedSet = Set(unlockedSharkIds)
        var maxRow = 0
        for s in sharkEvolution.sharks where unlockedSet.contains(s.id) {
            if s.row > maxRow { maxRow = s.row }
        }
        return maxRow
    }

    public static func trialTargetSharkForm(unlockedSharkIds: [String]) -> SharkFormConfig {
        let cfg = adsAndMonetization.placements.TRIAL_SHARK
        let unlockedSet = Set(unlockedSharkIds)
        if cfg.targetMode == "next_unowned_shark",
           let nextUnowned = GameConfigGenerated.sharkForms.first(where: { !unlockedSet.contains($0.id) }) {
            return nextUnowned
        }
        return GameConfigGenerated.sharkForms.first(where: { $0.id == cfg.fallbackSharkId })
            ?? GameConfigGenerated.sharkForms.last
            ?? GameConfigGenerated.sharkForms[0]
    }
}
