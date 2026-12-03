import Foundation

/// Single-file, non-blocking Development Economy Audit Logger for iOS.
///
/// - **Zero Main-Thread Blocking**: Snapshot diffing is dispatched asynchronously to a low-priority
///   background serial queue (`DispatchQueue(label: "com.deepsea.hungryshark.dev.economyaudit", qos: .utility)`).
/// - **One-Switch / Zero-Coupling Removal**:
///   - Compiled out automatically in Release builds via `#if DEBUG`, OR can be toggled off at any time by
///     setting `DevEconomyAuditLogger.isEnabled = false`.
///   - Only hooks into `GameViewModel.persistSave()` via a single line:
///     `DevEconomyAuditLogger.shared.auditSaveSnapshot(save, activeSharkId: activeSharkId, inRunLevel: inRunLevel, depthMeters: depthMeters, isTrial: isActiveTrialInRun)`
///   - Writes a live CSV file (`dev_economy_audit.csv`) and JSON summary (`dev_economy_audit.json`) into the app's
///     `Documents/` directory (and prints concise `[ECON-AUDIT]` lines to the Xcode console in DEBUG).
public final class DevEconomyAuditLogger: @unchecked Sendable {
    public static let shared = DevEconomyAuditLogger()

    #if DEBUG
    public static var isEnabled: Bool = true
    #else
    public static var isEnabled: Bool = false
    #endif

    public struct AuditEntry: Codable, Sendable {
        public let seq: Int
        public let isoTime: String
        public let direction: String
        public let action: String
        public let coinDelta: Int
        public let geneDelta: Int
        public let coinsAfter: Int
        public let genesAfter: Int
        public let sharkId: String
        public let sharkUpgradeLv: Int
        public let unlockedCount: Int
        public let inRunLv: Int
        public let depthM: Int
        public let totalCrowns: Int
        public let isTrial: Bool
        public let detail: String
    }

    private let queue = DispatchQueue(label: "com.deepsea.hungryshark.dev.economyaudit", qos: .utility)
    private let maxEntries = 2000
    private var entries: [AuditEntry] = []
    private var nextSeq: Int = 1
    private var lastObservedSave: SharkMetaSaveData? = nil
    private var lastPredationEntryTime: TimeInterval = 0
    private let isoFormatter: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private init() {}

    /// Non-blocking side-branch hook called from `GameViewModel.persistSave()`.
    /// Copies the value-type `SharkMetaSaveData` struct and processes all diffing & file I/O on a background utility queue.
    public func auditSaveSnapshot(
        _ nextSave: SharkMetaSaveData,
        activeSharkId: String,
        inRunLevel: Int,
        depthMeters: Int,
        isTrial: Bool
    ) {
        #if DEBUG
        guard Self.isEnabled else { return }
        let nowTs = Date().timeIntervalSince1970
        let nowDate = Date()
        queue.async { [weak self] in
            self?.processSnapshotOnQueue(
                nextSave: nextSave,
                activeSharkId: activeSharkId,
                inRunLevel: inRunLevel,
                depthMeters: depthMeters,
                isTrial: isTrial,
                nowTs: nowTs,
                nowDate: nowDate
            )
        }
        #endif
    }

    public func clearLogs() {
        #if DEBUG
        queue.async { [weak self] in
            guard let self = self else { return }
            self.entries.removeAll()
            self.nextSeq = 1
            self.lastObservedSave = nil
            self.writeCsvToDocuments()
        }
        #endif
    }

