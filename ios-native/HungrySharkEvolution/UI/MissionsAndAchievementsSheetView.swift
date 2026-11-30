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
                Image(uiImage: uiImg)
                    .resizable()
                    .interpolation(.high)
            } else {
                Image(uiImage: uiImg)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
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

    @State private var activeTab: String = "DAILY" // "DAILY" or "ACHIEVEMENTS"
    @State private var selectedCategory: String = "ALL"
    @State private var detailPopup: RetentionDetailSelection? = nil

    public init(vm: GameViewModel) {
        self._vm = ObservedObject(wrappedValue: vm)
    }

    private var isZh: Bool { vm.lang == "zh" }
    private var retentionCfg: RetentionConfigTable { DomainConfigs.retentionMissionsAchievements }
    private var badgeSummary: (dailyReady: Int, achievementsReady: Int, totalReady: Int) {
        GameRules.getUnclaimedRetentionBadgeCount(save: vm.save)
    }
    private var dailyBoard: DailyMissionSaveState {
        if let dm = vm.save.dailyMissions {
            return dm
        }
        let synced = GameRules.ensureRetentionStateInitialized(save: vm.save)
        return synced.dailyMissions ?? DailyMissionSaveState(
            dateKey: "2026-01-01",
            generationIndex: 1,
            slots: [],
            bonusChestCoins: 180,
            bonusChestGenes: 12,
            bonusChestClaimed: false,
            freeRefreshCountUsed: 0,
            adRefreshCountUsed: 0,
            currentRunDepthM: 0,
            currentRunLevel: 1,
            currentRunMaxCombo: 0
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
                // Backdrop Dimmer
                Color(red: 2/255, green: 6/255, blue: 18/255)
                    .opacity(0.84)
                    .ignoresSafeArea()
                    .onTapGesture {
                        if detailPopup != nil {
                            vm.playUiTick()
                            detailPopup = nil
                        } else {
                            vm.playUiTick()
                            vm.showMissionsSheet = false
                        }
                    }

                // 16:9 Widescreen Sci-Fi Console Frame
                ZStack {
                    BundledWebpImageView(assetName: "missions_ui_modal_frame", contentMode: .fill)
                        .frame(width: targetW, height: targetH)
                        .shadow(color: .black.opacity(0.9), radius: 24, x: 0, y: 12)
                        .allowsHitTesting(false)

                    // Top Trapezoidal Crest Header
                    ZStack {
                        AutoMarqueeBannerText(
                            text: activeTab == "DAILY"
                                ? (isZh ? "每日悬赏" : "BOUNTIES")
                                : (isZh ? "生涯成就" : "HONORS"),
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
                        vm.showMissionsSheet = false
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                .hueRotation(.degrees(315))
                                .saturation(1.25)
                            Text(isZh ? "关闭 ✕" : "CLOSE ✕")
                                .font(.system(size: max(9, targetH * 0.024), weight: .black))
                                .foregroundColor(.white)
                                .shadow(color: .black, radius: 2)
                        }
                        .frame(width: max(56, targetW * 0.085), height: max(22, targetH * 0.062))
                    }
                    .buttonStyle(.plain)
                    .position(x: targetW * 0.892, y: targetH * 0.095)

                    // Safe Interior Viewport (top: 13.8%, bottom: 7.4%, left: 5.8%, right: 5.8%)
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

                    // Secondary Detail Popup Overlay
                    if let activeDetail = detailPopup {
                        detailPopupOverlay(selection: activeDetail, modalW: targetW, modalH: targetH)
                            .zIndex(30)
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
        return HStack(spacing: 6) {
            // Generation Tier Pill
            HStack(spacing: 4) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 6, height: 6)
                    .shadow(color: .cyan, radius: 3)
                Text("G\(dailyBoard.generationIndex) \(isZh ? "悬赏阶" : "TIER")")
                    .font(.system(size: max(9, barH * 0.33), weight: .black, design: .rounded))
                    .foregroundColor(Color(hex: "FDE68A"))
            }
            .padding(.horizontal, 8)
            .frame(height: barH * 0.84)
            .background(
                RoundedRectangle(cornerRadius: 7)
                    .fill(Color(red: 7/255, green: 20/255, blue: 42/255).opacity(0.92))
                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.35), lineWidth: 1))
            )

            // Mode Switcher Tabs: Daily Bounties vs Career Honors
            HStack(spacing: 5) {
                modeTabButton(
                    tabKey: "DAILY",
                    title: isZh ? "每日悬赏" : "DAILY BOUNTIES",
                    badgeCount: badgeSummary.dailyReady,
                    barH: barH
                )
                modeTabButton(
                    tabKey: "ACHIEVEMENTS",
                    title: isZh ? "生涯成就" : "CAREER HONORS",
                    badgeCount: badgeSummary.achievementsReady,
                    barH: barH
                )
            }

            Spacer(minLength: 4)

            // Banked Currency Readouts + Claim All Button
            HStack(spacing: 6) {
                HStack(spacing: 3) {
                    UiAtlasIconView(iconKey: "UI_ICON_COIN", size: barH * 0.48)
                    Text(vm.save.bankedCoins.formatted())
                        .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "FDE047"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 7)
                .frame(height: barH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.yellow.opacity(0.35), lineWidth: 1))
                )

                HStack(spacing: 3) {
                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: barH * 0.48)
                    Text(vm.save.bankedGenes.formatted())
                        .font(.system(size: max(9, barH * 0.34), weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "F0ABFC"))
                        .lineLimit(1)
                }
                .padding(.horizontal, 7)
                .frame(height: barH * 0.80)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 22/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.purple.opacity(0.35), lineWidth: 1))
                )

                if badgeSummary.totalReady > 0 {
                    Button {
                        vm.claimAllRetentionRewards()
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(isZh ? "一键全领 (\(badgeSummary.totalReady))" : "CLAIM ALL (\(badgeSummary.totalReady))")
                                .font(.system(size: max(8.5, barH * 0.32), weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(width: max(78, innerW * 0.135), height: barH * 0.84)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding(.horizontal, 8)
        .frame(width: innerW, height: barH)
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color(red: 3/255, green: 11/255, blue: 26/255).opacity(0.88))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.cyan.opacity(0.25), lineWidth: 1))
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
                    .foregroundColor(isSelected ? Color(hex: "281202") : Color.cyan.opacity(0.85))
                    .lineLimit(1)
                if badgeCount > 0 {
                    Text("\(badgeCount)")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(.white)
                        .padding(.horizontal, 4.5)
                        .padding(.vertical, 1)
                        .background(Capsule().fill(Color.red))
                }
            }
            .padding(.horizontal, 10)
            .frame(height: barH * 0.82)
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

    // MARK: - 2. Daily Bounties Deck (Left 27.5% Supply Chest + Right 72.5% 3 Bounty Cards, 1:1 Aligned)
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
                // Top Row: Badge + Help Trigger (fixed height 18pt)
                HStack(spacing: 4) {
                    Text(isZh ? "3/3 全清补给" : "3/3 CLEAR")
                        .font(.system(size: 8.5, weight: .black))
                        .foregroundColor(Color(hex: "FDE68A"))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
                        .background(
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color(red: 120/255, green: 53/255, blue: 15/255).opacity(0.75))
                                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.yellow.opacity(0.45), lineWidth: 1))
                        )
                    Spacer(minLength: 2)
                    Button {
                        vm.playUiTick()
                        detailPopup = .supplyChest
                    } label: {
                        Text("?")
                            .font(.system(size: 9.5, weight: .black))
                            .foregroundColor(Color.cyan)
                            .frame(width: 18, height: 18)
                            .background(
                               RoundedRectangle(cornerRadius: 4)
                                    .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.4), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                }
                .frame(height: 18)

                Spacer(minLength: 2)

                // Center 3D Supply Chest Icon (40x40, aligned with bounty card icons)
                ZStack {
                    Circle()
                        .fill(
                            RadialGradient(
                                colors: [
                                    (chestReady ? Color.yellow : Color.cyan).opacity(0.32),
                                    Color.clear
                                ],
                                center: .center,
                                startRadius: 2,
                                endRadius: 24
                            )
                        )
                        .frame(width: 46, height: 46)
                    BundledWebpImageView(assetName: "missions_ui_supply_chest")
                        .frame(width: 40, height: 40)
                        .shadow(color: .black.opacity(0.85), radius: 5, x: 0, y: 2)
                }
                .frame(height: 44)
                .onTapGesture {
                    vm.playUiTick()
                    detailPopup = .supplyChest
                }

                // Title + Concise Subtitle (AutoMarqueeBannerText)
                VStack(spacing: 2) {
                    AutoMarqueeBannerText(
                        text: isZh ? "日全清补给箱" : "Supply Chest",
                        fontSize: max(11, min(13, cardH * 0.048)),
                        fontWeight: .black,
                        color: .white,
                        shadowRadius: 2,
                        alignment: .center
                    )
                    AutoMarqueeBannerText(
                        text: isZh ? "完成全部 3 项悬赏" : "Finish all 3 bounties",
                        fontSize: max(9, min(10.5, cardH * 0.038)),
                        fontWeight: .bold,
                        color: Color(hex: "BAE6FD").opacity(0.9),
                        shadowRadius: 1.5,
                        alignment: .center
                    )
                }
                .padding(.top, 2)

                Spacer(minLength: 2)

                // Progress Bar + Label
                VStack(spacing: 3) {
                    GeometryReader { barGeo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.95))
                                .overlay(Capsule().stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                            Capsule()
                                .fill(
                                    LinearGradient(
                                        colors: allDone
                                            ? [Color(hex: "F59E0B"), Color(hex: "FDE047")]
                                            : [Color(hex: "0284C7"), Color(hex: "22D3EE")],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(width: max(0, barGeo.size.width * CGFloat(chestPct)))
                        }
                    }
                    .frame(height: 7)

                    HStack {
                        Text(isZh ? "今日进度" : "PROGRESS")
                            .font(.system(size: 8.5, weight: .bold))
                            .foregroundColor(Color.cyan.opacity(0.75))
                        Spacer()
                        Text("\(completedCount) / \(dailyBoard.slots.count)")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(allDone ? Color(hex: "FDE047") : Color(hex: "E0F2FE"))
                    }
                }

                // Reward Capsule (fixed height 22pt)
                HStack(spacing: 8) {
                    HStack(spacing: 3) {
                        UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 13)
                        Text("+\(dailyBoard.bonusChestCoins.formatted())")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                    }
                    HStack(spacing: 3) {
                        UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 13)
                        Text("+\(dailyBoard.bonusChestGenes.formatted())")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "F0ABFC"))
                    }
                }
                .frame(maxWidth: .infinity)
                .frame(height: 22)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 20/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.yellow.opacity(0.32), lineWidth: 1))
                )
                .padding(.top, 5)

                // Bottom Action Button (fixed height 27pt)
                Group {
                    if dailyBoard.bonusChestClaimed {
                        Text(isZh ? "今日已领" : "CLAIMED")
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(Color(hex: "6EE7B7"))
                            .frame(maxWidth: .infinity)
                            .frame(height: 27)
                            .background(
                                RoundedRectangle(cornerRadius: 7)
                                    .fill(Color(red: 6/255, green: 46/255, blue: 38/255).opacity(0.7))
                                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.mint.opacity(0.35), lineWidth: 1))
                            )
                    } else if chestReady {
                        Button {
                            vm.claimDailyBonusChest()
                        } label: {
                            ZStack {
                                BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                Text(isZh ? "领取补给" : "OPEN CHEST")
                                    .font(.system(size: 10, weight: .black))
                                    .foregroundColor(Color(hex: "281202"))
                            }
                            .frame(maxWidth: .infinity)
                            .frame(height: 27)
                        }
                        .buttonStyle(.plain)
                    } else {
                        Button {
                            vm.playUiTick()
                            detailPopup = .supplyChest
                        } label: {
                            Text(isZh ? "进行中 (\(completedCount)/\(dailyBoard.slots.count))" : "IN PROGRESS (\(completedCount)/\(dailyBoard.slots.count))")
                                .font(.system(size: 9.5, weight: .black))
                                .foregroundColor(Color.cyan.opacity(0.65))
                                .frame(maxWidth: .infinity)
                                .frame(height: 27)
                                .background(
                                    RoundedRectangle(cornerRadius: 7)
                                        .fill(Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.85))
                                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.22), lineWidth: 1))
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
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

        let title = isZh ? (tpl?.titleZh ?? slot.templateId) : (tpl?.titleEn ?? slot.templateId)
        let conciseLine = formatConciseBountyObjective(metric: metric, target: slot.target)
        let emblemAsset = resolveBountyEmblemAsset(metric: metric)

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: cardW, height: cardH)

            VStack(spacing: 0) {
                // Top Row: Slot Index + Refresh/Detail Buttons (fixed height 18pt)
                HStack(spacing: 4) {
                    Text(isZh ? "悬赏 #\(slotIndex + 1)" : "BOUNTY #\(slotIndex + 1)")
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "A5F3FC"))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 2)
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
                            Text(freeLeft > 0 ? (isZh ? "换" : "SWAP") : "AD")
                                .font(.system(size: 8, weight: .black))
                                .foregroundColor(freeLeft > 0 ? Color(hex: "A5F3FC") : Color(hex: "FDE68A"))
                                .padding(.horizontal, 5)
                                .frame(height: 18)
                                .background(
                                    RoundedRectangle(cornerRadius: 4)
                                        .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                                        .overlay(RoundedRectangle(cornerRadius: 4).stroke((freeLeft > 0 ? Color.cyan : Color.yellow).opacity(0.45), lineWidth: 1))
                                )
                        }
                        .buttonStyle(.plain)
                    }
                    Button {
                        vm.playUiTick()
                        detailPopup = .daily(slotIndex: slotIndex)
                    } label: {
                        Text("?")
                            .font(.system(size: 9.5, weight: .black))
                            .foregroundColor(Color.cyan)
                            .frame(width: 18, height: 18)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.4), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                }
                .frame(height: 18)

                Spacer(minLength: 2)

                // Center 3D Medallion Emblem (40x40)
                ZStack {
                    Circle()
                        .fill(
                            RadialGradient(
                                colors: [
                                    (isReady ? Color.yellow : Color.cyan).opacity(0.28),
                                    Color.clear
                                ],
                                center: .center,
                                startRadius: 2,
                                endRadius: 24
                            )
                        )
                        .frame(width: 46, height: 46)
                    BundledWebpImageView(assetName: emblemAsset)
                        .frame(width: 40, height: 40)
                        .shadow(color: .black.opacity(0.85), radius: 5, x: 0, y: 2)
                }
                .frame(height: 44)
                .onTapGesture {
                    vm.playUiTick()
                    detailPopup = .daily(slotIndex: slotIndex)
                }

                // Title + Concise 1-Line Objective
                VStack(spacing: 2) {
                    AutoMarqueeBannerText(
                        text: title,
                        fontSize: max(11, min(13, cardH * 0.048)),
                        fontWeight: .black,
                        color: .white,
                        shadowRadius: 2,
                        alignment: .center
                    )
                    AutoMarqueeBannerText(
                        text: conciseLine,
                        fontSize: max(9, min(10.5, cardH * 0.038)),
                        fontWeight: .bold,
                        color: Color(hex: "BAE6FD").opacity(0.9),
                        shadowRadius: 1.5,
                        alignment: .center
                    )
                }
                .padding(.top, 2)

                Spacer(minLength: 2)

                // Progress Bar + Readout
                VStack(spacing: 3) {
                    GeometryReader { barGeo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.95))
                                .overlay(Capsule().stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                            Capsule()
                                .fill(
                                    LinearGradient(
                                        colors: slot.claimed
                                            ? [Color(hex: "059669"), Color(hex: "34D399")]
                                            : isReady
                                                ? [Color(hex: "F59E0B"), Color(hex: "FDE047")]
                                                : [Color(hex: "0284C7"), Color(hex: "22D3EE")],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(width: max(0, barGeo.size.width * CGFloat(pct)))
                        }
                    }
                    .frame(height: 7)

                    HStack {
                        Text(isZh ? "悬赏进度" : "PROGRESS")
                            .font(.system(size: 8.5, weight: .bold))
                            .foregroundColor(Color.cyan.opacity(0.75))
                        Spacer()
                        Text("\(slot.progress.formatted()) / \(slot.target.formatted())")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(isCompleted ? Color(hex: "FDE047") : Color(hex: "E0F2FE"))
                    }
                }

                // Reward Capsule (fixed height 22pt)
                HStack(spacing: 8) {
                    HStack(spacing: 3) {
                        UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 13)
                        Text("+\(slot.rewardCoins.formatted())")
                            .font(.system(size: 9.5, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                    }
                    if slot.rewardGenes > 0 {
                        HStack(spacing: 3) {
                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 13)
                            Text("+\(slot.rewardGenes.formatted())")
                                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                .foregroundColor(Color(hex: "F0ABFC"))
                        }
                    }
                }
                .frame(maxWidth: .infinity)
                .frame(height: 22)
                .background(
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color(red: 2/255, green: 8/255, blue: 20/255).opacity(0.9))
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.cyan.opacity(0.28), lineWidth: 1))
                )
                .padding(.top, 5)

                // Bottom Action Button (fixed height 27pt)
                Group {
                    if slot.claimed {
                        Text(isZh ? "已完成" : "CLAIMED")
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(Color(hex: "6EE7B7"))
                            .frame(maxWidth: .infinity)
                            .frame(height: 27)
                            .background(
                                RoundedRectangle(cornerRadius: 7)
                                    .fill(Color(red: 6/255, green: 46/255, blue: 38/255).opacity(0.7))
                                    .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.mint.opacity(0.35), lineWidth: 1))
                            )
                    } else if isReady {
                        Button {
                            vm.claimDailyMission(slotIndex: slot.slotIndex)
                        } label: {
                            ZStack {
                                BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                                Text(isZh ? "领取悬赏" : "CLAIM BOUNTY")
                                    .font(.system(size: 10, weight: .black))
                                    .foregroundColor(Color(hex: "281202"))
                            }
                            .frame(maxWidth: .infinity)
                            .frame(height: 27)
                        }
                        .buttonStyle(.plain)
                    } else {
                        Button {
                            vm.playUiTick()
                            detailPopup = .daily(slotIndex: slotIndex)
                        } label: {
                            Text(isZh ? "查看详情" : "DETAILS")
                                .font(.system(size: 9.5, weight: .black))
                                .foregroundColor(Color.cyan.opacity(0.8))
                                .frame(maxWidth: .infinity)
                                .frame(height: 27)
                                .background(
                                    RoundedRectangle(cornerRadius: 7)
                                        .fill(Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.85))
                                        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.cyan.opacity(0.22), lineWidth: 1))
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.top, 5)
            }
            .padding(.horizontal, max(11, cardW * 0.082))
            .padding(.vertical, max(11, cardH * 0.056))
            .frame(width: cardW, height: cardH)
        }
        .frame(width: cardW, height: cardH)
    }

    // MARK: - 3. Career Honors (Achievements) Deck
    private struct CategoryTabDef {
        let key: String
        let zh: String
        let en: String
        let emblem: String
    }

    private var categoryTabs: [CategoryTabDef] {
        [
            CategoryTabDef(key: "ALL", zh: "全部成就", en: "ALL HONORS", emblem: "emblem_crown_honor"),
            CategoryTabDef(key: "EVOLUTION", zh: "血统进化", en: "EVOLUTION", emblem: "emblem_unlock_atlas"),
            CategoryTabDef(key: "PREDATION", zh: "深海捕猎", en: "PREDATION", emblem: "emblem_devour"),
            CategoryTabDef(key: "COMBAT", zh: "狂暴破甲", en: "COMBAT", emblem: "emblem_frenzy"),
            CategoryTabDef(key: "ABYSSAL", zh: "冥渊探险", en: "ABYSSAL", emblem: "emblem_depth")
        ]
    }

    private func careerHonorsDeck(innerW: CGFloat, deckH: CGFloat) -> some View {
        let railW = max(118, innerW * 0.215)
        let gridW = innerW - railW - 8
        let allAchievements = retentionCfg.achievements.items
        let filtered = allAchievements.filter { selectedCategory == "ALL" || $0.category == selectedCategory }

        let totalStars = allAchievements.reduce(0) { $0 + $1.tiers.count }
        let earnedStars = allAchievements.reduce(0) { acc, ach in
            acc + claimedTier(for: ach.id)
        }

        return HStack(spacing: 8) {
            // Left Vertical Category Command Rail
            VStack(spacing: 5) {
                ForEach(categoryTabs, id: \.key) { cat in
                    let isActive = selectedCategory == cat.key
                    let catItems = allAchievements.filter { cat.key == "ALL" || $0.category == cat.key }
                    let catEarned = catItems.reduce(0) { $0 + claimedTier(for: $1.id) }
                    let catTotal = catItems.reduce(0) { $0 + $1.tiers.count }
                    let catReady = catItems.filter { ach in
                        let claimed = claimedTier(for: ach.id)
                        guard claimed < ach.tiers.count else { return false }
                        let metricVal = GameRules.getAchievementMetricValue(save: vm.save, metric: ach.metric)
                        return metricVal >= ach.tiers[claimed].target
                    }.count

                    Button {
                        vm.playUiTick()
                        selectedCategory = cat.key
                    } label: {
                        HStack(spacing: 6) {
                            BundledWebpImageView(assetName: cat.emblem)
                                .frame(width: 24, height: 24)
                            VStack(alignment: .leading, spacing: 1) {
                                AutoMarqueeBannerText(
                                    text: isZh ? cat.zh : cat.en,
                                    fontSize: 10.5,
                                    fontWeight: .black,
                                    color: isActive ? .white : Color(hex: "BAE6FD").opacity(0.85),
                                    shadowRadius: 1.5
                                )
                                Text("\(catEarned)/\(catTotal) ★")
                                    .font(.system(size: 8.5, weight: .bold, design: .monospaced))
                                    .foregroundColor(Color.cyan.opacity(0.75))
                            }
                            Spacer(minLength: 2)
                            if catReady > 0 {
                                Text("\(catReady)")
                                    .font(.system(size: 8, weight: .black, design: .monospaced))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 4.5)
                                    .padding(.vertical, 1)
                                    .background(Capsule().fill(Color.red))
                            }
                        }
                        .padding(.horizontal, 7)
                        .frame(maxWidth: .infinity)
                        .frame(height: max(30, deckH * 0.145))
                        .background(
                            RoundedRectangle(cornerRadius: 8)
                                .fill(
                                    isActive
                                        ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.92)
                                        : Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.82)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 8)
                                        .stroke(isActive ? Color.cyan : Color.cyan.opacity(0.22), lineWidth: isActive ? 1.5 : 1)
                                )
                        )
                    }
                    .buttonStyle(.plain)
                }

                Spacer(minLength: 2)

                // Mastery Star Summary Plaque
                VStack(spacing: 2) {
                    Text(isZh ? "总星级进度" : "MASTERY")
                        .font(.system(size: 8.5, weight: .bold))
                        .foregroundColor(Color.cyan.opacity(0.75))
                    Text("\(earnedStars) / \(totalStars) ★")
                        .font(.system(size: 11, weight: .black, design: .monospaced))
                        .foregroundColor(Color(hex: "FDE047"))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 5)
                .background(
                    RoundedRectangle(cornerRadius: 8)
                        .fill(Color(red: 2/255, green: 8/255, blue: 20/255).opacity(0.92))
                        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.yellow.opacity(0.32), lineWidth: 1))
                )
            }
            .frame(width: railW, height: deckH)

            // Right 3-Column Scrollable Grid of Achievement Cards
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
        let title = isZh ? ach.titleZh : ach.titleEn
        let conciseObj = formatConciseAchievementObjective(metric: ach.metric, target: targetVal)
        let emblemAsset = resolveAchievementEmblemAsset(id: ach.id)

        return ZStack {
            BundledWebpImageView(assetName: "missions_ui_bounty_card_plate", contentMode: .fill)
                .frame(width: cardW, height: cardH)

            VStack(spacing: 3) {
                // Top Row: Tier Badge + Detail Help Button
                HStack(spacing: 4) {
                    Text(isAllClaimed ? (isZh ? "满星通关" : "MAXED") : "T\(curClaimed + 1)/\(totalTiers)")
                        .font(.system(size: 8, weight: .black, design: .monospaced))
                        .foregroundColor(isAllClaimed ? Color(hex: "6EE7B7") : Color(hex: "FDE68A"))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 1.5)
                        .background(
                            RoundedRectangle(cornerRadius: 4)
                                .fill(Color(red: 6/255, green: 28/255, blue: 54/255).opacity(0.85))
                                .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.32), lineWidth: 1))
                        )
                    Spacer(minLength: 2)
                    // 5-Star Sockets
                    HStack(spacing: 1.5) {
                        ForEach(0..<totalTiers, id: \.self) { starIdx in
                            Text("★")
                                .font(.system(size: 8.5, weight: .black))
                                .foregroundColor(starIdx < curClaimed ? Color(hex: "FACC15") : Color.white.opacity(0.22))
                        }
                    }
                    Button {
                        vm.playUiTick()
                        detailPopup = .achievement(achievementId: ach.id)
                    } label: {
                        Text("?")
                            .font(.system(size: 8.5, weight: .black))
                            .foregroundColor(Color.cyan)
                            .frame(width: 16, height: 16)
                            .background(
                                RoundedRectangle(cornerRadius: 4)
                                    .fill(Color(red: 8/255, green: 30/255, blue: 58/255))
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.cyan.opacity(0.4), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                }

                // Middle Row: 3D Emblem + Title & Concise Objective
                HStack(spacing: 6) {
                    BundledWebpImageView(assetName: emblemAsset)
                        .frame(width: 28, height: 28)
                        .shadow(color: .black.opacity(0.85), radius: 3, x: 0, y: 1)

                    VStack(alignment: .leading, spacing: 1) {
                        AutoMarqueeBannerText(
                            text: title,
                            fontSize: 10.5,
                            fontWeight: .black,
                            color: .white,
                            shadowRadius: 1.5
                        )
                        AutoMarqueeBannerText(
                            text: conciseObj,
                            fontSize: 8.5,
                            fontWeight: .bold,
                            color: Color(hex: "BAE6FD").opacity(0.9),
                            shadowRadius: 1
                        )
                    }
                }
                .onTapGesture {
                    vm.playUiTick()
                    detailPopup = .achievement(achievementId: ach.id)
                }

                // Progress Bar
                VStack(spacing: 1.5) {
                    GeometryReader { barGeo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color(red: 2/255, green: 6/255, blue: 18/255).opacity(0.95))
                            Capsule()
                                .fill(
                                    LinearGradient(
                                        colors: isAllClaimed
                                            ? [Color(hex: "059669"), Color(hex: "34D399")]
                                            : isReady
                                                ? [Color(hex: "F59E0B"), Color(hex: "FDE047")]
                                                : [Color(hex: "0284C7"), Color(hex: "22D3EE")],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(width: max(0, barGeo.size.width * CGFloat(pct)))
                        }
                    }
                    .frame(height: 5)

                    HStack {
                        Text("\(metricVal.formatted()) / \(targetVal.formatted())")
                            .font(.system(size: 8, weight: .black, design: .monospaced))
                            .foregroundColor(isReady ? Color(hex: "FDE047") : Color(hex: "E0F2FE"))
                        Spacer()
                        if let tier = activeTierObj {
                            HStack(spacing: 4) {
                                HStack(spacing: 1.5) {
                                    UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 10)
                                    Text("+\(tier.rewardCoins.formatted())")
                                        .font(.system(size: 8, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "FDE047"))
                                }
                                if tier.rewardGenes > 0 {
                                    HStack(spacing: 1.5) {
                                        UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 10)
                                        Text("+\(tier.rewardGenes.formatted())")
                                            .font(.system(size: 8, weight: .black, design: .monospaced))
                                            .foregroundColor(Color(hex: "F0ABFC"))
                                    }
                                }
                            }
                        }
                    }
                }

                // Bottom Action Button
                if isAllClaimed {
                    Text(isZh ? "满星毕业" : "MASTERED")
                        .font(.system(size: 8.5, weight: .black))
                        .foregroundColor(Color(hex: "6EE7B7"))
                        .frame(maxWidth: .infinity)
                        .frame(height: 20)
                        .background(
                            RoundedRectangle(cornerRadius: 5)
                                .fill(Color(red: 6/255, green: 46/255, blue: 38/255).opacity(0.75))
                        )
                } else if isReady {
                    Button {
                        vm.claimAchievement(achievementId: ach.id)
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(isZh ? "领取 T\(curClaimed + 1)" : "CLAIM T\(curClaimed + 1)")
                                .font(.system(size: 8.5, weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 20)
                    }
                    .buttonStyle(.plain)
                } else {
                    Button {
                        vm.playUiTick()
                        detailPopup = .achievement(achievementId: ach.id)
                    } label: {
                        Text(isZh ? "阶段详情" : "ROADMAP")
                            .font(.system(size: 8.5, weight: .black))
                            .foregroundColor(Color.cyan.opacity(0.8))
                            .frame(maxWidth: .infinity)
                            .frame(height: 20)
                            .background(
                                RoundedRectangle(cornerRadius: 5)
                                    .fill(Color(red: 4/255, green: 14/255, blue: 32/255).opacity(0.85))
                                    .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.cyan.opacity(0.22), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, max(9, cardW * 0.068))
            .padding(.vertical, max(8, cardH * 0.072))
            .frame(width: cardW, height: cardH)
        }
        .frame(width: cardW, height: cardH)
    }

    // MARK: - 4. Secondary Detail Popup Overlay (Backed by missions_ui_detail_popup_frame)
    private func detailPopupOverlay(selection: RetentionDetailSelection, modalW: CGFloat, modalH: CGFloat) -> some View {
        let popW = min(460, modalW * 0.68)
        let popH = min(305, modalH * 0.80)

        return ZStack {
            Color.black.opacity(0.68)
                .frame(width: modalW, height: modalH)
                .onTapGesture {
                    vm.playUiTick()
                    detailPopup = nil
                }

            ZStack {
                BundledWebpImageView(assetName: "missions_ui_detail_popup_frame", contentMode: .fill)
                    .frame(width: popW, height: popH)
                    .shadow(color: .black.opacity(0.95), radius: 18, x: 0, y: 8)

                VStack(spacing: 6) {
                    switch selection {
                    case .supplyChest:
                        supplyChestDetailBody(popW: popW, popH: popH)
                    case .daily(let idx):
                        dailyBountyDetailBody(slotIndex: idx, popW: popW, popH: popH)
                    case .achievement(let aid):
                        achievementDetailBody(achievementId: aid, popW: popW, popH: popH)
                    }
                }
                .padding(.horizontal, popW * 0.11)
                .padding(.top, popH * 0.13)
                .padding(.bottom, popH * 0.12)
                .frame(width: popW, height: popH)
            }
            .frame(width: popW, height: popH)
        }
    }

    private func supplyChestDetailBody(popW: CGFloat, popH: CGFloat) -> some View {
        let completedCount = dailyBoard.slots.filter { $0.progress >= $0.target }.count
        let allDone = completedCount >= dailyBoard.slots.count && !dailyBoard.slots.isEmpty
        let chestReady = allDone && !dailyBoard.bonusChestClaimed

        return VStack(spacing: 6) {
            HStack(spacing: 8) {
                BundledWebpImageView(assetName: "missions_ui_supply_chest")
                    .frame(width: 34, height: 34)
                VStack(alignment: .leading, spacing: 1) {
                    AutoMarqueeBannerText(
                        text: isZh ? "日全清补给箱 · 阶梯收益表" : "Daily Supply Chest · Tier Scaling",
                        fontSize: 12,
                        fontWeight: .black,
                        color: .white
                    )
                    Text(isZh ? "随已解锁最高鲨鱼代数 (G1~G6) 自动暴涨" : "Scales with your highest unlocked Generation (G1-G6)")
                        .font(.system(size: 9, weight: .bold))
                        .foregroundColor(Color.cyan.opacity(0.85))
                        .lineLimit(1)
                }
                Spacer()
                Button {
                    vm.playUiTick()
                    detailPopup = nil
                } label: {
                    Text("✕")
                        .font(.system(size: 11, weight: .black))
                        .foregroundColor(.white)
                        .frame(width: 22, height: 22)
                        .background(Circle().fill(Color.white.opacity(0.15)))
                }
                .buttonStyle(.plain)
            }

            ScrollView(.vertical, showsIndicators: true) {
                VStack(spacing: 4) {
                    ForEach(retentionCfg.dailyMissions.generationRewards, id: \.generation) { row in
                        let isCur = row.generation == dailyBoard.generationIndex
                        HStack {
                            Text("G\(row.generation)")
                                .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                .foregroundColor(isCur ? Color(hex: "FDE047") : Color.cyan)
                            Spacer()
                            HStack(spacing: 8) {
                                HStack(spacing: 2) {
                                    UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                                    Text("+\(row.bonusChestCoins.formatted())")
                                        .font(.system(size: 9, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "FDE047"))
                                }
                                HStack(spacing: 2) {
                                    UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                                    Text("+\(row.bonusChestGenes.formatted())")
                                        .font(.system(size: 9, weight: .black, design: .monospaced))
                                        .foregroundColor(Color(hex: "F0ABFC"))
                                }
                            }
                        }
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(
                            RoundedRectangle(cornerRadius: 6)
                                .fill(isCur ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.85) : Color.black.opacity(0.45))
                                .overlay(RoundedRectangle(cornerRadius: 6).stroke(isCur ? Color.yellow.opacity(0.6) : Color.cyan.opacity(0.2), lineWidth: 1))
                        )
                    }
                }
            }

            HStack(spacing: 8) {
                if chestReady {
                    Button {
                        vm.claimDailyBonusChest()
                        detailPopup = nil
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(isZh ? "立即开启补给箱" : "CLAIM SUPPLY CHEST")
                                .font(.system(size: 10, weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 26)
                    }
                    .buttonStyle(.plain)
                } else {
                    Button {
                        vm.playUiTick()
                        detailPopup = nil
                    } label: {
                        Text(isZh ? "知道了" : "GOT IT")
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 26)
                            .background(RoundedRectangle(cornerRadius: 6).fill(Color.cyan.opacity(0.28)))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func dailyBountyDetailBody(slotIndex: Int, popW: CGFloat, popH: CGFloat) -> some View {
        guard dailyBoard.slots.indices.contains(slotIndex) else { return AnyView(EmptyView()) }
        let slot = dailyBoard.slots[slotIndex]
        let tpl = retentionCfg.dailyMissions.templates.first(where: { $0.id == slot.templateId })
        let metric = tpl?.metric ?? ""
        let title = isZh ? (tpl?.titleZh ?? slot.templateId) : (tpl?.titleEn ?? slot.templateId)
        let desc = (isZh ? (tpl?.descZh ?? "") : (tpl?.descEn ?? "")).replacingOccurrences(of: "{target}", with: slot.target.formatted())
        let isCompleted = slot.progress >= slot.target
        let isReady = isCompleted && !slot.claimed

        return AnyView(
            VStack(spacing: 6) {
                HStack(spacing: 8) {
                    BundledWebpImageView(assetName: resolveBountyEmblemAsset(metric: metric))
                        .frame(width: 34, height: 34)
                    VStack(alignment: .leading, spacing: 1) {
                        AutoMarqueeBannerText(text: title, fontSize: 12, fontWeight: .black, color: .white)
                        Text(isZh ? "每日悬赏 #\(slotIndex + 1) · 仅正式出战计入进度" : "Daily Bounty #\(slotIndex + 1) · Standard runs only")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(Color.cyan.opacity(0.85))
                    }
                    Spacer()
                    Button {
                        vm.playUiTick()
                        detailPopup = nil
                    } label: {
                        Text("✕")
                            .font(.system(size: 11, weight: .black))
                            .foregroundColor(.white)
                            .frame(width: 22, height: 22)
                            .background(Circle().fill(Color.white.opacity(0.15)))
                    }
                    .buttonStyle(.plain)
                }

                VStack(alignment: .leading, spacing: 5) {
                    Text(desc)
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(Color(hex: "E0F2FE"))
                        .fixedSize(horizontal: false, vertical: true)
                    HStack {
                        Text(isZh ? "当前进度" : "PROGRESS")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(Color.cyan.opacity(0.8))
                        Spacer()
                        Text("\(slot.progress.formatted()) / \(slot.target.formatted())")
                            .font(.system(size: 10, weight: .black, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                    }
                }
                .padding(8)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(
                    RoundedRectangle(cornerRadius: 8)
                        .fill(Color.black.opacity(0.5))
                        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.cyan.opacity(0.25), lineWidth: 1))
                )

                Spacer(minLength: 2)

                if isReady {
                    Button {
                        vm.claimDailyMission(slotIndex: slot.slotIndex)
                        detailPopup = nil
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(isZh ? "立即领取悬赏奖励" : "CLAIM BOUNTY REWARD")
                                .font(.system(size: 10, weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 26)
                    }
                    .buttonStyle(.plain)
                } else {
                    Button {
                        vm.playUiTick()
                        detailPopup = nil
                    } label: {
                        Text(isZh ? "返回任务台" : "BACK TO CONSOLE")
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 26)
                            .background(RoundedRectangle(cornerRadius: 6).fill(Color.cyan.opacity(0.28)))
                    }
                    .buttonStyle(.plain)
                }
            }
        )
    }

    private func achievementDetailBody(achievementId: String, popW: CGFloat, popH: CGFloat) -> some View {
        guard let ach = retentionCfg.achievements.items.first(where: { $0.id == achievementId }) else {
            return AnyView(EmptyView())
        }
        let curClaimed = claimedTier(for: ach.id)
        let metricVal = GameRules.getAchievementMetricValue(save: vm.save, metric: ach.metric)
        let title = isZh ? ach.titleZh : ach.titleEn

        return AnyView(
            VStack(spacing: 6) {
                HStack(spacing: 8) {
                    BundledWebpImageView(assetName: resolveAchievementEmblemAsset(id: ach.id))
                        .frame(width: 34, height: 34)
                    VStack(alignment: .leading, spacing: 1) {
                        AutoMarqueeBannerText(text: title, fontSize: 12, fontWeight: .black, color: .white)
                        Text(isZh ? "当前累计: \(metricVal.formatted())" : "Lifetime Progress: \(metricVal.formatted())")
                            .font(.system(size: 9, weight: .bold, design: .monospaced))
                            .foregroundColor(Color(hex: "FDE047"))
                    }
                    Spacer()
                    Button {
                        vm.playUiTick()
                        detailPopup = nil
                    } label: {
                        Text("✕")
                            .font(.system(size: 11, weight: .black))
                            .foregroundColor(.white)
                            .frame(width: 22, height: 22)
                            .background(Circle().fill(Color.white.opacity(0.15)))
                    }
                    .buttonStyle(.plain)
                }

                ScrollView(.vertical, showsIndicators: true) {
                    VStack(spacing: 4) {
                        ForEach(Array(ach.tiers.enumerated()), id: \.offset) { idx, tier in
                            let isClaimed = idx < curClaimed
                            let isCurrent = idx == curClaimed
                            let canClaimThis = isCurrent && metricVal >= tier.target

                            HStack(spacing: 6) {
                                Text("★\(tier.tier)")
                                    .font(.system(size: 9.5, weight: .black, design: .monospaced))
                                    .foregroundColor(isClaimed ? Color(hex: "6EE7B7") : isCurrent ? Color(hex: "FDE047") : Color.cyan.opacity(0.7))
                                    .frame(width: 26, alignment: .leading)

                                Text(formatConciseAchievementObjective(metric: ach.metric, target: tier.target))
                                    .font(.system(size: 9, weight: .bold))
                                    .foregroundColor(.white)
                                    .lineLimit(1)

                                Spacer()

                                HStack(spacing: 6) {
                                    HStack(spacing: 2) {
                                        UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 11)
                                        Text("+\(tier.rewardCoins.formatted())")
                                            .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                            .foregroundColor(Color(hex: "FDE047"))
                                    }
                                    if tier.rewardGenes > 0 {
                                        HStack(spacing: 2) {
                                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 11)
                                            Text("+\(tier.rewardGenes.formatted())")
                                                .font(.system(size: 8.5, weight: .black, design: .monospaced))
                                                .foregroundColor(Color(hex: "F0ABFC"))
                                        }
                                    }
                                    if isClaimed {
                                        Text("✓")
                                            .font(.system(size: 9, weight: .black))
                                            .foregroundColor(Color(hex: "6EE7B7"))
                                    } else if canClaimThis {
                                        Text(isZh ? "可领" : "READY")
                                            .font(.system(size: 8, weight: .black))
                                            .foregroundColor(Color(hex: "281202"))
                                            .padding(.horizontal, 4)
                                            .padding(.vertical, 1)
                                            .background(Capsule().fill(Color(hex: "FACC15")))
                                    }
                                }
                            }
                            .padding(.horizontal, 8)
                            .padding(.vertical, 4)
                            .background(
                                RoundedRectangle(cornerRadius: 6)
                                    .fill(isCurrent ? Color(red: 14/255, green: 65/255, blue: 105/255).opacity(0.85) : Color.black.opacity(0.45))
                                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(isCurrent ? Color.cyan.opacity(0.6) : Color.cyan.opacity(0.18), lineWidth: 1))
                            )
                        }
                    }
                }

                let nextReady = curClaimed < ach.tiers.count && metricVal >= ach.tiers[curClaimed].target
                if nextReady {
                    Button {
                        vm.claimAchievement(achievementId: ach.id)
                    } label: {
                        ZStack {
                            BundledWebpImageView(assetName: "missions_ui_claim_button_plate", contentMode: .fill)
                            Text(isZh ? "领取 T\(curClaimed + 1) 阶段奖励" : "CLAIM T\(curClaimed + 1) REWARD")
                                .font(.system(size: 10, weight: .black))
                                .foregroundColor(Color(hex: "281202"))
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 26)
                    }
                    .buttonStyle(.plain)
                } else {
                    Button {
                        vm.playUiTick()
                        detailPopup = nil
                    } label: {
                        Text(isZh ? "返回成就墙" : "BACK TO HONORS")
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 26)
                            .background(RoundedRectangle(cornerRadius: 6).fill(Color.cyan.opacity(0.28)))
                    }
                    .buttonStyle(.plain)
                }
            }
        )
    }

    // MARK: - 5. Emblem & Concise Objective Helpers (1:1 Parity with Web MissionsAndAchievementsModal.tsx)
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
        switch id {
        case "ach_unlock_sharks": return "emblem_unlock_atlas"
        case "ach_mastery_crowns", "ach_unlock_crowns": return "emblem_crown_honor"
        case "ach_upgrade_levels", "ach_total_upgrades": return "emblem_upgrade"
        case "ach_total_devour", "ach_total_prey": return "emblem_devour"
        case "ach_golden_hunter", "ach_golden_prey": return "emblem_golden"
        case "ach_behemoth_slayer", "ach_behemoth_kills": return "emblem_behemoth"
        case "ach_armor_breaker", "ach_armor_crushed": return "emblem_armor_crush"
        case "ach_frenzy_master", "ach_frenzy_triggers": return "emblem_frenzy"
        case "ach_bounty_hunter", "ach_bounties_done": return "emblem_bounty"
        case "ach_abyss_explorer", "ach_max_depth": return "emblem_depth"
        case "ach_terrace_breaker", "ach_terrace_broken": return "emblem_terrace_shatter"
        case "ach_combo_streak", "ach_survive_time": return "emblem_combo"
        default: return "emblem_crown_honor"
        }
    }

    private func formatConciseBountyObjective(metric: String, target: Int) -> String {
        let n = target.formatted()
        if isZh {
            switch metric {
            case "DEVOUR_COUNT", "EAT_PREY": return "捕猎海洋生物 \(n) 条"
            case "GOLDEN_EATEN_COUNT", "EAT_GOLDEN": return "吞噬黄金鱼 \(n) 条"
            case "BEHEMOTH_EATEN_COUNT", "EAT_BEHEMOTH": return "猎杀深海巨兽 \(n) 头"
            case "ARMOR_CRUSH_COUNT", "CRUSH_ARMOR": return "咬碎甲壳猎物 \(n) 只"
            case "RUN_DEPTH_M", "REACH_DEPTH": return "单局下潜至 \(n)m"
            case "RUN_LEVEL": return "单局升至 Lv.\(n)"
            case "RUN_MAX_COMBO": return "单局达成 \(n) 连击"
            case "BOUNTY_COMPLETED", "COMPLETE_BOUNTY": return "完成局内悬赏 \(n) 次"
            case "FRENZY_TRIGGERED_COUNT", "TRIGGER_FRENZY": return "触发狂暴状态 \(n) 次"
            case "TERRACE_SHATTER_COUNT", "SHATTER_TERRACE": return "撞碎海床岩层 \(n) 处"
            default: return "达成目标 \(n)"
            }
        } else {
            switch metric {
            case "DEVOUR_COUNT", "EAT_PREY": return "Hunt \(n) ocean prey"
            case "GOLDEN_EATEN_COUNT", "EAT_GOLDEN": return "Devour \(n) Golden fish"
            case "BEHEMOTH_EATEN_COUNT", "EAT_BEHEMOTH": return "Slay \(n) Behemoths"
            case "ARMOR_CRUSH_COUNT", "CRUSH_ARMOR": return "Crush \(n) armored prey"
            case "RUN_DEPTH_M", "REACH_DEPTH": return "Dive to \(n)m depth"
            case "RUN_LEVEL": return "Reach in-run Lv.\(n)"
            case "RUN_MAX_COMBO": return "Reach \(n)x combo"
            case "BOUNTY_COMPLETED", "COMPLETE_BOUNTY": return "Finish \(n) bounties"
            case "FRENZY_TRIGGERED_COUNT", "TRIGGER_FRENZY": return "Trigger Frenzy \(n)x"
            case "TERRACE_SHATTER_COUNT", "SHATTER_TERRACE": return "Shatter \(n) terraces"
            default: return "Reach target \(n)"
            }
        }
    }

    private func formatConciseAchievementObjective(metric: String, target: Int) -> String {
        let n = target.formatted()
        if isZh {
            switch metric {
            case "UNLOCKED_SHARKS_COUNT", "UNLOCKED_SHARKS": return "解锁鲨鱼 \(n) 阶"
            case "TOTAL_MASTERY_CROWNS", "CROWN_POINTS": return "累计获得王冠 \(n) 枚"
            case "TOTAL_UPGRADE_LEVELS": return "累计强化躯体 \(n) 级"
            case "LIFETIME_PREY_EATEN", "TOTAL_PREY_EATEN": return "累计捕猎 \(n) 条"
            case "LIFETIME_GOLDEN_EATEN", "TOTAL_GOLDEN_EATEN": return "累计黄金鱼 \(n) 条"
            case "LIFETIME_BEHEMOTHS_EATEN", "TOTAL_BEHEMOTHS_EATEN": return "累计猎杀巨兽 \(n) 头"
            case "LIFETIME_ARMOR_CRUSHED", "TOTAL_ARMOR_CRUSHED": return "累计破甲 \(n) 只"
            case "LIFETIME_FRENZIES_TRIGGERED", "TOTAL_FRENZIES_TRIGGERED": return "累计狂暴 \(n) 次"
            case "LIFETIME_BOUNTIES_COMPLETED", "TOTAL_BOUNTIES_COMPLETED": return "累计悬赏 \(n) 次"
            case "BEST_DEPTH_REACHED_M", "BEST_DEPTH_M": return "最深潜入 \(n)m"
            case "LIFETIME_TERRACES_SHATTERED", "TOTAL_TERRACES_SHATTERED": return "累计碎岩 \(n) 处"
            case "BEST_COMBO_REACHED", "MAX_COMBO_REACHED": return "最高连击 \(n)"
            default: return "达成 \(n)"
            }
        } else {
            switch metric {
            case "UNLOCKED_SHARKS_COUNT", "UNLOCKED_SHARKS": return "Unlock \(n) sharks"
            case "TOTAL_MASTERY_CROWNS", "CROWN_POINTS": return "Earn \(n) crowns"
            case "TOTAL_UPGRADE_LEVELS": return "Upgrade body \(n) Lv"
            case "LIFETIME_PREY_EATEN", "TOTAL_PREY_EATEN": return "Hunt \(n) prey"
            case "LIFETIME_GOLDEN_EATEN", "TOTAL_GOLDEN_EATEN": return "Eat \(n) Golden fish"
            case "LIFETIME_BEHEMOTHS_EATEN", "TOTAL_BEHEMOTHS_EATEN": return "Slay \(n) Behemoths"
            case "LIFETIME_ARMOR_CRUSHED", "TOTAL_ARMOR_CRUSHED": return "Crush \(n) armor"
            case "LIFETIME_FRENZIES_TRIGGERED", "TOTAL_FRENZIES_TRIGGERED": return "Trigger Frenzy \(n)x"
            case "LIFETIME_BOUNTIES_COMPLETED", "TOTAL_BOUNTIES_COMPLETED": return "Clear \(n) bounties"
            case "BEST_DEPTH_REACHED_M", "BEST_DEPTH_M": return "Dive to \(n)m"
            case "LIFETIME_TERRACES_SHATTERED", "TOTAL_TERRACES_SHATTERED": return "Break \(n) terraces"
            case "BEST_COMBO_REACHED", "MAX_COMBO_REACHED": return "Reach \(n)x combo"
            default: return "Reach \(n)"
            }
        }
    }
}
