import SwiftUI

// MARK: - Hex Color Helper
extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&int)
        let r, g, b: UInt64
        switch cleaned.count {
        case 6:
            (r, g, b) = ((int >> 16) & 0xFF, (int >> 8) & 0xFF, int & 0xFF)
        default:
            (r, g, b) = (56, 189, 248)
        }
        self.init(
            .sRGB,
            red: Double(r) / 255.0,
            green: Double(g) / 255.0,
            blue: Double(b) / 255.0,
            opacity: 1.0
        )
    }
}

// MARK: - 1. Reusable Sprite Atlas UI Components (1:1 parity with src/components/UiAtlasIcon.tsx)

public struct UiAtlasIconView: View {
    public let iconKey: String
    public var size: CGFloat = 28
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public var body: some View {
        let _ = atlasManager.atlasRevision
        if let img = atlasManager.uiIconImage(for: iconKey) {
            Image(uiImage: img)
                .resizable()
                .interpolation(.high)
                .scaledToFit()
                .frame(width: size, height: size)
        } else {
            Circle()
                .fill(Color.cyan.opacity(0.35))
                .frame(width: size, height: size)
        }
    }
}

public struct SharkPreviewView: View {
    public let form: SharkFormConfig
    public var width: CGFloat = 120
    public var height: CGFloat = 68
    public var locked: Bool = false
    public var silhouette: Bool = false
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public var body: some View {
        let _ = atlasManager.atlasRevision
        if let img = atlasManager.sharkUIImage(for: form.spriteKey) {
            Image(uiImage: img)
                .resizable()
                .interpolation(.high)
                .scaledToFit()
                .frame(width: width, height: height)
                .brightness(silhouette ? -1.0 : (locked ? -0.55 : 0.0))
                .saturation(silhouette ? 0.0 : (locked ? 0.15 : 1.0))
                .opacity(silhouette ? 0.92 : (locked ? 0.72 : 1.0))
        } else {
            RoundedRectangle(cornerRadius: 8)
                .fill(Color(hex: form.primaryColorHex).opacity(0.4))
                .frame(width: width, height: height)
        }
    }
}

public struct PreyPreviewView: View {
    public let prey: PreyTierConfig
    public var width: CGFloat = 120
    public var height: CGFloat = 68
    public var silhouette: Bool = false
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public var body: some View {
        let _ = atlasManager.atlasRevision
        if let img = atlasManager.preyUIImage(for: prey.id) {
            Image(uiImage: img)
                .resizable()
                .interpolation(.high)
                .scaledToFit()
                .frame(width: width, height: height)
                .brightness(silhouette ? -1.0 : 0.0)
                .saturation(silhouette ? 0.0 : 1.0)
                .opacity(silhouette ? 0.92 : 1.0)
        } else {
            RoundedRectangle(cornerRadius: 8)
                .fill(Color(hex: prey.primaryColorHex).opacity(0.35))
                .frame(width: width, height: height)
        }
    }
}

private struct BannerPressButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.95 : 1.0)
            .brightness(configuration.isPressed ? 0.08 : 0.0)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}

/// Unified zero-ellipsis horizontal ping-pong marquee modifier for iOS SwiftUI.
/// - Preserves 100% full font size (never shrinks text or truncates with `...`).
/// - Non-greedy sizing: hugs natural text width when it fits (safe inside centered `HStack { Icon; Text }`),
///   and constrains to available width + smoothly ping-pong scrolls when wider than the container.
/// - Masks strictly horizontally (`padding(.vertical, -20)`) so vertical neon glows & shadows are never clipped.
public struct AutoMarqueeModifier: ViewModifier {
    public var alignment: Alignment

    @State private var containerWidth: CGFloat = 0
    @State private var textWidth: CGFloat = 0
    @State private var offsetX: CGFloat = 0

    private var overflow: CGFloat {
        guard containerWidth > 1, textWidth > 1 else { return 0 }
        let diff = ceil(textWidth - containerWidth)
        return diff > 1.5 ? diff : 0
    }

    private var isOverflowing: Bool {
        overflow > 0
    }

    private var marqueeTaskId: Int {
        Int(overflow.rounded())
    }

    public func body(content: Content) -> some View {
        content
            .lineLimit(1)
            .opacity(0)
            .background(
                GeometryReader { containerGeo in
                    Color.clear
                        .onAppear {
                            let w = containerGeo.size.width
                            if abs(containerWidth - w) > 0.5 { containerWidth = w }
                        }
                        .onChange(of: containerGeo.size.width) { newW in
                            if abs(containerWidth - newW) > 0.5 { containerWidth = newW }
                        }
                }
            )
            .overlay(alignment: isOverflowing ? .leading : alignment) {
                content
                    .fixedSize(horizontal: true, vertical: false)
                    .background(
                        GeometryReader { textGeo in
                            Color.clear
                                .onAppear {
                                    let w = textGeo.size.width
                                    if abs(textWidth - w) > 0.5 { textWidth = w }
                                }
                                .onChange(of: textGeo.size.width) { newW in
                                    if abs(textWidth - newW) > 0.5 { textWidth = wOrZero(newW) }
                                }
                        }
                    )
                    .offset(x: isOverflowing ? offsetX : 0)
            }
            .mask(Rectangle().padding(.vertical, -20))
            .task(id: marqueeTaskId) {
                await MainActor.run { offsetX = 0 }
                let dist = overflow
                guard dist > 1.5 else { return }
                let travelSec = max(1.25, min(3.8, Double(dist) / 36.0))
                let dwellNs: UInt64 = 750_000_000
                let travelNs = UInt64(travelSec * 1_000_000_000)
                while !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: dwellNs)
                    if Task.isCancelled { break }
                    await MainActor.run {
                        withAnimation(.easeInOut(duration: travelSec)) {
                            offsetX = -dist
                        }
                    }
                    try? await Task.sleep(nanoseconds: travelNs + dwellNs)
                    if Task.isCancelled { break }
                    await MainActor.run {
                        withAnimation(.easeInOut(duration: travelSec)) {
                            offsetX = 0
                        }
                    }
                    try? await Task.sleep(nanoseconds: travelNs)
                }
            }
    }

    private func wOrZero(_ value: CGFloat) -> CGFloat {
        value.isFinite ? max(0, value) : 0
    }
}

