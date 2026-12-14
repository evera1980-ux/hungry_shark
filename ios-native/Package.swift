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
    dependencies: [],
    targets: [
        .target(
            name: "DeepseaEvolutionCore",
            dependencies: [],
            path: "DeepseaEvolution",
            exclude: [
                "Info.plist",
                "LaunchScreen.storyboard",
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