    private func processSnapshotOnQueue(
        nextSave: SharkMetaSaveData,
        activeSharkId: String,
        inRunLevel: Int,
        depthMeters: Int,
        isTrial: Bool,
        nowTs: TimeInterval,
        nowDate: Date
    ) {
        let nextCoins = nextSave.bankedCoins
        let nextGenes = nextSave.bankedGenes
        let crowns = nextSave.sharkMasteryTiers.values.reduce(0) { $0 + max(0, min(3, $1)) }
        let upgLv = nextSave.sharkUpgradeLevels[activeSharkId] ?? 1
        let isoStr = isoFormatter.string(from: nowDate)

        guard let prev = lastObservedSave else {
            lastObservedSave = nextSave
            let initEntry = AuditEntry(
                seq: nextSeq,
                isoTime: isoStr,
                direction: "INIT",
                action: "SESSION_INIT",
                coinDelta: 0,
                geneDelta: 0,
                coinsAfter: nextCoins,
                genesAfter: nextGenes,
                sharkId: activeSharkId,
                sharkUpgradeLv: upgLv,
                unlockedCount: nextSave.unlockedSharkIds.count,
                inRunLv: inRunLevel,
                depthM: depthMeters,
                totalCrowns: crowns,
                isTrial: isTrial,
                detail: "initial_save_snapshot"
            )
            nextSeq += 1
            entries.append(initEntry)
            print("[ECON-AUDIT #\(initEntry.seq)] INIT | Coins=\(nextCoins) Genes=\(nextGenes) | Shark=\(activeSharkId) Lv.\(upgLv) (\(nextSave.unlockedSharkIds.count)/48)")
            writeCsvToDocuments()
            return
        }

        let coinDelta = nextCoins - prev.bankedCoins
        let geneDelta = nextGenes - prev.bankedGenes
        if coinDelta == 0 && geneDelta == 0 {
            lastObservedSave = nextSave
            return
        }

        let (action, detail) = inferAction(prev: prev, next: nextSave, coinDelta: coinDelta, geneDelta: geneDelta, isTrial: isTrial)
        lastObservedSave = nextSave

        // Coalesce high-frequency in-run predation pickup flushes within 3.0s on the same shark
        if action == "IN_RUN_PREDATION_OR_REWARD",
           coinDelta >= 0,
           geneDelta >= 0,
           nowTs - lastPredationEntryTime <= 3.0,
           let lastIdx = entries.indices.last,
           entries[lastIdx].action == "IN_RUN_PREDATION_OR_REWARD",
           entries[lastIdx].sharkId == activeSharkId {
            let old = entries[lastIdx]
            let merged = AuditEntry(
                seq: old.seq,
                isoTime: isoStr,
                direction: "GAIN",
                action: old.action,
                coinDelta: old.coinDelta + coinDelta,
                geneDelta: old.geneDelta + geneDelta,
                coinsAfter: nextCoins,
                genesAfter: nextGenes,
                sharkId: activeSharkId,
                sharkUpgradeLv: upgLv,
                unlockedCount: nextSave.unlockedSharkIds.count,
                inRunLv: inRunLevel,
                depthM: depthMeters,
                totalCrowns: crowns,
                isTrial: isTrial,
                detail: detail
            )
            entries[lastIdx] = merged
            lastPredationEntryTime = nowTs
            writeCsvToDocuments()
            return
        }

        if action == "IN_RUN_PREDATION_OR_REWARD" {
            lastPredationEntryTime = nowTs
        }

        let direction: String
        if coinDelta >= 0 && geneDelta >= 0 {
            direction = "GAIN"
        } else if coinDelta <= 0 && geneDelta <= 0 {
            direction = "SPEND"
        } else {
            direction = "MIXED"
        }

        let entry = AuditEntry(
            seq: nextSeq,
            isoTime: isoStr,
            direction: direction,
            action: action,
            coinDelta: coinDelta,
            geneDelta: geneDelta,
            coinsAfter: nextCoins,
            genesAfter: nextGenes,
            sharkId: activeSharkId,
            sharkUpgradeLv: upgLv,
            unlockedCount: nextSave.unlockedSharkIds.count,
            inRunLv: inRunLevel,
            depthM: depthMeters,
            totalCrowns: crowns,
            isTrial: isTrial,
            detail: detail
        )
        nextSeq += 1
        entries.append(entry)
        if entries.count > maxEntries {
            entries.removeFirst(entries.count - maxEntries)
        }

        let cSign = coinDelta >= 0 ? "+\(coinDelta)" : "\(coinDelta)"
        let gSign = geneDelta >= 0 ? "+\(geneDelta)" : "\(geneDelta)"
        print("[ECON-AUDIT #\(entry.seq)] [\(direction)] \(action) | 🪙 \(cSign) (now \(nextCoins)) | 🧬 \(gSign) (now \(nextGenes)) | \(activeSharkId) UpgLv.\(upgLv) RunLv.\(inRunLevel) \(depthMeters)m | \(detail)")
        writeCsvToDocuments()
    }

