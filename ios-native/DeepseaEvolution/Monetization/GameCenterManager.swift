import Foundation
import UIKit
#if canImport(GameKit)
import GameKit
#endif

/// Apple Game Center Leaderboard Identifiers (`com.deepsea.evolution.leaderboard.*`).
/// - Designed with open-ended upper bounds (App Store Connect Score Range Max left unbounded / `100,000+`, Sort: `High to Low`, Submission: `Best Score`)
///   so future content expansions (e.g. 48 -> 60+ sharks or 234 -> 300+ marine species) remain 100% backward-compatible without changing leaderboard IDs.
public enum GameCenterLeaderboardKind: String, CaseIterable, Sendable {
    /// Highest single-run formal hunting score.
    case highScore = "com.deepsea.evolution.leaderboard.high_score"
    /// Deepest formal ocean depth reached in meters (`0 ~ 11,000m+`).
    case maxDepthMeters = "com.deepsea.evolution.leaderboard.max_depth_m"
    /// Lifetime marine creatures devoured in formal runs.
    case totalPreyDevoured = "com.deepsea.evolution.leaderboard.total_prey_eaten"
    /// Total Shark Mastery Crowns earned across all unlocked sharks (Bronze=1, Silver=2, Gold=3).
    case totalMasteryCrowns = "com.deepsea.evolution.leaderboard.mastery_crowns"
    /// Expansion-safe Shark Evolution Atlas Level Score: sum of body upgrade levels (`Lv.1~10`) across all unlocked sharks (`10 ~ 480` in v1.0, scales seamlessly as new sharks are added).
    case sharkAtlasLevelScore = "com.deepsea.evolution.leaderboard.shark_atlas_level"
    /// Expansion-safe Marine Prey Ecology Mastery Stars: sum of 3-stage mastery tiers (`Stage 1 >=10 = 1★`, `Stage 2 >=99 = 2★`, `Stage 3 >=199 = 3★`) across all non-hazard species (`0 ~ 702★` in v1.0, scales seamlessly as new species are added).
    case preyAtlasMasteryStars = "com.deepsea.evolution.leaderboard.prey_atlas_mastery"
}

/// Expansion-safe Game Center standalone collection achievement identifiers with fixed numerical milestones
/// (so 100% completion remains deterministic even if total species or sharks expand in future updates).
public enum GameCenterCollectionAchievementKind: String, CaseIterable, Sendable {
    /// Discover 234 marine species at Stage 1 (`>= 10` devoured -> unlocks color specimen & ecological archive).
    case preySpeciesDiscovered234 = "com.deepsea.evolution.ach.ach_prey_species_discovered"
    /// Master 234 marine species at Stage 3 Royal Gold Frame (`>= 199` devoured -> unlocks Gold Frame & one-time gene reward).
    case preyGoldMastery234 = "com.deepsea.evolution.ach.ach_prey_gold_mastery"
}

/// Production Apple Game Center Manager (GameKit Authentication, Access Point, 6 Leaderboards & 14 Career/Collection Honors Sync).
/// - Authenticates `GKLocalPlayer.local` non-blockingly on app launch and keeps `GKAccessPoint.shared` hidden during active combat.
/// - Maps all 12 in-game 5-tier Career Achievements (`ACH_UNLOCK_SHARKS`, `ACH_UPGRADE_LEVELS`, etc.) plus 2 expansion-safe Prey Atlas collection achievements (`ach_prey_species_discovered`, `ach_prey_gold_mastery`) to `0.0 ... 100.0` `percentComplete`.
/// - Strictly respects Rule 7 (`PermanentProgressEligibility`): never submits Trial run scores, depths, or collection progress to Game Center.
@MainActor
public final class GameCenterManager: NSObject, ObservableObject {
    public static let shared = GameCenterManager()

    public static let achievementPrefix = "com.deepsea.evolution.ach."
    /// Fixed baseline species count for v1.0 collection achievements so future species additions never regress existing players' percentage.
    public static let v1BaselinePreySpeciesTarget: Int = 234

    @Published public private(set) var isAuthenticated: Bool = false
    @Published public private(set) var playerDisplayName: String = ""
    @Published public private(set) var isAuthenticating: Bool = false

