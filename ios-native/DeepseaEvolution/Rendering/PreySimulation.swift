import SpriteKit
import UIKit
import simd

/// Five-gait biomechanical swim classification sets (stored outside extensions per Swift rules).
private enum PreyGaitCatalog {
    static let sharkLikeIds: Set<String> = [
        "PREY-089", "PREY-090", "PREY-091", "PREY-092", "PREY-093",
        "PREY-094", "PREY-095", "PREY-096", "PREY-097", "PREY-098",
        "PREY-111", "PREY-112", "PREY-113",
        "PREY-389", "PREY-390", "PREY-391", "PREY-392", "PREY-393",
        "PREY-394", "PREY-395", "PREY-396", "PREY-397", "PREY-398"
    ]
    static let elongatedIds: Set<String> = [
        "PREY-079", "PREY-081", "PREY-083", "PREY-127", "PREY-128", "PREY-129",
        "PREY-379", "PREY-381", "PREY-383"
    ]
    static let pufferIds: Set<String> = [
        "PREY-050", "PREY-051", "PREY-052", "PREY-053", "PREY-054",
        "PREY-069", "PREY-070", "PREY-071", "PREY-072", "PREY-073",
        "PREY-099", "PREY-103",
        "PREY-350", "PREY-351", "PREY-352", "PREY-353", "PREY-354",
        "PREY-369", "PREY-370", "PREY-371", "PREY-372", "PREY-373",
        "PREY-399"
    ]
    static let rigidIds: Set<String> = [
        "PREY-114", "PREY-115", "PREY-116"
    ]
}

/// Prey ecosystem spawning, depth-band filtering, AI cruising, jaw suction, combat resolution & spine warp.
extension OceanGameScene {
    func classifyPreySwimGait(_ p: PreyTierConfig) -> PreySwimGait {
        if PreyGaitCatalog.sharkLikeIds.contains(p.id) { return .SHARK_APEX }
        if p.isHazard || PreyGaitCatalog.rigidIds.contains(p.id) { return .RIGID_PROPULSION }
        if p.behavior == .EEL_CHARGER || PreyGaitCatalog.elongatedIds.contains(p.id) {
            return .ANGUILLIFORM
        }
        if p.behavior == .PUFFER_INFLATE || PreyGaitCatalog.pufferIds.contains(p.id) {
            return .PUFFER_BUOYANT
        }
        return .CARANGIFORM
    }

    func applyPreySpineWaveWarp(to node: SKSpriteNode, prey: ActivePrey, screenMaxDim: Double, currentTime: TimeInterval) {
        let gait = classifyPreySwimGait(prey.config)
        if gait == .RIGID_PROPULSION || screenMaxDim < 22.0 {
            if node.warpGeometry != nil { node.warpGeometry = nil }
            return
        }
        // Throttle prey spine warp to ~30Hz (halves SKWarpGeometryGrid GPU uploads with imperceptible visual diff)
        if node.warpGeometry != nil && (currentTime - prey.lastWarpTime) < (1.0 / 30.0) {
            return
        }
        prey.lastWarpTime = currentTime

        let cols = 6
        let count = (cols + 1) * 2
        preyWarpSrc.removeAll(keepingCapacity: true)
        preyWarpDst.removeAll(keepingCapacity: true)
        if preyWarpSrc.capacity < count { preyWarpSrc.reserveCapacity(count) }
        if preyWarpDst.capacity < count { preyWarpDst.reserveCapacity(count) }

        for row in 0...1 {
            let v = Float(row)
            for col in 0...cols {
                let u = Float(col) / Float(cols)
                preyWarpSrc.append(SIMD2<Float>(u, v))
                let tailProgress = Double(1.0 - u)
                let sharkLikeEnv = 0.015 * tailProgress + 0.985 * pow(tailProgress, 2.25)
                let dy: Double
                switch gait {
                case .SHARK_APEX:
                    dy = sin(prey.phase - tailProgress * 2.15 * .pi) * 0.088 * sharkLikeEnv
                case .CARANGIFORM:
                    dy = sin(prey.phase - tailProgress * 2.15 * .pi) * 0.068 * sharkLikeEnv
                case .ANGUILLIFORM:
                    let eelEnv = 0.02 * tailProgress + 0.98 * pow(tailProgress, 1.95)
                    dy = sin(prey.phase * 1.12 - tailProgress * 2.35 * .pi) * 0.082 * eelEnv
                case .MEDUSOID_JET:
                    dy = sin(prey.phase * 0.92 - tailProgress * 1.85 * .pi) * 0.056 * sharkLikeEnv
                case .PUFFER_BUOYANT:
                    dy = sin(prey.phase * 1.15 - tailProgress * 1.95 * .pi) * 0.046 * sharkLikeEnv
                case .RIGID_PROPULSION:
                    dy = 0
                }
                preyWarpDst.append(SIMD2<Float>(u, v + Float(dy)))
            }
        }
        node.warpGeometry = SKWarpGeometryGrid(columns: cols, rows: 1, sourcePositions: preyWarpSrc, destinationPositions: preyWarpDst)
    }

    func acquirePreyNode(texture: SKTexture?) -> SKSpriteNode {
        let node: SKSpriteNode
        if let popped = preyNodePool.popLast() {
            node = popped
            node.texture = texture
            node.warpGeometry = nil
            node.colorBlendFactor = 0.0
        } else {
            node = SKSpriteNode(texture: texture)
            node.zPosition = 12
        }
        // Keep hidden & off-screen until stepAndRenderPreys computes current-frame screenX/screenY,
        // preventing recycled devoured nodes from flashing for 1 frame at their previous death position on the shark.
        node.isHidden = true
        node.position = CGPoint(x: -9999, y: -9999)
        if node.parent == nil {
            worldContainer.addChild(node)
        }
        return node
    }

    func recyclePreyNode(_ node: SKSpriteNode) {
        node.isHidden = true
        node.warpGeometry = nil
        node.position = CGPoint(x: -9999, y: -9999)
        let spawnerCfg = DomainConfigs.preyEcology.spawnerRules
        let maxPoolCap = max(spawnerCfg.maxTotalEntities, maxActivePreys + spawnerCfg.maxSchoolSpawnSize)
        if preyNodePool.count < maxPoolCap {
            preyNodePool.append(node)
        } else {
            node.removeFromParent()
        }
    }

    func syncPreyPopulationInitial() {
        var attempts = 0
        let maxAttempts = maxActivePreys * 2
        while activePreys.count < maxActivePreys && attempts < maxAttempts {
            attempts += 1
            if !spawnOnePrey() {
                break
            }
        }
        preySpawnTimer = Double.random(in: 0.35...0.88)
    }

    private func computeEcoSlotStats() -> (ecoSlots: Int, activeSchoolCount: Int, activeMegaSchoolCount: Int) {
        ecoSlotSchoolCounts.removeAll(keepingCapacity: true)
        var solitaryCount = 0
        for p in activePreys {
            if p.isNemesis && p.nemesisState != .DISENGAGING { continue }
            if p.schoolId <= 0 {
                solitaryCount += 1
            } else {
                ecoSlotSchoolCounts[p.schoolId, default: 0] += 1
            }
        }
        var activeSchoolCount = 0
        var activeMegaSchoolCount = 0
        var schoolSlotWeight = 0
        let spawnerCfg = DomainConfigs.preyEcology.spawnerRules
        let megaThresh = spawnerCfg.megaSchoolThreshold
        for count in ecoSlotSchoolCounts.values {
            activeSchoolCount += 1
            if count >= megaThresh {
                activeMegaSchoolCount += 1
                schoolSlotWeight += spawnerCfg.megaSchoolSlotWeight
            } else {
                schoolSlotWeight += spawnerCfg.normalSchoolSlotWeight
            }
        }
        return (solitaryCount + schoolSlotWeight, activeSchoolCount, activeMegaSchoolCount)
    }

