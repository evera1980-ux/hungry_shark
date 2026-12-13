import SwiftUI

public struct FixedEvolutionHudButton: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared
    @State private var isPulsing: Bool = false

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let canModifyFormal = vm.permanentProgressEligibility.allowSharkUnlockAndUpgrade
        let nextTarget = canModifyFormal ? GameRules.getNextEvolutionTarget(save: vm.save) : nil
        let evoReady = canModifyFormal && (nextTarget?.check.canUnlockNow ?? false)
        let targetForm = nextTarget?.form

        Button {
            vm.playUiTick()
            if evoReady {
                vm.evolveToNextReadySharkInRun()
            } else {
                vm.showEvolutionAtlas = true
            }
        } label: {
            ZStack {
                // 1. 特效：满足条件时的跳动光圈与金色/翠绿放射辉光
                if evoReady {
                    Circle()
                        .stroke(
                            LinearGradient(
                                colors: [.yellow, .green, .mint, .yellow],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: 3.0
                        )
                        .frame(width: 58, height: 58)
                        .scaleEffect(isPulsing ? 1.15 : 1.0)
                        .opacity(isPulsing ? 1.0 : 0.45)
                        .shadow(color: .green.opacity(0.85), radius: isPulsing ? 10 : 4)

                    Circle()
                        .fill(
                            RadialGradient(
                                colors: [Color.green.opacity(0.35), Color.clear],
                                center: .center,
                                startRadius: 4,
                                endRadius: 30
                            )
                        )
                        .frame(width: 60, height: 60)
                        .scaleEffect(isPulsing ? 1.12 : 0.95)
                }

                // 2. 底盘圆形
                Circle()
                    .fill(
                        evoReady
                            ? RadialGradient(
                                colors: [Color(red: 6/255, green: 78/255, blue: 59/255).opacity(0.95), Color(red: 2/255, green: 22/255, blue: 18/255).opacity(0.98)],
                                center: .center,
                                startRadius: 4,
                                endRadius: 28
                              )
                            : RadialGradient(
                                colors: [Color(red: 15/255, green: 23/255, blue: 42/255).opacity(0.92), Color(red: 4/255, green: 10/255, blue: 24/255).opacity(0.96)],
                                center: .center,
                                startRadius: 4,
                                endRadius: 28
                              )
                    )
                    .frame(width: 52, height: 52)
                    .overlay(
                        Circle()
                            .stroke(
                                evoReady ? Color.yellow : Color.cyan.opacity(0.4),
                                lineWidth: evoReady ? 2.2 : 1.5
                            )
                    )
                    .shadow(color: evoReady ? Color.yellow.opacity(0.65) : Color.black.opacity(0.5), radius: 6)

                // 3. 中心图标：满足条件时换成最近一条可进化的鲨鱼！不满足时显示进化图鉴图标
                if evoReady, let target = targetForm {
                    if let img = atlasManager.sharkUIImage(for: target.spriteKey) {
                        Image(uiImage: img)
                            .resizable()
                            .scaledToFit()
                            .frame(width: 44, height: 28)
                            .shadow(color: .green, radius: 4)
                            .scaleEffect(isPulsing ? 1.08 : 0.96)
                    } else {
                        UiAtlasIconView(iconKey: "UI_BTN_MORPH_EVOLVE", size: 36)
                    }
                } else {
                    UiAtlasIconView(iconKey: "UI_BTN_MORPH_EVOLVE", size: 34)
                        .opacity(0.85)
                }

                // 4. 上下方文案
                VStack(spacing: 0) {
                    Text(evoReady ? vm.t("hud_fan_evolve_now") : vm.t("hud_fan_evolve_atlas"))
                        .font(.system(size: 7.5, weight: .black))
                        .foregroundColor(evoReady ? .yellow : .white)
                        .padding(.horizontal, 4)
                        .padding(.vertical, 0.8)
                        .background(
                            Capsule()
                                .fill(Color.black.opacity(0.88))
                                .overlay(Capsule().stroke(evoReady ? Color.yellow.opacity(0.8) : Color.cyan.opacity(0.3), lineWidth: 0.8))
                        )

                    Spacer()

                    if evoReady, let target = targetForm {
                        Text(vm.t("shark_name_\(target.id)"))
                            .font(.system(size: 7.5, weight: .black))
                            .foregroundColor(Color(red: 167/255, green: 243/255, blue: 208/255))
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                            .padding(.horizontal, 4)
                            .padding(.vertical, 0.6)
                            .background(Capsule().fill(Color.black.opacity(0.9)))
                    } else if let target = targetForm {
                        HStack(spacing: 1.5) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 8.5)
                            Text("\(target.unlockCoins)")
                                .font(.system(size: 7.5, weight: .black, design: .monospaced))
                                .foregroundColor(.gray)
                        }
                        .padding(.horizontal, 4)
                        .padding(.vertical, 0.6)
                        .background(Capsule().fill(Color.black.opacity(0.85)))
                    } else {
                        Text("MAX")
                            .font(.system(size: 7.5, weight: .black, design: .monospaced))
                            .foregroundColor(.gray)
                    }
                }
                .frame(height: 58)
            }
            .frame(width: 58, height: 60)
            .scaleEffect(evoReady && isPulsing ? 1.08 : 1.0)
            .onAppear {
                if evoReady {
                    withAnimation(.easeInOut(duration: 0.65).repeatForever(autoreverses: true)) {
                        isPulsing = true
                    }
                } else {
                    isPulsing = false
                }
            }
            .onChange(of: evoReady) { ready in
                if ready {
                    withAnimation(.easeInOut(duration: 0.65).repeatForever(autoreverses: true)) {
                        isPulsing = true
                    }
                } else {
                    withAnimation(.easeOut(duration: 0.15)) {
                        isPulsing = false
                    }
                }
            }
        }
        .buttonStyle(.plain)
    }
}