public extension View {
    /// Replaces `.lineLimit(1)` ellipsis truncation with smooth left-right ping-pong horizontal scrolling.
    func autoMarquee(alignment: Alignment = .center) -> some View {
        modifier(AutoMarqueeModifier(alignment: alignment))
    }
}

/// Full-width single-line banner text that preserves 100% full font size and zero ellipsis truncation,
/// staying stationary when it fits and smoothly ping-pong scrolling horizontally when wider than the container.
public struct AutoMarqueeBannerText: View {
    public let text: String
    public let fontSize: CGFloat
    public let fontWeight: Font.Weight
    public let color: Color
    public let shadowRadius: CGFloat
    public var alignment: Alignment = .leading

    @State private var textWidth: CGFloat = 0
    @State private var containerWidth: CGFloat = 0
    @State private var offsetX: CGFloat = 0

    public init(
        text: String,
        fontSize: CGFloat,
        fontWeight: Font.Weight = .black,
        color: Color = .white,
        shadowRadius: CGFloat = 2,
        alignment: Alignment = .leading
    ) {
        self.text = text
        self.fontSize = fontSize
        self.fontWeight = fontWeight
        self.color = color
        self.shadowRadius = shadowRadius
        self.alignment = alignment
    }

    private var overflowDistance: CGFloat {
        guard containerWidth > 1, textWidth > 1 else { return 0 }
        let diff = ceil(textWidth - containerWidth)
        return diff > 1.5 ? diff : 0
    }

    private var marqueeTaskKey: String {
        "\(text)|\(Int(overflowDistance.rounded()))"
    }

    public var body: some View {
        let lineH = ceil(fontSize * 1.24)
        let isOverflowing = overflowDistance > 0
        GeometryReader { geo in
            let availW = max(1, geo.size.width)
            ZStack(alignment: isOverflowing ? .leading : alignment) {
                Text(text)
                    .font(.system(size: fontSize, weight: fontWeight))
                    .foregroundColor(color)
                    .shadow(color: .black.opacity(0.92), radius: shadowRadius, x: 0, y: 1)
                    .fixedSize(horizontal: true, vertical: false)
                    .background(
                        GeometryReader { textGeo in
                            Color.clear
                                .onAppear {
                                    let w = textGeo.size.width
                                    if abs(textWidth - w) > 0.5 { textWidth = w }
                                    if abs(containerWidth - availW) > 0.5 { containerWidth = availW }
                                }
                                .onChange(of: textGeo.size.width) { newW in
                                    if abs(textWidth - newW) > 0.5 { textWidth = newW }
                                    if abs(containerWidth - availW) > 0.5 { containerWidth = availW }
                                }
                        }
                    )
                    .offset(x: isOverflowing ? offsetX : 0)
            }
            .frame(width: availW, height: lineH, alignment: isOverflowing ? .leading : alignment)
            .mask(Rectangle().padding(.vertical, -16))
            .onAppear {
                if abs(containerWidth - availW) > 0.5 { containerWidth = availW }
            }
            .onChange(of: availW) { newAvailW in
                if abs(containerWidth - newAvailW) > 0.5 { containerWidth = newAvailW }
            }
        }
        .frame(height: lineH)
        .task(id: marqueeTaskKey) {
            await MainActor.run { offsetX = 0 }
            let dist = overflowDistance
            guard dist > 1.5 else { return }
            let travelSec = max(1.25, min(3.8, Double(dist) / 36.0))
            let dwellNs: UInt64 = 750_000_000
            let travelNs = UInt64(travelSec * 1_000_000_000)
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: dwellNs)
                if Task.isCancelled { break }
                await MainActor.run {
                    withAnimation(.easeInOut(duration: travelSec)) {
                        offsetX = -dist
                    }
                }
                try? await Task.sleep(nanoseconds: travelNs + dwellNs)
                if Task.isCancelled { break }
                await MainActor.run {
                    withAnimation(.easeInOut(duration: travelSec)) {
                        offsetX = 0
                    }
                }
                try? await Task.sleep(nanoseconds: travelNs)
            }
        }
    }
}