    func syncPreyPopulation(dt: Double) {
        // Periodic defensive orphan check: remove any prey whose sprite node was detached from worldContainer
        activePreys.removeAll { prey in
            if prey.isDevoured || prey.node.parent == nil {
                recyclePreyNode(prey.node)
                return true
            }
            return false
        }

        if megaSchoolCooldownTimer > 0.0 {
            megaSchoolCooldownTimer = max(0.0, megaSchoolCooldownTimer - dt)
        }
        let spawnerCfg = DomainConfigs.preyEcology.spawnerRules
        let hardEntityCap = max(spawnerCfg.maxTotalEntities, maxActivePreys + spawnerCfg.maxSchoolSpawnSize)
        var slotStats = computeEcoSlotStats()
        guard slotStats.ecoSlots < maxActivePreys && activePreys.count < hardEntityCap else { return }
        preySpawnTimer -= dt
        // Consume accumulated timer smoothly (mirrors Web while-loop replenishment & speeds up recovery when population drops low)
        var spawnsThisTick = 0
        let lowPop = slotStats.ecoSlots < (maxActivePreys / 2)
        let maxSpawnsPerFrame = 1
        while preySpawnTimer <= 0 &&
              slotStats.ecoSlots < maxActivePreys &&
              activePreys.count < hardEntityCap &&
              spawnsThisTick < maxSpawnsPerFrame {
            spawnsThisTick += 1
            let didSpawn = spawnOnePrey()
            let nextInterval = lowPop
                ? Double.random(in: 0.28...0.52)
                : Double.random(in: 0.45...0.95)
            preySpawnTimer += nextInterval
            if !didSpawn {
                break
            }
            slotStats = computeEcoSlotStats()
        }
        if preySpawnTimer < -1.0 {
            preySpawnTimer = 0.18
        }
    }

    @discardableResult
    func spawnOnePrey() -> Bool {
        let spawnerCfg = DomainConfigs.preyEcology.spawnerRules
        let mutCfg = DomainConfigs.economyPredation.mutations

        let viewW = Double(max(320, size.width))
        let viewH = Double(max(240, size.height))
        let renderZoom = max(GameRules.minRenderZoomFloor, smoothedCameraZoom)
        let invZoom = 1.0 / max(GameRules.cameraZoomMin, renderZoom)
        let halfViewW = max(520.0, (viewW * 0.5) / renderZoom)
        let halfViewH = max(320.0, (viewH * 0.5) / renderZoom)
        let verticalSpread = min(halfViewH * 0.82, max(240.0, halfViewH * 0.72))

        // 1. Choose horizontal screen-edge spawn coordinate FIRST (80~220 screen pts outside left/right viewport edge, matching Web 1:1)
        // Bias toward the direction the shark is swimming so forward ocean feels alive, and bias inward velocity so fish enter view naturally.
        let spawnOnLeft: Bool
        if sharkVx > 45.0 {
            spawnOnLeft = Double.random(in: 0..<1) < 0.35
        } else if sharkVx < -45.0 {
            spawnOnLeft = Double.random(in: 0..<1) < 0.65
        } else {
            spawnOnLeft = Bool.random()
        }
        let edgeOffset = Double.random(in: 80.0...280.0) * invZoom
        let px = spawnOnLeft ? (cameraX - halfViewW - edgeOffset) : (cameraX + halfViewW + edgeOffset)
        // 80% swim inward toward the camera viewport so off-screen spawns don't immediately swim away into the cull boundary
        let inwardDir: Double = spawnOnLeft ? 1.0 : -1.0
        let dir: Double = Double.random(in: 0..<1) < 0.80 ? inwardDir : -inwardDir

        // 2. Evaluate local seabed floor at `px` BEFORE picking a species so we never pick a deep species whose minDepth is underground at `px`
        let rawFloorAtPx = GameRules.getFloorDepthAt(worldX: px)
        let safeMaxDepthAtPx = max(160.0, rawFloorAtPx - 58.0)

        let minSpawnLenM = viewModel?.currentStats.minSpawnablePreyLengthM ?? 0.0
        let baseCenterY = max(45.0, min(safeMaxDepthAtPx, cameraY))
        var targetDepth = max(45.0, min(safeMaxDepthAtPx, baseCenterY + Double.random(in: -verticalSpread...verticalSpread)))
        if sharkY <= spawnerCfg.shallowSanctuaryY && minSpawnLenM < 1.2 {
            targetDepth = min(495.0, targetDepth)
        }
        let isShallowZone = targetDepth <= spawnerCfg.shallowProtectMaxY
        let habitatPool = GameConfigGenerated.preyTiers.filter { p in
            if isShallowZone && (p.isHazard || p.isBoss || p.behavior == .EEL_CHARGER || p.behavior == .SUB_PATROL) {
                return false
            }
            // Species must fit above the local seabed floor at `px`
            guard p.minDepth + 24.0 <= safeMaxDepthAtPx else { return false }
            return targetDepth >= p.minDepth && targetDepth <= p.maxDepth
        }
        let rawCandidates: [PreyTierConfig]
        if !habitatPool.isEmpty {
            rawCandidates = habitatPool
        } else if isShallowZone {
            rawCandidates = GameConfigGenerated.preyTiers.filter {
                !$0.isHazard && !$0.isBoss && $0.behavior != .EEL_CHARGER && $0.behavior != .SUB_PATROL &&
                $0.minDepth <= spawnerCfg.shallowProtectMaxY
            }
        } else if targetDepth > 1150.0 {
            rawCandidates = GameConfigGenerated.preyTiers.filter {
                $0.minDepth + 24.0 <= safeMaxDepthAtPx && $0.maxDepth >= min(1150.0, targetDepth)
            }
        } else {
            rawCandidates = GameConfigGenerated.preyTiers.filter {
                $0.minDepth + 24.0 <= safeMaxDepthAtPx && ($0.minDepth >= 500.0 || $0.maxDepth >= 800.0)
            }
        }

        let minPreyLenCm = minSpawnLenM * 100.0
        var candidates = minPreyLenCm > 0
            ? rawCandidates.filter { ($0.bodyLengthCm > 0 ? $0.bodyLengthCm : $0.radius * 2.5) >= minPreyLenCm }
            : rawCandidates

        // Long-session safeguard: if a high-level shark's trophic length filter eliminates all candidates at a mid/deep depth
        // (outside the shallow sanctuary), progressively relax to the top largest species in rawCandidates so the ocean never goes permanently barren after 20+ minutes.
        if candidates.isEmpty && !isShallowZone && !rawCandidates.isEmpty {
            let sortedBySize = rawCandidates.sorted {
                let lenA = $0.bodyLengthCm > 0 ? $0.bodyLengthCm : $0.radius * 2.5
                let lenB = $1.bodyLengthCm > 0 ? $1.bodyLengthCm : $1.radius * 2.5
                return lenA > lenB
            }
            candidates = Array(sortedBySize.prefix(8))
        }

        if candidates.isEmpty {
            return false
        }

        let slotStatsNow = computeEcoSlotStats()
        let quotaCandidates = candidates.filter {
            GameRules.canSpawnSchoolCandidate(
                schoolingGroupSize: $0.schoolingGroupSize,
                activeSchoolCount: slotStatsNow.activeSchoolCount,
                activeMegaSchoolCount: slotStatsNow.activeMegaSchoolCount,
                megaSchoolCooldownTimer: megaSchoolCooldownTimer,
                bodyLengthCm: $0.bodyLengthCm,
                tier: $0.tier
            )
        }
        if !quotaCandidates.isEmpty {
            candidates = quotaCandidates
        }

        var targetTier: Double = 2.0
        if targetDepth <= 520.0 {
            targetTier = 1.0 + ((targetDepth - 25.0) / 495.0) * 8.5
        } else if targetDepth <= 2000.0 {
            targetTier = 9.5 + ((targetDepth - 520.0) / 1480.0) * 6.5
        } else if targetDepth <= 6000.0 {
            targetTier = 16.0 + ((targetDepth - 2000.0) / 4000.0) * 10.0
        } else if targetDepth <= 10000.0 {
            targetTier = 26.0 + ((targetDepth - 6000.0) / 4000.0) * 10.0
        } else if targetDepth <= 16000.0 {
            targetTier = 36.0 + ((targetDepth - 10000.0) / 6000.0) * 7.0
        } else {
            targetTier = 43.0 + min(1.0, (targetDepth - 16000.0) / 4000.0) * 5.0
        }

        let predatorRoll = Double.random(in: 0...1)
        if predatorRoll < spawnerCfg.predatorRollProb {
            targetTier = min(48.0, targetTier + spawnerCfg.predatorTierOffset)
        } else if predatorRoll < spawnerCfg.armorBandRollThreshold {
            targetTier = min(48.0, targetTier + spawnerCfg.armorBandTierOffset)
        }

        var chosen = candidates.last ?? GameConfigGenerated.preyTiers[0]
        let weights = candidates.map { p -> Double in
            let diff = (Double(p.tier) - targetTier) / 3.0
            return 1.0 / (1.0 + diff * diff)
        }
        let totalW = weights.reduce(0.0, +)
        var roll = Double.random(in: 0..<max(0.001, totalW))
        for (i, p) in candidates.enumerated() {
            roll -= weights[i]
            if roll <= 0 {
                chosen = p
                break
            }
        }

        let localFloorLimit = max(140.0, rawFloorAtPx - chosen.radius - 34.0)
        let effectiveMinY = min(chosen.minDepth + 16.0, max(35.0, localFloorLimit - 18.0))
        let effectiveMaxY = max(effectiveMinY, min(chosen.maxDepth, localFloorLimit))
        let desiredPy = cameraY + Double.random(in: -halfViewH...halfViewH) * 0.78
        let clampedPy = max(effectiveMinY, min(effectiveMaxY, desiredPy))
        let spawnCol = GameRules.resolveSeabedCollision(
            worldX: px,
            worldY: clampedPy,
            vy: 0.0,
            entityRadius: chosen.radius + 16.0,
            clearancePadding: 10.0,
            prevWorldY: clampedPy,
            options: GameRules.SeabedCollisionOptions(breachedCells: breachedTerraceCells)
        )
        // Always prioritize localFloorLimit over chosen.minDepth so prey are NEVER forced underground into the seabed
        let py = max(35.0, min(localFloorLimit, max(effectiveMinY, spawnCol.y)))

        let depthM = GameRules.worldYToMeterDepth(py)
        let curScore = Double(viewModel?.score ?? 0)
        let rawMutVariant: PreyMutationVariant
        if chosen.isHazard {
            rawMutVariant = .NONE
        } else if mutCfg.abyssBehemoth.enabled &&
                  chosen.tier >= mutCfg.abyssBehemoth.minPreyTier &&
                  depthM >= mutCfg.abyssBehemoth.minDepthMeters {
            let bCfg = mutCfg.abyssBehemoth
            let bChance = min(bCfg.maxChance, bCfg.baseChance + min(bCfg.scoreScaleCap, curScore / max(1.0, bCfg.scoreScaleDivisor)))
            if Double.random(in: 0..<1) < bChance {
                rawMutVariant = .ABYSS_BEHEMOTH
            } else {
                let gCfg = mutCfg.golden
                let gChance = min(gCfg.maxChance, gCfg.baseChance + min(gCfg.scoreScaleCap, curScore / max(1.0, gCfg.scoreScaleDivisor)))
                rawMutVariant = Double.random(in: 0..<1) < gChance ? .GOLDEN_SWARM : .NONE
            }
        } else {
            let gCfg = mutCfg.golden
            let gChance = min(gCfg.maxChance, gCfg.baseChance + min(gCfg.scoreScaleCap, curScore / max(1.0, gCfg.scoreScaleDivisor)))
            rawMutVariant = Double.random(in: 0..<1) < gChance ? .GOLDEN_SWARM : .NONE
        }

        let desiredSchoolCount = !chosen.isHazard
            ? GameRules.getEffectiveSchoolSpawnCount(
                schoolingGroupSize: chosen.schoolingGroupSize,
                bodyLengthCm: chosen.bodyLengthCm,
                tier: chosen.tier
            )
            : 1
        let hardEntityCap = max(spawnerCfg.maxTotalEntities, maxActivePreys + spawnerCfg.maxSchoolSpawnSize)
        let allowedSchoolCount = max(1, min(desiredSchoolCount, max(1, hardEntityCap - activePreys.count)))
        if allowedSchoolCount >= spawnerCfg.megaSchoolThreshold {
            megaSchoolCooldownTimer = spawnerCfg.megaSchoolCooldownSec
        }
        let assignedSchoolId: Int
        if allowedSchoolIdNeeded(allowedSchoolCount) {
            assignedSchoolId = nextSchoolId
            nextSchoolId += 1
        } else {
            assignedSchoolId = 0
        }

        let anchorMutVariant = GameRules.resolveSchoolMemberMutation(
            anchorRolledMutation: rawMutVariant,
            schoolSize: allowedSchoolCount,
            memberIndex: 0,
            currentGoldenCountInSchool: 0
        )
        var goldenCountInSchool = (anchorMutVariant == .GOLDEN_SWARM) ? 1 : 0

        let tex = SpriteAtlasManager.shared.preyTexture(for: chosen.spriteKey)
        let node = acquirePreyNode(texture: tex)
        let spawnMotionZoom = GameRules.computePreyMotionZoomScaleFromInvZoom(invZoom)
        let anchor = ActivePrey(
            config: chosen,
            node: node,
            x: px,
            y: py,
            vx: dir * chosen.baseSpeed,
            vy: Double.random(in: -8.0...8.0),
            mutation: anchorMutVariant,
            motionZoom: spawnMotionZoom,
            schoolId: assignedSchoolId
        )
        activePreys.append(anchor)

        if allowedSchoolCount > 1 {
            let isMegaSchool = allowedSchoolCount >= spawnerCfg.megaSchoolThreshold
            let spacingBase = max(isMegaSchool ? 13.0 : 24.0, chosen.radius * (isMegaSchool ? 1.25 : 2.1)) * invZoom
            let shallowCap = sharkY <= 430.0 ? 515.0 : chosen.maxDepth
            for m in 1..<allowedSchoolCount {
                let ringAngle = Double(m) * 2.399963 + Double.random(in: 0...0.35)
                let ringDist = isMegaSchool
                    ? spacingBase * (0.45 + sqrt(Double(m)) * 0.52)
                    : spacingBase * (0.65 + sqrt(Double(m)) * 0.62)
                let mateX = px + cos(ringAngle) * ringDist * (isMegaSchool ? 1.05 : 1.25)
                let mateFloorY = GameRules.getFloorDepthAt(worldX: mateX)
                let mateMaxY = min(chosen.maxDepth, min(shallowCap, mateFloorY - chosen.radius - 30.0))
                let mateMinY = min(max(25.0, chosen.minDepth), mateMaxY)
                let mateY = max(mateMinY, min(mateMaxY, py + sin(ringAngle) * ringDist * (isMegaSchool ? 0.92 : 0.72)))

                let mateMutVariant = GameRules.resolveSchoolMemberMutation(
                    anchorRolledMutation: anchorMutVariant,
                    schoolSize: allowedSchoolCount,
                    memberIndex: m,
                    currentGoldenCountInSchool: goldenCountInSchool
                )
                if mateMutVariant == .GOLDEN_SWARM {
                    goldenCountInSchool += 1
                }
                let mateAngle = anchor.roamAngle + Double.random(in: -0.11...0.11)
                let mateSpeedMult = max(0.58, min(1.52, anchor.speedMultiplier * Double.random(in: 0.92...1.08)))
                let mateSpeed = chosen.baseSpeed * mateSpeedMult * max(1.0, spawnMotionZoom)
                let mateNode = acquirePreyNode(texture: tex)
                let mate = ActivePrey(
                    config: chosen,
                    node: mateNode,
                    x: mateX,
                    y: mateY,
                    vx: cos(mateAngle) * mateSpeed,
                    vy: sin(mateAngle) * mateSpeed,
                    mutation: mateMutVariant,
                    motionZoom: spawnMotionZoom,
                    schoolId: assignedSchoolId
                )
                mate.roamAngle = mateAngle
                mate.speedMultiplier = mateSpeedMult
                mate.vx = cos(mateAngle) * mateSpeed
                mate.vy = sin(mateAngle) * mateSpeed
                mate.visualFacingDir = mate.vx >= 0 ? 1.0 : -1.0
                mate.visualPitch = max(-0.36, min(0.36, sin(mateAngle) * 0.32))
                mate.evadeJukeSign = m % 2 == 0 ? 1.0 : -1.0
                activePreys.append(mate)
            }
        }
        return true
    }

