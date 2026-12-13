import SwiftUI
import SpriteKit
import UIKit

// MARK: - Main ContentView (Title, Playing HUD, Sonar Joystick & Lifecycle Shell)

public struct ContentView: View {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject var vm = GameViewModel()
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared
    @ObservedObject private var adManager = GoogleAdMobManager.shared
    @State private var scene: OceanGameScene = {
        let s = OceanGameScene(size: CGSize(width: 844, height: 390))
        s.scaleMode = .resizeFill
        return s
    }()
    @State var joystickResetToken: Int = 0

    public init() {
        GADInfoPlistRuntimePatch.installIfNeeded()
    }

    public var body: some View {
        GeometryReader { geo in
            let isCompactH: Bool = geo.size.height < 460
            ZStack {
                // 0. Base Abyssal Backdrop (#061528) so the root container is never black
                Color(red: 6.0 / 255.0, green: 21.0 / 255.0, blue: 40.0 / 255.0)
                    .ignoresSafeArea()
                    .zIndex(0)

                // 1. Native Metal-Accelerated SpriteKit Ocean Canvas (Zero WebView!)
                oceanSpriteCanvasLayer
                    .zIndex(1)

                // 2. Active Gameplay or Title Screen HUD Layer (strictly above SKView/CAMetalLayer)
                activeStateHudLayer(geo: geo, isCompactH: isCompactH)
                    .zIndex(10)

                // 3. Pause, GameOver & 48-Shark Evolution Atlas Modals
                modalAndAtlasLayer(geo: geo)
                    .zIndex(30)

                // 4. Ad Connection, Ad Alert & Layer 2 Dynamic Startup Loading Overlay
                systemAndStartupOverlayLayer
                    .zIndex(100)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .ignoresSafeArea()
        .statusBarHidden(true)
        .onChange(of: vm.gameState) { newState in
            vm.resetInputState()
            if newState != "playing" {
                joystickResetToken &+= 1
            }
        }
        .onChange(of: vm.runSequenceId) { _ in
            vm.resetInputState()
        }
        .onChange(of: vm.showEvolutionAtlas) { shown in
            if shown {
                joystickResetToken &+= 1
                vm.resetInputState()
                vm.flushPendingSaveMutations(persistToDisk: true)
            }
        }
        .onChange(of: vm.showMissionsSheet) { shown in
            if shown {
                joystickResetToken &+= 1
                vm.resetInputState()
                vm.flushPendingSaveMutations(persistToDisk: true)
                vm.syncDailyMissionsIfDateChanged()
            }
        }
        .onChange(of: adManager.isInFlight) { inFlight in
            handleAdActivityChange(isAdActive: inFlight || adManager.isConnectingAd)
        }
        .onChange(of: adManager.isConnectingAd) { connecting in
            handleAdActivityChange(isAdActive: connecting || adManager.isInFlight)
        }
        .onChange(of: scenePhase) { newPhase in
            switch newPhase {
            case .active:
                handleAppBecameActive()
            case .inactive, .background:
                handleAppResignedActive()
            @unknown default:
                handleAppResignedActive()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willResignActiveNotification)) { _ in
            handleAppResignedActive()
        }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in
            handleAppBecameActive()
        }
    }

    private func handleAdActivityChange(isAdActive: Bool) {
        joystickResetToken &+= 1
        vm.resetInputState()
        scene.resetFrameClock()
        if isAdActive {
            scene.isPaused = true
            OceanAudioEngine.shared.handleAppBackgrounded()
        } else {
            scene.isPaused = false
            OceanAudioEngine.shared.handleAppForegrounded(soundEnabled: vm.save.soundEnabled)
        }
    }

    private func handleAppResignedActive() {
        joystickResetToken &+= 1
        vm.resetInputState()
        scene.isPaused = true
        scene.resetFrameClock()
        // Only open the manual Pause Modal if the app went to background outside of an active ad flow;
        // if an ad is playing, closing the ad must automatically resume gameplay!
        if vm.gameState == "playing" && !adManager.isInFlight && !adManager.isConnectingAd {
            vm.pauseGame(silent: true)
        }
        vm.persistSave()
        OceanAudioEngine.shared.handleAppBackgrounded()
    }

    private func handleAppBecameActive() {
        vm.syncDailyMissionsIfDateChanged()
        scene.resetFrameClock()
        if !adManager.isInFlight && !adManager.isConnectingAd {
            scene.isPaused = false
            OceanAudioEngine.shared.handleAppForegrounded(soundEnabled: vm.save.soundEnabled)
        }
    }

    private var oceanSpriteCanvasLayer: some View {
        SpriteView(scene: scene, preferredFramesPerSecond: 60)
            .ignoresSafeArea()
            .onAppear {
                atlasManager.startAsyncPreloadIfNeeded(initialSharkId: vm.activeSharkId)
                scene.viewModel = vm
                scene.refreshSharkTexture()
            }
            .onChange(of: atlasManager.isReady) { ready in
                if ready {
                    scene.onAtlasPreloadCompleted()
                }
            }
            .onChange(of: vm.save.selectedSharkId) { _ in
                scene.refreshSharkTexture()
            }
            .onChange(of: vm.trialSharkIdForRun) { _ in
                scene.refreshSharkTexture()
            }
    }

    static func currentWindowSafeAreaInsets() -> UIEdgeInsets {
        for scene in UIApplication.shared.connectedScenes {
            guard let windowScene = scene as? UIWindowScene else { continue }
            if let keyWindow = windowScene.windows.first(where: \.isKeyWindow) ?? windowScene.windows.first {
                return keyWindow.safeAreaInsets
            }
        }
        return .zero
    }

    static func cornerHudInset(for rawSafeInset: CGFloat, fallback: CGFloat = 14.0) -> CGFloat {
        if rawSafeInset >= 48.0 {
            // Dynamic Island (iPhone 14/15/16 Pro & Pro Max report 59pt across the full vertical edge):
            // Top/bottom HUD sit completely above/below the island housing (`y ≈ 152..278pt`) and only
            // need ~24pt to trace the 55pt rounded screen corner cleanly.
            return 24.0
        } else if rawSafeInset >= 34.0 {
            // Notch iPhones (44~47pt landscape safe area): 20pt comfortably clears corner bezels.
            return 20.0
        } else {
            return max(fallback, rawSafeInset)
        }
    }

    @ViewBuilder
    private func activeStateHudLayer(geo: GeometryProxy, isCompactH: Bool) -> some View {
        let winInsets = Self.currentWindowSafeAreaInsets()
        let rawLead = max(geo.safeAreaInsets.leading, winInsets.left)
        let rawTrail = max(geo.safeAreaInsets.trailing, winInsets.right)
        let rawTop = max(geo.safeAreaInsets.top, winInsets.top)
        let rawBottom = max(geo.safeAreaInsets.bottom, winInsets.bottom)

        let hudLead = Self.cornerHudInset(for: rawLead, fallback: isCompactH ? 18.0 : 16.0)
        let hudTrail = Self.cornerHudInset(for: rawTrail, fallback: isCompactH ? 18.0 : 16.0)
        let hudTop = max(isCompactH ? 8.0 : 10.0, rawTop)
        // Corner joystick & boost sit far left/right of the centered Home Indicator (`x ≈ 308..624pt`).
        let cornerBottom: CGFloat = 12.0
        let centerBannerBottom = max(14.0, rawBottom)

        switch vm.gameState {
        case "playing":
            let isNarrowPortrait = geo.size.width < 540
            let isCompactMedallions = isCompactH || geo.size.width < 720
            ZStack {
                VStack(spacing: 3) {
                    if isNarrowPortrait {
                        VStack(spacing: 4) {
                            HStack(alignment: .top, spacing: 6) {
                                UiAvatarDataBarView(vm: vm, height: 50)
                                Spacer(minLength: 4)
                                topRightActionMedallions(isCompact: true)
                            }
                            HudTopTelemetryPillView(vm: vm, telemetry: vm.telemetry, isCompact: true)
                        }
                        .padding(.leading, hudLead)
                        .padding(.trailing, hudTrail)
                        .padding(.top, hudTop)
                    } else {
                        HStack(alignment: .top, spacing: 6) {
                            UiAvatarDataBarView(vm: vm, height: isCompactH ? 54 : 62)
                            Spacer(minLength: 4)
                            HudTopTelemetryPillView(vm: vm, telemetry: vm.telemetry, isCompact: isCompactMedallions)
                            Spacer(minLength: 4)
                            topRightActionMedallions(isCompact: isCompactMedallions)
                        }
                        .padding(.leading, hudLead)
                        .padding(.trailing, hudTrail)
                        .padding(.top, hudTop)
                    }

                    HudRow2StatusOverlayView(vm: vm, telemetry: vm.telemetry)
                        .allowsHitTesting(false)
                    Spacer()
                }

                VStack {
                    Spacer()
                    HStack(alignment: .bottom) {
                        SonarJoystickView(vm: vm, resetToken: joystickResetToken)
                            .padding(.leading, hudLead)
                            .padding(.bottom, cornerBottom)
                        Spacer(minLength: 6)
                        if vm.onboardingStep != .DONE {
                            onboardingBottomBanner
                                .padding(.bottom, centerBannerBottom)
                        }
                        Spacer(minLength: 6)
                        mobaSkillFan(rawSafeTrail: rawTrail)
                            .padding(.trailing, hudTrail)
                            .padding(.bottom, cornerBottom)
                    }
                }
            }
            .frame(width: geo.size.width, height: geo.size.height)
            .id("hud_playing")

        case "title":
            titleScreenOverlay(geo: geo, hudLead: hudLead, hudTrail: hudTrail, hudTop: hudTop, rawBottom: rawBottom)
                .id("hud_title")

        default:
            EmptyView()
        }
    }

    private func modalAndAtlasLayer(geo: GeometryProxy) -> some View {
        ZStack {
            if vm.gameState == "paused" {
                pauseModalOverlay(geo: geo)
            }
            if vm.gameState == "gameover" {
                gameOverModalOverlay(geo: geo)
            }
            if vm.showEvolutionAtlas {
                EvolutionAtlasSheetView(vm: vm)
                    .transition(.opacity)
                    .zIndex(50)
            }
            if vm.showPreyAtlas {
                PreyAtlasSheetView(vm: vm)
                    .transition(.opacity)
                    .zIndex(52)
            }
            if vm.showMissionsSheet {
                MissionsAndAchievementsSheetView(vm: vm)
                    .transition(.opacity)
                    .zIndex(55)
            }
            if vm.showDiamondShop {
                DiamondAndGeneShopSheetView(vm: vm)
                    .transition(.opacity)
                    .zIndex(58)
            }
        }
    }

    private var systemAndStartupOverlayLayer: some View {
        ZStack {
            if adManager.isConnectingAd {
                ZStack {
                    Color.black.opacity(0.72).ignoresSafeArea()
                    VStack(spacing: 14) {
                        ProgressView()
                            .progressViewStyle(CircularProgressViewStyle(tint: .yellow))
                            .scaleEffect(1.6)
                        Text(vm.t("title_connecting_ad"))
                            .font(.system(size: 13, weight: .bold))
                            .foregroundColor(.white)
                        Text(vm.t("title_connecting_ad_sub"))
                            .font(.system(size: 10, weight: .medium))
                            .foregroundColor(.white.opacity(0.7))
                    }
                    .padding(24)
                    .background(
                        RoundedRectangle(cornerRadius: 16)
                            .fill(Color(red: 15.0 / 255.0, green: 23.0 / 255.0, blue: 42.0 / 255.0).opacity(0.96))
                            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.yellow.opacity(0.7), lineWidth: 1.5))
                    )
                }
                .zIndex(75)
                .transition(.opacity)
            }

            if let msg = vm.adUnavailableMessage {
                adUnavailableAlertModal(message: msg)
                    .zIndex(85)
                    .transition(.opacity.combined(with: .scale(scale: 0.95)))
            }

            if !atlasManager.isReady {
                StartupLoadingView(vm: vm, atlasManager: atlasManager)
                    .zIndex(200)
                    .allowsHitTesting(!atlasManager.isReady)
                    .transition(.opacity)
            }
        }
    }

    // MARK: - Title Screen Overlay
    private func titleScreenOverlay(
        geo: GeometryProxy,
        hudLead: CGFloat,
        hudTrail: CGFloat,
        hudTop: CGFloat,
        rawBottom: CGFloat
    ) -> some View {
        let showcase = vm.nextShowcaseSharkForm
        let showcaseName = vm.t("shark_name_\(showcase.id)")
        let fullW = max(320.0, geo.size.width)
        let fullH = max(240.0, geo.size.height)
        // Exact 1323x371 (3.566:1) aspect ratio box so SwiftUI never adds vertical centering dead space above the title
        let titleAspect: CGFloat = 1323.0 / 371.0
        let maxTitleH = fullH * 0.35
        let targetTitleW = min(720.0, min(fullW * 0.72, maxTitleH * titleAspect))
        let targetTitleH = targetTitleW / titleAspect
        let usableBtnSpan = max(300.0, fullW - hudLead - hudTrail - 16.0)
        // Web-parity 2-button dock sizing (Start & Free Trial only; Evolution, Prey Atlas & Missions moved to In-Game HUD)
        let btnW = GoogleAdMobManager.isAdsFeatureEnabled
            ? min(176.0, max(142.0, (usableBtnSpan - 14.0) / 2.0))
            : min(210.0, max(168.0, usableBtnSpan * 0.46))
        let btnH = (max(44.0, min(55.0, btnW / 2.98))).rounded()
        let titleTopPad = fullW < 540 ? max(36.0, hudTop + 26.0) : max(2.0, hudTop - 4.0)

        return ZStack {
            // Matching radial vignette from Web preview so white brush title pops against shallow water
            RadialGradient(
                gradient: Gradient(colors: [
                    Color(red: 2/255, green: 132/255, blue: 199/255).opacity(0.12),
                    Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.76)
                ]),
                center: UnitPoint(x: 0.5, y: 0.35),
                startRadius: 20,
                endRadius: max(fullW, fullH) * 0.7
            )
            .ignoresSafeArea()
            .allowsHitTesting(false)

            // Top-Right Quick Game Center & Audio Toggle Pills
            VStack {
                HStack(spacing: 8) {
                    Spacer()
                    Button {
                        vm.openGameCenterDashboard(state: .default)
                    } label: {
                        HStack(spacing: 4) {
                            UiAtlasIconView(iconKey: "UI_ICON_SCORE_TROPHY", size: 12)
                            Text(vm.t("game_center_btn_short"))
                                .font(.system(size: 10, weight: .black))
                                .foregroundColor(Color(red: 253/255, green: 230/255, blue: 138/255))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(
                            Capsule()
                                .fill(Color(red: 2/255, green: 10/255, blue: 26/255).opacity(0.82))
                                .overlay(Capsule().stroke(Color.yellow.opacity(0.55), lineWidth: 1))
                        )
                    }
                    .buttonStyle(.plain)

                    Button {
                        vm.toggleMute()
                    } label: {
                        HStack(spacing: 4) {
                            Circle()
                                .fill(vm.save.soundEnabled ? Color.green : Color.gray)
                                .frame(width: 6, height: 6)
                            Text(
                                vm.save.soundEnabled
                                    ? vm.t("title_bgm_on_short")
                                    : vm.t("title_bgm_muted_short")
                            )
                            .font(.system(size: 10, weight: .black))
                            .foregroundColor(.white)
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(
                            Capsule()
                                .fill(Color(red: 2/255, green: 10/255, blue: 26/255).opacity(0.82))
                                .overlay(Capsule().stroke(Color.cyan.opacity(0.45), lineWidth: 1))
                        )
                    }
                    .buttonStyle(.plain)
                }
                .padding(.trailing, hudTrail)
                .padding(.top, max(8.0, hudTop))
                Spacer()
            }

            VStack(spacing: 0) {
                // Upper Title Banner (Wide 3.57:1 horizontal banner title3_cae0290c.png, with portrait top clearance for BGM button)
                if let titleImg = SpriteAtlasManager.shared.titleLogoImage() {
                    Image(uiImage: titleImg)
                        .resizable()
                        .interpolation(.high)
                        .scaledToFit()
                        .frame(width: targetTitleW, height: targetTitleH, alignment: .top)
                        .shadow(color: .black.opacity(0.9), radius: 16, x: 0, y: 6)
                        .padding(.top, titleTopPad)
                        .allowsHitTesting(false)
                } else {
                    Text(vm.t("game_title"))
                        .font(.system(size: min(40, max(26, geo.size.width * 0.05)), weight: .black))
                        .foregroundStyle(
                            LinearGradient(
                                colors: [.white, Color(red: 165/255, green: 243/255, blue: 252/255), Color.cyan],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )
                        .shadow(color: .black.opacity(0.85), radius: 8, x: 0, y: 3)
                        .padding(.top, titleTopPad)
                        .allowsHitTesting(false)
                }

                Spacer(minLength: 0)

                // Bottom 2 Primary Action Buttons (Start & Free Trial — 1:1 with Web TitleScreenOverlay.tsx)
                HStack(spacing: 12) {
                    // 1. Primary Green Start Button
                    UiBannerButtonView(
                        bannerKey: "UI_BAR_BTN_GREEN",
                        title: vm.t("btn_start"),
                        subtitle: vm.t("title_start_sub"),
                        width: btnW,
                        height: btnH,
                        leftContent: {
                            Text("▶")
                                .font(.system(size: btnH * 0.34, weight: .black))
                                .foregroundColor(.white)
                        },
                        action: {
                            vm.startNewRun()
                        }
                    )

                    // 2. Gold Apex Trial Button (Rewarded Ad — hidden in v1.0 when ads are disabled)
                    if GoogleAdMobManager.isAdsFeatureEnabled {
                        UiBannerButtonView(
                            bannerKey: "UI_BAR_BTN_GOLD",
                            title: showcaseName,
                            subtitle: vm.t("title_trial_sub"),
                            badgeText: vm.t(
                                "title_trial_level_badge",
                                ["bite": "\(showcase.baseBiteTier)", "lv": "\(vm.trialConfig.trialInRunLevel)"]
                            ),
                            width: btnW,
                            height: btnH,
                            leftContent: {
                                SharkPreviewView(form: showcase, width: btnH * 0.54, height: btnH * 0.38)
                            },
                            action: {
                                vm.showRewardedAd(kind: .TRIAL_SHARK)
                            }
                        )
                    }
                }
                .padding(.leading, hudLead)
                .padding(.trailing, hudTrail)
                .padding(.bottom, max(16.0, rawBottom + 2.0))
            }
        }
    }

    // MARK: - Top-Right 5 Compact Action Medallions (Evolution, Prey Atlas, Missions, BGM, Pause — 1:1 with Web InGameHudOverlay.tsx)

    @ViewBuilder
    private func topRightActionMedallions(isCompact: Bool) -> some View {
        let sz: CGFloat = isCompact ? 31 : 38
        let iconSz: CGFloat = isCompact ? 19 : 24
        let readyCount = vm.unclaimedRetentionCount

        HStack(spacing: isCompact ? 4.5 : 6) {
            // 1. Evolution Atlas Medallion
            Button {
                vm.playUiTick()
                vm.showPreyAtlas = false
                vm.showEvolutionAtlas = true
            } label: {
                ZStack(alignment: .bottom) {
                    Circle()
                        .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.80))
                        .frame(width: sz, height: sz)
                        .overlay(Circle().stroke(Color.cyan.opacity(0.55), lineWidth: 1))
                    UiAtlasIconView(iconKey: "UI_BTN_MORPH_EVOLVE", size: iconSz)
                        .frame(width: sz, height: sz)
                    medallionBottomCaption(text: vm.t("hud_btn_evolution_short"), color: Color(hex: "A5F3FC"), borderColor: Color.cyan.opacity(0.4))
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)

            // 2. Marine Prey Atlas Medallion
            Button {
                vm.playUiTick()
                vm.showEvolutionAtlas = false
                vm.showPreyAtlas = true
            } label: {
                ZStack(alignment: .bottom) {
                    Circle()
                        .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.80))
                        .frame(width: sz, height: sz)
                        .overlay(Circle().stroke(Color(hex: "38BDF8").opacity(0.55), lineWidth: 1))
                    BundledWebpImageView(assetName: "emblem_unlock_atlas")
                        .frame(width: iconSz * 0.88, height: iconSz * 0.88)
                        .frame(width: sz, height: sz)
                    medallionBottomCaption(text: vm.t("hud_btn_prey_atlas_short"), color: Color(hex: "BAE6FD"), borderColor: Color(hex: "38BDF8").opacity(0.4))
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)

            // 3. Missions & Achievements Medallion with Badge
            Button {
                vm.playUiTick()
                vm.showMissionsSheet = true
            } label: {
                ZStack(alignment: .topTrailing) {
                    ZStack(alignment: .bottom) {
                        Circle()
                            .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.80))
                            .frame(width: sz, height: sz)
                            .overlay(Circle().stroke(Color.yellow.opacity(0.50), lineWidth: 1))
                        UiAtlasIconView(iconKey: "UI_ICON_SCORE_TROPHY", size: iconSz * 0.92)
                            .frame(width: sz, height: sz)
                        medallionBottomCaption(text: vm.t("hud_btn_missions_short"), color: Color(hex: "FDE68A"), borderColor: Color.yellow.opacity(0.4))
                    }
                    if readyCount > 0 {
                        Text("\(readyCount)")
                            .font(.system(size: 8, weight: .black, design: .monospaced))
                            .foregroundColor(Color(red: 2/255, green: 6/255, blue: 23/255))
                            .padding(.horizontal, 4)
                            .padding(.vertical, 0.8)
                            .background(Capsule().fill(Color.yellow))
                            .offset(x: 3, y: -3)
                    }
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)

            // 3.5. Diamond & Gene Shop Medallion
            Button {
                vm.openDiamondShop(tab: "GENE_BUNDLES")
            } label: {
                ZStack(alignment: .bottom) {
                    Circle()
                        .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.80))
                        .frame(width: sz, height: sz)
                        .overlay(Circle().stroke(Color(hex: "38BDF8").opacity(0.60), lineWidth: 1))
                    Text("💎")
                        .font(.system(size: isCompact ? 13 : 16))
                        .frame(width: sz, height: sz)
                    medallionBottomCaption(text: vm.t("hud_btn_shop_short"), color: Color(hex: "67E8F9"), borderColor: Color(hex: "38BDF8").opacity(0.45))
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)

            // 4. Adaptive BGM & Audio Mute Medallion
            Button {
                vm.toggleMute()
            } label: {
                ZStack {
                    Circle()
                        .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.80))
                        .frame(width: sz, height: sz)
                        .overlay(
                            Circle()
                                .stroke(vm.save.soundEnabled ? Color.cyan.opacity(0.50) : Color.gray.opacity(0.45), lineWidth: 1)
                        )
                    Text(vm.save.soundEnabled ? "🎵" : "🔇")
                        .font(.system(size: isCompact ? 12.5 : 15))
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)

            // 5. Pause Medallion
            Button {
                vm.pauseGame()
            } label: {
                ZStack {
                    Circle()
                        .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.75))
                        .frame(width: sz, height: sz)
                        .overlay(Circle().stroke(Color.white.opacity(0.24), lineWidth: 1))
                    UiAtlasIconView(iconKey: "UI_ICON_PAUSE", size: iconSz * 1.1)
                }
                .frame(width: sz, height: sz)
            }
            .buttonStyle(.plain)
        }
    }

    private func medallionBottomCaption(text: String, color: Color, borderColor: Color) -> some View {
        Text(text)
            .font(.system(size: 6.5, weight: .black))
            .foregroundColor(color)
            .lineLimit(1)
            .padding(.horizontal, 3.5)
            .padding(.vertical, 0.6)
            .background(
                Capsule()
                    .fill(Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.94))
                    .overlay(Capsule().stroke(borderColor, lineWidth: 0.7))
            )
            .offset(y: 3.5)
    }

    // MARK: - Bottom-Center Compact Onboarding Guide Pill (Never blocks the swimming shark!)
    private var onboardingBottomBanner: some View {
        HStack(spacing: 7) {
            if vm.onboardingStep == .EAT_SMALL_FISH {
                Text("🎯")
                    .font(.system(size: 11))
                Text(vm.t("onboard_step1_title"))
                    .font(.system(size: 10, weight: .black))
                    .foregroundColor(.cyan)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                Text("(\(vm.onboardingEatCount)/3)")
                    .font(.system(size: 10, weight: .black, design: .monospaced))
                    .foregroundColor(.yellow)
            } else if vm.onboardingStep == .HOLD_BOOST {
                Text("⚡")
                    .font(.system(size: 11))
                Text(vm.t("onboard_step2_title"))
                    .font(.system(size: 10, weight: .black))
                    .foregroundColor(.yellow)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                OnboardingBoostProgressLabel(telemetry: vm.telemetry)
            } else if vm.onboardingStep == .HANDS_ON_UPGRADE {
                Text("💪")
                    .font(.system(size: 11))
                Text(vm.t("onboard_step3_title"))
                    .font(.system(size: 10, weight: .black))
                    .foregroundColor(.mint)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            } else if vm.onboardingStep == .CELEBRATE {
                Text("🎉")
                    .font(.system(size: 11))
                Text(vm.t("onboard_done_title"))
                    .font(.system(size: 10, weight: .black))
                    .foregroundColor(.yellow)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }

            if vm.onboardingStep != .CELEBRATE {
                Button {
                    vm.skipOnboardingTutorial()
                } label: {
                    Text(vm.t("onboard_skip"))
                        .font(.system(size: 9, weight: .bold))
                        .foregroundColor(.white.opacity(0.9))
                        .padding(.horizontal, 6)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(Color.white.opacity(0.18)))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 11)
        .padding(.vertical, 4)
        .background(
            Capsule()
                .fill(Color(red: 2/255, green: 12/255, blue: 32/255).opacity(0.82))
                .overlay(Capsule().stroke(Color.cyan.opacity(0.5), lineWidth: 1))
        )
    }
}