    private var hasStartedAuthentication: Bool = false
    /// Cached GameKit sign-in sheet returned when the device is not signed into Game Center.
    /// Kept silent on app launch so players can enjoy 100% of the game without logging in,
    /// and presented on-demand only if the player taps the Game Center button.
    private var pendingAuthViewController: UIViewController? = nil
    /// Whether the user explicitly tapped the Game Center button and wants the sign-in sheet if unauthenticated.
    private var shouldPresentAuthSheetOnReady: Bool = false
    /// Caches highest reported achievement percentage (`0...100`) per Game Center achievement ID in the current session to avoid redundant network submissions.
    private var lastReportedPercentByAchievementId: [String: Double] = [:]

    public override init() {
        super.init()
    }

    // MARK: - Pure Identifier & Expansion-Safe Collection Scoring (Unit-Testable)

    /// Converts an in-game achievement ID (e.g. `"ACH_UNLOCK_SHARKS"`) to its App Store Connect Game Center Achievement ID (`"com.deepsea.evolution.ach.ach_unlock_sharks"`).
    public nonisolated static func appleAchievementId(for achievementId: String) -> String {
        let normalized = achievementId
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
        if normalized.hasPrefix(achievementPrefix) {
            return normalized
        }
        return "\(achievementPrefix)\(normalized)"
    }

    /// Computes the expansion-safe Shark Evolution Atlas Level Score (`sum of unlocked shark upgrade levels Lv.1~10`, `1 ~ 480+`).
    /// Every newly unlocked shark adds `+1`, and every body upgrade level adds `+1` up to `+10` per shark.
    public nonisolated static func computeSharkAtlasLevelScore(save: SharkMetaSaveData) -> Int {
        return max(1, GameRules.getAchievementMetricValue(save: save, metric: "TOTAL_UPGRADE_LEVELS"))
    }

    /// Computes the expansion-safe Marine Prey Ecology Mastery Stars (`sum of 0..3 mastery stages across all non-hazard species`, `0 ~ 702+`).
    /// Equivalently equals `stage1Count + stage2Count + stage3Count` from `GameRules.getPreyAtlasStageCounts`.
    public nonisolated static func computePreyAtlasMasteryStars(save: SharkMetaSaveData) -> Int {
        let counts = GameRules.getPreyAtlasStageCounts(preyEatenCounts: save.preyEatenCounts)
        return max(0, counts.stage1Count + counts.stage2Count + counts.stage3Count)
    }

    /// Computes the continuous `0.0 ... 100.0` completion percentage for a 5-tier career achievement based on `SharkMetaSaveData`.
    /// Each of the 5 tiers contributes `20%` when reached, with smooth linear interpolation between tier thresholds.
    public nonisolated static func computeAchievementPercentComplete(
        achievement: AchievementConfig,
        save: SharkMetaSaveData
    ) -> Double {
        let tiers = achievement.tiers.sorted { $0.tier < $1.tier }
        guard !tiers.isEmpty else { return 0.0 }

        let currentVal = Double(max(0, GameRules.getAchievementMetricValue(save: save, metric: achievement.metric)))
        let tierCount = Double(tiers.count)
        let slicePct = 100.0 / tierCount

        var totalPct = 0.0
        var prevTarget = 0.0

        for tierSpec in tiers {
            let target = Double(max(1, tierSpec.target))
            if currentVal >= target {
                totalPct += slicePct
                prevTarget = target
            } else {
                let span = max(1.0, target - prevTarget)
                let partial = max(0.0, min(1.0, (currentVal - prevTarget) / span))
                totalPct += partial * slicePct
                break
            }
        }

        return max(0.0, min(100.0, (totalPct * 100.0).rounded() / 100.0))
    }

    /// Computes the full snapshot of all 14 Game Center achievements (`12` 5-tier Career Honors + `2` Prey Atlas Collection Achievements) for a save state.
    public nonisolated static func buildAllAchievementsProgressSnapshot(save: SharkMetaSaveData) -> [String: Double] {
        var snapshot: [String: Double] = [:]
        for item in DomainConfigs.retentionMissionsAchievements.achievements.items {
            let gcId = appleAchievementId(for: item.id)
            snapshot[gcId] = computeAchievementPercentComplete(achievement: item, save: save)
        }

        // Expansion-safe Prey Atlas collection achievements anchored to fixed milestone target (234 species)
        let stageCounts = GameRules.getPreyAtlasStageCounts(preyEatenCounts: save.preyEatenCounts)
        let denom = Double(max(1, v1BaselinePreySpeciesTarget))
        let stage1Pct = max(0.0, min(100.0, ((Double(stageCounts.stage1Count) / denom) * 10000.0).rounded() / 100.0))
        let stage3Pct = max(0.0, min(100.0, ((Double(stageCounts.stage3Count) / denom) * 10000.0).rounded() / 100.0))

        snapshot[GameCenterCollectionAchievementKind.preySpeciesDiscovered234.rawValue] = stage1Pct
        snapshot[GameCenterCollectionAchievementKind.preyGoldMastery234.rawValue] = stage3Pct

        return snapshot
    }