/// Home & HUD Horizontal Banner Button (`buttons_16e3a0cf.png`: UI_BAR_BTN_GREEN / BLUE / GOLD)
public struct UiBannerButtonView<LeftContent: View>: View {
    public let bannerKey: String // "UI_BAR_BTN_GREEN", "UI_BAR_BTN_BLUE", "UI_BAR_BTN_GOLD"
    public let title: String
    public let subtitle: String?
    public let badgeText: String?
    public let badgeCoins: Int?
    public let badgeGenes: Int?
    public var width: CGFloat = 168
    public var height: CGFloat = 55
    public let leftContent: () -> LeftContent
    public let action: () -> Void
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public init(
        bannerKey: String,
        title: String,
        subtitle: String? = nil,
        badgeText: String? = nil,
        badgeCoins: Int? = nil,
        badgeGenes: Int? = nil,
        width: CGFloat = 168,
        height: CGFloat = 55,
        @ViewBuilder leftContent: @escaping () -> LeftContent,
        action: @escaping () -> Void
    ) {
        self.bannerKey = bannerKey
        self.title = title
        self.subtitle = subtitle
        self.badgeText = badgeText
        self.badgeCoins = badgeCoins
        self.badgeGenes = badgeGenes
        self.width = width
        self.height = height
        self.leftContent = leftContent
        self.action = action
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let bgImg = atlasManager.uiBannerImage(for: bannerKey)
        let nativeAspect: CGFloat = {
            if let img = bgImg, img.size.height > 0, img.size.width > 0 {
                return img.size.width / img.size.height
            }
            return 410.0 / 140.0
        }()
        // Preserve exact native artwork aspect ratio inside (width, height) — never stretch or squash
        let renderW = min(width, height * nativeAspect)
        let renderH = renderW / nativeAspect
        let iconDiameter = renderH * 0.54
        let isGreen = bannerKey == "UI_BAR_BTN_GREEN"
        Button(action: action) {
            ZStack {
                // Opaque-alpha hit-catch base ensures taps register cleanly over SpriteView
                Color.black.opacity(0.001)

                if let bgImg = bgImg {
                    Image(uiImage: bgImg)
                        .resizable()
                        .interpolation(.high)
                        .scaledToFit()
                        .frame(width: renderW, height: renderH)
                        .allowsHitTesting(false)
                } else {
                    RoundedRectangle(cornerRadius: renderH * 0.36)
                        .fill(Color(red: 8/255, green: 32/255, blue: 62/255))
                        .frame(width: renderW, height: renderH)
                        .overlay(RoundedRectangle(cornerRadius: renderH * 0.36).stroke(Color.cyan, lineWidth: 2))
                        .allowsHitTesting(false)
                }

                if isGreen {
                    // Green Start button has its cyclone medallion baked into the left circle (~33% of width);
                    // center the label strictly in the right portion excluding the left circle [33%, 96%].
                    VStack(alignment: subtitle == nil ? .center : .leading, spacing: 1) {
                        AutoMarqueeBannerText(
                            text: title,
                            fontSize: max(12.0, min(16.0, renderH * 0.28)),
                            fontWeight: .black,
                            color: .white,
                            shadowRadius: 2,
                            alignment: subtitle == nil ? .center : .leading
                        )
                        if let sub = subtitle {
                            AutoMarqueeBannerText(
                                text: sub,
                                fontSize: max(7.5, min(10.0, renderH * 0.165)),
                                fontWeight: .heavy,
                                color: .white.opacity(0.92),
                                shadowRadius: 1.5
                            )
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: subtitle == nil ? .center : .leading)
                    .padding(.leading, renderW * 0.34)
                    .padding(.trailing, renderW * 0.18)
                    .frame(width: renderW, height: renderH)
                    .allowsHitTesting(false)
                } else {
                    HStack(spacing: 0) {
                        Color.clear
                            .frame(width: renderW * 0.085, height: renderH)

                        leftContent()
                            .frame(width: iconDiameter, height: iconDiameter)
                            .clipShape(Circle())

                        VStack(alignment: subtitle == nil ? .center : .leading, spacing: 1) {
                            AutoMarqueeBannerText(
                                text: title,
                                fontSize: max(10.5, min(14.5, renderH * 0.25)),
                                fontWeight: .black,
                                color: .white,
                                shadowRadius: 2,
                                alignment: subtitle == nil ? .center : .leading
                            )
                            if let sub = subtitle {
                                AutoMarqueeBannerText(
                                    text: sub,
                                    fontSize: max(7.5, min(10.0, renderH * 0.165)),
                                    fontWeight: .heavy,
                                    color: .white.opacity(0.92),
                                    shadowRadius: 1.5
                                )
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: subtitle == nil ? .center : .leading)
                        .padding(.leading, renderW * 0.055)
                        .padding(.trailing, renderW * 0.06)
                    }
                    .frame(width: renderW, height: renderH)
                    .allowsHitTesting(false)
                }
            }
            .frame(width: renderW, height: renderH)
            .contentShape(Rectangle())
            .overlay(alignment: .topTrailing) {
                if let c = badgeCoins, let g = badgeGenes {
                    HStack(spacing: 4) {
                        HStack(spacing: 1.5) {
                            UiAtlasIconView(iconKey: "UI_ICON_COIN", size: 9.5)
                            Text(GameRules.formatMetricNumber(c))
                        }
                        Text("·")
                            .foregroundColor(.gray)
                        HStack(spacing: 1.5) {
                            UiAtlasIconView(iconKey: "UI_ICON_GENE", size: 9.5)
                            Text(GameRules.formatMetricNumber(g))
                                .foregroundColor(Color(red: 110/255, green: 231/255, blue: 183/255))
                        }
                    }
                    .font(.system(size: 8.5, weight: .black, design: .monospaced))
                    .foregroundColor(Color(red: 254/255, green: 240/255, blue: 138/255))
                    .padding(.horizontal, 5.5)
                    .padding(.vertical, 1.5)
                    .background(
                        Capsule()
                            .fill(Color.black.opacity(0.88))
                            .overlay(Capsule().stroke(Color.yellow.opacity(0.65), lineWidth: 1))
                    )
                    .offset(x: -6, y: -7)
                    .allowsHitTesting(false)
                } else if let badge = badgeText {
                    Text(badge)
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(red: 254/255, green: 240/255, blue: 138/255))
                        .padding(.horizontal, 5.5)
                        .padding(.vertical, 1.5)
                        .background(
                            Capsule()
                                .fill(Color.black.opacity(0.88))
                                .overlay(Capsule().stroke(Color.yellow.opacity(0.65), lineWidth: 1))
                        )
                        .offset(x: -6, y: -7)
                        .allowsHitTesting(false)
                }
            }
        }
        .buttonStyle(BannerPressButtonStyle())
        .contentShape(Rectangle())
    }
}

/// Top-Left Frameless Avatar & Angled HP/Boost Bar (`buttons_16e3a0cf.png`: UI_PLATE_AVATAR_BAR)
public struct UiAvatarDataBarView: View {
    @ObservedObject var vm: GameViewModel
    @ObservedObject var telemetry: HudTelemetryStore
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared
    public var height: CGFloat = 68