    private func allowedSchoolIdNeeded(_ count: Int) -> Bool {
        return count > 1
    }

    private func spawnNemesisOffScreen(
        targetNemesisTier: Int,
        halfViewW: Double,
        halfViewH: Double,
        invZoom: Double,
        worldScale: Double,
        vm: GameViewModel
    ) -> ActivePrey? {
        let nemCfg = DomainConfigs.economyPredation.nemesisPursuit
        if sharkY <= nemCfg.shallowSanctuaryMaxY {
            return nil
        }

        let allPreys = GameConfigGenerated.preyTiers.filter { !$0.isHazard }
        if allPreys.isEmpty { return nil }

        let depth = max(540.0, sharkY)
        let minCandidateTier = max(10, targetNemesisTier - 10)
        let habitatCandidates = allPreys.filter {
            depth >= ($0.minDepth - 450.0) &&
            depth <= ($0.maxDepth + 450.0) &&
            $0.tier >= minCandidateTier
        }
        let poolCandidates = !habitatCandidates.isEmpty
            ? habitatCandidates
            : allPreys.filter { $0.tier >= minCandidateTier }
        let finalCandidates = !poolCandidates.isEmpty ? poolCandidates : allPreys

        let sorted = finalCandidates.sorted { a, b in
            let aBonus = (a.isBoss || a.behavior == .HEAVY_CRUISER || a.behavior == .KRAKEN_BOSS || a.behavior == .EEL_CHARGER) ? -2.5 : 0.0
            let bBonus = (b.isBoss || b.behavior == .HEAVY_CRUISER || b.behavior == .KRAKEN_BOSS || b.behavior == .EEL_CHARGER) ? -2.5 : 0.0
            return (abs(Double(a.tier - targetNemesisTier)) + aBonus) < (abs(Double(b.tier - targetNemesisTier)) + bBonus)
        }
        let topCount = min(4, sorted.count)
        let chosen = sorted[Int.random(in: 0..<topCount)]

        let spawnOnLeft: Bool
        if sharkVx > 35.0 {
            spawnOnLeft = false
        } else if sharkVx < -35.0 {
            spawnOnLeft = true
        } else {
            spawnOnLeft = Bool.random()
        }
        let edgeMargin = Double.random(in: 75.0...130.0) * invZoom
        let spawnX = spawnOnLeft
            ? (cameraX - halfViewW - edgeMargin)
            : (cameraX + halfViewW + edgeMargin)
        var spawnY = max(545.0, cameraY + Double.random(in: -0.35...0.60) * (halfViewH * 0.95))
        let floorY = GameRules.getFloorDepthAt(worldX: spawnX)
        if spawnY > floorY - chosen.radius - 45.0 {
            spawnY = max(545.0, floorY - chosen.radius - 45.0)
        }

        let toSharkAngle = atan2(sharkY - spawnY, sharkX - spawnX)
        let initialSpeed = max(220.0, chosen.baseSpeed * 1.15)
        let tex = SpriteAtlasManager.shared.preyTexture(for: chosen.spriteKey)
        let node = acquirePreyNode(texture: tex)
        let spawnMotionZoom = GameRules.computePreyMotionZoomScaleFromInvZoom(invZoom)
        let entity = ActivePrey(
            config: chosen,
            node: node,
            x: spawnX,
            y: spawnY,
            vx: cos(toSharkAngle) * initialSpeed,
            vy: sin(toSharkAngle) * initialSpeed,
            mutation: .ABYSS_BEHEMOTH,
            motionZoom: spawnMotionZoom
        )
        entity.armorHp = DomainConfigs.economyPredation.armorCrush.bossOrBehemothHitsRequired
        entity.roamAngle = toSharkAngle
        entity.telegraphTimer = nemCfg.warningDurationSec
        entity.isNemesis = true
        entity.nemesisState = .WARNING_LOCK
        entity.nemesisEffectiveTier = max(chosen.tier, targetNemesisTier)
        entity.nemesisPursuitTimer = 0.0
        entity.nemesisOffScreenTimer = 0.0
        entity.nemesisHasEnteredScreen = false
        entity.nemesisBulletTimeTriggered = false
        activePreys.append(entity)

        if vm.save.soundEnabled {
            OceanAudioEngine.shared.playNemesisRoar()
        }
        cameraShakeTrauma = max(cameraShakeTrauma, 0.55)
        let effTier = entity.nemesisEffectiveTier ?? chosen.tier
        spawnFloatingText(
            x: sharkX,
            y: sharkY - 52.0 * max(1.0, worldScale),
            text: vm.t("float_nemesis_incoming", ["tier": "\(effTier)"]),
            color: UIColor(red: 239/255, green: 68/255, blue: 68/255, alpha: 1.0),
            fontSize: 16
        )
        return entity
    }