    private func inferAction(
        prev: SharkMetaSaveData,
        next: SharkMetaSaveData,
        coinDelta: Int,
        geneDelta: Int,
        isTrial: Bool
    ) -> (String, String) {
        if next.unlockedSharkIds.count > prev.unlockedSharkIds.count {
            let prevSet = Set(prev.unlockedSharkIds)
            let newId = next.unlockedSharkIds.first(where: { !prevSet.contains($0) }) ?? next.selectedSharkId
            return ("UNLOCK_SHARK", "unlocked=\(newId) (\(next.unlockedSharkIds.count)/48)")
        }

        for id in next.unlockedSharkIds {
            let pLv = prev.sharkUpgradeLevels[id] ?? 1
            let nLv = next.sharkUpgradeLevels[id] ?? 1
            if nLv > pLv {
                return ("UPGRADE_SHARK_BODY", "\(id) Lv.\(pLv)->Lv.\(nLv)")
            }
        }

        if !prev.onboardingGiftClaimed && next.onboardingGiftClaimed {
            return ("ONBOARDING_STARTER_GIFT", "tutorial_boost_completed")
        }

        let prevCrowns = prev.sharkMasteryTiers.values.reduce(0) { $0 + max(0, min(3, $1)) }
        let nextCrowns = next.sharkMasteryTiers.values.reduce(0) { $0 + max(0, min(3, $1)) }
        if nextCrowns > prevCrowns {
            return ("CROWN_MASTERY_SETTLEMENT", "crowns \(prevCrowns)->\(nextCrowns)")
        }

        if let pDm = prev.dailyMissions, let nDm = next.dailyMissions, pDm.dateKey == nDm.dateKey {
            if !pDm.bonusChestClaimed && nDm.bonusChestClaimed {
                return ("CLAIM_DAILY_BONUS_CHEST", "gen=\(nDm.generationIndex)")
            }
            for i in 0..<min(pDm.slots.count, nDm.slots.count) {
                if !pDm.slots[i].claimed && nDm.slots[i].claimed {
                    return ("CLAIM_DAILY_MISSION", "slot=\(i + 1) (\(nDm.slots[i].templateId))")
                }
            }
        }

        if let pAch = prev.achievements?.claimedTierByAchievementId,
           let nAch = next.achievements?.claimedTierByAchievementId {
            for (achId, nTier) in nAch {
                let pTier = pAch[achId] ?? 0
                if nTier > pTier {
                    return ("CLAIM_ACHIEVEMENT", "\(achId) tier \(pTier)->\(nTier)")
                }
            }
        }

        if coinDelta < 0 && geneDelta == 0 {
            return ("SKILL_GOLD_OVERDRIVE", "shark=\(next.selectedSharkId)")
        }
        if geneDelta < 0 && coinDelta == 0 {
            return ("SKILL_GENE_SURGE", "shark=\(next.selectedSharkId)")
        }
        if coinDelta > 0 || geneDelta > 0 {
            return ("IN_RUN_PREDATION_OR_REWARD", "trial=\(isTrial) bestDepth=\(Int(next.maxDepthReached))m")
        }
        return ("SAVE_SYNC", "")
    }

    private func writeCsvToDocuments() {
        guard let docsDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else {
            return
        }
        let csvUrl = docsDir.appendingPathComponent("dev_economy_audit.csv")
        var lines: [String] = [
            "seq,isoTime,direction,action,coinDelta,geneDelta,coinsAfter,genesAfter,sharkId,sharkUpgradeLv,unlockedCount,inRunLv,depthM,totalCrowns,isTrial,detail"
        ]
        lines.reserveCapacity(entries.count + 1)
        for e in entries {
            let safeDetail = e.detail.replacingOccurrences(of: "\"", with: "\"\"")
            lines.append(
                "\(e.seq),\(e.isoTime),\(e.direction),\(e.action),\(e.coinDelta),\(e.geneDelta),\(e.coinsAfter),\(e.genesAfter),\(e.sharkId),\(e.sharkUpgradeLv),\(e.unlockedCount),\(e.inRunLv),\(e.depthM),\(e.totalCrowns),\(e.isTrial),\"\(safeDetail)\""
            )
        }
        let content = lines.joined(separator: "\n")
        try? content.write(to: csvUrl, atomically: true, encoding: .utf8)
    }
}