    public init(vm: GameViewModel, height: CGFloat = 68) {
        self._vm = ObservedObject(wrappedValue: vm)
        self._telemetry = ObservedObject(wrappedValue: vm.telemetry)
        self.height = height
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let metrics = atlasManager.avatarBarHollowMetrics
        let safeAspect = metrics.aspectRatio.isFinite ? max(1.5, min(5.0, metrics.aspectRatio)) : 2.85
        let width = height * safeAspect
        let holeCx = width * (metrics.cxPct / 100.0)
        let holeCy = height * (metrics.cyPct / 100.0)
        let innerD = max(12.0, height * (metrics.innerDiaPctH / 100.0))
        let outerD = max(16.0, height * (metrics.outerDiaPctH / 100.0))

        let hpPct = max(0.0, min(1.0, telemetry.hp / max(1.0, telemetry.maxHp)))
        let ghostPct = max(hpPct, min(1.0, telemetry.ghostHpPct / 100.0))
        let energyPct = max(0.0, min(1.0, telemetry.energy / max(1.0, telemetry.maxEnergy)))
        let xpPct = max(0.0, min(1.0, Double(telemetry.xp) / Double(max(1, telemetry.xpRequired))))
        let nextTarget = GameRules.getNextEvolutionTarget(save: vm.save)
        let evoReady = nextTarget?.check.canUnlockNow ?? false

        Button {
            vm.playUiTick()
            vm.showEvolutionAtlas = true
        } label: {
            ZStack(alignment: .topLeading) {
                Color.black.opacity(0.001)
                // Layer 0: Deep Ocean Backdrop Disc inside the hollow ring
                Circle()
                    .fill(
                        RadialGradient(
                            colors: [Color(red: 14/255, green: 116/255, blue: 144/255), Color(red: 2/255, green: 6/255, blue: 23/255)],
                            center: .center,
                            startRadius: 2,
                            endRadius: innerD * 0.55
                        )
                    )
                    .frame(width: innerD * 1.06, height: innerD * 1.06)
                    .position(x: holeCx, y: holeCy)

                // Layer 1: Shark Avatar Clipped to Hollow Ring
                SharkPreviewView(form: vm.activeSharkForm, width: innerD * 0.96, height: innerD * 0.68)
                    .frame(width: innerD * 1.04, height: innerD * 1.04)
                    .clipShape(Circle())
                    .position(x: holeCx, y: holeCy)

                // Layer 2: Sliced Metallic Plate Frame (UI_PLATE_AVATAR_BAR)
                if let plateImg = atlasManager.uiBannerImage(for: "UI_PLATE_AVATAR_BAR") {
                    Image(uiImage: plateImg)
                        .resizable()
                        .interpolation(.high)
                        .frame(width: width, height: height)
                }

                // Layer 2.5: Circular Purple XP Progress Ring around outer rim
                Circle()
                    .trim(from: 0, to: CGFloat(xpPct))
                    .stroke(
                        LinearGradient(
                            colors: [Color.purple, Color(red: 232/255, green: 121/255, blue: 249/255), Color.cyan],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        style: StrokeStyle(lineWidth: 3.5, lineCap: .round)
                    )
                    .rotationEffect(.degrees(-90))
                    .frame(width: outerD * 1.08, height: outerD * 1.08)
                    .position(x: holeCx, y: holeCy)

                // Layer 3: Bottom-Left Bite Tier Shield Badge (UI_BADGE_TIER)
                ZStack {
                    UiAtlasIconView(iconKey: "UI_BADGE_TIER", size: outerD * 0.44)
                    Text("T\(vm.biteTier)")
                        .font(.system(size: max(8, outerD * 0.16), weight: .black, design: .rounded))
                        .foregroundColor(.white)
                        .shadow(color: .black, radius: 1.5)
                }
                .position(x: holeCx - outerD * 0.36, y: holeCy + outerD * 0.36)

                // Layer 3.1: Bottom-Right Level Pill (Lv.X)
                Text("Lv.\(vm.gameState == "playing" ? vm.inRunLevel : vm.activeUpgradeLevel)")
                    .font(.system(size: max(8, outerD * 0.16), weight: .black, design: .monospaced))
                    .foregroundColor(Color(red: 254/255, green: 240/255, blue: 138/255))
                    .padding(.horizontal, 4)
                    .padding(.vertical, 1)
                    .background(
                        Capsule()
                            .fill(Color(red: 2/255, green: 8/255, blue: 23/255).opacity(0.92))
                            .overlay(Capsule().stroke(Color.yellow.opacity(0.75), lineWidth: 1))
                    )
                    .position(x: holeCx + outerD * 0.34, y: holeCy + outerD * 0.38)

                // Layer 3.2: Top-Right Atlas Collection Progress Badge
                HStack(spacing: 2) {
                    Text(evoReady ? "🧬" : "📖")
                        .font(.system(size: 8))
                    Text("\(vm.save.unlockedSharkIds.count)/48")
                        .font(.system(size: 8, weight: .black, design: .monospaced))
                        .foregroundColor(evoReady ? Color(red: 167/255, green: 243/255, blue: 208/255) : Color.cyan)
                }
                .padding(.horizontal, 5)
                .padding(.vertical, 1.5)
                .background(
                    Capsule()
                        .fill(evoReady ? Color.green.opacity(0.85) : Color.black.opacity(0.88))
                        .overlay(Capsule().stroke(evoReady ? Color.mint : Color.cyan.opacity(0.55), lineWidth: 1))
                )
                .position(x: width * 0.82, y: height * 0.18)

                // Layer 4: Right-Side Skewed HP Bar + Energy Bar (left: 39.5%, right: 6.5%, top: 30%, bottom: 30%)
                let barW = width * 0.54
                let barH = height * 0.40
                VStack(alignment: .leading, spacing: 3) {
                    // Skewed HP Bar with Ghost Decay
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 3)
                            .fill(Color(red: 2/255, green: 8/255, blue: 24/255).opacity(0.92))
                            .frame(width: barW, height: barH * 0.54)
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Color.white.opacity(0.45))
                            .frame(width: barW * CGFloat(ghostPct), height: barH * 0.50)
                        RoundedRectangle(cornerRadius: 2)
                            .fill(
                                LinearGradient(
                                    colors: vm.frenzyActive
                                        ? [.yellow, .orange, .red]
                                        : (hpPct < 0.28 ? [.red, .orange] : [Color(red: 22/255, green: 163/255, blue: 74/255), Color(red: 74/255, green: 222/255, blue: 128/255)]),
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: barW * CGFloat(hpPct), height: barH * 0.50)
                        HStack(spacing: 2) {
                            Text(
                                vm.frenzyActive
                                    ? vm.t("hud_hp_frenzy_short")
                                    : (hpPct < 0.28 ? vm.t("hud_hp_low_short") : "HP")
                            )
                            .font(.system(size: 7.5, weight: .black))
                            .autoMarquee(alignment: .leading)
                            Spacer(minLength: 2)
                            Text("\(GameRules.formatMetricNumber(Int(telemetry.hp)))/\(GameRules.formatMetricNumber(Int(telemetry.maxHp)))")
                                .font(.system(size: 7.5, weight: .black, design: .monospaced))
                                .autoMarquee(alignment: .trailing)
                        }
                        .foregroundColor(.white)
                        .padding(.horizontal, 5)
                        .frame(width: barW)
                    }
                    // Skewed Boost Energy Bar
                    ZStack(alignment: .leading) {
                        RoundedRectangle(cornerRadius: 3)
                            .fill(Color(red: 2/255, green: 8/255, blue: 24/255).opacity(0.92))
                            .frame(width: barW, height: barH * 0.36)
                        RoundedRectangle(cornerRadius: 2)
                            .fill(
                                LinearGradient(
                                    colors: [Color(red: 2/255, green: 132/255, blue: 199/255), Color.cyan],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: barW * CGFloat(energyPct), height: barH * 0.32)
                        HStack(spacing: 2) {
                            Text("⚡ \(vm.t("hud_mobile_boost"))")
                                .font(.system(size: 6.5, weight: .black))
                                .foregroundColor(.cyan)
                                .autoMarquee(alignment: .leading)
                            Spacer(minLength: 2)
                            Text("\(Int(energyPct * 100))%")
                                .font(.system(size: 6.5, weight: .black, design: .monospaced))
                                .foregroundColor(.white)
                                .autoMarquee(alignment: .trailing)
                        }
                        .padding(.horizontal, 5)
                        .frame(width: barW)
                    }
                }
                .position(x: width * 0.665, y: height * 0.52)
            }
            .frame(width: width, height: height)
            .contentShape(Rectangle())
            .allowsHitTesting(true)
        }
        .buttonStyle(.plain)
        .contentShape(Rectangle())
    }
}

/// Sci-Fi Octagonal Button from `setting_83a7a273.png` (1:1 parity with Web `UiSettingButton` + unstretched end-caps)
public struct UiSettingButtonView: View {
    public let variantKey: String
    public let label: String
    public var sublabel: String? = nil
    public var sublabelCoins: Int? = nil
    public var sublabelGenes: Int? = nil
    public var badgeText: String? = nil
    public var customIconKey: String? = nil
    public var customIconText: String? = nil
    public var width: CGFloat = 148
    public var height: CGFloat = 46
    public var fontSizeOverride: CGFloat? = nil
    public var iconSizeOverride: CGFloat? = nil
    public var disabled: Bool = false
    public let action: () -> Void
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    private var isResume: Bool { variantKey == "SETTING_BTN_RESUME" }
    private var isEvolve: Bool { variantKey == "SETTING_BTN_EVOLVE" }
    private var isTutorial: Bool { variantKey == "SETTING_BTN_TUTORIAL" }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let bg = atlasManager.uiSettingImage(for: variantKey)