    func stepAndRenderPreys(viewW: Double, viewH: Double, stats: ComputedSharkStats, renderZoom: Double, dt: Double, currentTime: TimeInterval) {
        guard let vm = viewModel else { return }
        syncPreyPopulation(dt: dt)
        let zoom = renderZoom
        let invZoom = 1.0 / max(GameRules.cameraZoomMin, zoom)
        let halfViewW = max(520.0, (viewW * 0.5) / zoom)
        let halfViewH = max(320.0, (viewH * 0.5) / zoom)
        // Rectangular viewport-aware culling bounds + radial safety bound:
        // prevents off-screen vertical / terrace-trapped "ghost" prey from lingering 1000..3500pt above/below the camera forever
        let cullHalfW = halfViewW + 340.0 * invZoom
        let cullHalfH = halfViewH + 260.0 * invZoom
        let cullDist = max(1450.0, hypot(halfViewW, halfViewH) * 1.48)
        let senseZoom = GameRules.computePreyMotionZoomScaleFromInvZoom(invZoom)
        let preySeabedOptions = GameRules.SeabedCollisionOptions(breachedCells: breachedTerraceCells)
        let isTutorialGentle = vm.onboardingStep == .EAT_SMALL_FISH
        let isBoostingNow = vm.isBoostingHeld && vm.energy > 2.0
        let nemCfg = DomainConfigs.economyPredation.nemesisPursuit

        if vm.gameState == "playing" {
            let hasActiveNemesis = activePreys.contains { $0.isNemesis && $0.nemesisState != .DISENGAGING }
            let nemStep = GameRules.computeNemesisThreatHeatStep(
                NemesisThreatStepInput(
                    dt: dt,
                    worldY: sharkY,
                    sharkBiteTier: stats.normalBiteTier,
                    comboCount: vm.comboCount,
                    prevThreatHeat: nemesisThreatHeat,
                    prevSameLayerDwellSec: nemesisSameLayerDwellSec,
                    prevLayerIndex: nemesisCurrentLayerIndex,
                    cooldownTimer: nemesisCooldownTimer,
                    hasActiveNemesis: hasActiveNemesis
                )
            )
            nemesisThreatHeat = nemStep.threatHeat
            nemesisSameLayerDwellSec = nemStep.sameLayerDwellSec
            nemesisCurrentLayerIndex = nemStep.currentLayerIndex
            nemesisCooldownTimer = nemStep.cooldownTimer

            if nemStep.shouldSpawnNemesis && vm.onboardingStep == .DONE {
                _ = spawnNemesisOffScreen(
                    targetNemesisTier: nemStep.targetNemesisTier,
                    halfViewW: halfViewW,
                    halfViewH: halfViewH,
                    invZoom: invZoom,
                    worldScale: stats.worldScale,
                    vm: vm
                )
            }
        }

        // Aggregate per-school centroid & average velocity once per frame (Zero-GC)
        schoolStatsPool.removeAll(keepingCapacity: true)
        for sp in activePreys where sp.schoolId > 0 && !sp.isNemesis {
            var entry = schoolStatsPool[sp.schoolId] ?? SchoolStats()
            entry.count += 1
            entry.sumX += sp.x
            entry.sumY += sp.y
            entry.sumVx += sp.vx
            entry.sumVy += sp.vy
            schoolStatsPool[sp.schoolId] = entry
        }

        var idx = activePreys.count - 1
        while idx >= 0 {
            let p = activePreys[idx]
            let behemothSpeedMult = p.mutation == .ABYSS_BEHEMOTH
                ? DomainConfigs.economyPredation.mutations.abyssBehemoth.speedBoostMult
                : 1.0
            let worldPreySpeed = p.config.baseSpeed * behemothSpeedMult
            let speedNorm = max(0.72, min(1.35, hypot(p.vx, p.vy) / (max(18.0, p.config.baseSpeed) * senseZoom)))
            p.phase += dt * 4.6 * speedNorm
            p.stateTimer += dt

            let dx = p.x - sharkX
            let dy = p.y - sharkY
            let dist = hypot(dx, dy)
            let camDx = abs(p.x - cameraX)
            let camDy = abs(p.y - cameraY)
            let isOffScreen = camDx > (halfViewW + 64.0 * invZoom) || camDy > (halfViewH + 64.0 * invZoom)
            if isOffScreen {
                p.offScreenTimer += dt
            } else {
                p.offScreenTimer = 0.0
            }

            if !(p.isNemesis && p.nemesisState != .DISENGAGING) &&
               (dist > cullDist || camDx > cullHalfW || camDy > cullHalfH || p.offScreenTimer > 10.5) {
                recyclePreyNode(p.node)
                activePreys.remove(at: idx)
                idx -= 1
                continue
            }

            let visualScale = GameRules.getPreyRelativeVisualScale(
                prey: p.config,
                sharkStats: stats,
                mutationVariant: p.mutation,
                isNemesis: p.isNemesis
            )
            let encounterPreview = GameRules.resolvePreyEncounter(
                prey: p.config,
                sharkStats: stats,
                isBoosting: isBoostingNow,
                frenzyActive: vm.frenzyActive,
                mutationVariant: p.mutation,
                isNemesis: p.isNemesis,
                nemesisTierOverride: p.nemesisEffectiveTier
            )

            let effectivePreyTier = GameRules.getEffectivePreyTier(
                prey: p.config,
                mutationVariant: p.mutation,
                isNemesis: p.isNemesis,
                nemesisTierOverride: p.nemesisEffectiveTier
            )
            let effectiveSharkBiteTier = GameRules.getEffectiveSharkBiteTierAgainstPrey(
                sharkStats: stats,
                frenzyActive: vm.frenzyActive,
                isNemesis: p.isNemesis
            )

            let renderedPreyRadius = p.config.radius * visualScale
            let eatHitRadius = max(renderedPreyRadius, 18.0 * stats.worldScale)
            let mouthRadius = 28.0 * stats.worldScale
            let suctionRadius = mouthRadius * 1.55 * stats.jawSuctionMultiplier + eatHitRadius
            let mouthX = sharkX + cos(sharkAngle) * 28.0 * stats.worldScale
            let mouthY = sharkY + sin(sharkAngle) * 28.0 * stats.worldScale
            let mouthDist = hypot(mouthX - p.x, mouthY - p.y)
            let inJawSuctionZone = encounterPreview == .DEVOUR && !p.config.isHazard && !p.isNemesis && mouthDist < suctionRadius

            if p.isNemesis {
                let inViewportNow = camDx <= halfViewW * 1.06 && camDy <= halfViewH * 1.06
                if p.nemesisState == .WARNING_LOCK {
                    p.telegraphTimer = max(0.0, p.telegraphTimer - dt)
                    let lockAngle = atan2(sharkY - p.y, sharkX - p.x)
                    p.roamAngle = lockAngle
                    let creepSpeed = stats.moveSpeed * 0.38 * invZoom
                    p.vx = cos(lockAngle) * creepSpeed
                    p.vy = sin(lockAngle) * creepSpeed
                    if inViewportNow {
                        p.nemesisHasEnteredScreen = true
                    }
                    if p.telegraphTimer <= 0.0 {
                        p.nemesisState = .PURSUING
                        p.nemesisPursuitTimer = 0.0
                        p.nemesisOffScreenTimer = 0.0
                        if vm.save.soundEnabled {
                            OceanAudioEngine.shared.playNemesisRoar()
                        }
                    }
                } else if p.nemesisState == .PURSUING {
                    p.nemesisPursuitTimer += dt
                    if inViewportNow {
                        p.nemesisHasEnteredScreen = true
                        p.nemesisOffScreenTimer = 0.0
                    } else if p.nemesisHasEnteredScreen || p.nemesisPursuitTimer >= 2.2 {
                        p.nemesisOffScreenTimer += dt
                    }

                    let escapedOffScreen = p.nemesisOffScreenTimer >= nemCfg.offScreenDisengageSec
                    let enteredShallowSanctuary = sharkY <= nemCfg.shallowSanctuaryMaxY
                    let timedOut = p.nemesisPursuitTimer >= nemCfg.maxPursuitDurationSec
                    if escapedOffScreen || enteredShallowSanctuary || timedOut {
                        p.nemesisState = .DISENGAGING
                        nemesisCooldownTimer = nemCfg.baseCooldownSec
                        let escapeBonus = nemCfg.escapeSurvivalScoreBase + effectivePreyTier * nemCfg.escapeSurvivalScorePerTier
                        vm.score += escapeBonus
                        spawnFloatingText(
                            x: sharkX,
                            y: sharkY - 44.0 * max(1.0, stats.worldScale),
                            text: vm.t("float_nemesis_escaped", ["score": GameRules.formatMetricNumber(escapeBonus)]),
                            color: UIColor(red: 56/255, green: 189/255, blue: 248/255, alpha: 1.0),
                            fontSize: 15
                        )
                    } else {
                        let desiredAngle = atan2(sharkY - p.y, sharkX - p.x)
                        var angleDiff = desiredAngle - p.roamAngle
                        while angleDiff > .pi { angleDiff -= .pi * 2 }
                        while angleDiff < -.pi { angleDiff += .pi * 2 }
                        let absAngleDiff = abs(angleDiff)
                        let turnBoost = 1.0 + 0.75 * (absAngleDiff / .pi)
                        let maxTurnStep = nemCfg.turnRateRadPerSec * turnBoost * dt
                        if absAngleDiff <= maxTurnStep {
                            p.roamAngle = desiredAngle
                        } else {
                            p.roamAngle += (angleDiff >= 0 ? 1.0 : -1.0) * maxTurnStep
                        }
                        let turnAlign = absAngleDiff > .pi * 0.42
                            ? max(0.32, 0.65 + 0.35 * cos(angleDiff))
                            : 1.0
                        let chaseSpeed = stats.moveSpeed * nemCfg.pursuitSpeedRatio * turnAlign * invZoom
                        p.vx = cos(p.roamAngle) * chaseSpeed
                        p.vy = sin(p.roamAngle) * chaseSpeed
                    }
                } else {
                    let retreatAngle = atan2(p.y - sharkY, p.x - sharkX)
                    let retreatSpeed = stats.moveSpeed * 1.35 * invZoom
                    p.roamAngle = retreatAngle
                    p.vx = cos(retreatAngle) * retreatSpeed
                    p.vy = sin(retreatAngle) * retreatSpeed
                    if camDx > halfViewW * 1.18 || camDy > halfViewH * 1.18 {
                        recyclePreyNode(p.node)
                        activePreys.remove(at: idx)
                        idx -= 1
                        continue
                    }
                }
            } else {
                let kinStep = GameRules.stepPreyReactiveKinematics(
                    PreyReactiveKinematicsInput(
                        dt: dt,
                        preyX: p.x,
                        preyY: p.y,
                        preyVx: p.vx,
                        preyVy: p.vy,
                        preyPhase: p.phase,
                        baseSpeed: worldPreySpeed,
                        behavior: p.config.behavior,
                        isHazard: p.config.isHazard,
                        isBoss: p.config.isBoss,
                        minDepth: max(25.0, p.config.minDepth),
                        maxDepth: p.config.maxDepth,
                        effectivePreyTier: effectivePreyTier,
                        effectiveSharkBiteTier: effectiveSharkBiteTier,
                        sharkX: sharkX,
                        sharkY: sharkY,
                        sharkVx: sharkVx,
                        sharkVy: sharkVy,
                        deltaXToShark: -dx,
                        distToShark: dist,
                        invZoom: invZoom,
                        frenzyActive: vm.frenzyActive,
                        isBoosting: isBoostingNow,
                        inJawSuctionZone: inJawSuctionZone,
                        isTutorialGentle: isTutorialGentle,
                        speedMultiplier: p.speedMultiplier,
                        roamAngle: p.roamAngle,
                        roamTurnTimer: p.roamTurnTimer,
                        burstCadenceFreq: p.burstCadenceFreq,
                        evadeJukeSign: p.evadeJukeSign,
                        attackCooldownTimer: p.attackCooldownTimer,
                        evadeBurstTimer: p.evadeBurstTimer,
                        telegraphTimer: p.telegraphTimer,
                        inflateRatio: p.inflateRatio,
                        prevIntent: p.reactiveIntent
                    )
                )
                p.vx = kinStep.vx
                p.vy = kinStep.vy
                p.inflateRatio = kinStep.inflateRatio
                p.telegraphTimer = kinStep.telegraphTimer
                p.speedMultiplier = kinStep.speedMultiplier
                p.roamAngle = kinStep.roamAngle
                p.roamTurnTimer = kinStep.roamTurnTimer
                p.evadeJukeSign = kinStep.evadeJukeSign
                p.attackCooldownTimer = kinStep.attackCooldownTimer
                p.evadeBurstTimer = kinStep.evadeBurstTimer
                p.reactiveIntent = kinStep.intent

                if p.schoolId > 0 && !inJawSuctionZone, let sEntry = schoolStatsPool[p.schoolId], sEntry.count > 1 {
                    let spawnerCfg = DomainConfigs.preyEcology.spawnerRules
                    let minSep = max(spawnerCfg.flockingSeparationMinRadiusPx, renderedPreyRadius * spawnerCfg.flockingSeparationRadiusMult)
                    let maxSepNeighbors = spawnerCfg.flockingSeparationMaxNeighbors
                    var sepDx = 0.0
                    var sepDy = 0.0
                    var sepChecked = 0
                    for (j, other) in activePreys.enumerated() where j != idx && other.schoolId == p.schoolId {
                        let sdx = p.x - other.x
                        let sdy = p.y - other.y
                        if abs(sdx) < minSep && abs(sdy) < minSep {
                            let sd = hypot(sdx, sdy)
                            if sd > 0.001 && sd < minSep {
                                let push = (minSep - sd) / minSep
                                sepDx += (sdx / sd) * push
                                sepDy += (sdy / sd) * push
                                sepChecked += 1
                                if sepChecked >= maxSepNeighbors { break }
                            }
                        }
                    }
                    let flock = GameRules.computeSchoolFlockingVelocity(
                        dt: dt,
                        preyX: p.x,
                        preyY: p.y,
                        preyVx: p.vx,
                        preyVy: p.vy,
                        centroidX: sEntry.sumX / Double(sEntry.count),
                        centroidY: sEntry.sumY / Double(sEntry.count),
                        avgVx: sEntry.sumVx / Double(sEntry.count),
                        avgVy: sEntry.sumVy / Double(sEntry.count),
                        memberCount: sEntry.count,
                        sepDx: sepDx,
                        sepDy: sepDy,
                        bodyRadius: renderedPreyRadius,
                        baseSpeed: worldPreySpeed,
                        motionZoom: senseZoom,
                        isFleeing: kinStep.intent == .EVADE_DODGE
                    )
                    p.vx = flock.vx
                    p.vy = flock.vy
                    p.roamAngle = flock.roamAngle
                }
            }
            let isPursuingNow = (p.isNemesis && p.nemesisState != .DISENGAGING) || (!p.isNemesis && p.reactiveIntent == .ACTIVE_ATTACK)
            let smoothedOrient = GameRules.computeSmoothedPreyVisualOrientation(
                curFacingDir: p.visualFacingDir,
                curPitch: p.visualPitch,
                vx: p.vx,
                vy: p.vy,
                motionZoom: senseZoom,
                dt: dt,
                isPursuing: isPursuingNow,
                targetDx: isPursuingNow ? (sharkX - p.x) : nil,
                targetDy: isPursuingNow ? (sharkY - p.y) : nil
            )
            p.visualFacingDir = smoothedOrient.visualFacingDir
            p.visualPitch = smoothedOrient.visualPitch

            if vm.gameState == "playing" && encounterPreview == .DEVOUR && mouthDist < suctionRadius && mouthDist > 1.0 {
                let pullStrength = (1.0 - mouthDist / suctionRadius) * 420.0 * max(1.0, stats.worldScale * 0.55)
                p.x += ((mouthX - p.x) / mouthDist) * pullStrength * dt
                p.y += ((mouthY - p.y) / mouthDist) * pullStrength * dt
                if biteAnim < 0.35 {
                    biteAnim = 0.55
                }
            }

            let prevPreyX = p.x
            let prevPreyY = p.y
            let nextPreyX = p.x + p.vx * dt
            var nextPreyY = p.y + p.vy * dt
            if !p.isNemesis {
                if nextPreyY < p.config.minDepth + 14.0 {
                    nextPreyY = p.config.minDepth + 14.0
                    p.vy = max(0.0, p.vy * 0.25)
                    p.roamAngle = atan2(max(0.08, abs(sin(p.roamAngle)) * 0.5), cos(p.roamAngle))
                } else if nextPreyY > p.config.maxDepth - 14.0 {
                    nextPreyY = p.config.maxDepth - 14.0
                    p.vy = min(0.0, p.vy * 0.25)
                    p.roamAngle = atan2(min(-0.08, -abs(sin(p.roamAngle)) * 0.5), cos(p.roamAngle))
                }
            } else {
                nextPreyY = max(48.0, min(20000.0, nextPreyY))
            }
            let preyHitRadius = p.config.radius * visualScale * 0.85 + 14.0
            let preyStepCol = GameRules.resolveSeabedKineticStep(
                prevX: prevPreyX,
                prevY: prevPreyY,
                nextX: nextPreyX,
                nextY: nextPreyY,
                vx: p.vx,
                vy: p.vy,
                entityRadius: preyHitRadius,
                clearancePadding: 8.0,
                options: preySeabedOptions
            )
            p.x = preyStepCol.x
            p.y = preyStepCol.y
            if preyStepCol.hitSeabed {
                p.vy = min(0.0, preyStepCol.vy * 0.3)
                if abs(preyStepCol.x - prevPreyX) < abs(nextPreyX - prevPreyX) * 0.35 {
                    p.vx = -p.vx * 0.65
                }
                p.roamAngle = atan2(p.vy, abs(p.vx) > 0.0001 ? p.vx : 1.0)
            } else if preyStepCol.hitAtollUnderside {
                p.vy = max(0.0, preyStepCol.vy * 0.3)
                if abs(preyStepCol.x - prevPreyX) < abs(nextPreyX - prevPreyX) * 0.35 {
                    p.vx = -p.vx * 0.65
                }
                p.roamAngle = atan2(p.vy, abs(p.vx) > 0.0001 ? p.vx : 1.0)
            }

            let postDx = p.x - sharkX
            let postDy = p.y - sharkY
            let postDist = hypot(postDx, postDy)
            let hitRadius = p.config.radius * visualScale + 28.0 * stats.worldScale

            let isLethalNemesisNow = p.isNemesis &&
                p.nemesisState == .PURSUING &&
                GameRules.isLethalNemesisEncounter(
                    sharkStats: stats,
                    prey: p.config,
                    frenzyActive: vm.frenzyActive,
                    mutationVariant: p.mutation,
                    isNemesis: true,
                    nemesisTierOverride: p.nemesisEffectiveTier
                )
            if vm.gameState == "playing" &&
               isLethalNemesisNow &&
               !p.nemesisBulletTimeTriggered &&
               postDist >= hitRadius &&
               postDist < hitRadius * nemCfg.bulletTime.triggerDistMult {
                p.nemesisBulletTimeTriggered = true
                nemesisBulletTimeTimer = nemCfg.bulletTime.durationSec
                if vm.save.soundEnabled {
                    OceanAudioEngine.shared.playNemesisHeartbeat()
                }
                spawnFloatingText(
                    x: sharkX,
                    y: sharkY - 44.0 * max(1.0, stats.worldScale),
                    text: vm.t("float_nemesis_dodge_now"),
                    color: UIColor(red: 253/255, green: 224/255, blue: 71/255, alpha: 1.0),
                    fontSize: 15
                )
            }

            if vm.gameState == "playing" &&
               postDist < hitRadius &&
               !p.isDevoured &&
               (!p.isNemesis || p.nemesisState != .DISENGAGING) {
                if encounterPreview == .DEVOUR {
                    settlePreyKill(
                        p: p,
                        index: &idx,
                        encounter: .DEVOUR,
                        isBoosting: isBoostingNow,
                        stats: stats,
                        vm: vm
                    )
                    continue
                } else if encounterPreview == .ARMOR_CRUSH {
                    p.armorHp -= 1
                    biteAnim = 0.85
                    cameraShakeTrauma = min(1.0, cameraShakeTrauma + 0.42)
                    invulnTimer = max(invulnTimer, DomainConfigs.economyPredation.combat.invulnerableAfterHitSec)
                    HapticFeedbackManager.shared.playHeavy(minInterval: 0.085)
                    if vm.save.soundEnabled {
                        OceanAudioEngine.shared.playArmorCrush(broken: p.armorHp <= 0)
                    }
                    if p.armorHp <= 0 {
                        settlePreyKill(
                            p: p,
                            index: &idx,
                            encounter: .ARMOR_CRUSH,
                            isBoosting: isBoostingNow,
                            stats: stats,
                            vm: vm
                        )
                        continue
                    } else {
                        spawnFloatingText(
                            x: p.x,
                            y: p.y - 14.0 * max(1.0, stats.worldScale * 0.5),
                            text: vm.t("float_armor_crack"),
                            color: UIColor.orange,
                            fontSize: 13
                        )
                        p.x += (postDx / max(1.0, postDist)) * 65.0 * max(1.0, stats.worldScale * 0.5)
                    }
                } else if encounterPreview == .LETHAL_NEMESIS {
                    if invulnTimer <= 0 {
                        var dummyPity = vm.genePityMissStreak
                        let lethalMetrics = GameRules.computePredationSettlement(
                            prey: p.config,
                            sharkStats: stats,
                            encounter: .LETHAL_NEMESIS,
                            frenzyActive: vm.frenzyActive,
                            isBoosting: isBoostingNow,
                            mutationVariant: p.mutation,
                            globalDifficultyMultiplier: vm.globalDifficultyMultiplier,
                            comboScoreMultiplier: 1.0,
                            genePityMissStreak: &dummyPity,
                            isNemesis: true
                        )
                        vm.hp = 0.0
                        vm.ghostHpPct = 0.0
                        invulnTimer = 0.8
                        cameraShakeTrauma = 1.0
                        p.attackCooldownTimer = 1.35
                        p.nemesisState = .DISENGAGING
                        nemesisCooldownTimer = DomainConfigs.economyPredation.nemesisPursuit.baseCooldownSec
                        spawnFloatingText(
                            x: sharkX,
                            y: sharkY - 30.0 * max(1.0, stats.worldScale * 0.5),
                            text: vm.t("float_nemesis_instant_kill", ["tier": "\(effectivePreyTier)"]),
                            color: UIColor(red: 239/255, green: 68/255, blue: 68/255, alpha: 1.0),
                            fontSize: 16
                        )
                        HapticFeedbackManager.shared.playHeavy(minInterval: 0.05)
                        if vm.save.soundEnabled {
                            OceanAudioEngine.shared.playNemesisRoar()
                            OceanAudioEngine.shared.playHit()
                        }
                        vm.flushTelemetryImmediate(timestamp: currentTime)
                        applyPredatorImpactRecoil(
                            prey: p,
                            postDx: postDx,
                            postDy: postDy,
                            postDist: postDist,
                            knockbackForce: lethalMetrics.knockbackForce,
                            invZoom: invZoom,
                            senseZoom: senseZoom,
                            worldScale: stats.worldScale,
                            maxPush: 60.0
                        )
                    }
                } else if encounterPreview == .NEED_BOOST {
                    if invulnTimer <= 0 {
                        var dummyPity = vm.genePityMissStreak
                        let failMetrics = GameRules.computePredationSettlement(
                            prey: p.config,
                            sharkStats: stats,
                            encounter: .NEED_BOOST,
                            frenzyActive: vm.frenzyActive,
                            isBoosting: isBoostingNow,
                            mutationVariant: p.mutation,
                            globalDifficultyMultiplier: vm.globalDifficultyMultiplier,
                            comboScoreMultiplier: 1.0,
                            genePityMissStreak: &dummyPity
                        )
                        vm.hp = max(0, vm.hp - failMetrics.failDamage)
                        invulnTimer = DomainConfigs.economyPredation.combat.invulnerableAfterHitSec
                        cameraShakeTrauma = min(1.0, cameraShakeTrauma + 0.35)
                        p.attackCooldownTimer = 1.35
                        spawnFloatingText(
                            x: sharkX,
                            y: sharkY - 26.0 * max(1.0, stats.worldScale * 0.5),
                            text: vm.t("float_boost_to_crush"),
                            color: UIColor.orange,
                            fontSize: 14
                        )
                        HapticFeedbackManager.shared.playNotification(.warning)
                        if vm.save.soundEnabled {
                            OceanAudioEngine.shared.playHit()
                        }
                        vm.flushTelemetryImmediate(timestamp: currentTime)
                        applyPredatorImpactRecoil(prey: p, postDx: postDx, postDy: postDy, postDist: postDist, knockbackForce: failMetrics.knockbackForce, invZoom: invZoom, senseZoom: senseZoom, worldScale: stats.worldScale, maxPush: 42.0)
                    }
                } else if invulnTimer <= 0 {
                    var dummyPity = vm.genePityMissStreak
                    let failMetrics = GameRules.computePredationSettlement(
                        prey: p.config,
                        sharkStats: stats,
                        encounter: .DAMAGE,
                        frenzyActive: vm.frenzyActive,
                        isBoosting: isBoostingNow,
                        mutationVariant: p.mutation,
                        globalDifficultyMultiplier: vm.globalDifficultyMultiplier,
                        comboScoreMultiplier: 1.0,
                        genePityMissStreak: &dummyPity
                    )
                    vm.hp = max(0, vm.hp - failMetrics.failDamage)
                    invulnTimer = DomainConfigs.economyPredation.combat.invulnerableAfterHitSec
                    cameraShakeTrauma = min(1.0, cameraShakeTrauma + 0.48)
                    p.attackCooldownTimer = 1.35
                    let effTier = GameRules.getEffectivePreyTier(prey: p.config, mutationVariant: p.mutation)
                    spawnFloatingText(
                        x: sharkX,
                        y: sharkY - 26.0 * max(1.0, stats.worldScale * 0.5),
                        text: p.config.isHazard
                            ? vm.t("float_mine_hit_short")
                            : vm.t("float_deadly_predator", ["tier": "\(effTier)"]),
                        color: UIColor(red: 248/255, green: 113/255, blue: 113/255, alpha: 1.0),
                        fontSize: 14
                    )
                    HapticFeedbackManager.shared.playNotification(.error)
                    if vm.save.soundEnabled {
                        OceanAudioEngine.shared.playHit()
                    }
                    vm.flushTelemetryImmediate(timestamp: currentTime)
                    applyPredatorImpactRecoil(prey: p, postDx: postDx, postDy: postDy, postDist: postDist, knockbackForce: failMetrics.knockbackForce, invZoom: invZoom, senseZoom: senseZoom, worldScale: stats.worldScale, maxPush: 48.0)
                }
            }

            let screenX = viewW * 0.5 + (p.x - cameraX) * zoom
            let screenY = viewH * 0.5 - (p.y - cameraY) * zoom
            let inflateScale = 1.0 + p.inflateRatio * 0.38
            let baseSize = p.config.radius * GameRules.preyRadiusToDrawSize * visualScale * inflateScale * zoom
            if p.node.texture == nil,
               let loadedTex = SpriteAtlasManager.shared.preyTexture(for: p.config.spriteKey) {
                p.node.texture = loadedTex
            }
            let texAspect: Double
            if let tex = p.node.texture, tex.size().height > 0 {
                texAspect = Double(tex.size().width / tex.size().height)
            } else {
                texAspect = 1.45
            }
            let clampedAspect = max(0.42, min(2.65, texAspect))
            let sqrtAspect = sqrt(clampedAspect)
            let lungeStretch = (p.reactiveIntent == .ACTIVE_ATTACK && p.inflateRatio < 0.05)
                ? (p.telegraphTimer > 0.0 ? 1.09 : 1.05)
                : 1.0
            let drawW = baseSize * sqrtAspect * lungeStretch
            let drawH = ((baseSize / sqrtAspect) * (p.inflateRatio > 0.05 ? 1.16 : 1.0)) / sqrt(lungeStretch)
            p.node.size = CGSize(width: drawW, height: drawH)
            p.node.position = CGPoint(x: screenX, y: screenY)

            let facingSign: Double = p.visualFacingDir >= 0 ? 1.0 : -1.0
            p.node.xScale = CGFloat(facingSign)
            p.node.yScale = 1.0
            p.node.zRotation = CGFloat(-p.visualPitch * facingSign)
            if p.node.isHidden {
                p.node.isHidden = false
            }

            if p.isNemesis && p.nemesisState != .DISENGAGING {
                if isLethalNemesisNow {
                    p.node.color = UIColor(red: 1.0, green: 0.14, blue: 0.18, alpha: 1.0)
                    p.node.colorBlendFactor = CGFloat(0.55 + 0.25 * sin(p.phase * 4.5))
                } else {
                    p.node.color = UIColor(red: 1.0, green: 0.82, blue: 0.16, alpha: 1.0)
                    p.node.colorBlendFactor = CGFloat(0.55 + 0.18 * sin(p.phase * 3.0))
                }
            } else if p.telegraphTimer > 0.0 && !vm.frenzyActive && sin(p.phase * 10.0) > 0.0 {
                p.node.color = UIColor(red: 1.0, green: 0.24, blue: 0.22, alpha: 1.0)
                p.node.colorBlendFactor = 0.72
            } else if vm.frenzyActive || p.mutation == .GOLDEN_SWARM {
                p.node.color = UIColor(red: 1.0, green: 0.85, blue: 0.12, alpha: 1.0)
                p.node.colorBlendFactor = CGFloat(0.66 + 0.14 * sin(p.phase * 1.8))
            } else if p.mutation == .ABYSS_BEHEMOTH {
                p.node.color = UIColor(red: 0.68, green: 0.28, blue: 0.98, alpha: 1.0)
                p.node.colorBlendFactor = 0.45
            } else {
                p.node.colorBlendFactor = 0.0
            }

            applyPreySpineWaveWarp(to: p.node, prey: p, screenMaxDim: max(drawW, drawH), currentTime: currentTime)
            idx -= 1
        }
    }

