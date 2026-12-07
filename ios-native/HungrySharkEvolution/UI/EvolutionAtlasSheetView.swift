import SwiftUI

/// 48-Form Holographic Shark Evolution Console & 234-Species Marine Prey Ecological Atlas
/// (v2 Sci-Fi Command Console — 1:1 Parity with Web SharkEvolutionAtlasModal.tsx & PreyAtlasModal.tsx)
public struct EvolutionAtlasSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    private struct TouchHistorySample {
        let wheelPos: Double
        let timeSec: TimeInterval
    }

    // Front List Page vs Detail Page state (starts on Front 48-Shark List Page — 1:1 with Web)
    @State private var isDetailOpen: Bool = false
    @State private var selectedSharkId: String = "g1_c1_reef_pup"
    @State private var wheelPosition: Double = 0.0
    @State private var wheelTarget: Double = 0.0
    @State private var wheelVelocity: Double = 0.0
    @State private var hasLockedTarget: Bool = true
    @State private var isDraggingWheel: Bool = false
    @State private var dragStartWheelPos: Double = 0.0
    @State private var dragStartTime: TimeInterval = 0.0
    @State private var dragInheritedVel: Double = 0.0
    @State private var dragSamples: [TouchHistorySample] = []
    @State private var lastDragTranslationX: CGFloat = 0.0
    @State private var lastDragSampleTime: TimeInterval = 0.0
    @State private var lastPhysicsTimestamp: TimeInterval = 0.0
    @State private var lastDetentIndex: Int = 0

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
    }

    private var allForms: [SharkFormConfig] { GameConfigGenerated.sharkForms }

    private var allPreySpecies: [PreyTierConfig] {
        GameConfigGenerated.preyTiers.filter { !$0.isHazard }
    }

    private var selectedIndex: Int {
        allForms.firstIndex(where: { $0.id == selectedSharkId }) ?? 0
    }

    private var selectedForm: SharkFormConfig {
        allForms[selectedIndex]
    }

    private var lineageName: String {
        vm.t("lineage_name_\(selectedForm.lineage.rawValue)")
    }

    private var lineageColorHex: String {
        GameConfigGenerated.lineageMeta[selectedForm.lineage]?.themeColorHex ?? "#38BDF8"
    }

    public var body: some View {
        let totalForms = allForms.count
        let globalBonuses = GameRules.getGlobalAtlasBonuses(save: vm.save)
        let unlockedPreyCount = GameRules.getUnlockedPreySpeciesCount(preyEatenCounts: vm.save.preyEatenCounts)
        let totalPreyCount = allPreySpecies.count
        let progressPct = String(format: "%.1f", (Double(globalBonuses.unlockedCount) / Double(max(1, totalForms))) * 100.0)

        GeometryReader { geo in
            let availW = max(310, geo.size.width - 16)
            let availH = max(230, geo.size.height - 12)
            let isPortraitLayout = availW < 520
            let targetH = isPortraitLayout
                ? min(availH, 620)
                : min(availH, min(465, availW * 9.0 / 16.0))
            let targetW = isPortraitLayout
                ? min(availW, 500)
                : min(availW, targetH * 16.0 / 9.0)

            ZStack {
                // Backdrop Dimmer
                Color(red: 2/255, green: 6/255, blue: 18/255)
                    .opacity(0.88)
                    .ignoresSafeArea()
                    .onTapGesture {
                        vm.playUiTick()
                        vm.showEvolutionAtlas = false
                    }

                // Sci-Fi Command Console Frame (Zero-Overlap Flex Layout)
                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.92), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    let topInsetH = max(10, targetH * 0.036)
                    let topRowH = max(30, min(42, targetH * 0.104))
                    let bottomSpacerH = max(12, min(24, targetH * 0.058))
                    let innerW = targetW * 0.888
                    let innerH = max(170, targetH - topInsetH - topRowH - bottomSpacerH - 4)

                    VStack(spacing: 2) {
                        Spacer(minLength: 0)
                            .frame(height: topInsetH)

                        // Top Header Row (Real height-proportional row inside frame bezel: Left Switch/Back + Center Title + Right Close)
                        HStack(spacing: 6) {
                            // Left Slot: Back to List (Detail Page) OR Switch to Prey Atlas (List Page)
                            if isDetailOpen {
                                Button {
                                    vm.playUiTick()
                                    isDetailOpen = false
                                } label: {
                                    Text(vm.t("evo_btn_back_to_list"))
                                        .font(.system(size: max(9.5, topRowH * 0.27), weight: .black))
                                        .foregroundColor(Color(hex: "D8F3FF"))
                                        .lineLimit(1)
                                        .padding(.horizontal, 10)
                                        .frame(height: max(24, topRowH * 0.72))
                                        .background(
                                            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                                        )
                                        .clipShape(RoundedRectangle(cornerRadius: 6))
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 6)
                                                .stroke(Color.cyan.opacity(0.45), lineWidth: 1)
                                        )
                                }
                                .buttonStyle(.plain)
                            } else {
                                Button {
                                    vm.playUiTick()
                                    vm.showEvolutionAtlas = false
                                    vm.showPreyAtlas = true
                                } label: {
                                    HStack(spacing: 4) {
                                        BundledWebpImageView(assetName: "emblem_unlock_atlas")
                                            .frame(width: 13, height: 13)
                                        Text(vm.t("prey_atlas_tab_prey", [
                                            "unlocked": "\(unlockedPreyCount)",
                                            "total": "\(totalPreyCount)"
                                        ]))
                                        .font(.system(size: max(9.5, topRowH * 0.26), weight: .black))
                                        .foregroundColor(Color(hex: "D8F3FF"))
                                        .lineLimit(1)
                                    }
                                    .padding(.horizontal, 10)
                                    .frame(height: max(24, topRowH * 0.72))
                                    .background(
                                        BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                                    )
                                    .clipShape(RoundedRectangle(cornerRadius: 6))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 6)
                                            .stroke(Color.cyan.opacity(0.45), lineWidth: 1)
                                    )
                                }
                                .buttonStyle(.plain)
                            }

                            Spacer(minLength: 4)

                            // Center Slot: Title + Collection Progress
                            VStack(spacing: 1) {
                                Text(vm.t("evo_crest_title"))
                                    .font(.system(size: max(10, topRowH * 0.29), weight: .black))
                                    .foregroundColor(Color(hex: "E6F9FF"))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.75)
                                Text(vm.t("prey_atlas_progress_label", [
                                    "unlocked": "\(globalBonuses.unlockedCount)",
                                    "total": "\(totalForms)",
                                    "pct": progressPct
                                ]))
                                .font(.system(size: max(8, topRowH * 0.22), weight: .bold, design: .monospaced))
                                .foregroundColor(Color(hex: "7EE8FA"))
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                            }

                            Spacer(minLength: 4)

                            // Right Slot: Close Button
                            Button {
                                vm.playUiTick()
                                vm.showEvolutionAtlas = false
                            } label: {
                                Text("✕ \(vm.t("evo_close"))")
                                    .font(.system(size: max(9.5, topRowH * 0.27), weight: .black))
                                    .foregroundColor(Color(hex: "241201"))
                                    .lineLimit(1)
                                    .padding(.horizontal, 11)
                                    .frame(height: max(24, topRowH * 0.72))
                                    .background(
                                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                    )
                                    .clipShape(RoundedRectangle(cornerRadius: 6))
                            }
                            .buttonStyle(.plain)
                        }
                        .frame(width: innerW, height: topRowH)

                        // Interior Recessed Viewport
                        if !isDetailOpen {
                            sharkAtlasFrontListGrid(innerW: innerW, innerH: innerH)
                        } else {
                            let headerH = max(24, min(32, innerH * 0.082))
                            let bodySpacing: CGFloat = max(5, innerH * 0.015)
                            let deckH = max(140, innerH - headerH - bodySpacing)

                            VStack(spacing: bodySpacing) {
                                integratedTopCommandHeader(
                                    innerW: innerW,
                                    headerH: headerH,
                                    totalForms: totalForms,
                                    globalBonuses: globalBonuses
                                )

                                if isPortraitLayout {
                                    let topStageH = (deckH - bodySpacing) * 0.44
                                    let bottomDeckH = deckH - topStageH - bodySpacing
                                    VStack(spacing: bodySpacing) {
                                        leftHolographicAquariumStage(stageW: innerW, stageH: topStageH)
                                        rightCommandInspectorDeck(deckW: innerW, deckH: bottomDeckH, globalBonuses: globalBonuses)
                                    }
                                    .frame(width: innerW, height: deckH)
                                } else {
                                    let leftW = (innerW - bodySpacing) * 0.515
                                    let rightW = innerW - leftW - bodySpacing
                                    HStack(spacing: bodySpacing) {
                                        leftHolographicAquariumStage(stageW: leftW, stageH: deckH)
                                        rightCommandInspectorDeck(deckW: rightW, deckH: deckH, globalBonuses: globalBonuses)
                                    }
                                    .frame(width: innerW, height: deckH)
                                }
                            }
                            .frame(width: innerW, height: innerH)
                        }

                        Spacer(minLength: 0)
                            .frame(height: bottomSpacerH)
                    }
                    .frame(width: targetW, height: targetH)
                }
                .frame(width: targetW, height: targetH)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .onAppear {
                selectedSharkId = vm.activeSharkId
                if let idx = allForms.firstIndex(where: { $0.id == vm.activeSharkId }) {
                    wheelPosition = Double(idx)
                    wheelTarget = Double(idx)
                    wheelVelocity = 0.0
                    hasLockedTarget = true
                    lastDetentIndex = idx
                }
            }
        }
    }

    // MARK: - Front 48-Shark 3-Zone Chamfered Armor Card List Page (1:1 Parity with Web SharkEvolutionAtlasModal.tsx)
    private func sharkAtlasFrontListGrid(innerW: CGFloat, innerH: CGFloat) -> some View {
        let colCount = innerW < 420 ? 2 : (innerW < 560 ? 3 : (innerW < 680 ? 4 : (innerW < 820 ? 5 : 6)))
        let columns = Array(repeating: GridItem(.flexible(), spacing: 7), count: colCount)
        let maxLv = DomainConfigs.worldAndProgression.upgradeProgression.maxUpgradeLevel

        return ScrollView(.vertical, showsIndicators: true) {
            LazyVGrid(columns: columns, spacing: 7) {
                ForEach(allForms) { shark in
                    let unlocked = vm.save.unlockedSharkIds.contains(shark.id)
                    let isActive = vm.activeSharkId == shark.id
                    let upgradeLv = vm.save.sharkUpgradeLevels[shark.id] ?? 1
                    // Shark thumbnail ONLY turns from black silhouette to full-color image at MAX upgrade level (Lv.10)
                    let isMaxLevel = unlocked && upgradeLv >= maxLv
                    let crownTier = vm.save.sharkMasteryTiers[shark.id] ?? 0
                    let unlockCheck = unlocked
                        ? nil
                        : GameRules.evaluateSharkUnlockForRun(
                            form: shark,
                            save: vm.save,
                            runContext: vm.permanentProgressContext
                        )
                    let canUnlockNow = !unlocked && (unlockCheck?.canUnlockNow ?? false)
                    let borderColor: Color = isActive
                        ? Color(hex: "34D399")
                        : unlocked
                            ? Color(hex: "00E5FF")
                            : canUnlockNow
                                ? Color(hex: "FBBF24")
                                : Color(hex: "2B4F6E")

                    Button {
                        openSharkDetail(atIndex: shark.index)
                    } label: {
                        VStack(spacing: 0) {
                            // Zone 1: Top Header Slot (Left Tier Socket 26% + Right Name/Status Socket 74%)
                            HStack(spacing: 4) {
                                Text(unlocked ? "T\(shark.baseBiteTier)" : "???")
                                    .font(.system(size: 10, weight: .black, design: .monospaced))
                                    .foregroundColor(
                                        isActive
                                            ? Color(hex: "34D399")
                                            : unlocked
                                                ? Color(hex: "67E8F9")
                                                : canUnlockNow
                                                    ? Color(hex: "FBBF24")
                                                    : Color(hex: "6B8FA8")
                                    )
                                    .frame(width: 28, alignment: .center)

                                Spacer(minLength: 2)

                                if unlocked {
                                    HStack(spacing: 3) {
                                        if crownTier >= 1 {
                                            let crownAsset = crownTier >= 3 ? "crown_gold" : (crownTier == 2 ? "crown_silver" : "crown_bronze")
                                            BundledWebpImageView(assetName: crownAsset)
                                                .frame(width: 11, height: 11)
                                        }
                                        Text(vm.t("shark_name_\(shark.id)"))
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundColor(Color(hex: "E6F9FF"))
                                            .lineLimit(1)
                                    }
                                } else if canUnlockNow {
                                    Text("⚡ \(vm.t("evo_status_ready"))")
                                        .font(.system(size: 9.5, weight: .bold))
                                        .foregroundColor(Color(hex: "FDE68A"))
                                        .lineLimit(1)
                                } else {
                                    Text("🔒 \(vm.t("prey_atlas_card_locked"))")
                                        .font(.system(size: 9.5, weight: .bold))
                                        .foregroundColor(Color(hex: "88ADC7"))
                                        .lineLimit(1)
                                }
                            }
                            .padding(.horizontal, 7)
                            .frame(height: 23)
                            .background(Color(red: 4/255, green: 14/255, blue: 30/255).opacity(0.92))

                            // Zone 2: Center Specimen Chamber (Real Image ONLY when unlocked && upgradeLv >= 10; otherwise Black Silhouette)
                            ZStack {
                                Capsule()
                                    .fill(
                                        RadialGradient(
                                            colors: [
                                                borderColor.opacity(isMaxLevel ? 0.22 : 0.12),
                                                Color(red: 2/255, green: 8/255, blue: 18/255).opacity(0.94)
                                            ],
                                            center: .center,
                                            startRadius: 4,
                                            endRadius: 52
                                        )
                                    )
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 5)

                                SharkPreviewView(
                                    form: shark,
                                    width: 96,
                                    height: 50,
                                    locked: !unlocked,
                                    silhouette: !isMaxLevel
                                )
                            }
                            .frame(height: 62)

                            // Zone 3: Bottom Telemetry Strip
                            HStack {
                                Spacer()
                                if unlocked {
                                    Text(
                                        isActive
                                            ? "\(vm.t("evo_btn_active")) · Lv.\(upgradeLv)/\(maxLv)"
                                            : vm.t("evo_status_unlocked", ["lv": "\(upgradeLv)"])
                                    )
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(isActive ? Color(hex: "6EE7B7") : Color(hex: "5EEAD4"))
                                    .lineLimit(1)
                                } else if canUnlockNow {
                                    Text("⚡ \(vm.t("evo_gate_met"))")
                                        .font(.system(size: 9.5, weight: .bold))
                                        .foregroundColor(Color(hex: "FDE68A"))
                                        .lineLimit(1)
                                } else {
                                    Text(vm.t("evo_card_req_summary", [
                                        "lv": "\(shark.reqMaxInRunLevel)",
                                        "depth": "\(Int(shark.reqMaxDepth))"
                                    ]))
                                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color(hex: "89B4D4"))
                                    .lineLimit(1)
                                }
                                Spacer()
                            }
                            .frame(height: 21)
                            .background(Color(red: 3/255, green: 11/255, blue: 24/255).opacity(0.95))
                        }
                        .frame(height: 106)
                        .background(Color(red: 5/255, green: 17/255, blue: 34/255).opacity(0.95))
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                        .overlay(
                            RoundedRectangle(cornerRadius: 7)
                                .stroke(borderColor.opacity(isActive || unlocked ? 0.85 : 0.55), lineWidth: isActive ? 1.6 : 1.1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, 2)
        }
        .frame(width: innerW, height: innerH)
    }

    private func openSharkDetail(atIndex index: Int) {
        let clamped = max(0, min(allForms.count - 1, index))
        selectedSharkId = allForms[clamped].id
        wheelPosition = Double(clamped)
        wheelTarget = Double(clamped)
        wheelVelocity = 0.0
        hasLockedTarget = true
        lastDetentIndex = clamped
        atlasManager.prewarmSharkWindow(selectedSharkId: selectedSharkId)
        vm.playUiTick()
        isDetailOpen = true
    }

    // MARK: - 1. Integrated Single-Row Top Command Header (Detail Page)
    private func integratedTopCommandHeader(
        innerW: CGFloat,
        headerH: CGFloat,
        totalForms: Int,
        globalBonuses: GlobalAtlasBonuses
    ) -> some View {
        let hpPct = Int(round((globalBonuses.hpMultiplier - 1.0) * 100.0))
        let spdPct = Int(round(globalBonuses.speedBonus * 100.0))
        let rewardPct = Int(round((globalBonuses.rewardMultiplier - 1.0) * 100.0))
        let scorePct = Int(round(globalBonuses.scoreMultiplierBonus * 100.0))

        return HStack(spacing: 4) {
            HStack(spacing: 3) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 5, height: 5)
                Text("\(globalBonuses.unlockedCount)/\(totalForms)")
                    .font(.system(size: max(8, headerH * 0.34), weight: .black, design: .monospaced))
                    .foregroundColor(.white)
            }
            .padding(.horizontal, 5)
            .frame(height: headerH * 0.80)
            .background(
                RoundedRectangle(cornerRadius: 5)
                    .fill(Color(red: 7/255, green: 22/255, blue: 46/255).opacity(0.92))
                    .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
            )

            HStack(spacing: 3) {
                BundledWebpImageView(assetName: "crown_gold")
                    .frame(width: headerH * 0.46, height: headerH * 0.46)
                Text("\(globalBonuses.totalMasteryCrowns)/\(totalForms * 3)")
                    .font(.system(size: max(8, headerH * 0.34), weight: .black, design: .monospaced))
                    .foregroundColor(Color(hex: "FDE047"))
            }
            .padding(.horizontal, 5)
            .frame(height: headerH * 0.80)
            .background(
                RoundedRectangle(cornerRadius: 5)
                    .fill(Color(red: 36/255, green: 22/255, blue: 6/255).opacity(0.88))
                    .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.yellow.opacity(0.38), lineWidth: 1))
            )

            if innerW >= 460 {
                HStack(spacing: 3.5) {
                    globalBonusChip(label: "HP +\(hpPct)%", colorHex: "34D399", headerH: headerH)
                    globalBonusChip(label: vm.t("evo_header_buff_spd", ["val": "\(spdPct)"]), colorHex: "38BDF8", headerH: headerH)
                    if innerW >= 620 {
                        globalBonusChip(label: vm.t("evo_header_buff_rwd", ["val": String(format: "%.2f", globalBonuses.rewardMultiplier)]), colorHex: "FACC15", headerH: headerH)
                        globalBonusChip(label: "\(vm.t("evo_stat_score")) +\(scorePct)%", colorHex: "FB923C", headerH: headerH)
                    }
                }
            }

            Spacer(minLength: 2)

            HStack(spacing: 4) {
                HStack(spacing: 2.5) {
                    UiAtlasIconView(iconKey: "UI_ICON_COIN", size: headerH * 0.46)
                    Text(vm.save.bankedCoins.formatted())
                        .font(.system(size: max(8, headerH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "FDE047"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 5)
                .frame(height: headerH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 5)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.yellow.opacity(0.35), lineWidth: 1))
                )

                HStack(spacing: 2.5) {
                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: headerH * 0.46)
                    Text(vm.save.bankedGenes.formatted())
                        .font(.system(size: max(8, headerH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "F0ABFC"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 5)
                .frame(height: headerH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 5)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.purple.opacity(0.35), lineWidth: 1))
                )
            }
        }
        .padding(.horizontal, 6)
        .frame(width: innerW, height: headerH)
        .background(
            RoundedRectangle(cornerRadius: 8)
                .fill(Color(red: 3/255, green: 11/255, blue: 26/255).opacity(0.9))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
        )
    }

    private func globalBonusChip(label: String, colorHex: String, headerH: CGFloat) -> some View {
        Text(label)
            .font(.system(size: max(7.5, headerH * 0.29), weight: .black, design: .monospaced))
            .foregroundColor(Color(hex: colorHex))
            .padding(.horizontal, 4.5)
            .frame(height: headerH * 0.74)
            .background(
                RoundedRectangle(cornerRadius: 4.5)
                    .fill(Color(red: 4/255, green: 15/255, blue: 34/255).opacity(0.9))
                    .overlay(RoundedRectangle(cornerRadius: 4.5).stroke(Color(hex: colorHex).opacity(0.32), lineWidth: 1))
            )
    }

    // MARK: - 2. Left Holographic Stage (Backed by evolution_ui_aquarium_pedestal)
    private func leftHolographicAquariumStage(stageW: CGFloat, stageH: CGFloat) -> some View {
        let form = selectedForm
        let isUnlocked = vm.save.unlockedSharkIds.contains(form.id)
        let isActive = vm.activeSharkId == form.id
        let isTrial = vm.trialSharkIdForRun == form.id && !isUnlocked
        let unlockCheck = GameRules.evaluateSharkUnlockForRun(
            form: form,
            save: vm.save,
            runContext: vm.permanentProgressContext
        )

        return ZStack {
            BundledWebpImageView(assetName: "evolution_ui_aquarium_pedestal", contentMode: .fill)
                .frame(width: stageW, height: stageH)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color.cyan.opacity(0.32), lineWidth: 1)
                )

            TimelineView(.animation) { context in
                let now = context.date.timeIntervalSinceReferenceDate
                rotaryDialStage(dialW: stageW, dialH: stageH, now: now)
                    .onChange(of: context.date) { newDate in
                        stepWheelPhysics(now: newDate.timeIntervalSinceReferenceDate)
                    }
            }
            .frame(width: stageW, height: stageH)
            .clipped()
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 2)
                    .onChanged { value in
                        let now = Date().timeIntervalSinceReferenceDate
                        let pxPerSlot: Double = 88.0
                        if !isDraggingWheel {
                            isDraggingWheel = true
                            hasLockedTarget = false
                            dragStartWheelPos = wheelPosition
                            dragStartTime = now
                            dragInheritedVel = abs(wheelVelocity) > 1.8 ? wheelVelocity : 0.0
                            lastDragTranslationX = value.translation.width
                            lastDragSampleTime = now
                            dragSamples = [TouchHistorySample(wheelPos: wheelPosition, timeSec: now)]
                        }
                        let dx = value.translation.width
                        let stepDeltaPx = Double(dx - lastDragTranslationX)
                        let dtSample = max(0.004, min(0.08, now - lastDragSampleTime))
                        lastDragTranslationX = dx
                        lastDragSampleTime = now

                        let maxIndex = Double(max(0, allForms.count - 1))
                        let rawPos = dragStartWheelPos - Double(dx) / pxPerSlot
                        let boundedPos: Double
                        if rawPos < 0.0 {
                            boundedPos = -pow(-rawPos, 0.72) * 0.36
                        } else if rawPos > maxIndex {
                            boundedPos = maxIndex + pow(rawPos - maxIndex, 0.72) * 0.36
                        } else {
                            boundedPos = rawPos
                        }

                        dragSamples.append(TouchHistorySample(wheelPos: boundedPos, timeSec: now))
                        while dragSamples.count > 10 && (now - dragSamples[0].timeSec) > 0.12 {
                            dragSamples.removeFirst()
                        }

                        let instantVel = (-stepDeltaPx / pxPerSlot) / dtSample
                        let smoothedVel = wheelVelocity * 0.35 + instantVel * 0.65
                        let displayPos = wheelPosition + (boundedPos - wheelPosition) * 0.82
                        wheelVelocity = smoothedVel
                        wheelPosition = displayPos
                        wheelTarget = max(0.0, min(maxIndex, displayPos))

                        fireDetentTickIfCrossed(newPos: displayPos, currentVel: smoothedVel)
                    }
                    .onEnded { value in
                        let now = Date().timeIntervalSinceReferenceDate
                        isDraggingWheel = false
                        lastPhysicsTimestamp = now
                        let pxPerSlot: Double = 88.0
                        let maxIndex = Double(max(0, allForms.count - 1))

                        let latest = dragSamples.last ?? TouchHistorySample(wheelPos: wheelPosition, timeSec: now)
                        let pauseBeforeLiftSec = now - latest.timeSec
                        var releaseVel: Double = 0.0

                        if pauseBeforeLiftSec < 0.095 && dragSamples.count >= 2 {
                            var anchor = dragSamples[0]
                            for idx in stride(from: dragSamples.count - 2, through: 0, by: -1) {
                                let ageSec = latest.timeSec - dragSamples[idx].timeSec
                                anchor = dragSamples[idx]
                                if ageSec >= 0.028 { break }
                            }
                            let windowSec = latest.timeSec - anchor.timeSec
                            if windowSec >= 0.005 {
                                let sampledVel = (latest.wheelPos - anchor.wheelPos) / windowSec
                                releaseVel = wheelVelocity * 0.45 + sampledVel * 0.55
                            }
                        }

                        let predictedDx = Double(value.predictedEndTranslation.width - value.translation.width)
                        let predictedVel = (-predictedDx / pxPerSlot) * 2.35
                        if abs(predictedVel) > abs(releaseVel) {
                            releaseVel = releaseVel * 0.45 + predictedVel * 0.55
                        }

                        let gestureDurationSec = now - dragStartTime
                        if gestureDurationSec < 0.26 && abs(releaseVel) > 2.0 && (releaseVel * dragInheritedVel) > 0 {
                            releaseVel += dragInheritedVel * 0.65
                        }
                        releaseVel = max(-26.0, min(26.0, releaseVel))

                        if wheelPosition < 0.0 || wheelPosition > maxIndex {
                            let clampedIdx = max(0, min(allForms.count - 1, Int(round(wheelPosition))))
                            wheelVelocity = releaseVel * 0.35
                            snapWheel(toIndex: clampedIdx)
                        } else if abs(releaseVel) > 1.25 {
                            wheelVelocity = releaseVel
                            hasLockedTarget = false
                        } else {
                            let clampedIdx = max(0, min(allForms.count - 1, Int(round(wheelPosition))))
                            wheelVelocity = releaseVel
                            snapWheel(toIndex: clampedIdx)
                        }
                    }
            )

            VStack {
                HStack(spacing: 5) {
                    Button {
                        if selectedIndex > 0 {
                            snapWheel(toIndex: selectedIndex - 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .frame(width: 24, height: 24)
                            .opacity(selectedIndex > 0 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(selectedIndex <= 0)

                    VStack(spacing: 1) {
                        HStack(spacing: 4) {
                            Text("G\(form.generation) · #\(form.index + 1)/48")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: lineageColorHex))
                            statusBadgePill(
                                form: form,
                                isTrial: isTrial,
                                isActive: isActive,
                                isUnlocked: isUnlocked,
                                canUnlockNow: unlockCheck.canUnlockNow
                            )
                        }
                        AutoMarqueeBannerText(
                            text: vm.t("shark_name_\(form.id)"),
                            fontSize: max(11.5, min(14.5, stageH * 0.055)),
                            fontWeight: .black,
                            color: .white,
                            shadowRadius: 2.5,
                            alignment: .center
                        )
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .frame(maxWidth: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(Color(red: 2/255, green: 10/255, blue: 26/255).opacity(0.84))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.32), lineWidth: 1))
                    )

                    Button {
                        if selectedIndex < allForms.count - 1 {
                            snapWheel(toIndex: selectedIndex + 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .scaleEffect(x: -1, y: 1)
                            .frame(width: 24, height: 24)
                            .opacity(selectedIndex < allForms.count - 1 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(selectedIndex >= allForms.count - 1)
                }
                .padding(.horizontal, 8)
                .padding(.top, 6)

                Spacer()
            }
            .frame(width: stageW, height: stageH)
        }
        .frame(width: stageW, height: stageH)
        .clipped()
    }

    private func statusBadgePill(form: SharkFormConfig, isTrial: Bool, isActive: Bool, isUnlocked: Bool, canUnlockNow: Bool) -> some View {
        let curLv = vm.save.sharkUpgradeLevels[form.id] ?? 1
        let (label, bg, fg): (String, Color, Color) = {
            if isTrial {
                return (vm.t("title_trial_badge"), Color.yellow.opacity(0.85), Color(hex: "281202"))
            } else if isActive {
                return (vm.t("evo_btn_active"), Color.green.opacity(0.85), .white)
            } else if isUnlocked {
                return (vm.t("evo_status_unlocked", ["lv": "\(curLv)"]), Color.cyan.opacity(0.28), Color(hex: "A5F3FC"))
            } else if canUnlockNow {
                return (vm.t("evo_status_ready"), Color.orange.opacity(0.88), .white)
            } else {
                return (vm.t("evo_btn_locked"), Color.white.opacity(0.15), Color.white.opacity(0.75))
            }
        }()

        return Text(label)
            .font(.system(size: 8, weight: .black))
            .foregroundColor(fg)
            .padding(.horizontal, 5)
            .padding(.vertical, 1)
            .background(Capsule().fill(bg))
    }

    private func rotaryDialStage(dialW: CGFloat, dialH: CGFloat, now: TimeInterval) -> some View {
        let centerX = dialW * 0.50
        let centerY = dialH * 0.56
        let maxHalfSpan = dialW * 0.455
        let centerIdx = Int(round(wheelPosition))
        let minIdx = max(0, centerIdx - 3)
        let maxIdx = min(allForms.count - 1, centerIdx + 3)
        let visibleIndices = Array(minIdx...maxIdx).sorted { a, b in
            abs(Double(a) - wheelPosition) > abs(Double(b) - wheelPosition)
        }

        return ZStack {
            ForEach(visibleIndices, id: \.self) { idx in
                let itemForm = allForms[idx]
                let offset = Double(idx) - wheelPosition
                let absOff = abs(offset)
                if absOff <= 2.25 {
                    let norm = max(-1.0, min(1.0, offset / 1.72))
                    let angleRad = norm * (.pi * 0.48)
                    let xPos = centerX + CGFloat(sin(angleRad)) * maxHalfSpan
                    let depthCos = CGFloat(cos(angleRad))
                    let yArc = centerY - (1.0 - depthCos) * min(32.0, dialH * 0.115) + CGFloat(sin(now * 2.5 + Double(idx))) * (absOff < 0.35 ? 3.5 : 1.0)
                    let primaryDrop = min(1.0, absOff) * 0.44
                    let secondaryDrop = max(0.0, absOff - 1.0) * 0.18
                    let scale = max(0.32, 1.0 - CGFloat(primaryDrop + secondaryDrop))
                    let opacity = max(0.14, 1.0 - min(1.0, absOff) * 0.38 - max(0.0, absOff - 1.0) * 0.36)

                    let itemUnlocked = vm.save.unlockedSharkIds.contains(itemForm.id)
                    let itemCheck = GameRules.evaluateSharkUnlock(form: itemForm, save: vm.save)
                    let isCenter = absOff < 0.38
                    let baseSpriteW = min(dialW * 0.48, dialH * 0.64)

                    ZStack {
                        SharkPreviewView(
                            form: itemForm,
                            width: baseSpriteW,
                            height: baseSpriteW * 0.54,
                            locked: !itemUnlocked && !itemCheck.canUnlockNow
                        )
                        .shadow(
                            color: isCenter ? Color(hex: itemForm.glowColorHex).opacity(0.75) : .black.opacity(0.65),
                            radius: isCenter ? 14 : 4
                        )

                        if !isCenter {
                            Text("#\(itemForm.index + 1)")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(.white.opacity(0.9))
                                .padding(.horizontal, 4)
                                .padding(.vertical, 1)
                                .background(Capsule().fill(Color.black.opacity(0.75)))
                                .offset(y: baseSpriteW * 0.25)
                        }
                    }
                    .scaleEffect(scale)
                    .opacity(opacity)
                    .position(x: xPos, y: yArc)
                    .onTapGesture {
                        snapWheel(toIndex: idx)
                    }
                }
            }
        }
        .frame(width: dialW, height: dialH)
    }

    // MARK: - 3. Right Command Inspector Deck (Backed by missions_ui_bounty_card_plate)
    private func rightCommandInspectorDeck(deckW: CGFloat, deckH: CGFloat, globalBonuses: GlobalAtlasBonuses) -> some View {
        let form = selectedForm
        let isUnlocked = vm.save.unlockedSharkIds.contains(form.id)
        let isActive = vm.activeSharkId == form.id
        let curLv = vm.save.sharkUpgradeLevels[form.id] ?? 1
        let maxLv = DomainConfigs.worldAndProgression.upgradeProgression.maxUpgradeLevel
        let isMaxLv = curLv >= maxLv
        let unlockCheck = GameRules.evaluateSharkUnlockForRun(
            form: form,
            save: vm.save,
            runContext: vm.permanentProgressContext
        )
        let coinCost = GameRules.getSharkUpgradeCoinCost(form: form, currentLevel: curLv)
        let geneCost = GameRules.getSharkUpgradeGeneCost(form: form, currentLevel: curLv)
        let canAffordUpgrade = !isMaxLv
            && vm.permanentProgressEligibility.allowSharkUnlockAndUpgrade
            && vm.save.bankedCoins >= coinCost
            && vm.save.bankedGenes >= geneCost

        let curStats = GameRules.computeEvolvedSharkStats(
            inRunLevel: 1,
            sharkFormId: form.id,
            upgradeLevel: curLv,
            frenzyActive: false,
            globalDifficultyMultiplier: 1.0,
            unlockedCount: globalBonuses.unlockedCount,
            totalCrownCount: globalBonuses.totalMasteryCrowns
        )
        let nextStats = GameRules.computeEvolvedSharkStats(
            inRunLevel: 1,
            sharkFormId: form.id,
            upgradeLevel: min(maxLv, curLv + 1),
            frenzyActive: false,
            globalDifficultyMultiplier: 1.0,
            unlockedCount: globalBonuses.unlockedCount,
            totalCrownCount: globalBonuses.totalMasteryCrowns
        )
        let showDelta = isUnlocked && !isMaxLv

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: deckW, height: deckH)

            VStack(spacing: max(3, deckH * 0.014)) {
                VStack(alignment: .leading, spacing: 2.5) {
                    HStack(spacing: 4) {
                        Text(lineageName)
                            .font(.system(size: 8.5, weight: .black))
                            .foregroundColor(Color(hex: lineageColorHex))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(Color.black.opacity(0.65))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color(hex: lineageColorHex).opacity(0.45), lineWidth: 1))
                            )

                        Text("T\(curStats.biteTier)")
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1)
                            .background(RoundedRectangle(cornerRadius: 4).fill(Color.black.opacity(0.65)))

                        Text(String(format: "%.1fm", curStats.realBodyLengthM))
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "34D399"))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1)
                            .background(RoundedRectangle(cornerRadius: 4).fill(Color.black.opacity(0.65)))

                        Spacer(minLength: 2)

                        Text("Lv.\(curLv)/\(maxLv)")
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(.cyan)
                    }

                    AutoMarqueeBannerText(
                        text: vm.t("shark_trait_concise_\(form.id)"),
                        fontSize: 9,
                        fontWeight: .bold,
                        color: Color(hex: "E0F2FE"),
                        shadowRadius: 1.5
                    )
                }
                .padding(.horizontal, 7)
                .padding(.vertical, 4)
                .background(
                    RoundedRectangle(cornerRadius: 7)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
                )

                HStack(spacing: 4) {
                    statMiniCell(
                        label: vm.t("evo_stat_max_hp"),
                        val: "\(Int(curStats.maxHp))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.maxHp - curStats.maxHp)))" : nil,
                        colorHex: "34D399"
                    )
                    statMiniCell(
                        label: vm.t("evo_stat_bite_tier"),
                        val: "T\(curStats.biteTier)",
                        delta: (showDelta && nextStats.biteTier > curStats.biteTier) ? "+T\(nextStats.biteTier - curStats.biteTier)" : nil,
                        colorHex: "FB923C"
                    )
                    statMiniCell(
                        label: vm.t("evo_stat_speed"),
                        val: "\(Int(curStats.moveSpeed))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.moveSpeed - curStats.moveSpeed)))" : nil,
                        colorHex: "38BDF8"
                    )
                    statMiniCell(
                        label: vm.t("hud_mobile_boost"),
                        val: "\(Int(curStats.maxEnergy))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.maxEnergy - curStats.maxEnergy)))" : nil,
                        colorHex: "C084FC"
                    )
                }

                masteryCrownsSubPanel(form: form)

                if isUnlocked {
                    bodyReinforcementSubPanel(curLv: curLv, maxLv: maxLv, isMaxLv: isMaxLv, coinCost: coinCost, geneCost: geneCost)
                } else {
                    unlockPrerequisitesSubPanel(form: form, unlockCheck: unlockCheck)
                }

                Spacer(minLength: 1)

                bottomActionRow(
                    form: form, curLv: curLv, isUnlocked: isUnlocked, isActive: isActive,
                    isMaxLv: isMaxLv, canAffordUpgrade: canAffordUpgrade,
                    coinCost: coinCost, geneCost: geneCost, unlockCheck: unlockCheck
                )
            }
            .padding(.horizontal, max(11, deckW * 0.068))
            .padding(.vertical, max(9, deckH * 0.056))
            .frame(width: deckW, height: deckH)
        }
        .frame(width: deckW, height: deckH)
    }

    private func statMiniCell(label: String, val: String, delta: String?, colorHex: String) -> some View {
        VStack(spacing: 1) {
            Text(label)
                .font(.system(size: 7.5, weight: .bold))
                .foregroundColor(Color.cyan.opacity(0.75))
            HStack(spacing: 1.5) {
                Text(val)
                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .foregroundColor(.white)
                if let d = delta {
                    Text(d)
                        .font(.system(size: 7.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: colorHex))
                }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 3.5)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: colorHex).opacity(0.28), lineWidth: 1))
        )
    }

    private func masteryCrownsSubPanel(form: SharkFormConfig) -> some View {
        let curCrownTier = vm.save.sharkMasteryTiers[form.id] ?? 0
        let masteryCfg = GameRules.getSharkMasteryConfig(form: form)
        let crownAssets = ["crown_bronze", "crown_silver", "crown_gold"]

        return HStack(spacing: 4) {
            ForEach(Array(masteryCfg.tiers.prefix(3).enumerated()), id: \.offset) { idx, tierCfg in
                let earned = curCrownTier >= tierCfg.tier
                let asset = crownAssets[min(2, idx)]
                VStack(spacing: 1.5) {
                    HStack(spacing: 3) {
                        BundledWebpImageView(assetName: asset)
                            .frame(width: 13, height: 13)
                            .opacity(earned ? 1.0 : 0.45)
                        Text("\(tierCfg.targetScore.formatted())pt")
                            .font(.system(size: 7.5, weight: .black, design: .monospaced))
                            .foregroundColor(earned ? Color(hex: "FDE047") : Color.white.opacity(0.8))
                            .lineLimit(1)
                            .minimumScaleFactor(0.72)
                    }
                    if earned {
                        Text("\(vm.t("evo_mastery_claimed")) ✓")
                            .font(.system(size: 7, weight: .black))
                            .foregroundColor(Color(hex: "6EE7B7"))
                            .lineLimit(1)
                    } else {
                        HStack(spacing: 4) {
                            HStack(spacing: 1.5) {
                                Text("+\(tierCfg.rewardCoins)")
                                    .font(.system(size: 7, weight: .black, design: .monospaced))
                                    .foregroundColor(Color(hex: "FDE047"))
                                UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 8.5)
                            }
                            HStack(spacing: 1.5) {
                                Text("+\(tierCfg.rewardGenes)")
                                    .font(.system(size: 7, weight: .black, design: .monospaced))
                                    .foregroundColor(Color(hex: "5BF0D5"))
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 8.5)
                            }
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.72)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 3.5)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(earned ? Color.yellow.opacity(0.5) : Color.cyan.opacity(0.22), lineWidth: 1))
                )
            }
        }
    }

    private func bodyReinforcementSubPanel(curLv: Int, maxLv: Int, isMaxLv: Bool, coinCost: Int, geneCost: Int) -> some View {
        VStack(spacing: 3.5) {
            HStack {
                Text(vm.t("evo_body_lv_label"))
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundColor(Color.cyan.opacity(0.9))
                Spacer()
                if isMaxLv {
                    Text(vm.t("evo_body_max_tier"))
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "6EE7B7"))
                } else {
                    HStack(spacing: 6) {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                            Text(coinCost.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(vm.save.bankedCoins >= coinCost ? Color(hex: "FDE047") : .red)
                        }
                        if geneCost > 0 {
                            HStack(spacing: 2) {
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                                Text(geneCost.formatted())
                                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                    .foregroundColor(vm.save.bankedGenes >= geneCost ? Color(hex: "F0ABFC") : .red)
                            }
                        }
                    }
                }
            }

            HStack(spacing: 3) {
                ForEach(1...maxLv, id: \.self) { seg in
                    let filled = seg <= curLv
                    let isNext = seg == curLv + 1
                    RoundedRectangle(cornerRadius: 2.5)
                        .fill(
                            filled
                                ? LinearGradient(colors: [Color(hex: "06B6D4"), Color(hex: "34D399")], startPoint: .leading, endPoint: .trailing)
                                : isNext
                                    ? LinearGradient(colors: [Color.yellow.opacity(0.45), Color.orange.opacity(0.45)], startPoint: .leading, endPoint: .trailing)
                                    : LinearGradient(colors: [Color.white.opacity(0.12), Color.white.opacity(0.08)], startPoint: .leading, endPoint: .trailing)
                        )
                        .frame(height: 6)
                }
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 4)
        .background(
            RoundedRectangle(cornerRadius: 7)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
        )
    }

    private func unlockPrerequisitesSubPanel(form: SharkFormConfig, unlockCheck: UnlockCheckResult) -> some View {
        let predName: String = {
            if let pForm = unlockCheck.parentForm { return vm.t("shark_name_\(pForm.id)") }
            return vm.t("evo_gate_met")
        }()

        return VStack(alignment: .leading, spacing: 2.5) {
            HStack {
                Text(vm.t("evo_status_locked"))
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundColor(Color(hex: "FDE68A"))
                Spacer()
                HStack(spacing: 5) {
                    if form.unlockCoins > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                            Text(form.unlockCoins.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(unlockCheck.coinsMet ? Color(hex: "FDE047") : .red)
                        }
                    }
                    if form.unlockGenes > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                            Text(form.unlockGenes.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(unlockCheck.genesMet ? Color(hex: "F0ABFC") : .red)
                        }
                    }
                }
            }

            HStack(spacing: 5) {
                HStack(spacing: 2.5) {
                    Text(unlockCheck.parentLevelMet ? "✓" : "✕")
                        .font(.system(size: 8.5, weight: .black))
                        .foregroundColor(unlockCheck.parentLevelMet ? Color(hex: "34D399") : .red)
                    AutoMarqueeBannerText(
                        text: "\(predName) Lv.\(unlockCheck.parentUpgradeLevel)/\(unlockCheck.reqParentUpgradeLevel)",
                        fontSize: 8.5, fontWeight: .bold, color: .white
                    )
                }
                if unlockCheck.reqMaxInRunLevel > 1 {
                    Text(vm.t("evo_gate_run_lv", [
                        "cur": "\(unlockCheck.currentBestInRunLevel)",
                        "req": "\(unlockCheck.reqMaxInRunLevel)"
                    ]))
                    .font(.system(size: 8, weight: .black, design: .monospaced))
                    .foregroundColor(unlockCheck.inRunLevelMet ? Color(hex: "34D399") : .red)
                    .fixedSize(horizontal: true, vertical: false)
                }
                if unlockCheck.reqMaxDepth > 0 {
                    Text("\(Int(unlockCheck.currentMaxDepth))/\(Int(unlockCheck.reqMaxDepth))m")
                        .font(.system(size: 8, weight: .black, design: .monospaced))
                        .foregroundColor(unlockCheck.depthMet ? Color(hex: "34D399") : .red)
                        .fixedSize(horizontal: true, vertical: false)
                }
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 4)
        .background(
            RoundedRectangle(cornerRadius: 7)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.yellow.opacity(0.28), lineWidth: 1))
        )
    }

    private func bottomActionRow(
        form: SharkFormConfig, curLv: Int, isUnlocked: Bool, isActive: Bool,
        isMaxLv: Bool, canAffordUpgrade: Bool, coinCost: Int, geneCost: Int, unlockCheck: UnlockCheckResult
    ) -> some View {
        GeometryReader { rowGeo in
            let spacing: CGFloat = 6
            let leftBtnW = (rowGeo.size.width - spacing) * 0.57
            let rightBtnW = rowGeo.size.width - spacing - leftBtnW
            let btnH = rowGeo.size.height

            HStack(spacing: spacing) {
                if isUnlocked {
                    Button {
                        if canAffordUpgrade { _ = vm.upgradeSharkForm(form) }
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "evolution_ui_cyan_button_plate", contentMode: .fill)
                                .opacity(canAffordUpgrade ? 1.0 : 0.45)
                            HStack(spacing: 4) {
                                AutoMarqueeBannerText(
                                    text: isMaxLv
                                        ? vm.t("evo_btn_max")
                                        : geneCost > 0
                                            ? vm.t("evo_btn_breakthrough_lv", ["lv": "\(curLv + 1)"])
                                            : vm.t("evo_btn_upgrade_lv", ["lv": "\(curLv + 1)"]),
                                    fontSize: 9.5, fontWeight: .black, color: .white, shadowRadius: 2, alignment: isMaxLv ? .center : .leading
                                )
                                if !isMaxLv {
                                    HStack(spacing: 3) {
                                        HStack(spacing: 1.5) {
                                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                                            Text(coinCost.formatted())
                                                .font(.system(size: 9, weight: .black, design: .monospaced))
                                                .foregroundColor(Color(hex: "FDE047"))
                                        }
                                        if geneCost > 0 {
                                            HStack(spacing: 1.5) {
                                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                                                Text(geneCost.formatted())
                                                    .font(.system(size: 9, weight: .black, design: .monospaced))
                                                    .foregroundColor(Color(hex: "5BF0D5"))
                                            }
                                        }
                                    }
                                    .fixedSize(horizontal: true, vertical: false)
                                }
                            }
                            .padding(.horizontal, 8)
                        }
                        .frame(width: leftBtnW, height: btnH)
                    }
                    .buttonStyle(.plain)
                    .disabled(!canAffordUpgrade || isMaxLv)
                } else {
                    Button {
                        if unlockCheck.canUnlockNow { _ = vm.unlockSharkForm(form) }
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                .opacity(unlockCheck.canUnlockNow ? 1.0 : 0.42)
                            AutoMarqueeBannerText(
                                text: unlockCheck.canUnlockNow ? vm.t("evo_btn_evolve_now") : vm.t("evo_btn_locked"),
                                fontSize: 9.5, fontWeight: .black,
                                color: unlockCheck.canUnlockNow ? Color(hex: "281202") : .white.opacity(0.8),
                                shadowRadius: unlockCheck.canUnlockNow ? 0 : 1.5, alignment: .center
                            )
                            .padding(.horizontal, 8)
                        }
                        .frame(width: leftBtnW, height: btnH)
                    }
                    .buttonStyle(.plain)
                    .disabled(!unlockCheck.canUnlockNow)
                }

                Button {
                    if isUnlocked {
                        vm.selectSharkForm(form)
                        vm.showEvolutionAtlas = false
                    }
                } label: {
                    ZStack {
                        BundledWebpImageView(
                            assetName: isActive ? "missions_ui_claim_button_plate" : "evolution_ui_emerald_button_plate",
                            contentMode: .fill
                        )
                        .opacity(isUnlocked ? 1.0 : 0.38)

                        AutoMarqueeBannerText(
                            text: isActive ? vm.t("evo_btn_active") : isUnlocked ? vm.t("evo_btn_deploy") : vm.t("evo_btn_locked"),
                            fontSize: 9.5, fontWeight: .black,
                            color: isActive ? Color(hex: "281202") : .white,
                            shadowRadius: isActive ? 0 : 2, alignment: .center
                        )
                        .padding(.horizontal, 7)
                    }
                    .frame(width: rightBtnW, height: btnH)
                }
                .buttonStyle(.plain)
                .disabled(!isUnlocked)
            }
        }
        .frame(height: 27)
    }

    // MARK: - 120Hz Inertial & Viscous Damped Wheel Physics Helpers
    private func fireDetentTickIfCrossed(newPos: Double, currentVel: Double) {
        let clampedIdx = max(0, min(allForms.count - 1, Int(round(newPos))))
        if clampedIdx != lastDetentIndex {
            lastDetentIndex = clampedIdx
            let speedNorm = min(1.5, max(0.2, abs(currentVel) / 14.0))
            if vm.save.soundEnabled {
                OceanAudioEngine.shared.playWheelDetentTick(speedRatio: speedNorm)
            }
            HapticFeedbackManager.shared.playLight(minInterval: 0.025)
        }
        let candidateId = allForms[clampedIdx].id
        if candidateId != selectedSharkId {
            selectedSharkId = candidateId
            atlasManager.prewarmSharkWindow(selectedSharkId: candidateId)
        }
    }

    private func snapWheel(toIndex targetIdx: Int) {
        let clamped = max(0, min(allForms.count - 1, targetIdx))
        wheelTarget = Double(clamped)
        hasLockedTarget = true
        lastPhysicsTimestamp = Date().timeIntervalSinceReferenceDate
        fireDetentTickIfCrossed(newPos: Double(clamped), currentVel: max(0.4, abs(wheelVelocity)))
    }

    @discardableResult
    private func stepWheelPhysics(now: TimeInterval) -> Bool {
        if lastPhysicsTimestamp == 0 {
            lastPhysicsTimestamp = now
            return false
        }
        let dt = min(0.045, max(0.001, now - lastPhysicsTimestamp))
        lastPhysicsTimestamp = now
        guard !isDraggingWheel else { return false }

        let maxIndex = Double(max(0, allForms.count - 1))

        if !hasLockedTarget {
            let viscousDecay = exp(-2.35 * dt)
            let coggingTorque = -0.65 * sin(2.0 * .pi * wheelPosition)
            wheelVelocity = wheelVelocity * viscousDecay + coggingTorque * dt
            wheelPosition += wheelVelocity * dt

            if wheelPosition <= 0.0 {
                wheelPosition = max(-0.28, wheelPosition)
                wheelTarget = 0.0
                hasLockedTarget = true
                wheelVelocity *= 0.35
            } else if wheelPosition >= maxIndex {
                wheelPosition = min(maxIndex + 0.28, wheelPosition)
                wheelTarget = maxIndex
                hasLockedTarget = true
                wheelVelocity *= 0.35
            } else if abs(wheelVelocity) <= 1.55 {
                let projected = wheelPosition + wheelVelocity * 0.24
                let snapIdx = max(0, min(allForms.count - 1, Int(round(projected))))
                wheelTarget = Double(snapIdx)
                hasLockedTarget = true
            }
        } else {
            let displacement = wheelTarget - wheelPosition
            if abs(displacement) < 0.0015 && abs(wheelVelocity) < 0.01 {
                if wheelPosition != wheelTarget {
                    wheelPosition = wheelTarget
                    fireDetentTickIfCrossed(newPos: wheelPosition, currentVel: 0.35)
                }
                wheelVelocity = 0.0
                return false
            }
            let stiffness = 36.0
            let damping = 12.0
            let accel = displacement * stiffness - wheelVelocity * damping
            wheelVelocity += accel * dt
            wheelPosition += wheelVelocity * dt
        }

        fireDetentTickIfCrossed(newPos: wheelPosition, currentVel: wheelVelocity)
        return true
    }
}