        // For baked-icon buttons (RESUME is 5-sliced to ~8.90:1; EVOLVE is native ~2.30:1),
        // strictly preserve native aspect ratio via scaledToFit so play triangle / DNA helix / bezels never distort.
        // For extracted-icon buttons (LANG, SOUND, TUTORIAL, RESTART, MAIN_MENU), use 3-slice horizontal capInsets
        // so both left & right 45° chamfered octagonal bezels stay 1:1 unstretched while filling exact grid column width!
        let usesFixedAspect = isResume || isEvolve
        let nativeAspect: CGFloat = {
            if let img = bg, img.size.height > 0, img.size.width > 0 {
                return img.size.width / img.size.height
            }
            return isResume ? 8.90 : (isEvolve ? 2.30 : (148.0 / 46.0))
        }()
        let renderW = usesFixedAspect ? min(width, height * nativeAspect) : width
        let renderH = usesFixedAspect ? (renderW / nativeAspect) : height

        let resolvedFontSize: CGFloat = {
            if let override = fontSizeOverride { return override }
            if isResume { return max(12, renderH * 0.34) }
            if isEvolve { return max(9.5, renderH * 0.29) }
            return max(9.5, renderH * 0.30)
        }()
        let resolvedIconSize: CGFloat = iconSizeOverride ?? max(11, renderH * 0.44)

