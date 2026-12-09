// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "DeepseaEvolution",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .library(
            name: "DeepseaEvolutionCore",
            targets: ["DeepseaEvolutionCore"]
        )
    ],
    dependencies: [
        .package(url: "https://github.com/googleads/swift-package-manager-google-mobile-ads.git", from: "11.2.0")
    ],
    targets: [
        .target(
            name: "DeepseaEvolutionCore",
            dependencies: [
                .product(name: "GoogleMobileAds", package: "swift-package-manager-google-mobile-ads", condition: .when(platforms: [.iOS]))
            ],
            path: "DeepseaEvolution",
            exclude: [
                "Info.plist",
                "DeepseaEvolutionApp.swift",
                "PrivacyInfo.xcprivacy",
                "zh-Hans.lproj",
                "en.lproj"
            ],
            resources: [
                .copy("Resources/Assets")
            ]
        ),
        .testTarget(
            name: "DeepseaEvolutionTests",
            dependencies: ["DeepseaEvolutionCore"],
            path: "DeepseaEvolutionTests"
        )
    ]
)