/// Dedicated ~18Hz leaf view for Top-Center Unified Telemetry Pill so high-frequency combat score/coin/gene/depth updates
/// never trigger a root `ContentView` SwiftUI view-tree diff.
private struct HudTopTelemetryPillView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject var telemetry: HudTelemetryStore
    let isCompact: Bool

    var body: some View {
        let iconSz: CGFloat = isCompact ? 15 : 18
        let fontSz: CGFloat = isCompact ? 11 : 12.5

        HStack(spacing: isCompact ? 7 : 10) {
            Button {
                vm.openDiamondShop(tab: "DIAMOND_RECHARGE")
            } label: {
                HStack(spacing: 3) {
                    Text("💎").font(.system(size: isCompact ? 11 : 13))
                    Text("\(vm.save.bankedDiamonds)")
                        .foregroundColor(Color(red: 103/255, green: 232/255, blue: 249/255))
                }
            }
            .buttonStyle(.plain)
            Text("·").foregroundColor(.gray.opacity(0.6))
            HStack(spacing: 3) {
                UiAtlasIconView(iconKey: "UI_ICON_GENE", size: iconSz)
                Text("\(telemetry.bankedGenes)")
                    .foregroundColor(Color(red: 110/255, green: 231/255, blue: 183/255))
            }
            Text("·").foregroundColor(.gray.opacity(0.6))
            HStack(spacing: 3) {
                UiAtlasIconView(iconKey: "UI_ICON_COIN", size: iconSz)
                Text("\(telemetry.bankedCoins)")
                    .foregroundColor(Color(red: 253/255, green: 224/255, blue: 71/255))
            }
            Text("·").foregroundColor(.gray.opacity(0.6))
            TelemetryDepthReadoutView(telemetry: telemetry, iconSize: iconSz)
            Text("·").foregroundColor(.gray.opacity(0.6))
            // Golden Frenzy Charge (0/6 Golden Mutant Fish) - synced 1:1 with Web top telemetry pill
            HStack(spacing: 3) {
                UiAtlasIconView(iconKey: "UI_BTN_GOLD_FRENZY", size: iconSz)
                Text("\(vm.goldenMutantCharge)/\(vm.goldenMutantNeed)")
                    .foregroundColor(Color(red: 253/255, green: 224/255, blue: 71/255))
            }
        }
        .font(.system(size: fontSz, weight: .black, design: .monospaced))
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .background(
            Capsule()
                .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.62))
                .overlay(Capsule().stroke(Color.white.opacity(0.16), lineWidth: 1))
        )
    }
}
