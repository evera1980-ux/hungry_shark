import SwiftUI

// MARK: - Detail Popup Selection State
private enum RetentionDetailSelection: Identifiable, Equatable {
    case supplyChest
    case daily(slotIndex: Int)
    case achievement(achievementId: String)

    var id: String {
        switch self {
        case .supplyChest: return "supplyChest"
        case .daily(let idx): return "daily_\(idx)"
        case .achievement(let aid): return "ach_\(aid)"
        }
    }
}

// MARK: - Custom Bundled WebP Image View
public struct BundledWebpImageView: View {
    public let assetName: String
    public var contentMode: ContentMode = .fit
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public init(assetName: String, contentMode: ContentMode = .fit) {
        self.assetName = assetName
        self.contentMode = contentMode
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        if let uiImg = atlasManager.bundledUiImage(named: assetName) {
            if contentMode == .fill {
                Image(uiImage: uiImg).resizable().interpolation(.high)
            } else {
                Image(uiImage: uiImg).resizable().interpolation(.high).scaledToFit()
            }
        } else {
            Color.clear
        }
    }
}

// MARK: - Missions & Career Honors Widescreen Sci-Fi Console (1:1 Parity with Web MissionsAndAchievementsModal.tsx)
public struct MissionsAndAchievementsSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    @State private var activeTab: String = "DAILY"
    @State private var selectedCategory: String = "ALL"
    @State private var detailPopup: RetentionDetailSelection? = nil

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
    }

    private var retentionCfg: RetentionConfigTable { DomainConfigs.retentionMissionsAchievements }
    private var badgeSummary: (dailyReady: Int, achievementsReady: Int, totalReady: Int) {
        GameRules.getUnclaimedRetentionBadgeCount(save: vm.save)
    }
    private var dailyBoard: DailyMissionSaveState {
        if let dm = vm.save.dailyMissions { return dm }
        let synced = GameRules.ensureRetentionStateInitialized(save: vm.save)
        return synced.dailyMissions ?? DailyMissionSaveState(
            dateKey: "2026-01-01", generationIndex: 1, slots: [],
            bonusChestDiamonds: 7, bonusChestCoins: 0, bonusChestGenes: 0, bonusChestClaimed: false,
            freeRefreshCountUsed: 0, adRefreshCountUsed: 0,
            currentRunDepthM: 0, currentRunLevel: 1, currentRunMaxCombo: 0
        )
    }

    private func claimedTier(for achievementId: String) -> Int {
        vm.save.achievements?.claimedTierByAchievementId[achievementId] ?? 0
    }

    public var body: some View {
        GeometryReader { geo in
            let availW = max(320, geo.size.width - 16)
            let availH = max(230, geo.size.height - 12)
            let targetH = min(availH, min(460, availW * 9.0 / 16.0))
            let targetW = min(availW, targetH * 16.0 / 9.0)

            ZStack {
                Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.84).ignoresSafeArea()
                    .onTapGesture {
                        vm.playUiTick()
                        if detailPopup != nil { detailPopup = nil } else { vm.showMissionsSheet = false }
                    }

                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.9), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    // Top Trapezoidal Crest Header
                    AutoMarqueeBannerText(
                        text: activeTab == "DAILY" ? vm.t("missions_crest_bounties") : vm.t("missions_crest_honors"),
                        fontSize: max(11, min(15, targetH * 0.036)),
                        fontWeight: .black, color: Color(hex: "FFFBEB"), shadowRadius: 3, alignment: .center
                    )
                    .frame(width: targetW * 0.25, height: targetH * 0.088)
                    .position(x: targetW * 0.50, y: targetH * 0.061)
                    .allowsHitTesting(false)

                    // Top-Right Close Button inside frame
                    Button {
                        vm.playUiTick()
                        vm.showMissionsSheet = false
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                .hueRotation(.degrees(315)).saturation(1.25)
                            Text("\(vm.t("missions_close")) ✕")
                                .font(.system(size: max(9, targetH * 0.024), weight: .black))
                                .foregroundColor(.white).shadow(color: .black, radius: 2)
                        }
                        .frame(width: max(56, targetW * 0.085), height: max(22, targetH * 0.062))
                    }
                    .buttonStyle(.plain)
                    .position(x: targetW * 0.892, y: targetH * 0.095)

                    // Safe Interior Viewport
                    let innerW = targetW * 0.884
                    let innerH = targetH * 0.788
                    VStack(spacing: max(5, targetH * 0.015)) {
                        topCommandHeaderBar(innerW: innerW, targetH: targetH)
                        if activeTab == "DAILY" {
                            dailyBountiesDeck(innerW: innerW, deckH: innerH - max(32, targetH * 0.09))
                        } else {
                            careerHonorsDeck(innerW: innerW, deckH: innerH - max(32, targetH * 0.09))
                        }
                    }
                    .frame(width: innerW, height: innerH)
                    .position(x: targetW * 0.50, y: targetH * 0.532)

                    if let activeDetail = detailPopup {
                        detailPopupOverlay(selection: activeDetail, modalW: targetW, modalH: targetH).zIndex(30)
                    }
                }
                .frame(width: targetW, height: targetH)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - 1. Top Command Header Bar
    private func topCommandHeaderBar(innerW: CGFloat, targetH: CGFloat) -> some View {
        let barH = max(28, targetH * 0.076)
        return HStack(spacing: 5) {
            if innerW >= 580 {
                HStack(spacing: 4) {
                    Circle().fill(Color.cyan).frame(width: 6, height: 6).shadow(color: .cyan, radius: 3)
                    Text(vm.t("missions_gen_tier", ["gen": "\(dailyBoard.generationIndex)"]))
                        .font(.system(size: max(9, barH * 0.33), weight: .black, design: .rounded))
                        .foregroundColor(Color(hex: "FDE68A"))
                }
                .padding(.horizontal, 8).frame(height: barH * 0.84)
                .background(
                    RoundedRectangle(cornerRadius: 7)
                        .fill(Color(red: 7/255, green: 20/255, blue: 42/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
                )
            }

            HStack(spacing: 5) {
                modeTabButton(tabKey: "DAILY", title: vm.t("missions_tab_daily"), badgeCount: badgeSummary.dailyReady, barH: barH)
                modeTabButton(tabKey: "ACHIEVEMENTS", title: vm.t("missions_tab_ach"), badgeCount: badgeSummary.achievementsReady, barH: barH)
            }

            Spacer(minLength: 4)

            HStack(spacing: 6) {
                Button {
                    let targetState: GameCenterManager.GKGameCenterViewControllerStateType = (activeTab == "ACHIEVEMENTS") ? .achievements : .leaderboards
                    vm.openGameCenterDashboard(state: targetState)
                } label: {
                    HStack(spacing: 3) {
                        UiAtlasIconView(iconKey: "UI_ICON_SCORE_TROPHY", size: barH * 0.44)
                        Text(vm.t(activeTab == "ACHIEVEMENTS" ? "game_center_achievements_btn" : "game_center_leaderboards_btn"))
                            .font(.system(size: max(8.5, barH * 0.31), weight: .black))
                            .foregroundColor(Color(hex: "FDE68A"))
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 7).frame(height: barH * 0.80)
                    .background(
                        RoundedRectangle(cornerRadius: 6)
                            .fill(Color(red: 7/255, green: 22/255, blue: 42/255).opacity(0.95))
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.yellow.opacity(0.55), lineWidth: 1))
                    )
                }
                .buttonStyle(.plain)

                diamondCurrencyPill(amount: vm.save.bankedDiamonds, barH: barH)
                currencyPill(iconKey: "UI_ICON_COIN", amount: vm.save.bankedCoins, fgHex: "FDE047", stroke: .yellow.opacity(0.35), barH: barH)
                currencyPill(iconKey: "UI_ICON_GENE", amount: vm.save.bankedGenes, fgHex: "F0ABFC", stroke: .purple.opacity(0.35), barH: barH)

                if badgeSummary.totalReady > 0 {
                    Button { vm.claimAllRetentionRewards() } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(vm.t("missions_claim_all", ["count": "\(badgeSummary.totalReady)"]))
                                .font(.system(size: max(8.5, barH * 0.32), weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(width: max(78, innerW * 0.135), height: barH * 0.84)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, 8).frame(width: innerW, height: barH)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color(red: 3/255, green: 11/255, blue: 26/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.cyan.opacity(0.25), lineWidth: 1))
        )
    }

    private func diamondCurrencyPill(amount: Int, barH: CGFloat) -> some View {
        HStack(spacing: 3) {
            Text("💎").font(.system(size: max(9, barH * 0.36)))
            Text(amount.formatted())
                .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                .foregroundColor(Color(hex: "67E8F9")).lineLimit(1)
        }
        .padding(.horizontal, 7).frame(height: barH * 0.80)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.cyan.opacity(0.45), lineWidth: 1))
        )
    }

    private func currencyPill(iconKey: String, amount: Int, fgHex: String, stroke: Color, barH: CGFloat) -> some View {
        HStack(spacing: 3) {
            UiAtlasIconView(iconKey: iconKey, size: barH * 0.48)
            Text(amount.formatted())
                .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                .foregroundColor(Color(hex: fgHex)).lineLimit(1)
        }
        .padding(.horizontal, 7).frame(height: barH * 0.80)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(stroke, lineWidth: 1))
        )
    }

    private func modeTabButton(tabKey: String, title: String, badgeCount: Int, barH: CGFloat) -> some View {
        let isSelected = activeTab == tabKey
        return Button {
            vm.playUiTick()
            activeTab = tabKey
        } label: {
            HStack(spacing: 4) {
                Text(title)
                    .font(.system(size: max(9.5, barH * 0.34), weight: .black))
                    .foregroundColor(isSelected ? Color(hex: "281202") : Color.cyan.opacity(0.85)).lineLimit(1)
                if badgeCount > 0 {
                    Text("\(badgeCount)")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(.white).padding(.horizontal, 4.5).padding(.vertical, 1)
                        .background(Capsule().fill(Color.red))
                }
            }
            .padding(.horizontal, 10).frame(height: barH * 0.82)
            .background(
                ZStack {
                    if isSelected {
                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                    } else {
                        RoundedRectangle(cornerRadius: 7)
                            .fill(Color(red: 9/255, green: 26/255, blue: 54/255).opacity(0.75))
                            .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                    }
                }
            )
        }
        .buttonStyle(.plain)
    }

    // MARK: - 2. Daily Bounties Deck (Left 25.5% Supply Chest + Right 3 Bounty Cards, 1:1 Aligned)
    private func dailyBountiesDeck(innerW: CGFloat, deckH: CGFloat) -> some View {
        let spacing: CGFloat = max(6, innerW * 0.011)
        let chestW = (innerW - spacing * 3) * 0.255
        let cardW = (innerW - spacing * 3 - chestW) / 3.0

        return HStack(spacing: spacing) {
            supplyChestCard(cardW: chestW, cardH: deckH)
            ForEach(Array(dailyBoard.slots.enumerated()), id: \.offset) { idx, slot in
                dailyBountyCard(slot: slot, slotIndex: idx, cardW: cardW, cardH: deckH)
            }
        }
        .frame(width: innerW, height: deckH)
    }

    private func supplyChestCard(cardW: CGFloat, cardH: CGFloat) -> some View {
        let completedCount = dailyBoard.slots.filter { $0.progress >= $0.target }.count
        let allDone = completedCount >= dailyBoard.slots.count && !dailyBoard.slots.isEmpty
        let chestReady = allDone && !dailyBoard.bonusChestClaimed
        let chestPct = Double(completedCount) / Double(max(1, dailyBoard.slots.count))

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: cardW, height: cardH)

            VStack(spacing: 0) {
                HStack(spacing: 4) {
                    Text(vm.t("missions_bonus_tag"))
                        .font(.system(size: 8.5, weight: .black)).foregroundColor(Color(hex: "FDE68A"))
                        .padding(.horizontal, 5).padding(.vertical, 2)
                        .background(
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color(red: 120/255, green: 53/255, blue: 15/255).opacity(0.75))
                                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.yellow.opacity(0.45), lineWidth: 1))
                        )
                    Spacer(minLength: 2)
                    helpButton { detailPopup = .supplyChest }
                }
                .frame(height: 18)

                Spacer(minLength: 2)

                ZStack {
                    Circle()
                        .fill(RadialGradient(colors: [(chestReady ? Color.yellow : Color.cyan).opacity(0.32), .clear], center: .center, startRadius: 2, endRadius: 24))
                        .frame(width: 46, height: 46)
                    BundledWebpImageView(assetName: "missions_ui_supply_chest")
                        .frame(width: 40, height: 40).shadow(color: .black.opacity(0.85), radius: 5, x: 0, y: 2)
                }
                .frame(height: 44)
                .onTapGesture { vm.playUiTick(); detailPopup = .supplyChest }

                VStack(spacing: 2) {
                    AutoMarqueeBannerText(text: vm.t("missions_supply_chest_title"), fontSize: max(11, min(13, cardH * 0.048)), fontWeight: .black, color: .white, shadowRadius: 2, alignment: .center)
                    AutoMarqueeBannerText(text: vm.t("missions_supply_chest_obj"), fontSize: max(9, min(10.5, cardH * 0.038)), fontWeight: .bold, color: Color(hex: "BAE6FD").opacity(0.9), shadowRadius: 1.5, alignment: .center)
                }
                .padding(.top, 2)

                Spacer(minLength: 2)

                progressRow(pct: chestPct, isClaimed: dailyBoard.bonusChestClaimed, isReady: allDone, label: vm.t("missions_prog_short"), readout: "\(completedCount) / \(dailyBoard.slots.count)")

                rewardRowCapsule(diamonds: dailyBoard.bonusChestDiamonds, stroke: .yellow.opacity(0.32))
                    .padding(.top, 5)

                cardBottomActionButton(
                    isClaimed: dailyBoard.bonusChestClaimed,
                    claimedLabel: vm.t("missions_chest_claimed"),
                    isReady: chestReady,
                    claimLabel: vm.t("missions_chest_open"),
                    fallbackLabel: vm.t("missions_chest_locked", ["cur": "\(completedCount)"]),
                    onClaim: { vm.claimDailyBonusChest() },
                    onFallback: { vm.playUiTick(); detailPopup = .supplyChest }
                )
                .padding(.top, 5)
            }
            .padding(.horizontal, max(11, cardW * 0.082))
            .padding(.vertical, max(11, cardH * 0.056))
            .frame(width: cardW, height: cardH)
        }
        .frame(width: cardW, height: cardH)
    }

    private func dailyBountyCard(slot: DailyMissionSlotState, slotIndex: Int, cardW: CGFloat, cardH: CGFloat) -> some View {
        let tpl = retentionCfg.dailyMissions.templates.first(where: { $0.id == slot.templateId })
        let metric = tpl?.metric ?? ""
        let isCompleted = slot.progress >= slot.target
        let isReady = isCompleted && !slot.claimed
        let pct = min(1.0, Double(slot.progress) / Double(max(1, slot.target)))
        let freeLeft = max(0, retentionCfg.dailyMissions.freeRefreshesPerDay - dailyBoard.freeRefreshCountUsed)
        let adLeft = max(0, retentionCfg.dailyMissions.adRefreshesPerDay - dailyBoard.adRefreshCountUsed)
        let canRefresh = !slot.claimed && !isCompleted && (freeLeft > 0 || adLeft > 0)

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: cardW, height: cardH)

            VStack(spacing: 0) {
                HStack(spacing: 4) {
                    Text(vm.t("missions_bounty_slot_tag", ["slot": "\(slotIndex + 1)"]))
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "A5F3FC")).padding(.horizontal, 5).padding(.vertical, 2)
                        .background(
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color(red: 6/255, green: 30/255, blue: 58/255).opacity(0.85))
                                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
                        )
                    Spacer(minLength: 2)
                    if canRefresh {
                        Button {
                            vm.refreshDailyMission(slotIndex: slot.slotIndex, useRewardedAd: freeLeft == 0)
                        } label: {
                            Text(freeLeft > 0 ? vm.t("missions_refresh_free") : vm.t("missions_refresh_ad", ["left": "\(adLeft)"]))
                                .font(.system(size: 8, weight: .black))
                                .foregroundColor(freeLeft > 0 ? Color(hex: "A5F3FC") : Color(hex: "FDE68A"))
                                .padding(.horizontal, 5).frame(height: 18)
                                .background(
                                    RoundedRectangle(cornerRadius: 4)
                                        .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                                        .overlay(RoundedRectangle(cornerRadius: 4).stroke((freeLeft > 0 ? Color.cyan : Color.yellow).opacity(0.45), lineWidth: 1))
                                )
                        }
                        .buttonStyle(.plain)
                    }
                    helpButton { detailPopup = .daily(slotIndex: slotIndex) }
                }
                .frame(height: 18)

                Spacer(minLength: 2)

                ZStack {
                    Circle()
                        .fill(RadialGradient(colors: [(isReady ? Color.yellow : Color.cyan).opacity(0.28), .clear], center: .center, startRadius: 2, endRadius: 24))
                        .frame(width: 46, height: 46)
                    BundledWebpImageView(assetName: resolveBountyEmblemAsset(metric: metric))
                        .frame(width: 40, height: 40).shadow(color: .black.opacity(0.85), radius: 5, x: 0, y: 2)
                }
                .frame(height: 44)
                .onTapGesture { vm.playUiTick(); detailPopup = .daily(slotIndex: slotIndex) }

                VStack(spacing: 2) {
                    AutoMarqueeBannerText(text: vm.t("mission_title_\(slot.templateId)"), fontSize: max(11, min(13, cardH * 0.048)), fontWeight: .black, color: .white, shadowRadius: 2, alignment: .center)
                    AutoMarqueeBannerText(text: formatConciseBountyObjective(metric: metric, target: slot.target), fontSize: max(9, min(10.5, cardH * 0.038)), fontWeight: .bold, color: Color(hex: "BAE6FD").opacity(0.9), shadowRadius: 1.5, alignment: .center)
                }
                .padding(.top, 2)

                Spacer(minLength: 2)

                progressRow(pct: pct, isClaimed: slot.claimed, isReady: isCompleted, label: vm.t("missions_prog_short"), readout: "\(slot.progress.formatted()) / \(slot.target.formatted())")

                rewardRowCapsule(diamonds: slot.rewardDiamonds, stroke: .cyan.opacity(0.28))
                    .padding(.top, 5)

                cardBottomActionButton(
                    isClaimed: slot.claimed,
                    claimedLabel: vm.t("missions_slot_claimed"),
                    isReady: isReady,
                    claimLabel: vm.t("missions_slot_claim"),
                    fallbackLabel: vm.t("missions_slot_briefing"),
                    onClaim: { vm.claimDailyMission(slotIndex: slot.slotIndex) },
                    onFallback: { vm.playUiTick(); detailPopup = .daily(slotIndex: slotIndex) }
                )
                .padding(.top, 5)
            }
            .padding(.horizontal, max(11, cardW * 0.082))
            .padding(.vertical, max(11, cardH * 0.056))
            .frame(width: cardW, height: cardH)
        }
        .frame(width: cardW, height: cardH)
    }

    private func helpButton(size: CGFloat = 18, action: @escaping () -> Void) -> some View {
        Button {
            vm.playUiTick()
            action()
        } label: {
            Text("?")
                .font(.system(size: size * 0.52, weight: .black))
                .foregroundColor(Color.cyan).frame(width: size, height: size)
                .background(
                    RoundedRectangle(cornerRadius: 4)
                        .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                        .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.4), lineWidth: 1))
                )
        }
        .buttonStyle(.plain)
    }

    private func progressRow(pct: Double, isClaimed: Bool, isReady: Bool, label: String, readout: String) -> some View {
        VStack(spacing: 3) {
            GeometryReader { barGeo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.95))
                        .overlay(Capsule().stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                    Capsule()
                        .fill(
                            LinearGradient(
                                colors: isClaimed
                                    ? [Color(hex: "059669"), Color(hex: "34D399")]
                                    : isReady
                                        ? [Color(hex: "F59E0B"), Color(hex: "FDE047")]
                                        : [Color(hex: "0284C7"), Color(hex: "22D3EE")],
                                startPoint: .leading, endPoint: .trailing
                            )
                        )
                        .frame(width: max(0, barGeo.size.width * CGFloat(pct)))
                }
            }
            .frame(height: 7)

            HStack {
                Text(label).font(.system(size: 8.5, weight: .bold)).foregroundColor(Color.cyan.opacity(0.75))
                Spacer()
                Text(readout).font(.system(size: 9.5, weight: .black, design: .monospaced))
                    .foregroundColor(isReady ? Color(hex: "FDE047") : Color(hex: "E0F2FE"))
            }
        }
    }

    private func rewardRowCapsule(diamonds: Int, stroke: Color) -> some View {
        HStack(spacing: 4) {
            Text("💎").font(.system(size: 11))
            Text("+\(diamonds.formatted())")
                .font(.system(size: 10, weight: .black, design: .monospaced))
                .foregroundColor(Color(hex: "67E8F9"))
        }
        .frame(maxWidth: .infinity).frame(height: 22)
        .background(
            RoundedRectangle(cornerRadius: 6)
                .fill(Color(red: 2/255, green: 8/255, blue: 20/255).opacity(0.9))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(stroke, lineWidth: 1))
        )
    }

    private func cardBottomActionButton(
        isClaimed: Bool, claimedLabel: String, isReady: Bool, claimLabel: String,
        fallbackLabel: String, height: CGFloat = 27,
        onClaim: @escaping () -> Void, onFallback: @escaping () -> Void
    ) -> some View {
        Group {
            if isClaimed {
                Text(claimedLabel)
                    .font(.system(size: height > 22 ? 10 : 8.5, weight: .black))
                    .foregroundColor(Color(hex: "6EE7B7")).frame(maxWidth: .infinity).frame(height: height)
                    .background(
                        RoundedRectangle(cornerRadius: 7)
                            .fill(Color(red: 6/255, green: 46/255, blue: 38/255).opacity(0.7))
                            .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.mint.opacity(0.35), lineWidth: 1))
                    )
            } else if isReady {
                Button(action: onClaim) {
                    ZStack {
                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                        Text(claimLabel)
                            .font(.system(size: height > 22 ? 10 : 8.5, weight: .black))
                            .foregroundColor(Color(hex: "281202"))
                    }
                    .frame(maxWidth: .infinity).frame(height: height)
                }
                .buttonStyle(.plain)
            } else {
                Button(action: onFallback) {
                    Text(fallbackLabel)
                        .font(.system(size: height > 22 ? 9.5 : 8.5, weight: .black))
                        .foregroundColor(Color.cyan.opacity(0.8)).frame(maxWidth: .infinity).frame(height: height)
                        .background(
                            RoundedRectangle(cornerRadius: 7)
                                .fill(Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.85))
                                .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.22), lineWidth: 1))
                        )
                }
                .buttonStyle(.plain)
            }
        }
    }

    // MARK: - 3. Career Honors (Achievements) Deck
    private struct CategoryTabDef {
        let key: String
        let i18nKey: String
        let emblem: String
    }

    private var categoryTabs: [CategoryTabDef] {
        [
            CategoryTabDef(key: "ALL", i18nKey: "missions_cat_ALL", emblem: "emblem_crown_honor"),
            CategoryTabDef(key: "COLLECTION", i18nKey: "missions_cat_COLLECTION", emblem: "emblem_unlock_atlas"),
            CategoryTabDef(key: "PREDATION", i18nKey: "missions_cat_PREDATION", emblem: "emblem_devour"),
            CategoryTabDef(key: "COMBAT", i18nKey: "missions_cat_COMBAT", emblem: "emblem_frenzy"),
            CategoryTabDef(key: "EXPLORATION", i18nKey: "missions_cat_EXPLORATION", emblem: "emblem_depth")
        ]
    }

    private func careerHonorsDeck(innerW: CGFloat, deckH: CGFloat) -> some View {
        let railW = max(118, innerW * 0.215)
        let gridW = innerW - railW - 8
        let allAchievements = retentionCfg.achievements.items
        let filtered = allAchievements.filter { selectedCategory == "ALL" || $0.category == selectedCategory }
        let totalStars = allAchievements.reduce(0) { $0 + $1.tiers.count }
        let earnedStars = allAchievements.reduce(0) { acc, ach in acc + claimedTier(for: ach.id) }

        return HStack(spacing: 8) {
            VStack(spacing: 5) {
                ForEach(categoryTabs, id: \.key) { cat in
                    let isActive = selectedCategory == cat.key
                    let catItems = allAchievements.filter { cat.key == "ALL" || $0.category == cat.key }
                    let catEarned = catItems.reduce(0) { $0 + claimedTier(for: $1.id) }
                    let catTotal = catItems.reduce(0) { $0 + $1.tiers.count }
                    let catReady = catItems.filter { ach in
                        let claimed = claimedTier(for: ach.id)
                        guard claimed < ach.tiers.count else { return false }
                        return GameRules.getAchievementMetricValue(save: vm.save, metric: ach.metric) >= ach.tiers[claimed].target
                    }.count

                    Button {
                        vm.playUiTick()
                        selectedCategory = cat.key
                    } label: {
                        HStack(spacing: 6) {
                            BundledWebpImageView(assetName: cat.emblem).frame(width: 24, height: 24)
                            VStack(alignment: .leading, spacing: 1) {
                                AutoMarqueeBannerText(
                                    text: vm.t(cat.i18nKey), fontSize: 10.5, fontWeight: .black,
                                    color: isActive ? .white : Color(hex: "BAE6FD").opacity(0.85), shadowRadius: 1.5
                                )
                                Text("\(catEarned)/\(catTotal) ★")
                                    .font(.system(size: 8.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color.cyan.opacity(0.75))
                            }
                            Spacer(minLength: 2)
                            if catReady > 0 {
                                Text("\(catReady)")
                                    .font(.system(size: 8, weight: .black, design: .monospaced))
                                    .foregroundColor(.white).padding(.horizontal, 4.5).padding(.vertical, 1)
                                    .background(Capsule().fill(Color.red))
                            }
                        }
                        .padding(.horizontal, 7).frame(maxWidth: .infinity).frame(height: max(30, deckH * 0.145))
                        .background(
                            RoundedRectangle(cornerRadius: 8)
                                .fill(isActive ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.92) : Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.82))
                                .overlay(RoundedRectangle(cornerRadius: 8).stroke(isActive ? Color.cyan : Color.cyan.opacity(0.22), lineWidth: isActive ? 1.5 : 1))
                        )
                    }
                    .buttonStyle(.plain)
                }

                Spacer(minLength: 2)

                VStack(spacing: 2) {
                    Text(vm.t("missions_mastery_stars"))
                        .font(.system(size: 8.5, weight: .bold)).foregroundColor(Color.cyan.opacity(0.75))
                    Text("\(earnedStars) / \(totalStars) ★")
                        .font(.system(size: 11, weight: .black, design: .monospaced)).foregroundColor(Color(hex: "FDE047"))
                }
                .frame(maxWidth: .infinity).padding(.vertical, 5)
                .background(
                    RoundedRectangle(cornerRadius: 8)
                        .fill(Color(red: 2/255, green: 8/255, blue: 20/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.yellow.opacity(0.32), lineWidth: 1))
                )
            }
            .frame(width: railW, height: deckH)

            let colSpacing: CGFloat = 7
            let cardW = (gridW - colSpacing * 2) / 3.0
            let cardH = max(108, (deckH - colSpacing) / 2.0)
            let columns = [
                GridItem(.fixed(cardW), spacing: colSpacing),
                GridItem(.fixed(cardW), spacing: colSpacing),
                GridItem(.fixed(cardW), spacing: colSpacing)
            ]

            ScrollView(.vertical, showsIndicators: true) {
                LazyVGrid(columns: columns, spacing: colSpacing) {
                    ForEach(filtered, id: \.id) { ach in
                        achievementCardView(ach: ach, cardW: cardW, cardH: cardH)
                    }
                }
                .padding(.vertical, 1)
            }
            .frame(width: gridW, height: deckH)
        }
        .frame(width: innerW, height: deckH)
    }

    private func achievementCardView(ach: AchievementConfig, cardW: CGFloat, cardH: CGFloat) -> some View {
        let curClaimed = claimedTier(for: ach.id)
        let totalTiers = ach.tiers.count
        let isAllClaimed = curClaimed >= totalTiers
        let activeTierObj = isAllClaimed ? ach.tiers.last : ach.tiers[curClaimed]
        let targetVal = activeTierObj?.target ?? 1
        let metricVal = GameRules.getAchievementMetricValue(save: vm.save, metric: ach.metric)
        let isReady = !isAllClaimed && metricVal >= targetVal
        let pct = isAllClaimed ? 1.0 : min(1.0, Double(metricVal) / Double(max(1, targetVal)))

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: cardW, height: cardH)

            VStack(spacing: 3) {
                HStack(spacing: 4) {
                    Text(isAllClaimed ? vm.t("missions_ach_maxed") : "T\(curClaimed + 1)/\(totalTiers)")
                        .font(.system(size: 8, weight: .black, design: .monospaced))
                        .foregroundColor(isAllClaimed ? Color(hex: "6EE7B7") : Color(hex: "FDE68A"))
                        .padding(.horizontal, 5).padding(.vertical, 1.5)
                        .background(RoundedRectangle(cornerRadius: 4).fill(Color(red: 6/255, green: 28/255, blue: 54/255).opacity(0.85)).overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.32), lineWidth: 1)))
                    Spacer(minLength: 2)
                    HStack(spacing: 1.5) {
                        ForEach(0..<totalTiers, id: \.self) { starIdx in
                            Text("★").font(.system(size: 8.5, weight: .black)).foregroundColor(starIdx < curClaimed ? Color(hex: "FACC15") : Color.white.opacity(0.22))
                        }
                    }
                    helpButton(size: 16) { detailPopup = .achievement(achievementId: ach.id) }
                }

                HStack(spacing: 6) {
                    BundledWebpImageView(assetName: resolveAchievementEmblemAsset(id: ach.id)).frame(width: 28, height: 28).shadow(color: .black.opacity(0.85), radius: 3, x: 0, y: 1)
                    VStack(alignment: .leading, spacing: 1) {
                        AutoMarqueeBannerText(text: vm.t("ach_title_\(ach.id)"), fontSize: 10.5, fontWeight: .black, color: .white, shadowRadius: 1.5)
                        AutoMarqueeBannerText(text: formatConciseAchievementObjective(metric: ach.metric, target: targetVal), fontSize: 8.5, fontWeight: .bold, color: Color(hex: "BAE6FD").opacity(0.9), shadowRadius: 1)
                    }
                }
                .onTapGesture { vm.playUiTick(); detailPopup = .achievement(achievementId: ach.id) }

                VStack(spacing: 1.5) {
                    GeometryReader { barGeo in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.95))
                            Capsule()
                                .fill(LinearGradient(colors: isAllClaimed ? [Color(hex: "059669"), Color(hex: "34D399")] : isReady ? [Color(hex: "F59E0B"), Color(hex: "FDE047")] : [Color(hex: "0284C7"), Color(hex: "22D3EE")], startPoint: .leading, endPoint: .trailing))
                                .frame(width: max(0, barGeo.size.width * CGFloat(pct)))
                        }
                    }
                    .frame(height: 5)

                    HStack {
                        Text("\(metricVal.formatted()) / \(targetVal.formatted())").font(.system(size: 8, weight: .black, design: .monospaced)).foregroundColor(isReady ? Color(hex: "FDE047") : Color(hex: "E0F2FE"))
                        Spacer()
                        if let tier = activeTierObj {
                            miniRewardPair(diamonds: tier.rewardDiamonds, iconSize: 10, fontSize: 8.5)
                        }
                    }
                }

                cardBottomActionButton(
                    isClaimed: isAllClaimed, claimedLabel: vm.t("missions_ach_maxed"),
                    isReady: isReady, claimLabel: vm.t("missions_ach_claim_tier", ["tier": "\(curClaimed + 1)"]),
                    fallbackLabel: vm.t("missions_info_link"), height: 20,
                    onClaim: { vm.claimAchievement(achievementId: ach.id) },
                    onFallback: { vm.playUiTick(); detailPopup = .achievement(achievementId: ach.id) }
                )
            }
            .padding(.horizontal, max(9, cardW * 0.068)).padding(.vertical, max(8, cardH * 0.072)).frame(width: cardW, height: cardH)
        }
        .frame(width: cardW, height: cardH)
    }

    private func miniRewardPair(diamonds: Int, iconSize: CGFloat = 11, fontSize: CGFloat = 8.5) -> some View {
        HStack(spacing: 2) {
            Text("💎").font(.system(size: iconSize * 0.9))
            Text("+\(diamonds.formatted())").font(.system(size: fontSize, weight: .black, design: .monospaced)).foregroundColor(Color(hex: "67E8F9"))
        }
    }

    // MARK: - 4. Secondary Detail Popup Overlay
    private func detailPopupOverlay(selection: RetentionDetailSelection, modalW: CGFloat, modalH: CGFloat) -> some View {
        let popW = min(460, modalW * 0.68)
        let popH = min(305, modalH * 0.80)

        return ZStack {
            Color.black.opacity(0.68).frame(width: modalW, height: modalH).onTapGesture { vm.playUiTick(); detailPopup = nil }
            ZStack {
                BundledWebpImageView(assetName: "missions_ui_detail_popup_frame", contentMode: .fill).frame(width: popW, height: popH).shadow(color: .black.opacity(0.95), radius: 18, x: 0, y: 8)
                VStack(spacing: 6) {
                    switch selection {
                    case .supplyChest: supplyChestDetailBody()
                    case .daily(let idx): dailyBountyDetailBody(slotIndex: idx)
                    case .achievement(let aid): achievementDetailBody(achievementId: aid)
                    }
                }
                .padding(.horizontal, popW * 0.11).padding(.top, popH * 0.13).padding(.bottom, popH * 0.12).frame(width: popW, height: popH)
            }
            .frame(width: popW, height: popH)
        }
    }

    private func popupHeaderRow(assetName: String, title: String, subtitle: String, subColor: Color = Color.cyan.opacity(0.85)) -> some View {
        HStack(spacing: 8) {
            BundledWebpImageView(assetName: assetName).frame(width: 34, height: 34)
            VStack(alignment: .leading, spacing: 1) {
                AutoMarqueeBannerText(text: title, fontSize: 12, fontWeight: .black, color: .white)
                Text(subtitle).font(.system(size: 9, weight: .bold)).foregroundColor(subColor).lineLimit(1)
            }
            Spacer()
            Button { vm.playUiTick(); detailPopup = nil } label: {
                Text("✕").font(.system(size: 11, weight: .black)).foregroundColor(.white).frame(width: 22, height: 22).background(Circle().fill(Color.white.opacity(0.15)))
            }
            .buttonStyle(.plain)
        }
    }

    private func popupFooterButton(isReady: Bool, claimLabel: String, onClaim: @escaping () -> Void) -> some View {
        Group {
            if isReady {
                Button(action: onClaim) {
                    ZStack {
                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                        Text(claimLabel).font(.system(size: 10, weight: .black)).foregroundColor(Color(hex: "281202"))
                    }
                    .frame(maxWidth: .infinity).frame(height: 26)
                }
                .buttonStyle(.plain)
            } else {
                Button { vm.playUiTick(); detailPopup = nil } label: {
                    Text(vm.t("missions_detail_close")).font(.system(size: 10, weight: .black)).foregroundColor(.white).frame(maxWidth: .infinity).frame(height: 26).background(RoundedRectangle(cornerRadius: 6).fill(Color.cyan.opacity(0.28)))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func supplyChestDetailBody() -> some View {
        let completedCount = dailyBoard.slots.filter { $0.progress >= $0.target }.count
        let allDone = completedCount >= dailyBoard.slots.count && !dailyBoard.slots.isEmpty
        let chestReady = allDone && !dailyBoard.bonusChestClaimed

        return VStack(spacing: 6) {
            popupHeaderRow(assetName: "missions_ui_supply_chest", title: vm.t("missions_detail_chest_title"), subtitle: vm.t("missions_gen_scale_hint"))
            ScrollView(.vertical, showsIndicators: true) {
                VStack(spacing: 4) {
                    ForEach(retentionCfg.dailyMissions.generationRewards, id: \.generation) { row in
                            let isCur = row.generation == dailyBoard.generationIndex
                        HStack {
                            Text("G\(row.generation)").font(.system(size: 9.5, weight: .black, design: .monospaced)).foregroundColor(isCur ? Color(hex: "FDE047") : Color.cyan)
                            Spacer()
                            miniRewardPair(diamonds: row.bonusChestDiamonds, iconSize: 11, fontSize: 9.5)
                        }
                        .padding(.horizontal, 8).padding(.vertical, 4)
                        .background(RoundedRectangle(cornerRadius: 6).fill(isCur ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.85) : Color.black.opacity(0.45)).overlay(RoundedRectangle(cornerRadius: 6).stroke(isCur ? Color.yellow.opacity(0.6) : Color.cyan.opacity(0.2), lineWidth: 1)))
                    }
                }
            }
            popupFooterButton(isReady: chestReady, claimLabel: vm.t("missions_detail_open_chest_now")) {
                vm.claimDailyBonusChest(); detailPopup = nil
            }
        }
    }

    private func dailyBountyDetailBody(slotIndex: Int) -> some View {
        guard dailyBoard.slots.indices.contains(slotIndex) else { return AnyView(EmptyView()) }
        let slot = dailyBoard.slots[slotIndex]
        let tpl = retentionCfg.dailyMissions.templates.first(where: { $0.id == slot.templateId })
        let metric = tpl?.metric ?? ""
        let isReady = slot.progress >= slot.target && !slot.claimed

        return AnyView(
            VStack(spacing: 6) {
                popupHeaderRow(assetName: resolveBountyEmblemAsset(metric: metric), title: vm.t("mission_title_\(slot.templateId)"), subtitle: vm.t("missions_bounty_detail_sub", ["slot": "\(slotIndex + 1)"]))
                VStack(alignment: .leading, spacing: 5) {
                    Text(vm.t("mission_desc_\(slot.templateId)", ["target": slot.target.formatted()])).font(.system(size: 10, weight: .bold)).foregroundColor(Color(hex: "E0F2FE")).fixedSize(horizontal: false, vertical: true)
                    HStack {
                        Text(vm.t("missions_detail_bounty_prog")).font(.system(size: 9, weight: .bold)).foregroundColor(Color.cyan.opacity(0.8))
                        Spacer()
                        Text("\(slot.progress.formatted()) / \(slot.target.formatted())").font(.system(size: 10, weight: .black, design: .monospaced)).foregroundColor(Color(hex: "FDE047"))
                    }
                    HStack {
                        Text(vm.t("missions_detail_bounty_reward")).font(.system(size: 9, weight: .bold)).foregroundColor(Color.cyan.opacity(0.8))
                        Spacer()
                        miniRewardPair(diamonds: slot.rewardDiamonds, iconSize: 11, fontSize: 10)
                    }
                }
                .padding(8).frame(maxWidth: .infinity, alignment: .leading)
                .background(RoundedRectangle(cornerRadius: 8).fill(Color.black.opacity(0.5)).overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.25), lineWidth: 1)))
                Spacer(minLength: 2)
                popupFooterButton(isReady: isReady, claimLabel: vm.t("missions_detail_claim_bounty")) {
                    vm.claimDailyMission(slotIndex: slot.slotIndex); detailPopup = nil
                }
            }
        )
    }

    private func achievementDetailBody(achievementId: String) -> some View {
        guard let ach = retentionCfg.achievements.items.first(where: { $0.id == achievementId }) else { return AnyView(EmptyView()) }
        let curClaimed = claimedTier(for: ach.id)
        let metricVal = GameRules.getAchievementMetricValue(save: vm.save, metric: ach.metric)
        let nextReady = curClaimed < ach.tiers.count && metricVal >= ach.tiers[curClaimed].target

        return AnyView(
            VStack(spacing: 6) {
                popupHeaderRow(assetName: resolveAchievementEmblemAsset(id: ach.id), title: vm.t("ach_title_\(ach.id)"), subtitle: "\(vm.t("missions_detail_career_record")) \(metricVal.formatted())", subColor: Color(hex: "FDE047"))
                ScrollView(.vertical, showsIndicators: true) {
                    VStack(spacing: 4) {
                        ForEach(Array(ach.tiers.enumerated()), id: \.offset) { idx, tier in
                            let isClaimed = idx < curClaimed
                            let isCurrent = idx == curClaimed
                            let canClaimThis = isCurrent && metricVal >= tier.target

                            HStack(spacing: 6) {
                                Text("★\(tier.tier)").font(.system(size: 9.5, weight: .black, design: .monospaced)).foregroundColor(isClaimed ? Color(hex: "6EE7B7") : isCurrent ? Color(hex: "FDE047") : Color.cyan.opacity(0.7)).frame(width: 26, alignment: .leading)
                                Text(formatConciseAchievementObjective(metric: ach.metric, target: tier.target)).font(.system(size: 9, weight: .bold)).foregroundColor(.white).lineLimit(1)
                                Spacer()
                                HStack(spacing: 6) {
                                    miniRewardPair(diamonds: tier.rewardDiamonds, iconSize: 11, fontSize: 9)
                                    if isClaimed {
                                        Text("✓").font(.system(size: 9, weight: .black)).foregroundColor(Color(hex: "6EE7B7"))
                                    } else if canClaimThis {
                                        Text(vm.t("missions_ach_ready_short")).font(.system(size: 8, weight: .black)).foregroundColor(Color(hex: "281202")).padding(.horizontal, 4).padding(.vertical, 1).background(Capsule().fill(Color(hex: "FACC15")))
                                    }
                                }
                            }
                            .padding(.horizontal, 8).padding(.vertical, 4)
                            .background(RoundedRectangle(cornerRadius: 6).fill(isCurrent ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.85) : Color.black.opacity(0.45)).overlay(RoundedRectangle(cornerRadius: 6).stroke(isCurrent ? Color.cyan.opacity(0.6) : Color.cyan.opacity(0.18), lineWidth: 1)))
                        }
                    }
                }
                popupFooterButton(isReady: nextReady, claimLabel: vm.t("missions_detail_claim_ach_tier", ["tier": "\(curClaimed + 1)"])) {
                    vm.claimAchievement(achievementId: ach.id)
                }
            }
        )
    }

    // MARK: - 5. Emblem & Concise Objective Helpers (1:1 Parity with Web MissionsAndAchievementsModal.tsx via i18n)
    private func resolveBountyEmblemAsset(metric: String) -> String {
        switch metric {
        case "DEVOUR_COUNT", "EAT_PREY": return "emblem_devour"
        case "GOLDEN_EATEN_COUNT", "EAT_GOLDEN": return "emblem_golden"
        case "BEHEMOTH_EATEN_COUNT", "EAT_BEHEMOTH": return "emblem_behemoth"
        case "ARMOR_CRUSH_COUNT", "CRUSH_ARMOR": return "emblem_armor_crush"
        case "RUN_DEPTH_M", "REACH_DEPTH": return "emblem_depth"
        case "RUN_LEVEL", "SURVIVE_SEC": return "emblem_upgrade"
        case "RUN_MAX_COMBO", "COLLECT_COINS": return "emblem_combo"
        case "BOUNTY_COMPLETED", "COMPLETE_BOUNTY": return "emblem_bounty"
        case "FRENZY_TRIGGERED_COUNT", "TRIGGER_FRENZY": return "emblem_frenzy"
        case "TERRACE_SHATTER_COUNT", "SHATTER_TERRACE": return "emblem_terrace_shatter"
        default: return "emblem_bounty"
        }
    }

    private func resolveAchievementEmblemAsset(id: String) -> String {
        switch id.lowercased() {
        case "ach_unlock_sharks": return "emblem_unlock_atlas"
        case "ach_crown_collector", "ach_mastery_crowns", "ach_unlock_crowns": return "emblem_crown_honor"
        case "ach_upgrade_levels", "ach_total_upgrades": return "emblem_upgrade"
        case "ach_total_devour", "ach_total_prey": return "emblem_devour"
        case "ach_golden_hunter", "ach_golden_prey": return "emblem_golden"
        case "ach_behemoth_slayer", "ach_behemoth_kills": return "emblem_behemoth"
        case "ach_armor_crusher", "ach_armor_breaker", "ach_armor_crushed": return "emblem_armor_crush"
        case "ach_frenzy_master", "ach_frenzy_triggers": return "emblem_frenzy"
        case "ach_total_bounties", "ach_bounty_hunter", "ach_bounties_done": return "emblem_bounty"
        case "ach_abyss_diver", "ach_abyss_explorer", "ach_max_depth": return "emblem_depth"
        case "ach_terrace_breaker", "ach_terrace_broken": return "emblem_terrace_shatter"
        case "ach_combo_king", "ach_combo_streak", "ach_survive_time": return "emblem_combo"
        default: return "emblem_crown_honor"
        }
    }

    private func formatConciseBountyObjective(metric: String, target: Int) -> String {
        let key = "missions_obj_\(metric)"
        let val = vm.t(key, ["n": target.formatted()])
        return val == key ? vm.t("missions_obj_DEFAULT", ["n": target.formatted()]) : val
    }

    private func formatConciseAchievementObjective(metric: String, target: Int) -> String {
        let key = "ach_obj_\(metric)"
        let val = vm.t(key, ["n": target.formatted()])
        return val == key ? vm.t("ach_obj_DEFAULT", ["n": target.formatted()]) : val
    }
}