extension ContentView {
    // MARK: - Bottom-Right 90° MOBA Skill Fan (using UI_BTN_* from icons_f5128c12.png)
    func mobaSkillFan(rawSafeTrail: CGFloat = 0.0) -> some View {
        let form = vm.activeSharkForm
        let goldAvail = vm.goldOverdriveAvailability
        let goldCost = goldAvail.coinCost
        let geneCost = GameRules.getGeneSurgeCost(level: vm.inRunLevel, useCount: vm.geneSurgeUseCount, generationRow: form.row)
        let upCoinCost = GameRules.getSharkUpgradeCoinCost(form: form, currentLevel: vm.activeUpgradeLevel)
        let upGeneCost = GameRules.getSharkUpgradeGeneCost(form: form, currentLevel: vm.activeUpgradeLevel)
        let canModifyFormal = vm.permanentProgressEligibility.allowSharkUnlockAndUpgrade
        let canGold = goldAvail.canTriggerNow
        let goldCostText: String? = {
            switch goldAvail.mode {
            case .AD_REQUIRED: return "📺 \(vm.t("hud_fan_ad"))"
            case .AD_QUALIFIED: return "✨ \(vm.t("hud_fan_ready"))"
            case .COIN: return nil
            }
        }()
        let goldRingColor: Color = goldAvail.mode == .AD_REQUIRED ? .green : .yellow
        let canGene = vm.save.bankedGenes >= geneCost
        let canUpgrade = canModifyFormal && vm.activeUpgradeLevel < 10 && vm.save.bankedCoins >= upCoinCost && vm.save.bankedGenes >= upGeneCost
        let nextTarget = canModifyFormal ? GameRules.getNextEvolutionTarget(save: vm.save) : nil
        let evoReady = canModifyFormal && (nextTarget?.check.canUnlockNow ?? false)

        // When anchored 24pt from the right corner on Dynamic Island / Notch iPhones,
        // nudge only the upper buttons (`y ≈ 192..318pt`) along the fan arc so they stay
        // 100% clear of the mid-height sensor housing (`y ≈ 152..278pt`).
        let isDynamicIsland = rawSafeTrail >= 48.0
        let isNotch = !isDynamicIsland && rawSafeTrail >= 34.0
        let evoOffsetX: CGFloat = isDynamicIsland ? -36.0 : (isNotch ? -28.0 : -4.0)
        let evoOffsetY: CGFloat = (isDynamicIsland || isNotch) ? -162.0 : -164.0
        let upgradeOffsetX: CGFloat = isDynamicIsland ? -14.0 : (isNotch ? -10.0 : -4.0)
        let surgeOffsetX: CGFloat = isDynamicIsland ? -78.0 : (isNotch ? -74.0 : -70.0)
        let frenzyOffsetX: CGFloat = (isDynamicIsland || isNotch) ? -96.0 : -98.0
        let airdropOffsetX: CGFloat = isDynamicIsland ? -142.0 : (isNotch ? -138.0 : -116.0)

        return ZStack(alignment: .bottomTrailing) {
            // 0. Fixed Evolution Button directly above Body Upgrade
            FixedEvolutionHudButton(vm: vm)
                .offset(x: evoOffsetX, y: evoOffsetY)

            // Optional Emergency Supply Drop when short on all resources (Rewarded Ad — hidden when ads disabled)
            if GoogleAdMobManager.isAdsFeatureEnabled && !canGold && !canGene && !canUpgrade && !evoReady {
                let drop = vm.currentSupplyDropReward
                skillFanSatelliteButton(
                    iconKey: "UI_ICON_GIFT",
                    label: vm.t("hud_fan_airdrop"),
                    coinCost: drop.coins,
                    geneCost: drop.genes,
                    costPrefix: "+",
                    ringColor: .yellow,
                    enabled: true,
                    pulse: true
                ) {
                    vm.showRewardedAd(kind: .SUPPLY_DROP)
                }
                .offset(x: airdropOffsetX, y: -70)
            }

            // 1. 0° Left Slot: Gold Frenzy (UI_BTN_GOLD_FRENZY) with Golden Mutant Charge Ring
            skillFanSatelliteButton(
                iconKey: "UI_BTN_GOLD_FRENZY",
                label: vm.t("hud_fan_frenzy"),
                costText: goldCostText,
                coinCost: goldAvail.mode == .COIN ? goldCost : nil,
                ringColor: goldRingColor,
                enabled: canGold,
                pulse: goldAvail.mode == .AD_QUALIFIED,
                chargeProgress: min(1.0, CGFloat(vm.goldenMutantCharge) / CGFloat(max(1, vm.goldenMutantNeed)))
            ) {
                vm.triggerGoldFrenzy()
            }
            .offset(x: frenzyOffsetX, y: -4)

            // 2. 45° Diagonal Slot: Gene Surge (UI_BTN_GENE_SURGE)
            skillFanSatelliteButton(
                iconKey: "UI_BTN_GENE_SURGE",
                label: vm.t("hud_fan_surge"),
                geneCost: geneCost,
                ringColor: .mint,
                enabled: canGene,
                pulse: false
            ) {
                vm.triggerGeneSurge()
            }
            .offset(x: surgeOffsetX, y: -70)

            // 3. 90° Top Slot: Body Upgrade (UI_BTN_BODY_UPGRADE)
            skillFanSatelliteButton(
                iconKey: "UI_BTN_BODY_UPGRADE",
                label: vm.activeUpgradeLevel >= 10
                    ? vm.t("evo_btn_max")
                    : vm.t("hud_fan_upg_lv", ["lv": "\(vm.activeUpgradeLevel)"]),
                costText: vm.activeUpgradeLevel >= 10 ? "Lv.10" : nil,
                coinCost: vm.activeUpgradeLevel >= 10 ? nil : upCoinCost,
                geneCost: (vm.activeUpgradeLevel >= 10 || upGeneCost <= 0) ? nil : upGeneCost,
                ringColor: .cyan,
                enabled: canUpgrade,
                pulse: vm.onboardingStep == .HANDS_ON_UPGRADE
            ) {
                vm.upgradeActiveSharkBody()
            }
            .offset(x: upgradeOffsetX, y: -98)

            // 4. Primary Bottom-Right Anchor: Isolated Hold-to-Boost Medallion (iOS-P1-1 + iOS-P1-2)
            BoostMedallionView(vm: vm, telemetry: vm.telemetry, resetToken: joystickResetToken)
        }
    }

