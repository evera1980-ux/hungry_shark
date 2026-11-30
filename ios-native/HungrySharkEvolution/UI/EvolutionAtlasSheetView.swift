import SwiftUI

/// 48-Form Holographic Shark Evolution Console (v2 Sci-Fi Command Console — 1:1 Parity with Web SharkEvolutionAtlasModal.tsx)
/// Backed by `missions_ui_modal_frame`, `evolution_ui_aquarium_pedestal`, `missions_ui_bounty_card_plate`,
/// `crown_bronze`/`crown_silver`/`crown_gold`, `nav_chevron_left`, and 3D button plates with 120Hz continuous rotary physics.
public struct EvolutionAtlasSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    @State private var selectedSharkId: String = "g1_c1_reef_pup"
    @State private var wheelPosition: Double = 0.0
    @State private var wheelTarget: Double = 0.0
    @State private var wheelVelocity: Double = 0.0
    @State private var isDraggingWheel: Bool = false
    @State private var dragStartWheelPos: Double = 0.0
    @State private var lastDragTranslationX: CGFloat = 0.0
    @State private var lastPhysicsTimestamp: TimeInterval = 0.0

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
    }

    private var isZh: Bool { vm.lang == "zh" }
    private var allForms: [SharkFormConfig] { GameConfigGenerated.sharkForms }

    private var selectedIndex: Int {
        allForms.firstIndex(where: { $0.id == selectedSharkId }) ?? 0
    }

    private var selectedForm: SharkFormConfig {
        allForms[selectedIndex]
    }

    private var lineageMeta: (nameZh: String, nameEn: String, colorHex: String) {
        switch selectedForm.lineage {
        case "APEX":
            return ("狂暴巨齿系", "APEX JAWS", "#F97316")
        case "ABYSS":
            return ("深渊幻影系", "ABYSSAL PHANTOM", "#A855F7")
        case "BEHEMOTH":
            return ("远古巨兽系", "ANCIENT BEHEMOTH", "#10B981")
        default:
            return ("机械赛博系", "MECHA CYBER", "#38BDF8")
        }
    }

    public var body: some View {
        let totalForms = allForms.count
        let unlockedCount = vm.save.unlockedSharkIds.count
        let crownPoints = GameRules.computeTotalCrownPoints(save: vm.save)
        let collectionBonus = GameRules.computeCollectionBonus(unlockedCount: unlockedCount, crownPoints: crownPoints)

        GeometryReader { geo in
            let availW = max(320, geo.size.width - 14)
            let availH = max(230, geo.size.height - 10)
            let targetH = min(availH, min(465, availW * 9.0 / 16.0))
            let targetW = min(availW, targetH * 16.0 / 9.0)

            ZStack {
                // Backdrop Dimmer
                Color(red: 2/255, green: 6/255, blue: 18/255)
                    .opacity(0.86)
                    .ignoresSafeArea()
                    .onTapGesture {
                        vm.playUiTick()
                        vm.showEvolutionAtlas = false
                    }

                // 16:9 Widescreen Sci-Fi Console Frame
                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.92), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    // Top Trapezoidal Crest Title
                    ZStack {
                        AutoMarqueeBannerText(
                            text: isZh ? "基因进化" : "EVOLUTION",
                            fontSize: max(11, min(15, targetH * 0.036)),
                            fontWeight: .black,
                            color: Color(hex: "FFFBEB"),
                            shadowRadius: 3,
                            alignment: .center
                        )
                    }
                    .frame(width: targetW * 0.25, height: targetH * 0.088)
                    .position(x: targetW * 0.50, y: targetH * 0.061)
                    .allowsHitTesting(false)

                    // Top-Right Close Button inside frame
                    Button {
                        vm.playUiTick()
                        vm.showEvolutionAtlas = false
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                .hueRotation(.degrees(315))
                                .saturation(1.25)
                            Text(isZh ? "返回 ✕" : "CLOSE ✕")
                                .font(.system(size: max(9, targetH * 0.024), weight: .black))
                                .foregroundColor(.white)
                                .shadow(color: .black, radius: 2)
                        }
                        .frame(width: max(56, targetW * 0.085), height: max(22, targetH * 0.062))
                    }
                    .buttonStyle(.plain)
                    .position(x: targetW * 0.892, y: targetH * 0.095)

                    // Safe Interior Viewport (top: 13.5%, bottom: 7.2%, left: 5.6%, right: 5.6%)
                    let innerW = targetW * 0.888
                    let innerH = targetH * 0.793
                    let headerH = max(25, targetH * 0.066)
                    let bodySpacing: CGFloat = max(5, targetH * 0.013)
                    let deckH = innerH - headerH - bodySpacing
                    let leftW = (innerW - bodySpacing) * 0.525
                    let rightW = innerW - leftW - bodySpacing

                    VStack(spacing: bodySpacing) {
                        integratedTopCommandHeader(
                            innerW: innerW,
                            headerH: headerH,
                            unlockedCount: unlockedCount,
                            totalForms: totalForms,
                            crownPoints: crownPoints,
                            collectionBonus: collectionBonus
                        )

                        HStack(spacing: bodySpacing) {
                            leftHolographicAquariumStage(stageW: leftW, stageH: deckH)
                            rightCommandInspectorDeck(deckW: rightW, deckH: deckH)
                        }
                        .frame(width: innerW, height: deckH)
                    }
                    .frame(width: innerW, height: innerH)
                    .position(x: targetW * 0.50, y: targetH * 0.531)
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
                }
            }
        }
    }

    // MARK: - 1. Integrated Single-Row Top Command Header
    private func integratedTopCommandHeader(
        innerW: CGFloat,
        headerH: CGFloat,
        unlockedCount: Int,
        totalForms: Int,
        crownPoints: Int,
        collectionBonus: CollectionBonusStats
    ) -> some View {
        let hpPct = Int(round((collectionBonus.hpMultiplier - 1.0) * 100.0))
        let bitePct = Int(round((collectionBonus.biteMultiplier - 1.0) * 100.0))
        let spdPct = Int(round((collectionBonus.speedMultiplier - 1.0) * 100.0))
        let coinPct = Int(round((collectionBonus.coinBonusPct) * 100.0))

        return HStack(spacing: 5) {
            // 48/48 Unlocked Badge
            HStack(spacing: 3) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 5.5, height: 5.5)
                Text("\(unlockedCount)/\(totalForms)")
                    .font(.system(size: max(8.5, headerH * 0.35), weight: .black, design: .monospaced))
                    .foregroundColor(.white)
            }
            .padding(.horizontal, 6)
            .frame(height: headerH * 0.82)
            .background(
                RoundedRectangle(cornerRadius: 6)
                    .fill(Color(red: 7/255, green: 22/255, blue: 46/255).opacity(0.92))
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
            )

            // Crown Points Pill
            HStack(spacing: 3) {
                BundledWebpImageView(assetName: "crown_gold")
                    .frame(width: headerH * 0.50, height: headerH * 0.50)
                Text("\(crownPoints)pt")
                    .font(.system(size: max(8.5, headerH * 0.35), weight: .black, design: .monospaced))
                    .foregroundColor(Color(hex: "FDE047"))
            }
            .padding(.horizontal, 6)
            .frame(height: headerH * 0.82)
            .background(
                RoundedRectangle(cornerRadius: 6)
                    .fill(Color(red: 36/255, green: 22/255, blue: 6/255).opacity(0.88))
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.yellow.opacity(0.38), lineWidth: 1))
            )

            // 4 Global Bonus Pills
            HStack(spacing: 4) {
                globalBonusChip(label: "HP +\(hpPct)%", colorHex: "34D399", headerH: headerH)
                globalBonusChip(label: isZh ? "咬力 +\(bitePct)%" : "BITE +\(bitePct)%", colorHex: "FB923C", headerH: headerH)
                globalBonusChip(label: isZh ? "航速 +\(spdPct)%" : "SPD +\(spdPct)%", colorHex: "38BDF8", headerH: headerH)
                globalBonusChip(label: isZh ? "金币 +\(coinPct)%" : "COIN +\(coinPct)%", colorHex: "FACC15", headerH: headerH)
            }

            Spacer(minLength: 3)

            // Banked Coins & Genes
            HStack(spacing: 5) {
                HStack(spacing: 3) {
                    UiAtlasIconView(iconKey: "UI_ICON_COIN", size: headerH * 0.48)
                    Text(vm.save.bankedCoins.formatted())
                        .font(.system(size: max(8.5, headerH * 0.35), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "FDE047"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 6)
                .frame(height: headerH * 0.82)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.yellow.opacity(0.35), lineWidth: 1))
                )

                HStack(spacing: 3) {
                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: headerH * 0.48)
                    Text(vm.save.bankedGenes.formatted())
                        .font(.system(size: max(8.5, headerH * 0.35), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "F0ABFC"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 6)
                .frame(height: headerH * 0.82)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.purple.opacity(0.35), lineWidth: 1))
                )
            }
        }
        .padding(.horizontal, 7)
        .frame(width: innerW, height: headerH)
        .background(
            RoundedRectangle(cornerRadius: 9)
                .fill(Color(red: 3/255, green: 11/255, blue: 26/255).opacity(0.9))
                .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
        )
    }

    private func globalBonusChip(label: String, colorHex: String, headerH: CGFloat) -> some View {
        Text(label)
            .font(.system(size: max(7.5, headerH * 0.30), weight: .black, design: .monospaced))
            .foregroundColor(Color(hex: colorHex))
            .padding(.horizontal, 5)
            .frame(height: headerH * 0.76)
            .background(
                RoundedRectangle(cornerRadius: 5)
                    .fill(Color(red: 4/255, green: 15/255, blue: 34/255).opacity(0.9))
                    .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color(hex: colorHex).opacity(0.32), lineWidth: 1))
            )
    }

    // MARK: - 2. Left Holographic Stage (Backed by evolution_ui_aquarium_pedestal)
    private func leftHolographicAquariumStage(stageW: CGFloat, stageH: CGFloat) -> some View {
        let form = selectedForm
        let isUnlocked = vm.save.unlockedSharkIds.contains(form.id)
        let isActive = vm.activeSharkId == form.id
        let isTrial = vm.trialSharkId == form.id && !isUnlocked
        let unlockCheck = GameRules.checkSharkUnlockPrerequisite(form: form, save: vm.save)

        return ZStack {
            // Aquarium Pedestal Background
            BundledWebpImageView(assetName: "evolution_ui_aquarium_pedestal", contentMode: .fill)
                .frame(width: stageW, height: stageH)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color.cyan.opacity(0.32), lineWidth: 1)
                )

            // 120Hz Continuous Rotary Wheel inside Pedestal
            TimelineView(.animation) { context in
                let _ = stepWheelPhysics(now: context.date.timeIntervalSinceReferenceDate)
                rotaryDialStage(dialW: stageW, dialH: stageH, now: context.date.timeIntervalSinceReferenceDate)
            }
            .frame(width: stageW, height: stageH)
            .clipped()
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 3)
                    .onChanged { value in
                        if !isDraggingWheel {
                            isDraggingWheel = true
                            dragStartWheelPos = wheelPosition
                            lastDragTranslationX = value.translation.width
                            wheelVelocity = 0.0
                        }
                        let dx = value.translation.width
                        let stepDelta = Double(dx - lastDragTranslationX)
                        lastDragTranslationX = dx
                        let nextPos = max(0.0, min(Double(allForms.count - 1), dragStartWheelPos - Double(dx) / 76.0))
                        wheelPosition = nextPos
                        wheelTarget = nextPos
                        wheelVelocity = -stepDelta / 76.0 * 44.0

                        let snappedIdx = max(0, min(allForms.count - 1, Int(round(nextPos))))
                        let candidateId = allForms[snappedIdx].id
                        if candidateId != selectedSharkId {
                            selectedSharkId = candidateId
                            vm.playUiTick()
                        }
                    }
                    .onEnded { value in
                        isDraggingWheel = false
                        let predictedDx = value.predictedEndTranslation.width - value.translation.width
                        let flingIndexOffset = -Double(predictedDx) / 96.0
                        let rawTarget = wheelPosition + max(-5.0, min(5.0, flingIndexOffset))
                        let clampedIdx = max(0, min(allForms.count - 1, Int(round(rawTarget))))
                        snapWheel(toIndex: clampedIdx)
                    }
            )

            // Top Floating Shark Name & Status Bar + Left/Right 3D Step Chevrons
            VStack {
                HStack(spacing: 5) {
                    // Previous Shark Step Button
                    Button {
                        if selectedIndex > 0 {
                            snapWheel(toIndex: selectedIndex - 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .frame(width: 26, height: 26)
                            .opacity(selectedIndex > 0 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(selectedIndex <= 0)

                    // Center Name + Lineage & Status Plaque
                    VStack(spacing: 1) {
                        HStack(spacing: 4) {
                            Text("G\(form.generationIndex) · #\(form.orderIndex)/48")
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: lineageMeta.colorHex))
                            statusBadgePill(
                                isTrial: isTrial,
                                isActive: isActive,
                                isUnlocked: isUnlocked,
                                canUnlockNow: unlockCheck.canUnlockNow
                            )
                        }
                        AutoMarqueeBannerText(
                            text: isZh ? form.nameZh : form.nameEn,
                            fontSize: max(12, min(15, stageH * 0.052)),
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

                    // Next Shark Step Button
                    Button {
                        if selectedIndex < allForms.count - 1 {
                            snapWheel(toIndex: selectedIndex + 1)
                        }
                    } label: {
                        BundledWebpImageView(assetName: "nav_chevron_left")
                            .scaleEffect(x: -1, y: 1)
                            .frame(width: 26, height: 26)
                            .opacity(selectedIndex < allForms.count - 1 ? 1.0 : 0.35)
                    }
                    .buttonStyle(.plain)
                    .disabled(selectedIndex >= allForms.count - 1)
                }
                .padding(.horizontal, 8)
                .padding(.top, 7)

                Spacer()

                // Bottom Generation Scrubber Bar (G1..G6)
                HStack(spacing: 4) {
                    ForEach(1...6, id: \.self) { gen in
                        let isCurGen = form.generationIndex == gen
                        Button {
                            let targetOrder = (gen - 1) * 8 + form.columnIndex
                            if let idx = allForms.firstIndex(where: { $0.orderIndex == targetOrder }) {
                                snapWheel(toIndex: idx)
                            }
                        } label: {
                            Text("G\(gen)")
                                .font(.system(size: 9, weight: .black, design: .monospaced))
                                .foregroundColor(isCurGen ? Color(hex: "281202") : Color.cyan.opacity(0.85))
                                .frame(maxWidth: .infinity)
                                .frame(height: 20)
                                .background(
                                    ZStack {
                                        if isCurGen {
                                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                        } else {
                                            RoundedRectangle(cornerRadius: 5)
                                                .fill(Color(red: 3/255, green: 12/255, blue: 28/255).opacity(0.85))
                                                .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                                        }
                                    }
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 10)
                .padding(.bottom, 7)
            }
            .frame(width: stageW, height: stageH)
        }
        .frame(width: stageW, height: stageH)
    }

    private func statusBadgePill(isTrial: Bool, isActive: Bool, isUnlocked: Bool, canUnlockNow: Bool) -> some View {
        let (label, bg, fg): (String, Color, Color) = {
            if isTrial {
                return (isZh ? "试玩中" : "TRIAL", Color.yellow.opacity(0.85), Color(hex: "281202"))
            } else if isActive {
                return (isZh ? "出战中" : "ACTIVE", Color.green.opacity(0.85), .white)
            } else if isUnlocked {
                return (isZh ? "已解锁" : "UNLOCKED", Color.cyan.opacity(0.28), Color(hex: "A5F3FC"))
            } else if canUnlockNow {
                return (isZh ? "可进化" : "READY", Color.orange.opacity(0.88), .white)
            } else {
                return (isZh ? "待解锁" : "LOCKED", Color.white.opacity(0.15), Color.white.opacity(0.75))
            }
        }()

        return Text(label)
            .font(.system(size: 8, weight: .black))
            .foregroundColor(fg)
            .padding(.horizontal, 5)
            .padding(.vertical, 1)
            .background(Capsule().fill(bg))
    }

    // MARK: - 120Hz Continuous Rotary Wheel Inside Pedestal
    private func rotaryDialStage(dialW: CGFloat, dialH: CGFloat, now: TimeInterval) -> some View {
        let centerX = dialW * 0.50
        let centerY = dialH * 0.50
        let maxHalfSpan = min(152.0, dialW * 0.39)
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
                if absOff <= 2.85 {
                    let norm = max(-1.0, min(1.0, offset / 2.6))
                    let angleRad = norm * (.pi * 0.44)
                    let xPos = centerX + CGFloat(sin(angleRad)) * maxHalfSpan
                    let depthCos = CGFloat(cos(angleRad))
                    let yArc = centerY - (1.0 - depthCos) * min(24.0, dialH * 0.09) + CGFloat(sin(now * 2.5 + Double(idx))) * (absOff < 0.35 ? 3.5 : 1.0)
                    let scale = max(0.30, 1.0 - CGFloat(absOff) * 0.25)
                    let opacity = max(0.14, 1.0 - Double(absOff) * 0.32)

                    let itemUnlocked = vm.save.unlockedSharkIds.contains(itemForm.id)
                    let itemCheck = GameRules.checkSharkUnlockPrerequisite(form: itemForm, save: vm.save)
                    let isCenter = absOff < 0.38
                    let baseSpriteW = min(dialW * 0.56, dialH * 0.72)

                    ZStack {
                        SharkPreviewView(
                            form: itemForm,
                            width: baseSpriteW,
                            height: baseSpriteW * 0.56,
                            locked: !itemUnlocked && !itemCheck.canUnlockNow
                        )
                        .shadow(
                            color: isCenter ? Color(hex: itemForm.accentColorHex).opacity(0.75) : .black.opacity(0.65),
                            radius: isCenter ? 14 : 4
                        )

                        if !isCenter {
                            Text("#\(itemForm.orderIndex)")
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
    private func rightCommandInspectorDeck(deckW: CGFloat, deckH: CGFloat) -> some View {
        let form = selectedForm
        let isUnlocked = vm.save.unlockedSharkIds.contains(form.id)
        let isActive = vm.activeSharkId == form.id
        let curLv = vm.save.sharkUpgradeLevels[form.id] ?? 1
        let maxLv = GameRules.SHARK_UPGRADE_MAX_LEVEL
        let isMaxLv = curLv >= maxLv
        let unlockCheck = GameRules.checkSharkUnlockPrerequisite(form: form, save: vm.save)
        let upgradeCost = GameRules.getSharkUpgradeCost(form: form, currentUpgradeLevel: curLv)
        let canAffordUpgrade = !isMaxLv && vm.save.bankedCoins >= upgradeCost.coins && vm.save.bankedGenes >= upgradeCost.genes

        let curStats = GameRules.computeSharkFinalStats(form: form, upgradeLevel: curLv, inRunLevel: 1, save: vm.save)
        let nextStats = GameRules.computeSharkFinalStats(form: form, upgradeLevel: min(maxLv, curLv + 1), inRunLevel: 1, save: vm.save)
        let showDelta = isUnlocked && !isMaxLv

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: deckW, height: deckH)

            VStack(spacing: max(4, deckH * 0.015)) {
                // Sub-Panel A: Lineage + Tier + Real Body Length + Concise Trait
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 4) {
                        Text(isZh ? lineageMeta.nameZh : lineageMeta.nameEn)
                            .font(.system(size: 8.5, weight: .black))
                            .foregroundColor(Color(hex: lineageMeta.colorHex))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(Color.black.opacity(0.65))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color(hex: lineageMeta.colorHex).opacity(0.45), lineWidth: 1))
                            )

                        Text("T\(curStats.biteTier)")
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(RoundedRectangle(cornerRadius: 4).fill(Color.black.opacity(0.65)))

                        Text(String(format: "%.1fm", curStats.realBodyLengthM))
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "34D399"))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(RoundedRectangle(cornerRadius: 4).fill(Color.black.opacity(0.65)))

                        Spacer(minLength: 2)

                        Text("Lv.\(curLv)/\(maxLv)")
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(.cyan)
                    }

                    AutoMarqueeBannerText(
                        text: formatConciseSharkTrait(form: form),
                        fontSize: 9.5,
                        fontWeight: .bold,
                        color: Color(hex: "E0F2FE"),
                        shadowRadius: 1.5
                    )
                }
                .padding(.horizontal, 7)
                .padding(.vertical, 5)
                .background(
                    RoundedRectangle(cornerRadius: 7)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
                )

                // Sub-Panel B: 4-Column Stat Strip (HP, Bite, Speed, Boost)
                HStack(spacing: 4) {
                    statMiniCell(
                        label: isZh ? "生命" : "HP",
                        val: "\(Int(curStats.maxHp))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.maxHp - curStats.maxHp)))" : nil,
                        colorHex: "34D399"
                    )
                    statMiniCell(
                        label: isZh ? "咬力" : "BITE",
                        val: "T\(curStats.biteTier)",
                        delta: (showDelta && nextStats.biteTier > curStats.biteTier) ? "+T\(nextStats.biteTier - curStats.biteTier)" : nil,
                        colorHex: "FB923C"
                    )
                    statMiniCell(
                        label: isZh ? "航速" : "SPD",
                        val: "\(Int(curStats.speed))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.speed - curStats.speed)))" : nil,
                        colorHex: "38BDF8"
                    )
                    statMiniCell(
                        label: isZh ? "加速" : "BST",
                        val: "\(Int(curStats.boostEnergy))",
                        delta: showDelta ? "+\(max(1, Int(nextStats.boostEnergy - curStats.boostEnergy)))" : nil,
                        colorHex: "C084FC"
                    )
                }

                // Sub-Panel C: 3-Column Mastery Crowns (crown_bronze, crown_silver, crown_gold, 2-row cells)
                masteryCrownsSubPanel(form: form)

                // Sub-Panel D: 10-Segment Body Reinforcement OR Unlock Prerequisites
                if isUnlocked {
                    bodyReinforcementSubPanel(
                        curLv: curLv,
                        maxLv: maxLv,
                        isMaxLv: isMaxLv,
                        upgradeCost: upgradeCost
                    )
                } else {
                    unlockPrerequisitesSubPanel(form: form, unlockCheck: unlockCheck)
                }

                Spacer(minLength: 1)

                // Sub-Panel E: Fixed 58% : 42% Bottom Action Buttons (Never pushes Deploy button off-screen)
                bottomActionRow(
                    form: form,
                    isUnlocked: isUnlocked,
                    isActive: isActive,
                    isMaxLv: isMaxLv,
                    canAffordUpgrade: canAffordUpgrade,
                    upgradeCost: upgradeCost,
                    unlockCheck: unlockCheck
                )
            }
            .padding(.horizontal, max(12, deckW * 0.072))
            .padding(.vertical, max(11, deckH * 0.064))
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
                    .font(.system(size: 10, weight: .black, design: .monospaced))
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
        .padding(.vertical, 4)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: colorHex).opacity(0.28), lineWidth: 1))
        )
    }

    private func masteryCrownsSubPanel(form: SharkFormConfig) -> some View {
        let curCrownTier = vm.save.sharkCrownTiers?[form.id] ?? 0
        let bestStat = vm.save.sharkBestStats?[form.id] ?? SharkBestRecord(bestPreyKilled: 0, bestSurvivalSec: 0, bestScore: 0)
        let thresholds = GameRules.getSharkCrownThresholds(form: form)

        let crownCols: [(tier: Int, asset: String, title: String, cur: Int, target: Int)] = [
            (1, "crown_bronze", isZh ? "铜冠·猎杀" : "BRONZE", bestStat.bestPreyKilled, thresholds.bronzePreyKilled),
            (2, "crown_silver", isZh ? "银冠·生存" : "SILVER", Int(bestStat.bestSurvivalSec), thresholds.silverSurvivalSec),
            (3, "crown_gold", isZh ? "金冠·得分" : "GOLD", bestStat.bestScore, thresholds.goldScore)
        ]

        return HStack(spacing: 4) {
            ForEach(crownCols, id: \.tier) { col in
                let earned = curCrownTier >= col.tier
                VStack(spacing: 2) {
                    HStack(spacing: 3) {
                        BundledWebpImageView(assetName: col.asset)
                            .frame(width: 14, height: 14)
                            .opacity(earned ? 1.0 : 0.45)
                        Text(col.title)
                            .font(.system(size: 8, weight: .black))
                            .foregroundColor(earned ? Color(hex: "FDE047") : Color.white.opacity(0.75))
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)
                    }
                    Text(earned ? (isZh ? "已达成 ✓" : "EARNED ✓") : "\(col.cur.formatted())/\(col.target.formatted())")
                        .font(.system(size: 7.5, weight: .black, design: .monospaced))
                        .foregroundColor(earned ? Color(hex: "6EE7B7") : Color.cyan.opacity(0.85))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 4)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                        .overlay(
                            RoundedRectangle(cornerRadius: 6)
                                .stroke(earned ? Color.yellow.opacity(0.5) : Color.cyan.opacity(0.22), lineWidth: 1)
                        )
                )
            }
        }
    }

    private func bodyReinforcementSubPanel(
        curLv: Int,
        maxLv: Int,
        isMaxLv: Bool,
        upgradeCost: (coins: Int, genes: Int)
    ) -> some View {
        VStack(spacing: 4) {
            HStack {
                Text(isZh ? "躯体基因强化" : "BODY REINFORCEMENT")
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundColor(Color.cyan.opacity(0.9))
                Spacer()
                if isMaxLv {
                    Text(isZh ? "MAX 满级破限" : "MAX LEVEL")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "6EE7B7"))
                } else {
                    HStack(spacing: 6) {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                            Text(upgradeCost.coins.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(vm.save.bankedCoins >= upgradeCost.coins ? Color(hex: "FDE047") : .red)
                        }
                        if upgradeCost.genes > 0 {
                            HStack(spacing: 2) {
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                                Text(upgradeCost.genes.formatted())
                                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                    .foregroundColor(vm.save.bankedGenes >= upgradeCost.genes ? Color(hex: "F0ABFC") : .red)
                            }
                        }
                    }
                }
            }

            // 10-Segment Glowing Bar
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
                        .frame(height: 7)
                }
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 5)
        .background(
            RoundedRectangle(cornerRadius: 7)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.24), lineWidth: 1))
        )
    }

    private func unlockPrerequisitesSubPanel(form: SharkFormConfig, unlockCheck: SharkUnlockCheckResult) -> some View {
        let predName: String = {
            guard let pid = form.predecessorId,
                  let pForm = allForms.first(where: { $0.id == pid }) else {
                return isZh ? "初始解锁" : "Starter"
            }
            return isZh ? pForm.nameZh : pForm.nameEn
        }()

        return VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(isZh ? "破茧解锁条件" : "UNLOCK PREREQUISITES")
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundColor(Color(hex: "FDE68A"))
                Spacer()
                HStack(spacing: 5) {
                    if form.unlockCostCoins > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                            Text(form.unlockCostCoins.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(unlockCheck.hasEnoughCoins ? Color(hex: "FDE047") : .red)
                        }
                    }
                    if form.unlockCostGenes > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                            Text(form.unlockCostGenes.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(unlockCheck.hasEnoughGenes ? Color(hex: "F0ABFC") : .red)
                        }
                    }
                }
            }

            HStack(spacing: 6) {
                HStack(spacing: 3) {
                    Text(unlockCheck.predecessorLevelMet ? "✓" : "✕")
                        .font(.system(size: 8.5, weight: .black))
                        .foregroundColor(unlockCheck.predecessorLevelMet ? Color(hex: "34D399") : .red)
                    AutoMarqueeBannerText(
                        text: "\(predName) Lv.\(unlockCheck.predecessorCurrentLevel)/\(unlockCheck.requiredPredecessorLevel)",
                        fontSize: 8.5,
                        fontWeight: .bold,
                        color: .white
                    )
                }
                if unlockCheck.requiredCrownPoints > 0 {
                    HStack(spacing: 2) {
                        BundledWebpImageView(assetName: "crown_gold")
                            .frame(width: 11, height: 11)
                        Text("\(unlockCheck.currentCrownPoints)/\(unlockCheck.requiredCrownPoints)pt")
                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                            .foregroundColor(unlockCheck.crownGateMet ? Color(hex: "34D399") : .red)
                    }
                }
            }
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 5)
        .background(
            RoundedRectangle(cornerRadius: 7)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.yellow.opacity(0.28), lineWidth: 1))
        )
    }

    // MARK: - Fixed 58% : 42% Bottom Action Row (Never squeezes Deploy button off-screen)
    private func bottomActionRow(
        form: SharkFormConfig,
        isUnlocked: Bool,
        isActive: Bool,
        isMaxLv: Bool,
        canAffordUpgrade: Bool,
        upgradeCost: (coins: Int, genes: Int),
        unlockCheck: SharkUnlockCheckResult
    ) -> some View {
        GeometryReader { rowGeo in
            let spacing: CGFloat = 6
            let leftBtnW = (rowGeo.size.width - spacing) * 0.57
            let rightBtnW = rowGeo.size.width - spacing - leftBtnW
            let btnH = rowGeo.size.height

            HStack(spacing: spacing) {
                // Left 57% Button: Upgrade Body OR Unlock Evolution
                if isUnlocked {
                    Button {
                        if canAffordUpgrade {
                            vm.upgradeShark(formId: form.id)
                        }
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "evolution_ui_cyan_button_plate", contentMode: .fill)
                                .opacity(canAffordUpgrade ? 1.0 : 0.45)
                            AutoMarqueeBannerText(
                                text: isMaxLv
                                    ? (isZh ? "已达最高强化 Lv.10" : "MAX LEVEL Lv.10")
                                    : (isZh ? "强化躯体 · \(upgradeCost.coins.formatted())" : "UPGRADE · \(upgradeCost.coins.formatted())"),
                                fontSize: 10,
                                fontWeight: .black,
                                color: .white,
                                shadowRadius: 2,
                                alignment: .center
                            )
                            .padding(.horizontal, 10)
                        }
                        .frame(width: leftBtnW, height: btnH)
                    }
                    .buttonStyle(.plain)
                    .disabled(!canAffordUpgrade || isMaxLv)
                } else {
                    Button {
                        if unlockCheck.canUnlockNow {
                            vm.unlockOrSelectShark(formId: form.id)
                        }
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                .opacity(unlockCheck.canUnlockNow ? 1.0 : 0.42)
                            AutoMarqueeBannerText(
                                text: unlockCheck.canUnlockNow
                                    ? (isZh ? "立即破茧进化" : "EVOLVE NOW")
                                    : (isZh ? "未满足解锁条件" : "PREREQUISITE LOCKED"),
                                fontSize: 10,
                                fontWeight: .black,
                                color: unlockCheck.canUnlockNow ? Color(hex: "281202") : .white.opacity(0.8),
                                shadowRadius: unlockCheck.canUnlockNow ? 0 : 1.5,
                                alignment: .center
                            )
                            .padding(.horizontal, 10)
                        }
                        .frame(width: leftBtnW, height: btnH)
                    }
                    .buttonStyle(.plain)
                    .disabled(!unlockCheck.canUnlockNow)
                }

                // Right 43% Button: Deploy / Active
                Button {
                    if isUnlocked {
                        vm.unlockOrSelectShark(formId: form.id)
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
                            text: isActive
                                ? (isZh ? "当前出战中" : "DEPLOYED")
                                : isUnlocked
                                    ? (isZh ? "切换出战" : "DEPLOY")
                                    : (isZh ? "待解锁" : "LOCKED"),
                            fontSize: 10,
                            fontWeight: .black,
                            color: isActive ? Color(hex: "281202") : .white,
                            shadowRadius: isActive ? 0 : 2,
                            alignment: .center
                        )
                        .padding(.horizontal, 8)
                    }
                    .frame(width: rightBtnW, height: btnH)
                }
                .buttonStyle(.plain)
                .disabled(!isUnlocked)
            }
        }
        .frame(height: 29)
    }

    // MARK: - Concise Shark Trait Helper
    private func formatConciseSharkTrait(form: SharkFormConfig) -> String {
        let raw = isZh ? form.descriptionZh : form.descriptionEn
        if !raw.isEmpty { return raw }
        if isZh {
            return "G\(form.generationIndex) 阶深海掠食者 · 基础体长 \(String(format: "%.1fm", form.realBodyLengthM))"
        } else {
            return "G\(form.generationIndex) Apex Predator · Base Length \(String(format: "%.1fm", form.realBodyLengthM))"
        }
    }

    // MARK: - 120Hz Wheel Physics Helpers
    private func snapWheel(toIndex targetIdx: Int) {
        let clamped = max(0, min(allForms.count - 1, targetIdx))
        wheelTarget = Double(clamped)
        let candidateId = allForms[clamped].id
        if candidateId != selectedSharkId {
            selectedSharkId = candidateId
            vm.playUiTick()
        }
        atlasManager.prewarmSharkWindow(selectedSharkId: candidateId)
    }

    @discardableResult
    private func stepWheelPhysics(now: TimeInterval) -> Bool {
        if lastPhysicsTimestamp == 0 {
            lastPhysicsTimestamp = now
            return false
        }
        let dt = min(0.05, max(0.001, now - lastPhysicsTimestamp))
        lastPhysicsTimestamp = now
        guard !isDraggingWheel else { return false }

        let displacement = wheelTarget - wheelPosition
        if abs(displacement) < 0.0015 && abs(wheelVelocity) < 0.008 {
            if wheelPosition != wheelTarget {
                wheelPosition = wheelTarget
            }
            return false
        }
        let springForce = displacement * 28.0
        wheelVelocity = (wheelVelocity + springForce * dt) * exp(-10.5 * dt)
        wheelPosition += wheelVelocity * dt
        return true
    }
}