    /// Computes all 6 Game Center leaderboard scores from `SharkMetaSaveData` and an optional latest formal run score.
    public nonisolated static func buildLeaderboardScoresSnapshot(
        save: SharkMetaSaveData,
        latestFormalRunScore: Int = 0
    ) -> [GameCenterLeaderboardKind: Int] {
        let bestSavedSharkScore = save.sharkBestScores.values.max() ?? 0
        let bestScore = max(0, max(bestSavedSharkScore, latestFormalRunScore))
        let maxDepthM = max(0, Int(save.maxDepthReached.rounded()))
        let totalPrey = max(0, save.lifetimeStats?.totalPreyEaten ?? 0)
        let totalCrowns = max(0, GameRules.getAchievementMetricValue(save: save, metric: "TOTAL_MASTERY_CROWNS"))
        let sharkAtlasScore = computeSharkAtlasLevelScore(save: save)
        let preyMasteryStars = computePreyAtlasMasteryStars(save: save)

        return [
            .highScore: bestScore,
            .maxDepthMeters: maxDepthM,
            .totalPreyDevoured: totalPrey,
            .totalMasteryCrowns: totalCrowns,
            .sharkAtlasLevelScore: sharkAtlasScore,
            .preyAtlasMasteryStars: preyMasteryStars
        ]
    }

    // MARK: - Authentication & GKAccessPoint

    public func authenticateLocalPlayerIfNeeded(
        initialSave: SharkMetaSaveData? = nil,
        presentSignInIfNeeded: Bool = false
    ) {
        #if canImport(GameKit)
        if presentSignInIfNeeded {
            shouldPresentAuthSheetOnReady = true
            if let cachedVC = pendingAuthViewController {
                pendingAuthViewController = nil
                shouldPresentAuthSheetOnReady = false
                presentViewControllerOnTop(cachedVC)
                return
            }
        }
        guard !hasStartedAuthentication else { return }
        hasStartedAuthentication = true
        isAuthenticating = true

        let localPlayer = GKLocalPlayer.local
        localPlayer.authenticateHandler = { [weak self] viewController, error in
            Task { @MainActor [weak self] in
                guard let self = self else { return }
                self.isAuthenticating = false

                if let vc = viewController {
                    // Never force a login sheet on app launch: cache it silently so guest/offline players
                    // can play the entire game without signing in, and only present it if the player taps Game Center.
                    if self.shouldPresentAuthSheetOnReady {
                        self.shouldPresentAuthSheetOnReady = false
                        self.pendingAuthViewController = nil
                        self.presentViewControllerOnTop(vc)
                    } else {
                        self.pendingAuthViewController = vc
                    }
                    return
                }

                self.pendingAuthViewController = nil
                self.shouldPresentAuthSheetOnReady = false

                if let error = error {
                    #if DEBUG
                    print("[GameCenter] Authentication note: \(error.localizedDescription)")
                    #endif
                }

                self.isAuthenticated = localPlayer.isAuthenticated
                self.playerDisplayName = localPlayer.isAuthenticated ? localPlayer.displayName : ""

                // Keep GKAccessPoint hidden by default so it never overlaps our custom 6-medallion HUD or sonar joystick
                GKAccessPoint.shared.isActive = false

                if localPlayer.isAuthenticated, let save = initialSave {
                    self.syncAllProgressToGameCenter(
                        save: save,
                        runContext: PermanentProgressRunContext(isTrial: false, activeInRun: false)
                    )
                }
            }
        }
        #endif
    }

    // MARK: - Leaderboard & Achievement Submission (Guarded by Rule 7)