    private func skillFanSatelliteButton(
        iconKey: String,
        label: String,
        costText: String? = nil,
        coinCost: Int? = nil,
        geneCost: Int? = nil,
        costPrefix: String = "",
        ringColor: Color,
        enabled: Bool,
        pulse: Bool,
        chargeProgress: CGFloat? = nil,
        action: @escaping () -> Void
    ) -> some View {
        Button {
            if enabled { action() }
        } label: {
            ZStack {
                Circle()
                    .fill(Color(red: 4/255, green: 14/255, blue: 34/255).opacity(0.9))
                    .frame(width: 52, height: 52)
                    .overlay(
                        Circle()
                            .stroke(enabled ? ringColor : Color.gray.opacity(0.35), lineWidth: pulse ? 3.0 : 2.0)
                    )
                    .shadow(color: enabled ? ringColor.opacity(0.55) : .clear, radius: pulse ? 10 : 5)

                if let progress = chargeProgress {
                    Circle()
                        .stroke(Color.yellow.opacity(0.25), lineWidth: 2.5)
                        .frame(width: 54, height: 54)
                    Circle()
                        .trim(from: 0, to: progress)
                        .stroke(
                            Color(red: 253/255, green: 224/255, blue: 71/255),
                            style: StrokeStyle(lineWidth: 2.5, lineCap: .round)
                        )
                        .rotationEffect(.degrees(-90))
                        .frame(width: 54, height: 54)
                }

                UiAtlasIconView(iconKey: iconKey, size: 38)
                    .opacity(enabled ? 1.0 : 0.42)

                VStack {
                    Text(label)
                        .font(.system(size: 7.5, weight: .black))
                        .foregroundColor(.white)
                        .padding(.horizontal, 4)
                        .padding(.vertical, 0.5)
                        .background(Capsule().fill(Color.black.opacity(0.82)))
                    Spacer()
                    HStack(spacing: 2) {
                        if let customText = costText {
                            Text(customText)
                        }
                        if let c = coinCost {
                            HStack(spacing: 1) {
                                UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 8.5)
                                Text("\(costPrefix)\(c)")
                            }
                        }
                        if let g = geneCost {
                            HStack(spacing: 1) {
                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 8.5)
                                Text("\(costPrefix)\(g)")
                            }
                        }
                    }
                    .font(.system(size: 8, weight: .black, design: .monospaced))
                    .foregroundColor(enabled ? Color(red: 254/255, green: 240/255, blue: 138/255) : .gray)
                    .padding(.horizontal, 5)
                    .padding(.vertical, 1)
                    .background(
                        Capsule()
                            .fill(Color.black.opacity(0.9))
                            .overlay(Capsule().stroke(enabled ? ringColor.opacity(0.6) : Color.clear, lineWidth: 0.8))
                    )
                }
                .frame(height: 58)
            }
            .frame(width: 56, height: 58)
        }
        .buttonStyle(.plain)
    }

    // MARK: - Pause Modal Overlay (100% replication of PauseModal in src/App.tsx using setting_83a7a273.png)
    func pauseModalOverlay(geo: GeometryProxy) -> some View {
        let modalW = min(510.0, geo.size.width * 0.92)
        let modalH = min(345.0, max(285.0, geo.size.height * 0.88))
        let innerW = modalW * 0.77
        let form = vm.activeSharkForm

        return ZStack {
            Color.black.opacity(0.68)
                .ignoresSafeArea()
                .onTapGesture { vm.resumeGame() }

            UiSettingModalFrameView(
                title: vm.t("pause_modal_title"),
                subtitle: nil,
                hideMedallion: false,
                frameWidth: modalW,
                frameHeight: modalH,
                onClose: { vm.resumeGame() }
            ) {
                VStack(spacing: 8) {
                    // 1. Active Shark Summary Card (SETTING_SHARK_CARD)
                    UiSettingSharkCardView(form: form, width: innerW, height: modalH * 0.25) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                HStack(spacing: 5) {
                                    Text(vm.t("shark_name_\(form.id)"))
                                        .font(.system(size: 13, weight: .black))
                                        .foregroundColor(.white)
                                    Text("Lv.\(vm.activeUpgradeLevel)/10")
                                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                        .foregroundColor(.cyan)
                                        .padding(.horizontal, 5)
                                        .padding(.vertical, 1)
                                        .background(Capsule().fill(Color.black.opacity(0.6)))
                                }
                                HStack(spacing: 4) {
                                    Text("T\(vm.biteTier) · ❤️\(Int(vm.hp))/\(Int(vm.maxHp)) ·")
                                    HStack(spacing: 2) {
                                        UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                                        Text("\(vm.save.bankedCoins)")
                                    }
                                    Text("·")
                                    HStack(spacing: 2) {
                                        UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                                        Text("\(vm.save.bankedGenes)")
                                    }
                                }
                                .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                .foregroundColor(.white.opacity(0.85))
                            }
                            Spacer()
                            HStack(spacing: 5) {
                                Button {
                                    vm.playUiTick()
                                    vm.showMissionsSheet = true
                                } label: {
                                    HStack(spacing: 3) {
                                        Text(vm.t("pause_btn_missions"))
                                            .font(.system(size: 9.5, weight: .black))
                                            .foregroundColor(.white)
                                        if vm.unclaimedRetentionCount > 0 {
                                            Text("\(vm.unclaimedRetentionCount)")
                                                .font(.system(size: 8, weight: .black, design: .monospaced))
                                                .foregroundColor(.white)
                                                .padding(.horizontal, 4)
                                                .padding(.vertical, 1)
                                                .background(Capsule().fill(Color.red))
                                        }
                                    }
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 5)
                                    .background(
                                        RoundedRectangle(cornerRadius: 8)
                                            .fill(Color.orange.opacity(0.35))
                                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.yellow.opacity(0.75), lineWidth: 1))
                                    )
                                }
                                .buttonStyle(.plain)

                                Button {
                                    vm.playUiTick()
                                    vm.showEvolutionAtlas = true
                                } label: {
                                    Text(vm.t("hud_fan_evolve_atlas"))
                                        .font(.system(size: 9.5, weight: .black))
                                        .foregroundColor(.white)
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 5)
                                        .background(
                                            RoundedRectangle(cornerRadius: 8)
                                                .fill(Color.cyan.opacity(0.35))
                                                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan, lineWidth: 1))
                                        )
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    // 2. 4-Column Stat Pills
                    HStack(spacing: 6) {
                        pauseStatPill(label: vm.t("hud_score"), val: "\(vm.score)", color: .yellow)
                        pauseStatPill(label: vm.t("pause_best_lv"), val: "Lv.\(vm.save.bestInRunLevel)", color: .cyan)
                        pauseStatPill(label: vm.t("pause_max_depth_short"), val: "\(Int(vm.save.maxDepthReached))m", color: .purple)
                        pauseStatPill(label: vm.t("pause_atlas_short"), val: "\(vm.save.unlockedSharkIds.count)/48", color: .mint)
                    }
                    .frame(width: innerW)

                    // 3. 3-Column Utility Toggle Row (Language, Sound, Tutorial)
                    let thirdW = (innerW - 12) / 3.0
                    let btnH = max(36.0, modalH * 0.125)
                    HStack(spacing: 6) {
                        UiSettingButtonView(
                            variantKey: "SETTING_BTN_LANG",
                            label: vm.t("pause_lang_label"),
                            sublabel: vm.t("pause_lang_sub"),
                            width: thirdW,
                            height: btnH
                        ) {
                            vm.toggleLanguage()
                        }

                        UiSettingButtonView(
                            variantKey: "SETTING_BTN_SOUND",
                            label: vm.save.soundEnabled
                                ? vm.t("pause_btn_sound_on")
                                : vm.t("pause_btn_sound_off"),
                            sublabel: vm.t("pause_sound_sub"),
                            width: thirdW,
                            height: btnH
                        ) {
                            vm.toggleMute()
                        }

                        UiSettingButtonView(
                            variantKey: "SETTING_BTN_TUTORIAL",
                            label: vm.t("pause_btn_replay_tutorial"),
                            sublabel: vm.t("pause_tutorial_sub"),
                            width: thirdW,
                            height: btnH
                        ) {
                            vm.restartOnboardingTutorial()
                        }
                    }

                    // 4. 2-Column Primary Action Row (Resume Hunting & Main Menu)
                    let halfW = (innerW - 8) / 2.0
                    HStack(spacing: 8) {
                        UiSettingButtonView(
                            variantKey: "SETTING_BTN_RESTART",
                            label: vm.t("btn_resume"),
                            sublabel: vm.t("pause_resume_sub"),
                            width: halfW,
                            height: btnH * 1.08
                        ) {
                            vm.resumeGame()
                        }

                        UiSettingButtonView(
                            variantKey: "SETTING_BTN_MAIN_MENU",
                            label: vm.t("btn_quit"),
                            sublabel: vm.t("pause_quit_sub"),
                            width: halfW,
                            height: btnH * 1.08
                        ) {
                            vm.returnToTitle()
                        }
                    }
                }
            }
        }
    }

    private func pauseStatPill(label: String, val: String, color: Color) -> some View {
        VStack(spacing: 1) {
            Text(label)
                .font(.system(size: 8, weight: .bold))
                .foregroundColor(.gray)
                .lineLimit(1)
            Text(val)
                .font(.system(size: 11, weight: .black, design: .monospaced))
                .foregroundColor(color)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 4)
        .background(
            RoundedRectangle(cornerRadius: 8)
                .fill(Color.black.opacity(0.45))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.22), lineWidth: 1))
        )
    }

    // MARK: - Unified Single-Screen GameOver Settlement Report (1:1 Parity with Web GameOverModalOverlay.tsx)
    func gameOverModalOverlay(geo: GeometryProxy) -> some View {
        let modalW = min(530.0, geo.size.width * 0.92)
        let modalH = min(360.0, max(298.0, geo.size.height * 0.90))
        // Safe inner width inside SETTING_MODAL_FRAME_CLEAN bezel so nothing touches the metallic frame
        let innerW = modalW * 0.725
        let form = vm.activeSharkForm
        let btnH = max(36.0, modalH * 0.122)
        let canDoubleReward = vm.permanentProgressEligibility.allowDoubleSettlementAd
            && !vm.settlementDoubled
            && (vm.runCoinsEarned > 0 || vm.runGenesEarned > 0)

        return ZStack {
            Color.black.opacity(0.74).ignoresSafeArea()

            UiSettingModalFrameView(
                title: vm.t("gameover_title"),
                subtitle: vm.t("gameover_sub"),
                hideMedallion: true,
                frameWidth: modalW,
                frameHeight: modalH,
                onClose: { vm.returnToTitle() }
            ) {
                VStack(spacing: 7) {
                    // 1. Shark Harvest Summary Card
                    UiSettingSharkCardView(form: form, width: innerW, height: modalH * 0.24) {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                HStack(spacing: 5) {
                                    Text("\(vm.t("shark_name_\(form.id)")) · Lv.\(vm.inRunLevel)")
                                        .font(.system(size: 12.5, weight: .black))
                                        .foregroundColor(.white)
                                        .lineLimit(1)
                                    if let ms = vm.lastMasterySettlement, ms.isNewRecord {
                                        Text(vm.t("settlement_new_record"))
                                            .font(.system(size: 8.5, weight: .black))
                                            .foregroundColor(.yellow)
                                            .padding(.horizontal, 5)
                                            .padding(.vertical, 1.5)
                                            .background(Capsule().fill(Color.orange.opacity(0.35)))
                                    }
                                }
                                if vm.trialSharkIdForRun != nil {
                                    HStack(spacing: 5) {
                                        HStack(spacing: 2) {
                                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                                            Text("+\(vm.runCoinsEarned)")
                                        }
                                        HStack(spacing: 2) {
                                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                                            Text("+\(vm.runGenesEarned)")
                                                .foregroundColor(.mint)
                                        }
                                        Text("· \(vm.t("title_trial_level_badge", ["bite": "\(vm.biteTier)", "lv": "\(vm.inRunLevel)"]))")
                                            .foregroundColor(.white.opacity(0.8))
                                    }
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(.yellow)
                                    .lineLimit(1)
                                } else {
                                    HStack(spacing: 5) {
                                        HStack(spacing: 2) {
                                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10.5)
                                            Text("+\(vm.runCoinsEarned)")
                                        }
                                        HStack(spacing: 2) {
                                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10.5)
                                            Text("+\(vm.runGenesEarned)")
                                                .foregroundColor(.mint)
                                        }
                                        Text("· 👑 \(vm.save.sharkMasteryTiers[form.id] ?? 0)/3")
                                            .foregroundColor(.white.opacity(0.85))
                                    }
                                    .font(.system(size: 9.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(.yellow)
                                    .lineLimit(1)
                                    if let ms = vm.lastMasterySettlement, (ms.totalBonusCoins > 0 || ms.totalBonusGenes > 0) {
                                        HStack(spacing: 4) {
                                            Text("👑")
                                            HStack(spacing: 1.5) {
                                                UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 9.5)
                                                Text("+\(ms.totalBonusCoins)")
                                                    .foregroundColor(.yellow)
                                            }
                                            HStack(spacing: 1.5) {
                                                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 9.5)
                                                Text("+\(ms.totalBonusGenes)")
                                                    .foregroundColor(.mint)
                                            }
                                        }
                                        .font(.system(size: 8.5, weight: .heavy, design: .monospaced))
                                        .foregroundColor(.mint)
                                        .lineLimit(1)
                                    }
                                }
                            }
                            Spacer(minLength: 4)
                            Button {
                                vm.playUiTick()
                                vm.showMissionsSheet = true
                            } label: {
                                HStack(spacing: 3) {
                                    Text(vm.t("missions_crest_bounties"))
                                        .font(.system(size: 9, weight: .black))
                                        .foregroundColor(.white)
                                    if vm.unclaimedRetentionCount > 0 {
                                        Text("\(vm.unclaimedRetentionCount)")
                                            .font(.system(size: 8, weight: .black, design: .monospaced))
                                            .foregroundColor(.white)
                                            .padding(.horizontal, 4)
                                            .padding(.vertical, 1)
                                            .background(Capsule().fill(Color.red))
                                    }
                                }
                                .padding(.horizontal, 7)
                                .padding(.vertical, 4)
                                .background(
                                    RoundedRectangle(cornerRadius: 7)
                                        .fill(Color.cyan.opacity(0.32))
                                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan, lineWidth: 1))
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    // 2. 4-Column Stat Pills
                    HStack(spacing: 5) {
                        pauseStatPill(label: vm.t("stat_final_score"), val: "\(vm.score)", color: .yellow)
                        pauseStatPill(label: vm.t("stat_survival"), val: "\(vm.runSurvivalSec)s", color: .white)
                        pauseStatPill(label: vm.t("stat_max_depth"), val: "\(vm.runMaxDepth)m", color: .cyan)
                        pauseStatPill(label: vm.t("stat_peak_combo"), val: "\(vm.runPeakCombo)x", color: .orange)
                    }
                    .frame(width: innerW)

                    // 3. Action Buttons Row (v1.0 ads disabled: balanced 2-button Evolution Atlas + Play Again row)
                    if !GoogleAdMobManager.isAdsFeatureEnabled {
                        let halfW = (innerW - 8) / 2.0
                        HStack(spacing: 8) {
                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_LANG",
                                label: vm.t("settlement_evolve_btn"),
                                sublabel: "\(vm.save.unlockedSharkIds.count)/48",
                                customIconKey: "UI_ICON_GENE",
                                width: halfW,
                                height: btnH
                            ) {
                                vm.showEvolutionAtlas = true
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_RESTART",
                                label: vm.t("btn_play_again"),
                                sublabel: vm.t("settlement_play_again_sub"),
                                width: halfW,
                                height: btnH
                            ) {
                                vm.startNewRun()
                            }
                        }
                    } else if vm.reviveOffered {
                        let quarterW = (innerW - 15) / 4.0
                        HStack(spacing: 5) {
                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_TUTORIAL",
                                label: vm.t("settlement_revive_short"),
                                sublabel: vm.t("settlement_revive_sub"),
                                customIconKey: "UI_ICON_VIDEO_AD",
                                width: quarterW,
                                height: btnH
                            ) {
                                vm.showRewardedAd(kind: .REVIVE)
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_LANG",
                                label: vm.settlementDoubled
                                    ? vm.t("settlement_double_claimed")
                                    : vm.t("settlement_double_btn"),
                                sublabelCoins: vm.runCoinsEarned,
                                sublabelGenes: vm.runGenesEarned,
                                customIconKey: "UI_ICON_VIDEO_AD",
                                width: quarterW,
                                height: btnH,
                                disabled: !canDoubleReward
                            ) {
                                vm.showRewardedAd(kind: .DOUBLE_SETTLEMENT)
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_LANG",
                                label: vm.t("settlement_evolve_btn"),
                                sublabel: "\(vm.save.unlockedSharkIds.count)/48",
                                customIconKey: "UI_ICON_GENE",
                                width: quarterW,
                                height: btnH
                            ) {
                                vm.showEvolutionAtlas = true
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_RESTART",
                                label: vm.t("btn_play_again"),
                                sublabel: vm.t("settlement_play_again_sub"),
                                width: quarterW,
                                height: btnH
                            ) {
                                vm.startNewRun()
                            }
                        }
                    } else {
                        let thirdW = (innerW - 10) / 3.0
                        HStack(spacing: 5) {
                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_LANG",
                                label: !vm.permanentProgressEligibility.allowDoubleSettlementAd
                                    ? vm.t("settlement_double_blocked_trial")
                                    : vm.settlementDoubled
                                    ? vm.t("settlement_double_claimed")
                                    : vm.t("settlement_double_btn"),
                                sublabel: !vm.permanentProgressEligibility.allowDoubleSettlementAd
                                    ? vm.t("settlement_harvest_banked")
                                    : nil,
                                sublabelCoins: vm.permanentProgressEligibility.allowDoubleSettlementAd ? vm.runCoinsEarned : nil,
                                sublabelGenes: vm.permanentProgressEligibility.allowDoubleSettlementAd ? vm.runGenesEarned : nil,
                                customIconKey: "UI_ICON_VIDEO_AD",
                                width: thirdW,
                                height: btnH,
                                disabled: !canDoubleReward
                            ) {
                                vm.showRewardedAd(kind: .DOUBLE_SETTLEMENT)
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_LANG",
                                label: vm.t("settlement_evolve_btn"),
                                sublabel: "\(vm.save.unlockedSharkIds.count)/48",
                                customIconKey: "UI_ICON_GENE",
                                width: thirdW,
                                height: btnH
                            ) {
                                vm.showEvolutionAtlas = true
                            }

                            UiSettingButtonView(
                                variantKey: "SETTING_BTN_RESTART",
                                label: vm.t("btn_play_again"),
                                sublabel: vm.t("settlement_play_again_sub"),
                                width: thirdW,
                                height: btnH
                            ) {
                                vm.startNewRun()
                            }
                        }
                    }
                }
            }
        }
    }

    // MARK: - Ad Unavailable Alert Modal (Replaces 3s simulation on iOS)
    func adUnavailableAlertModal(message: String) -> some View {
        ZStack {
            Color.black.opacity(0.82)
                .ignoresSafeArea()
                .onTapGesture {
                    vm.dismissAdUnavailableAlert()
                }

            VStack(spacing: 16) {
                // Header Icon & Title
                VStack(spacing: 8) {
                    Text("📺")
                        .font(.system(size: 38))
                    Text(vm.t("ad_notice_title"))
                        .font(.system(size: 20, weight: .black))
                        .foregroundColor(.white)
                }

                // Description
                Text(message)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(Color(red: 224/255, green: 242/255, blue: 254/255))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 16)

                // Close / Acknowledge Button
                Button {
                    vm.dismissAdUnavailableAlert()
                } label: {
                    Text(vm.t("ad_notice_dismiss"))
                        .font(.system(size: 15, weight: .black))
                        .foregroundColor(.black)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44)
                        .background(
                            LinearGradient(
                                colors: [Color.yellow, Color(red: 245/255, green: 158/255, blue: 11/255)],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )
                        .cornerRadius(22)
                        .shadow(color: Color.yellow.opacity(0.4), radius: 6, x: 0, y: 2)
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 24)
                .padding(.top, 4)
            }
            .padding(24)
            .frame(width: 320)
            .background(
                RoundedRectangle(cornerRadius: 20)
                    .fill(Color(red: 15/255, green: 23/255, blue: 42/255).opacity(0.96))
                    .overlay(
                        RoundedRectangle(cornerRadius: 20)
                            .stroke(Color.white.opacity(0.18), lineWidth: 1.5)
                    )
            )
            .shadow(color: .black.opacity(0.6), radius: 24, x: 0, y: 10)
        }
    }
}