        Button {
            if !disabled { action() }
        } label: {
            ZStack {
                Color.black.opacity(0.001)
                if let bg = bg {
                    if usesFixedAspect {
                        Image(uiImage: bg)
                            .resizable()
                            .interpolation(.high)
                            .scaledToFit()
                            .frame(width: renderW, height: renderH)
                            .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.72), radius: 5, x: 0, y: 2)
                            .allowsHitTesting(false)
                    } else if let cg = bg.cgImage, cg.height > 0, cg.width > 0 {
                        let displayScale = CGFloat(cg.height) / max(1.0, renderH)
                        let nativeWAtTargetH = CGFloat(cg.width) / displayScale
                        let capPt = min(renderH * 0.44, min(renderW, nativeWAtTargetH) * 0.42)
                        let scaledBg = UIImage(cgImage: cg, scale: displayScale, orientation: .up)
                        Image(uiImage: scaledBg)
                            .resizable(
                                capInsets: EdgeInsets(top: 0, leading: capPt, bottom: 0, trailing: capPt),
                                resizingMode: .stretch
                            )
                            .interpolation(.high)
                            .frame(width: renderW, height: renderH)
                            .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.72), radius: 5, x: 0, y: 2)
                            .allowsHitTesting(false)
                    } else {
                        Image(uiImage: bg)
                            .resizable()
                            .interpolation(.high)
                            .scaledToFit()
                            .frame(width: renderW, height: renderH)
                            .allowsHitTesting(false)
                    }
                } else {
                    RoundedRectangle(cornerRadius: 10)
                        .fill(Color(red: 12/255, green: 34/255, blue: 68/255))
                        .frame(width: renderW, height: renderH)
                        .allowsHitTesting(false)
                }

                // Foreground Content (1:1 alignment with Web UiSettingButton in UiAtlasIcon.tsx)
                if isResume {
                    // SETTING_BTN_RESUME: baked dark play triangle sits at ~36%..42.2%; text starts at left: 43.4%
                    HStack(spacing: 0) {
                        Text(label)
                            .font(.system(size: resolvedFontSize, weight: .heavy))
                            .tracking(0.5)
                            .foregroundColor(Color(red: 3/255, green: 34/255, blue: 21/255))
                            .shadow(color: Color(red: 167/255, green: 243/255, blue: 208/255).opacity(0.88), radius: 1.5, x: 0, y: 1)
                            .autoMarquee(alignment: .leading)
                        Spacer(minLength: 0)
                    }
                    .padding(.leading, renderW * 0.434)
                    .padding(.trailing, renderW * 0.06)
                    .frame(width: renderW, height: renderH)
                    .allowsHitTesting(false)
                } else if isEvolve {
                    // SETTING_BTN_EVOLVE: baked DNA double-helix sits at left ~34%; text centered in right 64%
                    Text(label)
                        .font(.system(size: resolvedFontSize, weight: .heavy))
                        .tracking(0.3)
                        .foregroundColor(Color(red: 4/255, green: 27/255, blue: 41/255))
                        .shadow(color: Color(red: 186/255, green: 230/255, blue: 253/255).opacity(0.85), radius: 1, x: 0, y: 1)
                        .autoMarquee(alignment: .center)
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.leading, renderW * 0.36)
                        .padding(.trailing, renderW * 0.06)
                        .frame(width: renderW, height: renderH)
                        .allowsHitTesting(false)
                } else {
                    // SETTING_BTN_LANG / SOUND / TUTORIAL / RESTART / MAIN_MENU:
                    // Extracted icon + label centered TOGETHER as a single horizontal unit (1:1 with Web!)
                    HStack(alignment: .center, spacing: max(4, resolvedIconSize * 0.36)) {
                        if let cKey = customIconKey, let customImg = atlasManager.uiIconImage(for: cKey) {
                            Image(uiImage: customImg)
                                .resizable()
                                .interpolation(.high)
                                .scaledToFit()
                                .frame(width: resolvedIconSize, height: resolvedIconSize)
                                .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.75), radius: 2, x: 0, y: 1)
                        } else if let custom = customIconText {
                            Text(custom)
                                .font(.system(size: resolvedIconSize * 0.85))
                        } else if let iconImg = atlasManager.uiSettingIconImage(for: variantKey) {
                            Image(uiImage: iconImg)
                                .resizable()
                                .interpolation(.high)
                                .scaledToFit()
                                .frame(width: resolvedIconSize, height: resolvedIconSize)
                                .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.75), radius: 2, x: 0, y: 1)
                        }

                        VStack(spacing: 0) {
                            Text(label)
                                .font(.system(size: resolvedFontSize, weight: .heavy))
                                .tracking(0.35)
                                .foregroundColor(
                                    isTutorial
                                        ? Color(red: 253/255, green: 230/255, blue: 138/255)
                                        : .white
                                )
                                .shadow(color: Color.black.opacity(0.95), radius: 1.5, x: 0, y: 1)
                                .shadow(color: Color.black.opacity(0.85), radius: 0.6, x: 0, y: 0)
                                .autoMarquee(alignment: .center)

                            if let c = sublabelCoins, let g = sublabelGenes {
                                HStack(spacing: 4) {
                                    HStack(spacing: 1) {
                                        UiAtlasIconView(iconKey: "UI_ICON_COIN", size: max(8.5, renderH * 0.20))
                                        Text("+\(GameRules.formatMetricNumber(c))")
                                            .foregroundColor(Color(hex: "FDE047"))
                                    }
                                    HStack(spacing: 1) {
                                        UiAtlasIconView(iconKey: "UI_ICON_GENE", size: max(8.5, renderH * 0.20))
                                        Text("+\(GameRules.formatMetricNumber(g))")
                                            .foregroundColor(Color(hex: "5BF0D5"))
                                    }
                                }
                                .font(.system(size: max(7.5, renderH * 0.17), weight: .bold, design: .monospaced))
                                .autoMarquee(alignment: .center)
                            } else if let sub = sublabel {
                                Text(sub)
                                    .font(.system(size: max(7.5, renderH * 0.17), weight: .bold))
                                    .foregroundColor(Color.cyan.opacity(0.92))
                                    .autoMarquee(alignment: .center)
                            }
                        }
                    }
                    .padding(.horizontal, renderW * 0.04)
                    .frame(width: renderW, height: renderH, alignment: .center)
                    .allowsHitTesting(false)
                }

                if let badge = badgeText {
                    Text(badge)
                        .font(.system(size: 8.5, weight: .black, design: .monospaced))
                        .foregroundColor(Color(red: 254/255, green: 240/255, blue: 138/255))
                        .padding(.horizontal, 5)
                        .padding(.vertical, 1.5)
                        .background(
                            Capsule()
                                .fill(Color.black.opacity(0.9))
                                .overlay(Capsule().stroke(Color.cyan.opacity(0.55), lineWidth: 1))
                        )
                        .position(x: renderW * 0.84, y: 3)
                        .allowsHitTesting(false)
                }
            }
            .frame(width: renderW, height: renderH)
            .contentShape(Rectangle())
            .opacity(disabled ? 0.45 : 1.0)
        }
        .buttonStyle(.plain)
        .contentShape(Rectangle())
    }
}

/// 5-Slice Widened Horizontal Shark Summary Banner Card (`SETTING_SHARK_CARD` from `setting_83a7a273.png`)
public struct UiSettingSharkCardView<RightContent: View>: View {
    public let form: SharkFormConfig
    public var width: CGFloat = 390
    public var height: CGFloat = 68
    public let rightContent: () -> RightContent
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public init(
        form: SharkFormConfig,
        width: CGFloat = 390,
        height: CGFloat = 68,
        @ViewBuilder rightContent: @escaping () -> RightContent
    ) {
        self.form = form
        self.width = width
        self.height = height
        self.rightContent = rightContent
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        ZStack {
            if let cardImg = atlasManager.uiSettingImage(for: "SETTING_SHARK_CARD") {
                Image(uiImage: cardImg)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: width, height: height)
                    .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.78), radius: 8, x: 0, y: 3)
            } else {
                RoundedRectangle(cornerRadius: 14)
                    .fill(Color(red: 7/255, green: 24/255, blue: 52/255))
                    .frame(width: width, height: height)
            }

            // Left Recessed Rectangular Avatar Window (Web-exact: left: 2.3%, width: 18.8%, top/bottom: 15%)
            SharkPreviewView(form: form, width: width * 0.172, height: height * 0.62)
                .frame(width: width * 0.188, height: height * 0.70)
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .position(x: width * 0.117, y: height * 0.50)

            // Right Content Slot (left: 23.2%, right: 2.6% -> width: 74.2%, center x: 60.3%)
            rightContent()
                .frame(width: width * 0.742, height: height * 0.80)
                .position(x: width * 0.603, y: height * 0.50)
        }
        .frame(width: width, height: height)
    }
}