// MARK: - 234-Species Marine Prey Ecological Atlas (1:1 Parity with Web PreyAtlasModal.tsx)

public struct PreyAtlasSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    private struct TouchHistorySample {
        let wheelPos: Double
        let timeSec: TimeInterval
    }

    @State private var isDetailOpen: Bool = false
    @State private var wheelPosition: Double = 0.0
    @State private var wheelTarget: Double = 0.0
    @State private var wheelVelocity: Double = 0.0
    @State private var hasLockedTarget: Bool = true
    @State private var isDraggingWheel: Bool = false
    @State private var dragStartWheelPos: Double = 0.0
    @State private var dragStartTime: TimeInterval = 0.0
    @State private var dragInheritedVel: Double = 0.0
    @State private var dragSamples: [TouchHistorySample] = []
    @State private var lastDragTranslationX: CGFloat = 0.0
    @State private var lastDragSampleTime: TimeInterval = 0.0
    @State private var lastPhysicsTimestamp: TimeInterval = 0.0
    @State private var lastDetentIndex: Int = 0

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
    }

    private var allPrey: [PreyTierConfig] {
        GameConfigGenerated.preyTiers.filter { !$0.isHazard }
    }

    private var activeIndex: Int {
        max(0, min(allPrey.count - 1, Int(round(wheelPosition))))
    }

    private var selectedPrey: PreyTierConfig {
        allPrey[activeIndex]
    }

    public var body: some View {
        let totalSpecies = allPrey.count
        let unlockedSpeciesCount = GameRules.getUnlockedPreySpeciesCount(preyEatenCounts: vm.save.preyEatenCounts)
        let progressPct = String(format: "%.1f", (Double(unlockedSpeciesCount) / Double(max(1, totalSpecies))) * 100.0)
        let unlockedSharksCount = vm.save.unlockedSharkIds.count

        GeometryReader { geo in
            let availW = max(310, geo.size.width - 16)
            let availH = max(230, geo.size.height - 12)
            let isPortraitLayout = availW < 520
            let targetH = isPortraitLayout
                ? min(availH, 620)
                : min(availH, min(465, availW * 9.0 / 16.0))
            let targetW = isPortraitLayout
                ? min(availW, 500)
                : min(availW, targetH * 16.0 / 9.0)

            ZStack {
                Color(red: 2/255, green: 6/255, blue: 18/255)
                    .opacity(0.90)
                    .ignoresSafeArea()
                    .onTapGesture {
                        vm.playUiTick()
                        if isDetailOpen {
                            isDetailOpen = false
                        } else {
                            vm.showPreyAtlas = false
                        }
                    }

                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.92), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    let topInsetH = max(10, targetH * 0.036)
                    let topRowH = max(30, min(42, targetH * 0.104))
                    let bottomSpacerH = max(12, min(24, targetH * 0.058))
                    let innerW = targetW * 0.888
                    let innerH = max(170, targetH - topInsetH - topRowH - bottomSpacerH - 4)

                    VStack(spacing: 2) {
                        Spacer(minLength: 0)
                            .frame(height: topInsetH)

                        // Top Header Row (Real Flex Row inside frame bezel: Left Switch to Shark Evo + Center Title + Right Close)
                        HStack(spacing: 6) {
                            Button {
                                vm.playUiTick()
                                isDetailOpen = false
                                vm.showPreyAtlas = false
                                vm.showEvolutionAtlas = true
                            } label: {
                                HStack(spacing: 4) {
                                    BundledWebpImageView(assetName: "emblem_unlock_atlas")
                                        .frame(width: 13, height: 13)
                                    Text(vm.t("prey_atlas_tab_sharks", ["unlocked": "\(unlockedSharksCount)"]))
                                        .font(.system(size: max(9.5, topRowH * 0.26), weight: .black))
                                        .foregroundColor(Color(hex: "D8F3FF"))
                                        .lineLimit(1)
                                }
                                .padding(.horizontal, 10)
                                .frame(height: max(24, topRowH * 0.72))
                                .background(
                                    BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                                )
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 6)
                                        .stroke(Color.cyan.opacity(0.45), lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)

                            Spacer(minLength: 4)

                            VStack(spacing: 1) {
                                Text(vm.t("prey_atlas_crest_title"))
                                    .font(.system(size: max(10, topRowH * 0.29), weight: .black))
                                    .foregroundColor(Color(hex: "E6F9FF"))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.75)
                                Text(vm.t("prey_atlas_progress_label", [
                                    "unlocked": "\(unlockedSpeciesCount)",
                                    "total": "\(totalSpecies)",
                                    "pct": progressPct
                                ]))
                                .font(.system(size: max(8, topRowH * 0.22), weight: .bold, design: .monospaced))
                                .foregroundColor(Color(hex: "7EE8FA"))
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                            }

                            Spacer(minLength: 4)

                            Button {
                                vm.playUiTick()
                                vm.showPreyAtlas = false
                            } label: {
                                Text("✕ \(vm.t("evo_close"))")
                                    .font(.system(size: max(9.5, topRowH * 0.27), weight: .black))
                                    .foregroundColor(Color(hex: "241201"))
                                    .lineLimit(1)
                                    .padding(.horizontal, 11)
                                    .frame(height: max(24, topRowH * 0.72))
                                    .background(
                                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                    )
                                    .clipShape(RoundedRectangle(cornerRadius: 6))
                            }
                            .buttonStyle(.plain)
                        }
                        .frame(width: innerW, height: topRowH)

                        ZStack {
                            preyAtlasListGrid(innerW: innerW, innerH: innerH)

                            if isDetailOpen {
                                preyDetailSecondaryOverlay(innerW: innerW, innerH: innerH, isPortraitLayout: isPortraitLayout)
                            }
                        }
                        .frame(width: innerW, height: innerH)

                        Spacer(minLength: 0)
                            .frame(height: bottomSpacerH)
                    }
                    .frame(width: targetW, height: targetH)
                }
                .frame(width: targetW, height: targetH)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - 234-Species Front 3-Zone Armor Card Grid (Requires 99 Devoured to Unlock Full-Color Image)
    private func preyAtlasListGrid(innerW: CGFloat, innerH: CGFloat) -> some View {
        let colCount = innerW < 420 ? 2 : (innerW < 560 ? 3 : (innerW < 680 ? 4 : (innerW < 820 ? 5 : 6)))
        let columns = Array(repeating: GridItem(.flexible(), spacing: 7), count: colCount)

        return ScrollView(.vertical, showsIndicators: true) {
            LazyVGrid(columns: columns, spacing: 7) {
                ForEach(Array(allPrey.enumerated()), id: \.element.id) { idx, prey in
                    let unlocked = GameRules.isPreySpeciesUnlocked(preyId: prey.id, preyEatenCounts: vm.save.preyEatenCounts)
                    let eatenCount = GameRules.getPreySpeciesEatenCount(preyId: prey.id, preyEatenCounts: vm.save.preyEatenCounts)
                    let speciesName = vm.lang == "zh" ? prey.nameZh : prey.nameEn
                    let minM = max(1, Int(round(GameRules.worldYToMeterDepth(prey.minDepth))))
                    let maxM = max(minM + 5, Int(round(GameRules.worldYToMeterDepth(prey.maxDepth))))
                    let borderColor = unlocked ? Color(hex: "00E5FF") : Color(hex: "2B4F6E")

                    Button {
                        openPreyDetail(atIndex: idx)
                    } label: {
                        VStack(spacing: 0) {
                            // Top Header Slot
                            HStack(spacing: 4) {
                                Text(unlocked ? "T\(prey.tier)" : "???")
                                    .font(.system(size: 10, weight: .black, design: .monospaced))
                                    .foregroundColor(unlocked ? Color(hex: "67E8F9") : Color(hex: "6B8FA8"))
                                    .frame(width: 28, alignment: .center)

                                Spacer(minLength: 2)

                                if unlocked {
                                    Text(speciesName)
                                        .font(.system(size: 10, weight: .bold))
                                        .foregroundColor(Color(hex: "E6F9FF"))
                                        .lineLimit(1)
                                } else {
                                    Text(
                                        eatenCount > 0
                                            ? "🔒 \(eatenCount)/\(GameRules.preyAtlasUnlockThreshold)"
                                            : "🔒 \(vm.t("prey_atlas_card_locked"))"
                                    )
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color(hex: "88ADC7"))
                                    .lineLimit(1)
                                }
                            }
                            .padding(.horizontal, 7)
                            .frame(height: 23)
                            .background(Color(red: 4/255, green: 14/255, blue: 30/255).opacity(0.92))

                            // Center Specimen Chamber (Silhouette until 99 devoured)
                            ZStack {
                                Capsule()
                                    .fill(
                                        RadialGradient(
                                            colors: [
                                                borderColor.opacity(unlocked ? 0.22 : 0.12),
                                                Color(red: 2/255, green: 8/255, blue: 18/255).opacity(0.94)
                                            ],
                                            center: .center,
                                            startRadius: 4,
                                            endRadius: 52
                                        )
                                    )
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 5)

                                PreyPreviewView(
                                    prey: prey,
                                    width: 86,
                                    height: 48,
                                    silhouette: !unlocked
                                )
                            }
                            .frame(height: 62)

                            // Bottom Telemetry Strip
                            HStack {
                                Spacer()
                                if unlocked {
                                    Text(vm.t("prey_atlas_card_eaten", ["count": "\(eatenCount)"]))
                                        .font(.system(size: 9.5, weight: .bold))
                                        .foregroundColor(Color(hex: "5EEAD4"))
                                        .lineLimit(1)
                                } else {
                                    Text(vm.t("prey_atlas_card_depth_hint", ["min": "\(minM)", "max": "\(maxM)"]))
                                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                                        .foregroundColor(Color(hex: "89B4D4"))
                                        .lineLimit(1)
                                }
                                Spacer()
                            }
                            .frame(height: 21)
                            .background(Color(red: 3/255, green: 11/255, blue: 24/255).opacity(0.95))
                        }
                        .frame(height: 106)
                        .background(Color(red: 5/255, green: 17/255, blue: 34/255).opacity(0.95))
                        .clipShape(RoundedRectangle(cornerRadius: 7))
                        .overlay(
                            RoundedRectangle(cornerRadius: 7)
                                .stroke(borderColor.opacity(unlocked ? 0.85 : 0.55), lineWidth: 1.1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, 2)
        }
        .frame(width: innerW, height: innerH)
    }

    private func openPreyDetail(atIndex index: Int) {
        let clamped = max(0, min(allPrey.count - 1, index))
        wheelPosition = Double(clamped)
        wheelTarget = Double(clamped)
        wheelVelocity = 0.0
        hasLockedTarget = true
        lastDetentIndex = clamped
        vm.playUiTick()
        isDetailOpen = true
    }

    // MARK: - Prey Detail Secondary Popup (Left 3D Rotary Aquarium Stage + Right Single-Language Title & Description)
    private func preyDetailSecondaryOverlay(innerW: CGFloat, innerH: CGFloat, isPortraitLayout: Bool) -> some View {
        let prey = selectedPrey
        let isUnlocked = GameRules.isPreySpeciesUnlocked(preyId: prey.id, preyEatenCounts: vm.save.preyEatenCounts)
        let eatenCount = GameRules.getPreySpeciesEatenCount(preyId: prey.id, preyEatenCounts: vm.save.preyEatenCounts)
        let localizedName = vm.lang == "zh" ? prey.nameZh : prey.nameEn
        let minM = max(1, Int(round(GameRules.worldYToMeterDepth(prey.minDepth))))
        let maxM = max(minM + 5, Int(round(GameRules.worldYToMeterDepth(prey.maxDepth))))

        let categoryLabel: String = {
            if prey.bodyLengthCm >= 350.0 || prey.isBoss {
                return vm.t("prey_atlas_cat_giant")
            } else if prey.bodyLengthCm >= 80.0 {
                return vm.t("prey_atlas_cat_large")
            } else {
                return vm.t("prey_atlas_cat_normal")
            }
        }()

        let sizeClassLabel: String = {
            if prey.bodyLengthCm >= 400.0 { return vm.lang == "zh" ? "巨型" : "COLOSSAL" }
            if prey.bodyLengthCm >= 180.0 { return "XL" }
            if prey.bodyLengthCm >= 75.0 { return "L" }
            if prey.bodyLengthCm >= 28.0 { return "M" }
            if prey.bodyLengthCm >= 12.0 { return "S" }
            return "XS"
        }()

        let stdLengthStr: String = prey.bodyLengthCm >= 100.0
            ? String(format: "%.1fm", prey.bodyLengthCm / 100.0)
            : "\(Int(round(prey.bodyLengthCm)))cm"

        let behaviorLabel: String = {
            if prey.isBoss {
                return vm.t("prey_atlas_behavior_boss")
            } else if prey.damageOnFail > 0 || prey.tier >= 18 {
                return vm.t("prey_atlas_behavior_counter")
            } else {
                return vm.t("prey_atlas_behavior_gentle")
            }
        }()

        let modalW = innerW * 0.96
        let modalH = innerH * 0.95
        let pad: CGFloat = isPortraitLayout ? 10 : 14
        let contentW = modalW - pad * 2
        let contentH = modalH - pad * 2
        let spacing: CGFloat = 10

        return ZStack {
            Color(red: 1/255, green: 5/255, blue: 12/255)
                .opacity(0.84)
                .onTapGesture {
                    vm.playUiTick()
                    isDetailOpen = false
                }

            ZStack {
                RoundedRectangle(cornerRadius: 12)
                    .fill(Color(red: 5/255, green: 16/255, blue: 32/255).opacity(0.98))
                    .overlay(
                        RoundedRectangle(cornerRadius: 12)
                            .stroke(Color(hex: "00F0FF").opacity(0.75), lineWidth: 1.5)
                    )
                    .shadow(color: .black.opacity(0.95), radius: 24)

                if isPortraitLayout {
                    let topH = (contentH - spacing) * 0.46
                    let bottomH = contentH - topH - spacing
                    VStack(spacing: spacing) {
                        preyLeftRotaryAquariumStage(
                            stageW: contentW,
                            stageH: topH,
                            prey: prey,
                            isUnlocked: isUnlocked,
                            eatenCount: eatenCount,
                            localizedName: localizedName,
                            categoryLabel: categoryLabel,
                            stdLengthStr: stdLengthStr,
                            sizeClassLabel: sizeClassLabel
                        )
                        preyRightDescriptionDeck(
                            deckW: contentW,
                            deckH: bottomH,
                            prey: prey,
                            isUnlocked: isUnlocked,
                            localizedName: localizedName,
                            behaviorLabel: behaviorLabel,
                            minM: minM,
                            maxM: maxM
                        )
                    }
                    .frame(width: contentW, height: contentH)
                } else {
                    let halfW = (contentW - spacing) * 0.50
                    HStack(spacing: spacing) {
                        preyLeftRotaryAquariumStage(
                            stageW: halfW,
                            stageH: contentH,
                            prey: prey,
                            isUnlocked: isUnlocked,
                            eatenCount: eatenCount,
                            localizedName: localizedName,
                            categoryLabel: categoryLabel,
                            stdLengthStr: stdLengthStr,
                            sizeClassLabel: sizeClassLabel
                        )
                        preyRightDescriptionDeck(
                            deckW: halfW,
                            deckH: contentH,
                            prey: prey,
                            isUnlocked: isUnlocked,
                            localizedName: localizedName,
                            behaviorLabel: behaviorLabel,
                            minM: minM,
                            maxM: maxM
                        )
                    }
                    .frame(width: contentW, height: contentH)
                }
            }
            .frame(width: modalW, height: modalH)
        }
        .frame(width: innerW, height: innerH)
    }

    private func preyLeftRotaryAquariumStage(
        stageW: CGFloat,
        stageH: CGFloat,
        prey: PreyTierConfig,
        isUnlocked: Bool,
        eatenCount: Int,
        localizedName: String,
        categoryLabel: String,
        stdLengthStr: String,
        sizeClassLabel: String
    ) -> some View {
        ZStack {
            BundledWebpImageView(assetName: "evolution_ui_aquarium_pedestal", contentMode: .fill)
                .frame(width: stageW, height: stageH)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color.cyan.opacity(0.32), lineWidth: 1)
                )

            TimelineView(.animation) { context in
                let now = context.date.timeIntervalSinceReferenceDate
                preyRotaryDialStage(dialW: stageW, dialH: stageH, now: now)
                    .onChange(of: context.date) { newDate in
                        stepPreyWheelPhysics(now: newDate.timeIntervalSinceReferenceDate)
                    }
            }
            .frame(width: stageW, height: stageH)
            .clipped()
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 2)
                    .onChanged { value in
                        let now = Date().timeIntervalSinceReferenceDate
                        let pxPerSlot: Double = 88.0
                        if !isDraggingWheel {
                            isDraggingWheel = true
                            hasLockedTarget = false
                            dragStartWheelPos = wheelPosition
                            dragStartTime = now
                            dragInheritedVel = abs(wheelVelocity) > 1.8 ? wheelVelocity : 0.0
                            lastDragTranslationX = value.translation.width
                            lastDragSampleTime = now
                            dragSamples = [TouchHistorySample(wheelPos: wheelPosition, timeSec: now)]
                        }
                        let dx = value.translation.width
                        let stepDeltaPx = Double(dx - lastDragTranslationX)
                        let dtSample = max(0.004, min(0.08, now - lastDragSampleTime))
                        lastDragTranslationX = dx
                        lastDragSampleTime = now

                        let maxIndex = Double(max(0, allPrey.count - 1))
                        let rawPos = dragStartWheelPos - Double(dx) / pxPerSlot
                        let boundedPos: Double
                        if rawPos < 0.0 {
                            boundedPos = -pow(-rawPos, 0.72) * 0.36
                        } else if rawPos > maxIndex {
                            boundedPos = maxIndex + pow(rawPos - maxIndex, 0.72) * 0.36
                        } else {
                            boundedPos = rawPos
                        }

                        dragSamples.append(TouchHistorySample(wheelPos: boundedPos, timeSec: now))
                        while dragSamples.count > 10 && (now - dragSamples[0].timeSec) > 0.12 {
                            dragSamples.removeFirst()
                        }

                        let instantVel = (-stepDeltaPx / pxPerSlot) / dtSample
                        let smoothedVel = wheelVelocity * 0.35 + instantVel * 0.65
                        let displayPos = wheelPosition + (boundedPos - wheelPosition) * 0.82
                        wheelVelocity = smoothedVel
                        wheelPosition = displayPos
                        wheelTarget = max(0.0, min(maxIndex, displayPos))

                        firePreyDetentTickIfCrossed(newPos: displayPos, currentVel: smoothedVel)
                    }
                    .onEnded { value in
                        let now = Date().timeIntervalSinceReferenceDate
                        isDraggingWheel = false
                        lastPhysicsTimestamp = now
                        let pxPerSlot: Double = 88.0
                        let maxIndex = Double(max(0, allPrey.count - 1))

                        let latest = dragSamples.last ?? TouchHistorySample(wheelPos: wheelPosition, timeSec: now)
                        let pauseBeforeLiftSec = now - latest.timeSec
                        var releaseVel: Double = 0.0

                        if pauseBeforeLiftSec < 0.095 && dragSamples.count >= 2 {
                            var anchor = dragSamples[0]
                            for idx in stride(from: dragSamples.count - 2, through: 0, by: -1) {
                                let ageSec = latest.timeSec - dragSamples[idx].timeSec
                                anchor = dragSamples[idx]
                                if ageSec >= 0.028 { break }
                            }
                            let windowSec = latest.timeSec - anchor.timeSec
                            if windowSec >= 0.005 {
                                let sampledVel = (latest.wheelPos - anchor.wheelPos) / windowSec
                                releaseVel = wheelVelocity * 0.45 + sampledVel * 0.55
                            }
                        }

                        let predictedDx = Double(value.predictedEndTranslation.width - value.translation.width)
                        let predictedVel = (-predictedDx / pxPerSlot) * 2.35
                        if abs(predictedVel) > abs(releaseVel) {
                            releaseVel = releaseVel * 0.45 + predictedVel * 0.55
                        }

                        let gestureDurationSec = now - dragStartTime
                        if gestureDurationSec < 0.26 && abs(releaseVel) > 2.0 && (releaseVel * dragInheritedVel) > 0 {
                            releaseVel += dragInheritedVel * 0.65
                        }
                        releaseVel = max(-26.0, min(26.0, releaseVel))

                        if wheelPosition < 0.0 || wheelPosition > maxIndex {
                            let clampedIdx = max(0, min(allPrey.count - 1, Int(round(wheelPosition))))
                            wheelVelocity = releaseVel * 0.35
                            snapPreyWheel(toIndex: clampedIdx)
                        } else if abs(releaseVel) > 1.25 {
                            wheelVelocity = releaseVel
                            hasLockedTarget = false
                        } else {
                            let clampedIdx = max(0, min(allPrey.count - 1, Int(round(wheelPosition))))
                            wheelVelocity = releaseVel
                            snapPreyWheel(toIndex: clampedIdx)
                        }
                    }
            )

            // Top Floating Prey Name & Status Bar + Left/Right 3D Step Chevrons + Bottom Plaques
            VStack {
                HStack(spacing: 5) {
                    Button {
                        if activeIndex > 0 {
                            snapPreyWheel(toIndex: activeIndex - 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .frame(width: 24, height: 24)
                            .opacity(activeIndex > 0 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(activeIndex <= 0)

                    VStack(spacing: 1) {
                        HStack(spacing: 4) {
                            Text("\(isUnlocked ? "T\(prey.tier)" : "???") · #\(activeIndex + 1)/\(allPrey.count)")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: "00F0FF"))
                            if isUnlocked {
                                Text(vm.t("prey_atlas_card_eaten", ["count": "\(eatenCount)"]))
                                    .font(.system(size: 8, weight: .black))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 1)
                                    .background(Capsule().fill(Color.green.opacity(0.85)))
                            } else {
                                Text(vm.t("prey_atlas_card_locked"))
                                    .font(.system(size: 8, weight: .black))
                                    .foregroundColor(.white.opacity(0.75))
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 1)
                                    .background(Capsule().fill(Color.white.opacity(0.15)))
                            }
                        }
                        Text(isUnlocked ? localizedName : "???")
                            .font(.system(size: max(11.5, min(14.5, stageH * 0.055)), weight: .black))
                            .foregroundColor(.white)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .frame(maxWidth: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(Color(red: 2/255, green: 10/255, blue: 26/255).opacity(0.85))
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.32), lineWidth: 1))
                    )

                    Button {
                        if activeIndex < allPrey.count - 1 {
                            snapPreyWheel(toIndex: activeIndex + 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .scaleEffect(x: -1, y: 1)
                            .frame(width: 24, height: 24)
                            .opacity(activeIndex < allPrey.count - 1 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(activeIndex >= allPrey.count - 1)
                }
                .padding(.horizontal, 8)
                .padding(.top, 6)

                Spacer()

                // Bottom Pedestal Telemetry Plaques (Category + Standard Body Length, kept as ??? when locked < 99)
                HStack(spacing: 6) {
                    Text(isUnlocked ? categoryLabel : "???")
                        .font(.system(size: 9, weight: .bold))
                        .foregroundColor(Color(hex: "67E8F9"))
                        .lineLimit(1)
                        .padding(.horizontal, 8)
                        .frame(height: 22)
                        .background(
                            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 5))
                        .overlay(
                            RoundedRectangle(cornerRadius: 5)
                                .stroke(Color.cyan.opacity(0.38), lineWidth: 1)
                        )

                    Spacer(minLength: 4)

                    Text(
                        isUnlocked
                            ? vm.t("prey_atlas_detail_std_length", ["len": stdLengthStr, "size": sizeClassLabel])
                            : vm.t("prey_atlas_detail_size_class", ["size": "???"])
                    )
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundColor(Color(hex: "CDE8F7"))
                    .lineLimit(1)
                    .minimumScaleFactor(0.78)
                    .padding(.horizontal, 8)
                    .frame(height: 22)
                    .background(
                        BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 5))
                    .overlay(
                        RoundedRectangle(cornerRadius: 5)
                            .stroke(Color.cyan.opacity(0.38), lineWidth: 1)
                    )
                }
                .padding(.horizontal, 8)
                .padding(.bottom, 6)
            }
            .frame(width: stageW, height: stageH)
        }
        .frame(width: stageW, height: stageH)
        .clipped()
    }

    private func preyRotaryDialStage(dialW: CGFloat, dialH: CGFloat, now: TimeInterval) -> some View {
        let centerX = dialW * 0.50
        let centerY = dialH * 0.54
        let maxHalfSpan = dialW * 0.455
        let centerIdx = Int(round(wheelPosition))
        let minIdx = max(0, centerIdx - 3)
        let maxIdx = min(allPrey.count - 1, centerIdx + 3)
        let visibleIndices = Array(minIdx...maxIdx).sorted { a, b in
            abs(Double(a) - wheelPosition) > abs(Double(b) - wheelPosition)
        }

        return ZStack {
            ForEach(visibleIndices, id: \.self) { idx in
                let itemPrey = allPrey[idx]
                let offset = Double(idx) - wheelPosition
                let absOff = abs(offset)
                if absOff <= 2.25 {
                    let norm = max(-1.0, min(1.0, offset / 1.72))
                    let angleRad = norm * (.pi * 0.48)
                    let xPos = centerX + CGFloat(sin(angleRad)) * maxHalfSpan
                    let depthCos = CGFloat(cos(angleRad))
                    let yArc = centerY - (1.0 - depthCos) * min(30.0, dialH * 0.115) + CGFloat(sin(now * 2.4 + Double(idx))) * (absOff < 0.35 ? 3.0 : 0.8)
                    let primaryDrop = min(1.0, absOff) * 0.44
                    let secondaryDrop = max(0.0, absOff - 1.0) * 0.18
                    let scale = max(0.32, 1.0 - CGFloat(primaryDrop + secondaryDrop))
                    let opacity = max(0.14, 1.0 - min(1.0, absOff) * 0.38 - max(0.0, absOff - 1.0) * 0.36)

                    let itemUnlocked = GameRules.isPreySpeciesUnlocked(preyId: itemPrey.id, preyEatenCounts: vm.save.preyEatenCounts)
                    let isCenter = absOff < 0.38
                    let baseSpriteW = min(dialW * 0.50, dialH * 0.62)

                    ZStack {
                        PreyPreviewView(
                            prey: itemPrey,
                            width: baseSpriteW,
                            height: baseSpriteW * 0.56,
                            silhouette: !itemUnlocked
                        )
                        .shadow(
                            color: isCenter
                                ? (itemUnlocked ? Color.cyan.opacity(0.60) : Color(hex: "38BDF8").opacity(0.32))
                                : .black.opacity(0.65),
                            radius: isCenter ? 12 : 4
                        )

                        if !isCenter {
                            Text("#\(idx + 1)")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(.white.opacity(0.9))
                                .padding(.horizontal, 4)
                                .padding(.vertical, 1)
                                .background(Capsule().fill(Color.black.opacity(0.75)))
                                .offset(y: baseSpriteW * 0.25)
                        }
                    }
                    .scaleEffect(scale)
                    .opacity(opacity)
                    .position(x: xPos, y: yArc)
                    .onTapGesture {
                        snapPreyWheel(toIndex: idx)
                    }
                }
            }
        }
        .frame(width: dialW, height: dialH)
    }

    private func preyRightDescriptionDeck(
        deckW: CGFloat,
        deckH: CGFloat,
        prey: PreyTierConfig,
        isUnlocked: Bool,
        localizedName: String,
        behaviorLabel: String,
        minM: Int,
        maxM: Int
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            // Zone 1: Pure Single-Language Species Name (Zero Chinese/English Mixing)
            Text(isUnlocked ? localizedName : vm.t("prey_atlas_detail_unknown_title"))
                .font(.system(size: max(12.5, min(16.5, deckH * 0.082)), weight: .black))
                .foregroundColor(Color(hex: "E6F9FF"))
                .shadow(color: Color.cyan.opacity(0.35), radius: 6)
                .lineLimit(1)
                .minimumScaleFactor(0.75)

            // Zone 2: Full-Body Ecological Description Panel (No Dossier Subtitle, No Prey ID; Temperament & Habitat Depth Included Inside)
            ZStack(alignment: .topLeading) {
                RoundedRectangle(cornerRadius: 10)
                    .fill(Color(red: 2/255, green: 8/255, blue: 18/255).opacity(0.94))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color.cyan.opacity(0.35), lineWidth: 1)
                    )

                ScrollView(.vertical, showsIndicators: true) {
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 10) {
                            Text(vm.t("prey_atlas_intro_temperament", [
                                "val": isUnlocked ? behaviorLabel : vm.t("prey_atlas_behavior_unknown")
                            ]))
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(Color(hex: "67E8F9"))

                            Text(
                                isUnlocked
                                    ? vm.t("prey_atlas_intro_depth", ["min": "\(minM)", "max": "\(maxM)"])
                                    : vm.t("prey_atlas_intro_depth_unknown")
                            )
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(Color(hex: "5EEAD4"))
                        }

                        Text(isUnlocked ? vm.t(prey.descKey) : vm.t("prey_atlas_dossier_unknown"))
                            .font(.system(size: 11.5, weight: .medium))
                            .foregroundColor(isUnlocked ? Color(hex: "DFF4FF") : Color(hex: "7FA7C4"))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(11)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            // Zone 3: Bottom-Right Back to Atlas Button
            HStack {
                Spacer()
                Button {
                    vm.playUiTick()
                    isDetailOpen = false
                } label: {
                    Text(vm.t("prey_atlas_btn_back"))
                        .font(.system(size: 11, weight: .black))
                        .foregroundColor(Color(hex: "03221C"))
                        .lineLimit(1)
                        .padding(.horizontal, 18)
                        .frame(height: 28)
                        .background(
                            BundledWebpImageView(assetName: "evolution_ui_emerald_button_plate", contentMode: .fill)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                }
                .buttonStyle(.plain)
            }
        }
        .frame(width: deckW, height: deckH)
        .clipped()
    }

    // MARK: - Prey Rotary Wheel Physics
    private func firePreyDetentTickIfCrossed(newPos: Double, currentVel: Double) {
        let clampedIdx = max(0, min(allPrey.count - 1, Int(round(newPos))))
        if clampedIdx != lastDetentIndex {
            lastDetentIndex = clampedIdx
            let speedNorm = min(1.5, max(0.2, abs(currentVel) / 14.0))
            if vm.save.soundEnabled {
                OceanAudioEngine.shared.playWheelDetentTick(speedRatio: speedNorm)
            }
            HapticFeedbackManager.shared.playLight(minInterval: 0.025)
        }
    }

    private func snapPreyWheel(toIndex targetIdx: Int) {
        let clamped = max(0, min(allPrey.count - 1, targetIdx))
        wheelTarget = Double(clamped)
        hasLockedTarget = true
        lastPhysicsTimestamp = Date().timeIntervalSinceReferenceDate
        firePreyDetentTickIfCrossed(newPos: Double(clamped), currentVel: max(0.4, abs(wheelVelocity)))
    }

    @discardableResult
    private func stepPreyWheelPhysics(now: TimeInterval) -> Bool {
        if lastPhysicsTimestamp == 0 {
            lastPhysicsTimestamp = now
            return false
        }
        let dt = min(0.045, max(0.001, now - lastPhysicsTimestamp))
        lastPhysicsTimestamp = now
        guard !isDraggingWheel else { return false }

        let maxIndex = Double(max(0, allPrey.count - 1))

        if !hasLockedTarget {
            let viscousDecay = exp(-2.35 * dt)
            let coggingTorque = -0.65 * sin(2.0 * .pi * wheelPosition)
            wheelVelocity = wheelVelocity * viscousDecay + coggingTorque * dt
            wheelPosition += wheelVelocity * dt

            if wheelPosition <= 0.0 {
                wheelPosition = max(-0.28, wheelPosition)
                wheelTarget = 0.0
                hasLockedTarget = true
                wheelVelocity *= 0.35
            } else if wheelPosition >= maxIndex {
                wheelPosition = min(maxIndex + 0.28, wheelPosition)
                wheelTarget = maxIndex
                hasLockedTarget = true
                wheelVelocity *= 0.35
            } else if abs(wheelVelocity) <= 1.55 {
                let projected = wheelPosition + wheelVelocity * 0.24
                let snapIdx = max(0, min(allPrey.count - 1, Int(round(projected))))
                wheelTarget = Double(snapIdx)
                hasLockedTarget = true
            }
        } else {
            let displacement = wheelTarget - wheelPosition
            if abs(displacement) < 0.0015 && abs(wheelVelocity) < 0.01 {
                if wheelPosition != wheelTarget {
                    wheelPosition = wheelTarget
                    firePreyDetentTickIfCrossed(newPos: wheelPosition, currentVel: 0.35)
                }
                wheelVelocity = 0.0
                return false
            }
            let stiffness = 36.0
            let damping = 12.0
            let accel = displacement * stiffness - wheelVelocity * damping
            wheelVelocity += accel * dt
            wheelPosition += wheelVelocity * dt
        }

        firePreyDetentTickIfCrossed(newPos: wheelPosition, currentVel: wheelVelocity)
        return true
    }
}