    /// Applies bidirectional impact recoil between shark and predatory prey upon collision.
    private func applyPredatorImpactRecoil(
        prey p: ActivePrey,
        postDx: Double,
        postDy: Double,
        postDist: Double,
        knockbackForce: Double,
        invZoom: Double,
        senseZoom: Double,
        worldScale: Double,
        maxPush: Double
    ) {
        let nx = postDx / max(1.0, postDist)
        let ny = postDy / max(1.0, postDist)
        let kbDist = min(maxPush, max(16.0, knockbackForce * 0.08)) * invZoom
        sharkX -= nx * kbDist
        sharkY = max(46.0, min(20000.0, sharkY - ny * kbDist))
        sharkVx = -nx * knockbackForce * invZoom
        sharkVy = -ny * knockbackForce * invZoom
        let scaleHalf = max(1.0, worldScale * 0.5)
        p.x += nx * maxPush * scaleHalf * 0.45
        p.y = max(p.config.minDepth + 14.0, min(p.config.maxDepth - 14.0, p.y + ny * (maxPush * 0.35) * scaleHalf))
        let followThroughSpd = max(45.0, p.config.baseSpeed * 0.45) * senseZoom
        p.roamAngle = atan2(-ny, -nx)
        p.vx = -nx * followThroughSpd
        p.vy = -ny * followThroughSpd
    }