/// Web-exact Pause Shark Summary Card (`UiSettingSharkCard` in `src/components/UiAtlasIcon.tsx`)
/// Left recessed rectangular avatar slot (`left: 2.3%, width: 18.8%`), center neon-purple shark name & subtitle (`left: 23.2%, right: 23.4%`),
/// and right-aligned `SETTING_BTN_EVOLVE` action slot (`right: 2.6%, width: 19.0%, top/bottom: 18.5%`).
public struct UiSettingPauseSharkCardView<ActionButton: View>: View {
    public let form: SharkFormConfig
    public let sharkName: String
    public let subtitle: String
    public let width: CGFloat
    public let height: CGFloat
    public let frameWidth: CGFloat
    public let onCardTap: () -> Void
    public let actionButton: (_ slotW: CGFloat, _ slotH: CGFloat) -> ActionButton
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public init(
        form: SharkFormConfig,
        sharkName: String,
        subtitle: String,
        width: CGFloat,
        height: CGFloat,
        frameWidth: CGFloat,
        onCardTap: @escaping () -> Void,
        @ViewBuilder actionButton: @escaping (_ slotW: CGFloat, _ slotH: CGFloat) -> ActionButton
    ) {
        self.form = form
        self.sharkName = sharkName
        self.subtitle = subtitle
        self.width = width
        self.height = height
        self.frameWidth = frameWidth
        self.onCardTap = onCardTap
        self.actionButton = actionButton
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let actionSlotW = width * 0.190
        let actionSlotH = height * 0.630

        ZStack {
            // Card Background + Full-Card Tap Target
            Button(action: onCardTap) {
                ZStack {
                    if let cardImg = atlasManager.uiSettingImage(for: "SETTING_SHARK_CARD") {
                        Image(uiImage: cardImg)
                            .resizable()
                            .interpolation(.high)
                            .scaledToFit()
                            .frame(width: width, height: height)
                            .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.78), radius: 8, x: 0, y: 3)
                    } else {
                        RoundedRectangle(cornerRadius: 12)
                            .fill(Color(red: 7/255, green: 24/255, blue: 52/255))
                            .frame(width: width, height: height)
                    }

                    // Left Recessed Rectangular Avatar Slot (left: 2.3%, width: 18.8%, top: 15%, bottom: 15%)
                    SharkPreviewView(form: form, width: width * 0.172, height: height * 0.62)
                        .frame(width: width * 0.188, height: height * 0.70)
                        .clipShape(RoundedRectangle(cornerRadius: 5))
                        .position(x: width * 0.117, y: height * 0.50)

                    // Center Shark Name (purple-magenta neon glow) + Body Level / Bite Tier Subtitle
                    // Web-exact: left: 23.2%, right: 23.4% -> width: 53.4%, center x: 49.9%
                    VStack(alignment: .leading, spacing: max(1.0, frameWidth * 0.002)) {
                        Text(sharkName)
                            .font(.system(size: frameWidth * 0.0295, weight: .heavy))
                            .foregroundColor(Color(red: 250/255, green: 245/255, blue: 255/255))
                            .shadow(color: Color(red: 217/255, green: 70/255, blue: 239/255).opacity(0.92), radius: 5, x: 0, y: 0)
                            .shadow(color: Color(red: 168/255, green: 85/255, blue: 247/255).opacity(0.68), radius: 9, x: 0, y: 0)
                            .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.95), radius: 2, x: 0, y: 1.5)
                            .autoMarquee(alignment: .leading)

                        Text(subtitle)
                            .font(.system(size: frameWidth * 0.0195, weight: .bold))
                            .foregroundColor(Color(red: 226/255, green: 232/255, blue: 240/255))
                            .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.95), radius: 2, x: 0, y: 1)
                            .autoMarquee(alignment: .leading)
                    }
                    .frame(width: width * 0.534, height: height * 0.80, alignment: .leading)
                    .position(x: width * 0.499, y: height * 0.50)
                }
                .frame(width: width, height: height)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            // Right Action Slot (SETTING_BTN_EVOLVE): right: 2.6%, width: 19.0%, top/bottom: 18.5% -> center x: 87.9%
            actionButton(actionSlotW, actionSlotH)
                .frame(width: actionSlotW, height: actionSlotH, alignment: .trailing)
                .position(x: width * 0.879, y: height * 0.50)
        }
        .frame(width: width, height: height)
    }
}

/// Sci-Fi Modal Frame (`SETTING_MODAL_FRAME` / `SETTING_MODAL_FRAME_CLEAN` from `setting_83a7a273.png`)
public struct UiSettingModalFrameView<Content: View>: View {
    public let title: String
    public var subtitle: String? = nil
    public var hideMedallion: Bool = false
    public var useWebExactInsets: Bool = false
    public var frameWidth: CGFloat = 500
    public var frameHeight: CGFloat = 335
    public let onClose: (() -> Void)?
    public let content: () -> Content
    @ObservedObject private var atlasManager = SpriteAtlasManager.shared

    public init(
        title: String,
        subtitle: String? = nil,
        hideMedallion: Bool = false,
        useWebExactInsets: Bool = false,
        frameWidth: CGFloat = 500,
        frameHeight: CGFloat = 335,
        onClose: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.title = title
        self.subtitle = subtitle
        self.hideMedallion = hideMedallion
        self.useWebExactInsets = useWebExactInsets
        self.frameWidth = frameWidth
        self.frameHeight = frameHeight
        self.onClose = onClose
        self.content = content
    }