// MARK: - Diamond & Gene Shop Widescreen Sci-Fi Console (1:1 Parity with Web DiamondAndGeneShopModal.tsx & MissionsAndAchievementsModal.tsx)
public struct DiamondAndGeneShopSheetView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject private var iapManager = StoreKitIAPManager.shared
    @State private var activeTab: String = "GENE_BUNDLES"
    @State private var toastMsg: String? = nil
    @State private var isRestoring: Bool = false

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
        self._activeTab = State(initialValue: vm.shopInitialTab)
    }

    private var geneBundles: [DiamondGeneBundleConfig] {
        GameRules.getDiamondGeneBundles()
    }

    private var rechargeTiers: [DiamondRechargeTierConfig] {
        GameRules.getDiamondRechargeTiers()
    }

    public var body: some View {
        GeometryReader { geo in
            let availW = max(320, geo.size.width - 16)
            let availH = max(230, geo.size.height - 12)
            let targetH = min(availH, min(460, availW * 9.0 / 16.0))
            let targetW = min(availW, targetH * 16.0 / 9.0)

            ZStack {
                Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.85).ignoresSafeArea()
                    .onTapGesture {
                        vm.playUiTick()
                        vm.showDiamondShop = false
                    }

                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.92), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    // Top Trapezoidal Crest Header
                    AutoMarqueeBannerText(
                        text: vm.t("shop_modal_title"),
                        fontSize: max(11, min(15, targetH * 0.036)),
                        fontWeight: .black,
                        color: Color(hex: "E6F9FF"),
                        shadowRadius: 3,
                        alignment: .center
                    )
                    .frame(width: targetW * 0.30, height: targetH * 0.088)
                    .position(x: targetW * 0.50, y: targetH * 0.061)
                    .allowsHitTesting(false)

                    // Top-Right Close Button inside frame
                    Button {
                        vm.playUiTick()
                        vm.showDiamondShop = false
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text("\(vm.t("evo_close")) ✕")
                                .font(.system(size: max(9, targetH * 0.024), weight: .black))
                                .foregroundColor(Color(hex: "241201"))
                        }
                        .frame(width: max(56, targetW * 0.085), height: max(22, targetH * 0.062))
                    }
                    .buttonStyle(.plain)
                    .position(x: targetW * 0.892, y: targetH * 0.095)

                    // Safe Interior Viewport
                    let innerW = targetW * 0.884
                    let innerH = targetH * 0.788
                    VStack(spacing: max(5, targetH * 0.015)) {
                        shopCommandHeaderBar(innerW: innerW, targetH: targetH)
                        if activeTab == "GENE_BUNDLES" {
                            geneBundlesDeck(innerW: innerW, deckH: innerH - max(32, targetH * 0.09))
                        } else {
                            diamondRechargeDeck(innerW: innerW, deckH: innerH - max(32, targetH * 0.09))
                        }
                    }
                    .frame(width: innerW, height: innerH)
                    .position(x: targetW * 0.50, y: targetH * 0.532)

                    if let msg = toastMsg, innerW < 580 {
                        Text(msg)
                            .font(.system(size: max(9, targetH * 0.025), weight: .black))
                            .foregroundColor(Color(hex: "FDE047"))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .background(
                                Capsule()
                                    .fill(Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.94))
                                    .overlay(Capsule().stroke(Color(hex: "FDE047").opacity(0.6), lineWidth: 1))
                            )
                            .position(x: targetW * 0.50, y: targetH * 0.125)
                            .allowsHitTesting(false)
                    }
                }
                .frame(width: targetW, height: targetH)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .onAppear {
            activeTab = vm.shopInitialTab
            Task {
                await iapManager.loadProductsIfNeeded()
            }
        }
    }

    private func shopCommandHeaderBar(innerW: CGFloat, targetH: CGFloat) -> some View {
        let barH = max(28, targetH * 0.076)
        return HStack(spacing: 5) {
            if innerW >= 580 {
                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                    Text("💎 \(vm.t("shop_badge_supply_depot"))")
                        .font(.system(size: max(9, barH * 0.32), weight: .black))
                        .foregroundColor(Color(hex: "221202"))
                }
                .frame(width: 96, height: barH * 0.80)

                Text(toastMsg ?? vm.t("shop_modal_subtitle"))
                    .font(.system(size: max(8.5, barH * 0.30), weight: .bold))
                    .foregroundColor(toastMsg != nil ? Color(hex: "FDE047") : Color(hex: "7EE8FA"))
                    .lineLimit(1)
            }

            HStack(spacing: 5) {
                shopTabButton(
                    tabKey: "GENE_BUNDLES",
                    emblemName: "emblem_upgrade",
                    title: vm.t("shop_tab_gene_bundles"),
                    count: geneBundles.count,
                    barH: barH
                )
                shopTabButton(
                    tabKey: "DIAMOND_RECHARGE",
                    emblemName: "emblem_golden",
                    title: vm.t("shop_tab_diamond_recharge"),
                    count: rechargeTiers.count,
                    barH: barH
                )
            }

            Spacer(minLength: 4)

            HStack(spacing: 6) {
                if activeTab == "DIAMOND_RECHARGE" {
                    Button {
                        guard !isRestoring else { return }
                        isRestoring = true
                        Task {
                            let res = await vm.restoreStoreKitDiamondPurchases()
                            toastMsg = vm.t(res.toastKey, res.toastParams)
                            isRestoring = false
                        }
                    } label: {
                        Text(vm.t("shop_btn_restore_purchases"))
                            .font(.system(size: max(8.5, barH * 0.30), weight: .black))
                            .foregroundColor(Color(hex: "BAE6FD"))
                            .padding(.horizontal, 7).frame(height: barH * 0.80)
                            .background(
                                RoundedRectangle(cornerRadius: 6)
                                    .fill(Color(red: 7/255, green: 24/255, blue: 44/255).opacity(0.92))
                                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.cyan.opacity(0.45), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                    .disabled(isRestoring)
                }

                HStack(spacing: 3) {
                    Text("💎").font(.system(size: barH * 0.38))
                    Text(vm.save.bankedDiamonds.formatted())
                        .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "67E8F9")).lineLimit(1)
                }
                .padding(.horizontal, 7).frame(height: barH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
                )

                HStack(spacing: 3) {
                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: barH * 0.48)
                    Text(vm.save.bankedGenes.formatted())
                        .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "64F5DC")).lineLimit(1)
                }
                .padding(.horizontal, 7).frame(height: barH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.mint.opacity(0.35), lineWidth: 1))
                )
            }
        }
        .padding(.horizontal, 8).frame(width: innerW, height: barH)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color(red: 6/255, green: 19/255, blue: 34/255).opacity(0.90))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.cyan.opacity(0.25), lineWidth: 1))
        )
    }

    private func shopTabButton(tabKey: String, emblemName: String, title: String, count: Int, barH: CGFloat) -> some View {
        let isSelected = activeTab == tabKey
        return Button {
            vm.playUiTick()
            activeTab = tabKey
        } label: {
            HStack(spacing: 4) {
                BundledWebpImageView(assetName: emblemName)
                    .frame(width: barH * 0.46, height: barH * 0.46)
                Text(title)
                    .font(.system(size: max(9.5, barH * 0.34), weight: .black))
                    .foregroundColor(isSelected ? Color(hex: "201202") : Color(hex: "B5D0E0")).lineLimit(1)
                Text("\(count)")
                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                    .foregroundColor(Color(hex: "67E8F9"))
                    .padding(.horizontal, 4.5).padding(.vertical, 1)
                    .background(Capsule().fill(Color(hex: "092038")))
            }
            .padding(.horizontal, 10).frame(height: barH * 0.82)
            .background(
                ZStack {
                    if isSelected {
                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                    } else {
                        BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                    }
                }
            )
        }
        .buttonStyle(.plain)
    }

    private func geneBundlesDeck(innerW: CGFloat, deckH: CGFloat) -> some View {
        let cols = [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)]
        let cardH = max(118, (deckH - 8) / 2.0)
        return ScrollView(.vertical, showsIndicators: true) {
            LazyVGrid(columns: cols, spacing: 6) {
                ForEach(Array(geneBundles.enumerated()), id: \.element.id) { idx, bundle in
                    let canAfford = vm.save.bankedDiamonds >= bundle.diamondCost
                    let totalGenes = bundle.genes
                    let emblemName = resolveGeneBundleEmblem(idx: idx)
                    let gaugePct = Double(idx + 1) / Double(max(1, geneBundles.count))

                    ZStack {
                        BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)

                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .top, spacing: 6) {
                                BundledWebpImageView(assetName: emblemName)
                                    .frame(width: 30, height: 30)
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack {
                                        AutoMarqueeBannerText(
                                            text: vm.t(bundle.nameKey),
                                            fontSize: 10.5,
                                            fontWeight: .black,
                                            color: Color(hex: "EAF8FF"),
                                            shadowRadius: 1.5,
                                            alignment: .leading
                                        )
                                        Spacer(minLength: 2)
                                        if let badgeKey = bundle.badgeKey, !badgeKey.isEmpty {
                                            Text(vm.t(badgeKey))
                                                .font(.system(size: 7.5, weight: .black))
                                                .foregroundColor(Color(hex: "241201"))
                                                .padding(.horizontal, 5).padding(.vertical, 1.5)
                                                .background(
                                                    BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                                )
                                        }
                                    }
                                    Text(vm.t(bundle.descKey))
                                        .font(.system(size: 8.5, weight: .bold))
                                        .foregroundColor(Color(hex: "A7D4ED"))
                                        .lineLimit(1)
                                }
                            }

                            VStack(spacing: 2) {
                                HStack {
                                    Text("+\(bundle.genes.formatted()) \(vm.t("shop_balance_genes"))")
                                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "64F5DC"))
                                    Spacer()
                                    Text(bundle.bonusPct > 0 ? vm.t("shop_bonus_tag_pct", ["pct": "\(bundle.bonusPct)"]) : "100%")
                                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                        .foregroundColor(bundle.bonusPct > 0 ? Color(hex: "FBD371") : Color(hex: "5EEAD4"))
                                }
                                GeometryReader { barGeo in
                                    ZStack(alignment: .leading) {
                                        RoundedRectangle(cornerRadius: 2).fill(Color(hex: "050D16"))
                                        RoundedRectangle(cornerRadius: 2)
                                            .fill(
                                                LinearGradient(
                                                    colors: canAfford
                                                        ? [Color(hex: "F59E0B"), Color(hex: "FDE047"), Color(hex: "2DD4BF")]
                                                        : [Color(hex: "0284C7"), Color(hex: "38BDF8")],
                                                    startPoint: .leading,
                                                    endPoint: .trailing
                                                )
                                            )
                                            .frame(width: barGeo.size.width * gaugePct)
                                    }
                                }
                                .frame(height: 5)
                            }

                            HStack {
                                HStack(spacing: 3) {
                                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                                    Text("+\(totalGenes.formatted())")
                                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "64F5DC"))
                                }
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(RoundedRectangle(cornerRadius: 3).fill(Color(hex: "06111D").opacity(0.9)))

                                Spacer()

                                Button {
                                    let res = vm.buyGeneBundleWithDiamonds(bundleId: bundle.id)
                                    if res.reason == "INSUFFICIENT_DIAMONDS" {
                                        activeTab = "DIAMOND_RECHARGE"
                                        toastMsg = vm.t("shop_toast_insufficient_diamonds")
                                    } else if res.purchased {
                                        toastMsg = vm.t("shop_toast_purchased_genes", [
                                            "cost": "\(res.diamondCost)",
                                            "genes": "\(res.genesGranted)"
                                        ])
                                    }
                                } label: {
                                    HStack(spacing: 3) {
                                        Text("💎").font(.system(size: 9.5))
                                        Text(vm.t("shop_btn_buy_with_diamonds", ["cost": bundle.diamondCost.formatted()]))
                                            .font(.system(size: 9.5, weight: .black))
                                            .foregroundColor(canAfford ? Color(hex: "241201") : Color(hex: "B5D4E8"))
                                    }
                                    .padding(.horizontal, 9).padding(.vertical, 4)
                                    .background(
                                        BundledWebpImageView(
                                            assetName: canAfford ? "missions_ui_claim_button_plate" : "missions_ui_bounty_card_plate",
                                            contentMode: .fill
                                        )
                                    )
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(.horizontal, 12).padding(.vertical, 9)
                    }
                    .frame(height: cardH)
                }
            }
        }
        .frame(width: innerW, height: deckH)
    }

    private func diamondRechargeDeck(innerW: CGFloat, deckH: CGFloat) -> some View {
        let cols = [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)]
        let cardH = max(118, (deckH - 8) / 2.0)
        let rechargePrefixText = vm.t("shop_btn_recharge_now", ["price": ""])
            .trimmingCharacters(in: .whitespacesAndNewlines)
        let allPriceStrings = rechargeTiers.map {
            iapManager.displayPrice(for: $0, fallbackPrice: vm.t($0.priceKey))
        }
        return ScrollView(.vertical, showsIndicators: true) {
            LazyVGrid(columns: cols, spacing: 6) {
                ForEach(Array(rechargeTiers.enumerated()), id: \.element.id) { idx, tier in
                    let firstDouble = GameRules.isFirstRechargeAvailable(tierId: tier.id, save: vm.save)
                    let bonusAmount = firstDouble ? tier.diamonds * max(1, tier.firstRechargeMultiplier - 1) : tier.bonusDiamonds
                    let totalGranted = tier.diamonds + bonusAmount
                    let emblemName = resolveDiamondTierEmblem(idx: idx)
                    let gaugePct = Double(idx + 1) / Double(max(1, rechargeTiers.count))
                    let livePriceStr = iapManager.displayPrice(for: tier, fallbackPrice: vm.t(tier.priceKey))
                    let isPurchasingThis = (iapManager.isPurchasingTierId == tier.id)

                    ZStack {
                        BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)

                        VStack(alignment: .leading, spacing: 4) {
                            HStack(alignment: .top, spacing: 6) {
                                BundledWebpImageView(assetName: emblemName)
                                    .frame(width: 30, height: 30)
                                VStack(alignment: .leading, spacing: 2) {
                                    HStack {
                                        AutoMarqueeBannerText(
                                            text: vm.t(tier.nameKey),
                                            fontSize: 10.5,
                                            fontWeight: .black,
                                            color: Color(hex: "EAF8FF"),
                                            shadowRadius: 1.5,
                                            alignment: .leading
                                        )
                                        Spacer(minLength: 2)
                                        if firstDouble {
                                            Text(vm.t("shop_badge_first_2x"))
                                                .font(.system(size: 7.5, weight: .black))
                                                .foregroundColor(Color(hex: "241201"))
                                                .padding(.horizontal, 5).padding(.vertical, 1.5)
                                                .background(
                                                    BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                                )
                                        } else if let badgeKey = tier.badgeKey, !badgeKey.isEmpty {
                                            Text(vm.t(badgeKey))
                                                .font(.system(size: 7.5, weight: .black))
                                                .foregroundColor(Color(hex: "67E8F9"))
                                                .padding(.horizontal, 5).padding(.vertical, 1.5)
                                                .background(RoundedRectangle(cornerRadius: 3).fill(Color(hex: "071524")))
                                        }
                                    }
                                    Text(
                                        firstDouble
                                            ? vm.t("shop_bonus_diamonds_tag", ["bonus": bonusAmount.formatted()])
                                            : tier.bonusDiamonds > 0
                                            ? vm.t("shop_normal_bonus_diamonds_tag", ["bonus": tier.bonusDiamonds.formatted()])
                                            : "\(tier.diamonds.formatted()) 💎"
                                    )
                                    .font(.system(size: 8.5, weight: .bold))
                                    .foregroundColor(Color(hex: "A7D4ED"))
                                    .lineLimit(1)
                                }
                            }

                            VStack(spacing: 2) {
                                HStack {
                                    Text("💎 \(tier.diamonds.formatted())\(bonusAmount > 0 ? " + \(bonusAmount.formatted())" : "")")
                                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "67E8F9"))
                                    Spacer()
                                    Text("= \(totalGranted.formatted()) 💎")
                                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                        .foregroundColor(firstDouble ? Color(hex: "FBD371") : Color(hex: "5EEAD4"))
                                }
                                GeometryReader { barGeo in
                                    ZStack(alignment: .leading) {
                                        RoundedRectangle(cornerRadius: 2).fill(Color(hex: "050D16"))
                                        RoundedRectangle(cornerRadius: 2)
                                            .fill(
                                                LinearGradient(
                                                    colors: firstDouble
                                                        ? [Color(hex: "F59E0B"), Color(hex: "FDE047"), Color(hex: "FEF08A")]
                                                        : [Color(hex: "0284C7"), Color(hex: "38BDF8")],
                                                    startPoint: .leading,
                                                    endPoint: .trailing
                                                )
                                            )
                                            .frame(width: barGeo.size.width * gaugePct)
                                    }
                                }
                                .frame(height: 5)
                            }

                            HStack(spacing: 4) {
                                HStack(spacing: 3) {
                                    Text("💎").font(.system(size: 9.5))
                                    Text("+\(totalGranted.formatted())")
                                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "67E8F9"))
                                        .lineLimit(1)
                                        .minimumScaleFactor(0.85)
                                }
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(RoundedRectangle(cornerRadius: 3).fill(Color(hex: "06111D").opacity(0.9)))

                                Spacer(minLength: 4)

                                Button {
                                    guard iapManager.isPurchasingTierId == nil else { return }
                                    Task {
                                        let res = await vm.purchaseDiamondsViaStoreKit(tier: tier)
                                        toastMsg = vm.t(res.toastKey, res.toastParams)
                                    }
                                } label: {
                                    ZStack {
                                        // Invisible template sized to the longest price across all 6 tiers
                                        HStack(spacing: 5) {
                                            Text(rechargePrefixText)
                                                .font(.system(size: 9.5, weight: .black))
                                                .lineLimit(1)
                                                .fixedSize(horizontal: true, vertical: false)
                                            ZStack {
                                                ForEach(allPriceStrings, id: \.self) { samplePrice in
                                                    Text(samplePrice)
                                                        .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                                        .lineLimit(1)
                                                        .fixedSize(horizontal: true, vertical: false)
                                                }
                                            }
                                        }
                                        .opacity(0)
                                        .accessibilityHidden(true)

                                        if isPurchasingThis {
                                            Text(vm.t("shop_btn_purchasing"))
                                                .font(.system(size: 9.5, weight: .black))
                                                .foregroundColor(Color(hex: "241201"))
                                                .lineLimit(1)
                                                .fixedSize(horizontal: true, vertical: false)
                                                .frame(maxWidth: .infinity, alignment: .center)
                                        } else {
                                            HStack(spacing: 5) {
                                                Text(rechargePrefixText)
                                                    .font(.system(size: 9.5, weight: .black))
                                                    .foregroundColor(Color(hex: "241201"))
                                                    .lineLimit(1)
                                                    .fixedSize(horizontal: true, vertical: false)

                                                Text(livePriceStr)
                                                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                                    .foregroundColor(Color(hex: "241201"))
                                                    .lineLimit(1)
                                                    .fixedSize(horizontal: true, vertical: false)
                                                    .frame(maxWidth: .infinity, alignment: .center)
                                            }
                                        }
                                    }
                                    .padding(.horizontal, 10)
                                    .frame(height: 24)
                                    .background(
                                        BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                    )
                                }
                                .buttonStyle(.plain)
                                .layoutPriority(1)
                                .disabled(iapManager.isPurchasingTierId != nil)
                            }
                        }
                        .padding(.horizontal, 12).padding(.vertical, 9)
                    }
                    .frame(height: cardH)
                }
            }
        }
        .frame(width: innerW, height: deckH)
    }

    private func resolveGeneBundleEmblem(idx: Int) -> String {
        let list = ["emblem_upgrade", "emblem_devour", "emblem_bounty", "emblem_crown_honor", "emblem_behemoth"]
        return list[idx % list.count]
    }

    private func resolveDiamondTierEmblem(idx: Int) -> String {
        let list = ["emblem_golden", "emblem_frenzy", "emblem_bounty", "emblem_crown_honor", "emblem_behemoth", "missions_ui_supply_chest"]
        return list[idx % list.count]
    }
}