    private func settlePreyKill(
        p: ActivePrey,
        index idx: inout Int,
        encounter: EncounterOutcome,
        isBoosting: Bool,
        stats: ComputedSharkStats,
        vm: GameViewModel
    ) {
        p.isDevoured = true
        biteAnim = 1.0
        cameraShakeTrauma = min(1.0, cameraShakeTrauma + (p.config.tier >= 4 || encounter == .ARMOR_CRUSH ? 0.36 : 0.16))

        let heatCfg = DomainConfigs.economyPredation.huntingHeatTiers
        let frenzyCfg = DomainConfigs.economyPredation.frenzy
        let crushCfg = DomainConfigs.economyPredation.armorCrush

        vm.comboCount += 1
        vm.comboTimer = heatCfg.comboWindowSec
        if vm.comboCount > vm.runPeakCombo {
            vm.runPeakCombo = vm.comboCount
        }
        if vm.save.soundEnabled {
            OceanAudioEngine.shared.playBite(tier: p.config.tier, combo: vm.comboCount)
        }

        let heatBuff = vm.huntingHeatBuff
        let comboStackMult = 1.0 + min(stats.maxComboBonus, Double(max(0, vm.comboCount - 1)) * heatCfg.comboScorePerStack)
        let specialPreyScoreBonus = p.mutation != .NONE ? stats.specialPreyScoreMultiplier : 1.0
        let totalComboScoreMult = heatBuff.scoreMultiplier * comboStackMult * specialPreyScoreBonus

        let settlement = GameRules.computePredationSettlement(
            prey: p.config,
            sharkStats: stats,
            encounter: encounter,
            frenzyActive: vm.frenzyActive,
            isBoosting: isBoosting,
            mutationVariant: p.mutation,
            globalDifficultyMultiplier: vm.globalDifficultyMultiplier,
            comboScoreMultiplier: totalComboScoreMult,
            genePityMissStreak: &vm.genePityMissStreak,
            isNemesis: p.isNemesis
        )

        vm.score += settlement.scoreGain
        let killEnergy = Double(heatCfg.baseKillEnergyBonus) + (Double(p.config.tier) * heatCfg.killEnergyPerTier).rounded() + Double(stats.killEnergyBonus)
        vm.energy = min(vm.maxEnergy, vm.energy + killEnergy)

        let isArmorCrush = encounter == .ARMOR_CRUSH && !vm.frenzyActive
        spawnDevourParticles(
            x: p.x,
            y: p.y,
            preyTier: isArmorCrush ? p.config.tier + 2 : p.config.tier,
            isGolden: isArmorCrush || p.mutation == .GOLDEN_SWARM
        )
        spawnDevourPickups(x: p.x, y: p.y, coinGain: settlement.coinGain, geneGain: settlement.geneGain)

        let devourLabel: String
        if p.isNemesis {
            devourLabel = vm.t("float_nemesis_counter_kill")
        } else if isArmorCrush {
            devourLabel = vm.t("float_armor_crush_score", ["score": GameRules.formatMetricNumber(settlement.scoreGain)])
        } else if p.mutation == .GOLDEN_SWARM {
            devourLabel = vm.t("float_golden_devour_score", ["score": GameRules.formatMetricNumber(settlement.scoreGain)])
        } else if p.mutation == .ABYSS_BEHEMOTH {
            devourLabel = vm.t("float_behemoth_devour_score", ["score": GameRules.formatMetricNumber(settlement.scoreGain)])
        } else if vm.comboCount >= 3 {
            devourLabel = vm.t("float_combo_chomp_score", ["score": GameRules.formatMetricNumber(settlement.scoreGain), "combo": GameRules.formatMetricNumber(vm.comboCount)])
        } else {
            devourLabel = "+\(GameRules.formatMetricNumber(settlement.scoreGain))"
        }
        let textColor: UIColor = isArmorCrush
            ? .cyan
            : (p.mutation == .GOLDEN_SWARM
                ? UIColor(red: 250/255, green: 204/255, blue: 21/255, alpha: 1.0)
                : (p.mutation == .ABYSS_BEHEMOTH
                    ? UIColor(red: 192/255, green: 132/255, blue: 252/255, alpha: 1.0)
                    : UIColor(red: 74/255, green: 222/255, blue: 128/255, alpha: 1.0)))
        let scoreMergeKey = (p.isNemesis || isArmorCrush || p.mutation != .NONE) ? "" : "DEVOUR_SCORE"
        spawnFloatingText(
            x: p.x,
            y: p.y - 14.0 * max(1.0, stats.worldScale * 0.5),
            text: devourLabel,
            color: textColor,
            fontSize: (isArmorCrush || vm.comboCount >= 5) ? 15 : 13,
            mergeKey: scoreMergeKey,
            mergeAmount: scoreMergeKey.isEmpty ? 0 : settlement.scoreGain
        )

        var frenzyTriggeredThisKill = 0
        if p.mutation == .GOLDEN_SWARM &&
           (!isArmorCrush || crushCfg.countTowardGoldenCharge) &&
           !vm.frenzyActive &&
           vm.frenzyCooldownRemaining <= 0 &&
           vm.runSurvivalElapsedSec >= frenzyCfg.initProtectionSec {
            vm.goldenMutantCharge += 1
            if vm.goldenMutantCharge >= vm.goldenMutantNeed {
                frenzyTriggeredThisKill = 1
                vm.goldenMutantCharge = 0
                vm.frenzyActive = true
                vm.recomputeCurrentSharkStats()
                vm.frenzyTimer = frenzyCfg.baseDurationSec + stats.frenzyDurationBonus
                if vm.save.soundEnabled {
                    OceanAudioEngine.shared.playFrenzy()
                }
                spawnFloatingText(
                    x: sharkX,
                    y: sharkY - 40.0 * max(1.0, stats.worldScale * 0.5),
                    text: vm.t("float_golden_frenzy_awaken"),
                    color: UIColor.yellow,
                    fontSize: 16
                )
            }
        }

        vm.queueRetentionDelta(
            RunRetentionDelta(
                preyEatenDelta: 1,
                bountiesCompletedDelta: 0,
                goldenEatenDelta: p.mutation == .GOLDEN_SWARM ? 1 : 0,
                armorCrushedDelta: isArmorCrush ? 1 : 0,
                behemothsEatenDelta: p.mutation == .ABYSS_BEHEMOTH ? 1 : 0,
                frenziesTriggeredDelta: frenzyTriggeredThisKill,
                terracesShatteredDelta: 0,
                currentRunDepthM: vm.runMaxDepth,
                currentRunLevel: vm.inRunLevel,
                currentRunMaxCombo: vm.runPeakCombo,
                preySpeciesEatenDelta: p.config.isHazard ? nil : [p.config.id: 1]
            )
        )

        if vm.onboardingStep == .EAT_SMALL_FISH {
            vm.onboardingEatCount += 1
            if vm.onboardingEatCount >= 3 {
                vm.onboardingStep = .HOLD_BOOST
                vm.playSuccessSound()
            }
        }

        vm.hp = min(vm.maxHp, vm.hp + settlement.hpDelta)
        if vm.addXp(settlement.xpGain) {
            spawnFloatingText(
                x: sharkX,
                y: sharkY - 38.0 * max(1.0, stats.worldScale * 0.5),
                text: vm.t("float_level_size_up", ["lv": "\(vm.inRunLevel)"]),
                color: UIColor.cyan,
                fontSize: 16
            )
        }
        HapticFeedbackManager.shared.playLight(minInterval: 0.085)
        if p.isNemesis {
            nemesisCooldownTimer = DomainConfigs.economyPredation.nemesisPursuit.baseCooldownSec
        }
        recyclePreyNode(p.node)
        activePreys.remove(at: idx)
        idx -= 1
    }
}