    public var body: some View {
        let _ = atlasManager.atlasRevision
        let key = "SETTING_MODAL_FRAME_CLEAN"
        ZStack {
            if useWebExactInsets {
                // Layer 0: Web-exact Deep-Sea Dark Navy Interior Backdrop (left/right: 3%, top: 6%, bottom: 4%)
                RoundedRectangle(cornerRadius: frameWidth * 0.026)
                    .fill(
                        LinearGradient(
                            colors: [
                                Color(red: 16/255, green: 28/255, blue: 53/255).opacity(0.97),
                                Color(red: 11/255, green: 21/255, blue: 40/255).opacity(0.98),
                                Color(red: 7/255, green: 14/255, blue: 29/255).opacity(0.98)
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                    .shadow(color: Color.black.opacity(0.90), radius: 24, x: 0, y: 12)
                    .shadow(color: Color(red: 34/255, green: 211/255, blue: 238/255).opacity(0.20), radius: 16, x: 0, y: 0)
                    .frame(width: frameWidth * 0.94, height: frameHeight * 0.90)
                    .position(x: frameWidth * 0.50, y: frameHeight * 0.51)
            } else {
                // Legacy frosted dark ocean backdrop (GameOver settlement modal)
                RoundedRectangle(cornerRadius: 20)
                    .fill(
                        LinearGradient(
                            colors: [Color(red: 4/255, green: 20/255, blue: 46/255).opacity(0.95), Color(red: 2/255, green: 8/255, blue: 24/255).opacity(0.98)],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                    .frame(width: frameWidth * 0.80, height: frameHeight * 0.72)
                    .position(x: frameWidth * 0.50, y: frameHeight * 0.545)
            }

            // Layer 1: Sliced Sci-Fi Neon Metallic Frame + Top Trapezoidal Header Plate
            if let frameImg = atlasManager.uiSettingImage(for: key)
                ?? atlasManager.uiSettingImage(for: "SETTING_MODAL_FRAME") {
                Image(uiImage: frameImg)
                    .resizable()
                    .interpolation(.high)
                    .frame(width: frameWidth, height: frameHeight)
                    .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.92), radius: 18, x: 0, y: 8)
                    .allowsHitTesting(false)
            }

            // Layer 2A/2B: Centered Header Icon + Title Text inside Top Trapezoidal Plate
            if useWebExactInsets {
                HStack(alignment: .center, spacing: frameWidth * 0.0115) {
                    if !hideMedallion {
                        let badgeDia = frameWidth * 0.044
                        ZStack {
                            Circle()
                                .fill(
                                    LinearGradient(
                                        colors: [
                                            Color(red: 34/255, green: 211/255, blue: 238/255).opacity(0.25),
                                            Color(red: 12/255, green: 74/255, blue: 110/255).opacity(0.80)
                                        ],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                )
                                .overlay(
                                    Circle().stroke(
                                        Color(red: 103/255, green: 232/255, blue: 249/255).opacity(0.65),
                                        lineWidth: 1.0
                                    )
                                )
                                .shadow(color: Color(red: 34/255, green: 211/255, blue: 238/255).opacity(0.55), radius: 6, x: 0, y: 0)

                            HStack(spacing: frameWidth * 0.0048) {
                                Capsule()
                                    .fill(Color(red: 207/255, green: 250/255, blue: 254/255))
                                    .frame(width: frameWidth * 0.0055, height: frameWidth * 0.0185)
                                    .shadow(color: Color(red: 103/255, green: 232/255, blue: 249/255).opacity(0.95), radius: 3)
                                Capsule()
                                    .fill(Color(red: 207/255, green: 250/255, blue: 254/255))
                                    .frame(width: frameWidth * 0.0055, height: frameWidth * 0.0185)
                                    .shadow(color: Color(red: 103/255, green: 232/255, blue: 249/255).opacity(0.95), radius: 3)
                            }
                        }
                        .frame(width: badgeDia, height: badgeDia)
                    }

                    Text(title)
                        .font(.system(size: frameWidth * 0.0405, weight: .heavy))
                        .tracking(frameWidth * 0.004)
                        .foregroundColor(Color(red: 236/255, green: 254/255, blue: 255/255))
                        .shadow(color: Color(red: 56/255, green: 189/255, blue: 248/255).opacity(0.85), radius: 6, x: 0, y: 0)
                        .shadow(color: Color(red: 2/255, green: 6/255, blue: 23/255).opacity(0.95), radius: 2, x: 0, y: 1.5)
                        .autoMarquee(alignment: .center)
                }
                .frame(width: frameWidth * 0.48, height: frameHeight * 0.114)
                .position(x: frameWidth * 0.50, y: frameHeight * 0.079)
                .allowsHitTesting(false)
            } else {
                VStack(spacing: 1) {
                    HStack(alignment: .center, spacing: 6) {
                        if !hideMedallion {
                            ZStack {
                                Circle()
                                    .fill(Color.cyan.opacity(0.22))
                                    .overlay(Circle().stroke(Color.cyan.opacity(0.75), lineWidth: 1.2))
                                HStack(spacing: 2.5) {
                                    Capsule().fill(Color.white).frame(width: 2.2, height: 8.5)
                                    Capsule().fill(Color.white).frame(width: 2.2, height: 8.5)
                                }
                            }
                            .frame(width: max(16, frameHeight * 0.056), height: max(16, frameHeight * 0.056))
                        }
                        Text(title)
                            .font(.system(size: max(13, frameHeight * 0.048), weight: .black))
                            .foregroundColor(.white)
                            .shadow(color: .black, radius: 3, x: 0, y: 1)
                            .autoMarquee(alignment: .center)
                    }
                    if let sub = subtitle {
                        Text(sub)
                            .font(.system(size: max(8.5, frameHeight * 0.028), weight: .bold))
                            .foregroundColor(.cyan.opacity(0.88))
                            .autoMarquee(alignment: .center)
                    }
                }
                .frame(width: frameWidth * 0.48, height: frameHeight * 0.114)
                .position(x: frameWidth * 0.50, y: frameHeight * 0.080)
                .allowsHitTesting(false)
            }

            // Optional Top-Right Close Hotspot (only when onClose is provided)
            if let closeAction = onClose {
                Button(action: closeAction) {
                    Color.white.opacity(0.001)
                        .frame(width: frameWidth * 0.095, height: frameHeight * 0.135)
                }
                .position(x: frameWidth * 0.923, y: frameHeight * 0.113)
            }

            // Layer 2C: Inner Window Content Slot
            if useWebExactInsets {
                // Web-exact Pause insets: left/right: 4.6% (width 90.8%), top: 15.2%, bottom: 3.4% (height 81.4%, center y: 55.9%)
                content()
                    .frame(width: frameWidth * 0.908, height: frameHeight * 0.814)
                    .position(x: frameWidth * 0.50, y: frameHeight * 0.559)
            } else {
                content()
                    .frame(width: frameWidth * 0.77, height: frameHeight * 0.68)
                    .position(x: frameWidth * 0.50, y: frameHeight * 0.545)
            }
        }
        .frame(width: frameWidth, height: frameHeight)
    }
}