    public func syncAllProgressToGameCenter(
        save: SharkMetaSaveData,
        runContext: PermanentProgressRunContext,
        latestRunScore: Int = 0
    ) {
        let eligibility = GameRules.getPermanentProgressEligibility(runContext)
        guard eligibility.eligible else {
            // Rule 7: Never submit Trial run data to Game Center
            return
        }

        #if canImport(GameKit)
        guard GKLocalPlayer.local.isAuthenticated else { return }

        // 1. Submit all 6 Leaderboards (High Score, Max Depth, Total Prey, Mastery Crowns, Shark Atlas Level Score, Prey Atlas Mastery Stars)
        let lbSnapshot = Self.buildLeaderboardScoresSnapshot(
            save: save,
            latestFormalRunScore: eligibility.allowRunRecords ? latestRunScore : 0
        )
        for (kind, scoreValue) in lbSnapshot where scoreValue > 0 {
            GKLeaderboard.submitScore(
                scoreValue,
                context: 0,
                player: GKLocalPlayer.local,
                leaderboardIDs: [kind.rawValue]
            ) { error in
                #if DEBUG
                if let error = error {
                    print("[GameCenter] Leaderboard (\(kind.rawValue)) submit note: \(error.localizedDescription)")
                }
                #endif
            }
        }

        // 2. Submit all 14 Achievements (12 Career Honors + 2 Prey Atlas Collection Achievements)
        guard eligibility.allowAchievements else { return }
        let achSnapshot = Self.buildAllAchievementsProgressSnapshot(save: save)
        var achievementsToReport: [GKAchievement] = []

        for (gcId, pct) in achSnapshot where pct > 0.0 {
            let previousPct = lastReportedPercentByAchievementId[gcId] ?? 0.0
            if pct > previousPct {
                let gkAch = GKAchievement(identifier: gcId)
                gkAch.percentComplete = pct
                gkAch.showsCompletionBanner = true
                achievementsToReport.append(gkAch)
                lastReportedPercentByAchievementId[gcId] = pct
            }
        }

        if !achievementsToReport.isEmpty {
            GKAchievement.report(achievementsToReport) { error in
                #if DEBUG
                if let error = error {
                    print("[GameCenter] Achievement report note: \(error.localizedDescription)")
                }
                #endif
            }
        }
        #endif
    }

    // MARK: - Present Native Game Center Dashboard

    @discardableResult
    public func presentDashboard(state: GKGameCenterViewControllerStateType = .default) -> Bool {
        #if canImport(GameKit)
        guard GKLocalPlayer.local.isAuthenticated else {
            if let cachedVC = pendingAuthViewController {
                pendingAuthViewController = nil
                shouldPresentAuthSheetOnReady = false
                presentViewControllerOnTop(cachedVC)
            } else {
                hasStartedAuthentication = false
                authenticateLocalPlayerIfNeeded(presentSignInIfNeeded: true)
            }
            return false
        }
        let gcVC: GKGameCenterViewController
        switch state {
        case .leaderboards:
            gcVC = GKGameCenterViewController(
                leaderboardID: GameCenterLeaderboardKind.highScore.rawValue,
                playerScope: .global,
                timeScope: .allTime
            )
        case .achievements:
            gcVC = GKGameCenterViewController(state: .achievements)
        case .default:
            gcVC = GKGameCenterViewController(state: .default)
        }
        gcVC.gameCenterDelegate = self
        presentViewControllerOnTop(gcVC)
        return true
        #else
        return false
        #endif
    }

    public enum GKGameCenterViewControllerStateType: Sendable {
        case `default`
        case leaderboards
        case achievements
    }

    private func presentViewControllerOnTop(_ viewController: UIViewController) {
        guard let topVC = Self.topMostViewController(), topVC.presentedViewController == nil else { return }
        topVC.present(viewController, animated: true)
    }

    private static func topMostViewController() -> UIViewController? {
        for scene in UIApplication.shared.connectedScenes {
            guard let windowScene = scene as? UIWindowScene else { continue }
            if let keyWindow = windowScene.windows.first(where: \.isKeyWindow) ?? windowScene.windows.first,
               var top = keyWindow.rootViewController {
                while let presented = top.presentedViewController {
                    top = presented
                }
                return top
            }
        }
        return nil
    }
}

#if canImport(GameKit)
extension GameCenterManager: GKGameCenterControllerDelegate {
    nonisolated public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        Task { @MainActor in
            gameCenterViewController.dismiss(animated: true)
        }
    }
}
#endif
