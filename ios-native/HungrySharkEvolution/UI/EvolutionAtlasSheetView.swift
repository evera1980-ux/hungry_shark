import SwiftUI

/// 48-Form Holographic Shark Evolution Console (v2 Sci-Fi Command Console — 1:1 Parity with Web SharkEvolutionAtlasModal.tsx)
/// Backed by `missions_ui_modal_frame`, `evolution_ui_aquarium_pedestal`, `missions_ui_bounty_card_plate`,
/// `crown_bronze`/`crown_silver`/`crown_gold`, `nav_chevron_left`, and 3D button plates with 120Hz continuous rotary physics.
public struct EvolutionAtlasSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    private struct TouchHistorySample {
        let wheelPos: Double
        let timeSec: TimeInterval
    }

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
                            text: vm.t("evo_crest_title"),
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
                            Text("\(vm.t("evo_close")) ✕")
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
                            totalForms: totalForms,
                            globalBonuses: globalBonuses
                        )

                        HStack(spacing: bodySpacing) {
                            leftHolographicAquariumStage(stageW: leftW, stageH: deckH)
                            rightCommandInspectorDeck(deckW: rightW, deckH: deckH, globalBonuses: globalBonuses)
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
                    hasLockedTarget = true
                    lastDetentIndex = idx
                }
            }
        }
    }

    // MARK: - 1. Integrated Single-Row Top Command Header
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

        return HStack(spacing: 5) {
            // 48/48 Unlocked Badge
            HStack(spacing: 3) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 5.5, height: 5.5)
                Text("\(globalBonuses.unlockedCount)/\(totalForms)")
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

            // Crown Count Pill
            HStack(spacing: 3) {
                BundledWebpImageView(assetName: "crown_gold")
                    .frame(width: headerH * 0.50, height: headerH * 0.50)
                Text("\(globalBonuses.totalMasteryCrowns)/\(totalForms * 3)")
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
                globalBonusChip(label: vm.t("evo_header_buff_spd", ["val": "\(spdPct)"]), colorHex: "38BDF8", headerH: headerH)
                globalBonusChip(label: vm.t("evo_header_buff_rwd", ["val": String(format: "%.2f", globalBonuses.rewardMultiplier)]), colorHex: "FACC15", headerH: headerH)
                globalBonusChip(label: "\(vm.t("evo_stat_score")) +\(scorePct)%", colorHex: "FB923C", headerH: headerH)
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
        let isTrial = vm.trialSharkIdForRun == form.id && !isUnlocked
        let unlockCheck = GameRules.evaluateSharkUnlockForRun(
            form: form,
            save: vm.save,
            runContext: vm.permanentProgressContext
        )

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

                        // Viscous drag follow + smoothed velocity EMA (1:1 with Web SharkEvolutionAtlasModal.tsx)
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

                        // 1. Sampled velocity over the 28ms..95ms pre-lift window (ignores 10-20ms capacitive lift pause)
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

                        // 2. Blend with iOS UIKit/SwiftUI gesture velocity prediction fallback
                        let predictedDx = Double(value.predictedEndTranslation.width - value.translation.width)
                        let predictedVel = (-predictedDx / pxPerSlot) * 2.35
                        if abs(predictedVel) > abs(releaseVel) {
                            releaseVel = releaseVel * 0.45 + predictedVel * 0.55
                        }

                        // 3. Momentum stacking on rapid consecutive flicks in the same direction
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
            }
            .frame(width: stageW, height: stageH)
        }
        .frame(width: stageW, height: stageH)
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

    // MARK: - 120Hz Continuous Rotary Wheel Inside Pedestal (Wide Spacing, Minimal Occlusion)
    private func rotaryDialStage(dialW: CGFloat, dialH: CGFloat, now: TimeInterval) -> some View {
        let centerX = dialW * 0.50
        let centerY = dialH * 0.55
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

            VStack(spacing: max(4, deckH * 0.015)) {
                // Sub-Panel A: Lineage + Tier + Real Body Length + Concise Trait
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 4) {
                        Text(lineageName)
                            .font(.system(size: 8.5, weight: .black))
                            .foregroundColor(Color(hex: lineageColorHex))
                            .padding(.horizontal, 5)
                            .padding(.vertical, 1.5)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(Color.black.opacity(0.65))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color(hex: lineageColorHex).opacity(0.45), lineWidth: 1))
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
                        text: vm.t("shark_trait_concise_\(form.id)"),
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

                // Sub-Panel C: 3-Column Mastery Crowns
                masteryCrownsSubPanel(form: form)

                // Sub-Panel D: 10-Segment Body Reinforcement OR Unlock Prerequisites
                if isUnlocked {
                    bodyReinforcementSubPanel(curLv: curLv, maxLv: maxLv, isMaxLv: isMaxLv, coinCost: coinCost, geneCost: geneCost)
                } else {
                    unlockPrerequisitesSubPanel(form: form, unlockCheck: unlockCheck)
                }

                Spacer(minLength: 1)

                // Sub-Panel E: Fixed 57% : 43% Bottom Action Buttons
                bottomActionRow(
                    form: form, curLv: curLv, isUnlocked: isUnlocked, isActive: isActive,
                    isMaxLv: isMaxLv, canAffordUpgrade: canAffordUpgrade,
                    coinCost: coinCost, geneCost: geneCost, unlockCheck: unlockCheck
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
        let curCrownTier = vm.save.sharkMasteryTiers[form.id] ?? 0
        let bestScore = vm.save.sharkBestScores[form.id] ?? 0
        let masteryCfg = GameRules.getSharkMasteryConfig(form: form)
        let crownAssets = ["crown_bronze", "crown_silver", "crown_gold"]

        return HStack(spacing: 4) {
            ForEach(Array(masteryCfg.tiers.prefix(3).enumerated()), id: \.offset) { idx, tierCfg in
                let earned = curCrownTier >= tierCfg.tier
                let asset = crownAssets[min(2, idx)]
                VStack(spacing: 2) {
                    HStack(spacing: 3) {
                        BundledWebpImageView(assetName: asset)
                            .frame(width: 14, height: 14)
                            .opacity(earned ? 1.0 : 0.45)
                        Text("\(tierCfg.targetScore.formatted())pt")
                            .font(.system(size: 8, weight: .black, design: .monospaced))
                            .foregroundColor(earned ? Color(hex: "FDE047") : Color.white.opacity(0.8))
                            .lineLimit(1)
                            .minimumScaleFactor(0.72)
                    }
                    if earned {
                        Text("\(vm.t("evo_mastery_claimed")) ✓")
                            .font(.system(size: 7.5, weight: .black))
                            .foregroundColor(Color(hex: "6EE7B7"))
                            .lineLimit(1)
                    } else {
                        HStack(spacing: 4) {
                            HStack(spacing: 1.5) {
                                Text("+\(tierCfg.rewardCoins)")
                                    .font(.system(size: 7.5, weight: .black, design: .monospaced))
                                    .foregroundColor(Color(hex: "FDE047"))
                                UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 9)
                            }
                            HStack(spacing: 1.5) {
                                Text("+\(tierCfg.rewardGenes)")
                                    .font(.system(size: 7.5, weight: .black, design: .monospaced))
                                    .foregroundColor(Color(hex: "5BF0D5"))
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 9)
                            }
                        }
                        .lineLimit(1)
                        .minimumScaleFactor(0.72)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 4)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(earned ? Color.yellow.opacity(0.5) : Color.cyan.opacity(0.22), lineWidth: 1))
                )
            }
        }
    }

    private func bodyReinforcementSubPanel(curLv: Int, maxLv: Int, isMaxLv: Bool, coinCost: Int, geneCost: Int) -> some View {
        VStack(spacing: 4) {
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
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                            Text(coinCost.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(vm.save.bankedCoins >= coinCost ? Color(hex: "FDE047") : .red)
                        }
                        if geneCost > 0 {
                            HStack(spacing: 2) {
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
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

    private func unlockPrerequisitesSubPanel(form: SharkFormConfig, unlockCheck: UnlockCheckResult) -> some View {
        let predName: String = {
            if let pForm = unlockCheck.parentForm { return vm.t("shark_name_\(pForm.id)") }
            return vm.t("evo_gate_met")
        }()

        return VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(vm.t("evo_status_locked"))
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundColor(Color(hex: "FDE68A"))
                Spacer()
                HStack(spacing: 5) {
                    if form.unlockCoins > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                            Text(form.unlockCoins.formatted())
                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                .foregroundColor(unlockCheck.coinsMet ? Color(hex: "FDE047") : .red)
                        }
                    }
                    if form.unlockGenes > 0 {
                        HStack(spacing: 2) {
                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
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
        .padding(.vertical, 5)
        .background(
            RoundedRectangle(cornerRadius: 7)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.yellow.opacity(0.28), lineWidth: 1))
        )
    }

    // MARK: - Fixed 57% : 43% Bottom Action Row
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
                                    fontSize: 10, fontWeight: .black, color: .white, shadowRadius: 2, alignment: isMaxLv ? .center : .leading
                                )
                                if !isMaxLv {
                                    HStack(spacing: 3) {
                                        HStack(spacing: 1.5) {
                                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                                            Text(coinCost.formatted())
                                                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                                .foregroundColor(Color(hex: "FDE047"))
                                        }
                                        if geneCost > 0 {
                                            HStack(spacing: 1.5) {
                                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                                                Text(geneCost.formatted())
                                                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                                    .foregroundColor(Color(hex: "5BF0D5"))
                                            }
                                        }
                                    }
                                    .fixedSize(horizontal: true, vertical: false)
                                }
                            }
                            .padding(.horizontal, 10)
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
                                fontSize: 10, fontWeight: .black,
                                color: unlockCheck.canUnlockNow ? Color(hex: "281202") : .white.opacity(0.8),
                                shadowRadius: unlockCheck.canUnlockNow ? 0 : 1.5, alignment: .center
                            )
                            .padding(.horizontal, 10)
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
                            fontSize: 10, fontWeight: .black,
                            color: isActive ? Color(hex: "281202") : .white,
                            shadowRadius: isActive ? 0 : 2, alignment: .center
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

    // MARK: - 120Hz Inertial & Viscous Damped Wheel Physics Helpers (1:1 Parity with Web SharkEvolutionAtlasModal.tsx)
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
            // Phase A: Free Inertial Glide with Viscous Exponential Damping (matches Web WHEEL_VISCOUS_DECAY_LAMBDA)
            let viscousDecay = exp(-2.35 * dt)
            let coggingTorque = -0.65 * sin(2.0 * .pi * wheelPosition)
            wheelVelocity = wheelVelocity * viscousDecay + coggingTorque * dt
            wheelPosition += wheelVelocity * dt

            // Boundary check during free glide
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
            // Phase B: Critically Damped Magnetic Detent Settling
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
