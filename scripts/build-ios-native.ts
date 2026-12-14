/**
 * Cross-Platform Data, Assets & Xcode Project Sync Script (`npm run sync:ios` / `npm run build:ios`)
 *
 * Architecture (P2-2 Option 1 — Shared JSON Data Contract):
 * 1. Exports `shared/game_data.json` from Web TypeScript single source of truth (`src/game/sharedGameData.ts`).
 * 2. Syncs `shared/game_data.json` + PNG/JPG art assets into `ios-native/DeepseaEvolution/Resources/Assets/`.
 * 3. Generates `Assets.xcassets` launch catalog, `project.yml`, `Package.swift`, and validated `project.pbxproj`.
 *
 * IMPORTANT:
 * - Native Swift source files (`DeepseaEvolutionApp.swift`, `Generated/GameConfigGenerated.swift`,
 *   `Core/GameRules.swift`, `Rendering/SpriteAtlasManager.swift`, `Rendering/OceanGameScene.swift`,
 *   `UI/ContentView.swift`, and `Info.plist`) are independent first-class Xcode source files.
 * - This script NEVER overwrites Swift source code or `Info.plist`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildSharedGameData } from '../src/game/sharedGameData';
import { GOOGLE_ADS_CONFIG } from '../src/game/adManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SHARED_DIR = path.join(ROOT_DIR, 'shared');
const SHARED_CONFIGS_DIR = path.join(SHARED_DIR, 'configs');
const SHARED_JSON_PATH = path.join(SHARED_DIR, 'game_data.json');
const IOS_ROOT = path.join(ROOT_DIR, 'ios-native');
const APP_DIR = path.join(IOS_ROOT, 'DeepseaEvolution');
const TESTS_DIR = path.join(IOS_ROOT, 'DeepseaEvolutionTests');

/**
 * v1.0 App Store submission switch: disable GoogleMobileAds SDK linkage & ATT build keys.
 * Flip to `true` in v2.0 (alongside `GoogleAdMobManager.isAdsFeatureEnabled = true`) and re-run `npm run sync:ios`.
 */
const IOS_ADS_ENABLED = false;

const CANONICAL_SWIFT_FILES = [
  'DeepseaEvolutionApp.swift',
  'Generated/GameConfigGenerated.swift',
  'Core/GameRules.swift',
  'Rendering/SpriteAtlasManager.swift',
  'Rendering/OceanGameScene.swift',
  'UI/ContentView.swift',
] as const;

function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeFileIfChanged(filePath: string, content: string): boolean {
  if (fs.existsSync(filePath)) {
    const existing = fs.readFileSync(filePath, 'utf8');
    if (existing === content) return false;
  }
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function copyIfChanged(src: string, dst: string): boolean {
  if (fs.existsSync(dst)) {
    const sStat = fs.statSync(src);
    const dStat = fs.statSync(dst);
    if (sStat.size === dStat.size && fs.readFileSync(src).equals(fs.readFileSync(dst))) {
      return false;
    }
  }
  fs.copyFileSync(src, dst);
  return true;
}

function discoverSwiftSourceFiles(appDir: string): string[] {
  const discovered: string[] = [];

  const walk = (currentDir: string, relPrefix: string) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      if (
        entry.name.startsWith('.') ||
        entry.name === 'Resources' ||
        entry.name === 'Assets.xcassets' ||
        entry.name.endsWith('.lproj')
      ) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, relPath);
      } else if (entry.isFile() && entry.name.endsWith('.swift')) {
        discovered.push(relPath);
      }
    }
  };

  walk(appDir, '');

  // Preserve stable ordering for the 6 canonical Swift files, then sort any additional Xcode Swift files alphabetically.
  const canonicalSet = new Set<string>(CANONICAL_SWIFT_FILES);
  const missingCanonical = CANONICAL_SWIFT_FILES.filter((f) => !discovered.includes(f));
  if (missingCanonical.length > 0) {
    throw new Error(
      `[sync:ios] Missing required native Swift source files in ios-native/DeepseaEvolution/: ${missingCanonical.join(', ')}. ` +
        `This script no longer generates Swift source code from TS templates.`
    );
  }

  const extras = discovered.filter((f) => !canonicalSet.has(f)).sort();
  return [...CANONICAL_SWIFT_FILES, ...extras];
}

function discoverTestSwiftFiles(testsDir: string): string[] {
  if (!fs.existsSync(testsDir)) return [];
  const discovered: string[] = [];
  const walk = (currentDir: string, relPrefix: string) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(currentDir, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, relPath);
      } else if (entry.isFile() && entry.name.endsWith('.swift')) {
        discovered.push(relPath);
      }
    }
  };
  walk(testsDir, '');
  return discovered.sort();
}

function generateXcodeGenProjectYml(): string {
  return `name: DeepseaEvolution
options:
  bundleIdPrefix: com.deepsea
  deploymentTarget:
    iOS: "16.0"
  xcodeVersion: "15.0"${
    IOS_ADS_ENABLED
      ? `
packages:
  GoogleMobileAds:
    url: https://github.com/googleads/swift-package-manager-google-mobile-ads.git
    from: 11.2.0`
      : ''
  }
targets:
  DeepseaEvolution:
    type: application
    platform: iOS
    deploymentTarget: "16.0"
    sources:
      - path: DeepseaEvolution
        excludes:
          - "Resources/Assets/*.png"
          - "Resources/Assets/*.jpg"
          - "Resources/Assets/*.webp"
          - "Resources/Assets/*.json"
      - path: DeepseaEvolution/Resources/Assets
        type: folder
        buildPhase: resources${
          IOS_ADS_ENABLED
            ? `
    dependencies:
      - package: GoogleMobileAds
        product: GoogleMobileAds`
            : ''
        }
    info:
      path: DeepseaEvolution/Info.plist
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: com.deepsea.evolution
        MARKETING_VERSION: 1.0.0
        CURRENT_PROJECT_VERSION: 1
        SWIFT_VERSION: 5.9
        TARGETED_DEVICE_FAMILY: "1,2"
        OTHER_LDFLAGS: "-ObjC"
        GENERATE_INFOPLIST_FILE: YES
        INFOPLIST_FILE: DeepseaEvolution/Info.plist
        CODE_SIGN_ENTITLEMENTS: DeepseaEvolution/DeepseaEvolution.entitlements
        DEVELOPMENT_TEAM: 3N2FUK7M23
        CODE_SIGN_STYLE: Automatic
        COMPRESS_PNG_FILES: NO
        STRIP_PNG_TEXT: NO
        INFOPLIST_KEY_CFBundleDisplayName: "Deepsea:evolution"${
          IOS_ADS_ENABLED
            ? `
        INFOPLIST_KEY_GADApplicationIdentifier: "${GOOGLE_ADS_CONFIG.admobAppId}"
        INFOPLIST_KEY_NSUserTrackingUsageDescription: "Your data will be used to deliver personalized ads to you."`
            : ''
        }
    scheme:
      testTargets:
        - DeepseaEvolutionTests
      storeKitConfiguration: DeepseaEvolution/Resources/DeepseaEvolution.storekit
  DeepseaEvolutionTests:
    type: bundle.unit-test
    platform: iOS
    deploymentTarget: "16.0"
    sources:
      - path: DeepseaEvolutionTests
    dependencies:
      - target: DeepseaEvolution
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: com.deepsea.evolutionTests
        GENERATE_INFOPLIST_FILE: YES
        SWIFT_VERSION: 5.9
`;
}

function generatePackageSwift(): string {
  return `// swift-tools-version: 5.9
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
    dependencies: [${
      IOS_ADS_ENABLED
        ? `
        .package(url: "https://github.com/googleads/swift-package-manager-google-mobile-ads.git", from: "11.2.0")
    `
        : ''
    }],
    targets: [
        .target(
            name: "DeepseaEvolutionCore",
            dependencies: [${
              IOS_ADS_ENABLED
                ? `
                .product(name: "GoogleMobileAds", package: "swift-package-manager-google-mobile-ads", condition: .when(platforms: [.iOS]))
            `
                : ''
            }],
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
`;
}

function getResourceFileType(fileName: string): string {
  if (fileName.endsWith('.json')) return 'text.json';
  if (fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) return 'image.jpeg';
  if (fileName.endsWith('.webp')) return 'file';
  return 'image.png';
}

function generatePbxproj(swiftFiles: string[], assetFiles: string[], testSwiftFiles: string[]): string {
  // Valid Xcode 15/16 project.pbxproj referencing all discovered Swift files, Assets.xcassets,
  // PrivacyInfo.xcprivacy, bilingual InfoPlist.strings (en + zh-Hans), DeepseaEvolutionTests,
  // GoogleMobileAds Swift Package (minimumVersion = "11.2.0"),
  // AND every individual PNG/JPG/JSON resource (including game_data.json).
  const swiftEntries = swiftFiles.map((relPath, i) => {
    const fileName = path.basename(relPath);
    const idNum = i < 6 ? i + 1 : 100 + (i - 5);
    const idxHex = String(idNum).padStart(4, '0');
    const buildId = `A100${idxHex}2B00000000000001`;
    const fileRefId = `A200${idxHex}2B00000000000001`;
    const quotedPath = relPath.includes('/') ? `"${relPath}"` : relPath;
    return { relPath, fileName, buildId, fileRefId, quotedPath };
  });

  const swiftBuildFiles = swiftEntries
    .map(
      (s) =>
        `\t\t${s.buildId} /* ${s.fileName} in Sources */ = {isa = PBXBuildFile; fileRef = ${s.fileRefId} /* ${s.fileName} */; };`
    )
    .join('\n');

  const swiftFileRefs = swiftEntries
    .map(
      (s) =>
        `\t\t${s.fileRefId} /* ${s.fileName} */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ${s.quotedPath}; sourceTree = "<group>"; };`
    )
    .join('\n');

  const swiftGroupChildren = swiftEntries
    .map((s) => `\t\t\t\t${s.fileRefId} /* ${s.fileName} */,`)
    .join('\n');

  const swiftSourcePhaseEntries = swiftEntries
    .map((s) => `\t\t\t\t${s.buildId} /* ${s.fileName} in Sources */,`)
    .join('\n');

  const sortedAssets = [...assetFiles]
    .map((f) => f.trim())
    .filter(
      (f) =>
        f.length > 0 &&
        (f.endsWith('.webp') || f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.json'))
    )
    .sort();

  const assetBuildFiles = sortedAssets
    .map((f, i) => {
      const idxHex = String(i + 1).padStart(4, '0');
      return `\t\tB100${idxHex}2B00000000000001 /* ${f} in Resources */ = {isa = PBXBuildFile; fileRef = B200${idxHex}2B00000000000001 /* ${f} */; };`;
    })
    .join('\n');

  const assetFileRefs = sortedAssets
    .map((f, i) => {
      const idxHex = String(i + 1).padStart(4, '0');
      const fileType = getResourceFileType(f);
      return `\t\tB200${idxHex}2B00000000000001 /* ${f} */ = {isa = PBXFileReference; lastKnownFileType = ${fileType}; name = "${f}"; path = "DeepseaEvolution/Resources/Assets/${f}"; sourceTree = SOURCE_ROOT; };`;
    })
    .join('\n');

  const assetGroupChildren = sortedAssets
    .map((f, i) => {
      const idxHex = String(i + 1).padStart(4, '0');
      return `\t\t\t\tB200${idxHex}2B00000000000001 /* ${f} */,`;
    })
    .join('\n');

  const assetResourceEntries = sortedAssets
    .map((f, i) => {
      const idxHex = String(i + 1).padStart(4, '0');
      return `\t\t\t\tB100${idxHex}2B00000000000001 /* ${f} in Resources */,`;
    })
    .join('\n');

  const testEntries = testSwiftFiles.map((relPath, i) => {
    const fileName = path.basename(relPath);
    const idxHex = String(i + 1).padStart(4, '0');
    const buildId = `T100${idxHex}2B00000000000001`;
    const fileRefId = `T200${idxHex}2B00000000000001`;
    const quotedPath = relPath.includes('/') ? `"${relPath}"` : relPath;
    return { relPath, fileName, buildId, fileRefId, quotedPath };
  });

  const testBuildFiles = testEntries
    .map(
      (s) =>
        `\t\t${s.buildId} /* ${s.fileName} in Sources */ = {isa = PBXBuildFile; fileRef = ${s.fileRefId} /* ${s.fileName} */; };`
    )
    .join('\n');

  const testFileRefs = testEntries
    .map(
      (s) =>
        `\t\t${s.fileRefId} /* ${s.fileName} */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ${s.quotedPath}; sourceTree = "<group>"; };`
    )
    .join('\n');

  const testGroupChildren = testEntries
    .map((s) => `\t\t\t\t${s.fileRefId} /* ${s.fileName} */,`)
    .join('\n');

  const testSourcePhaseEntries = testEntries
    .map((s) => `\t\t\t\t${s.buildId} /* ${s.fileName} in Sources */,`)
    .join('\n');

  return `// !$*UTF8*$!
{
	archiveVersion = 1;
	classes = {
	};
	objectVersion = 56;
	objects = {

/* Begin PBXBuildFile section */
${swiftBuildFiles}
		A10000072B00000000000001 /* Assets in Resources */ = {isa = PBXBuildFile; fileRef = A20000072B00000000000001 /* Assets */; };
		A10000082B00000000000001 /* Assets.xcassets in Resources */ = {isa = PBXBuildFile; fileRef = A20000102B00000000000001 /* Assets.xcassets */; };${
      IOS_ADS_ENABLED
        ? `
		A10000092B00000000000001 /* GoogleMobileAds in Frameworks */ = {isa = PBXBuildFile; productRef = A99000022B00000000000001 /* GoogleMobileAds */; };`
        : ''
    }
		A100000A2B00000000000001 /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = A20000112B00000000000001 /* PrivacyInfo.xcprivacy */; };
		A100000B2B00000000000001 /* InfoPlist.strings in Resources */ = {isa = PBXBuildFile; fileRef = A20000122B00000000000001 /* InfoPlist.strings */; };
		A100000C2B00000000000001 /* LaunchScreen.storyboard in Resources */ = {isa = PBXBuildFile; fileRef = A20000172B00000000000001 /* LaunchScreen.storyboard */; };
${testBuildFiles}
${assetBuildFiles}
/* End PBXBuildFile section */

/* Begin PBXContainerItemProxy section */
		T70000012B00000000000001 /* PBXContainerItemProxy */ = {
			isa = PBXContainerItemProxy;
			containerPortal = A70000012B00000000000001 /* Project object */;
			proxyType = 1;
			remoteGlobalIDString = A50000012B00000000000001;
			remoteInfo = DeepseaEvolution;
		};
/* End PBXContainerItemProxy section */

/* Begin PBXFileReference section */
		A00000012B00000000000001 /* DeepseaEvolution.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = DeepseaEvolution.app; sourceTree = BUILT_PRODUCTS_DIR; };
		T00000012B00000000000001 /* DeepseaEvolutionTests.xctest */ = {isa = PBXFileReference; explicitFileType = wrapper.cfbundle; includeInIndex = 0; path = DeepseaEvolutionTests.xctest; sourceTree = BUILT_PRODUCTS_DIR; };
${swiftFileRefs}
${testFileRefs}
		A20000072B00000000000001 /* Assets */ = {isa = PBXFileReference; lastKnownFileType = folder; path = "Resources/Assets"; sourceTree = "<group>"; };
		A20000082B00000000000001 /* Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
		A20000102B00000000000001 /* Assets.xcassets */ = {isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; path = Assets.xcassets; sourceTree = "<group>"; };
		A20000112B00000000000001 /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };
		A20000132B00000000000001 /* en */ = {isa = PBXFileReference; lastKnownFileType = text.plist.strings; name = en; path = "en.lproj/InfoPlist.strings"; sourceTree = "<group>"; };
		A20000142B00000000000001 /* zh-Hans */ = {isa = PBXFileReference; lastKnownFileType = text.plist.strings; name = "zh-Hans"; path = "zh-Hans.lproj/InfoPlist.strings"; sourceTree = "<group>"; };
		A20000152B00000000000001 /* DeepseaEvolution.entitlements */ = {isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = DeepseaEvolution.entitlements; sourceTree = "<group>"; };
		A20000162B00000000000001 /* DeepseaEvolution.storekit */ = {isa = PBXFileReference; lastKnownFileType = text.json; path = "Resources/DeepseaEvolution.storekit"; sourceTree = "<group>"; };
		A20000172B00000000000001 /* LaunchScreen.storyboard */ = {isa = PBXFileReference; lastKnownFileType = file.storyboard; path = LaunchScreen.storyboard; sourceTree = "<group>"; };
${assetFileRefs}
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
		A30000012B00000000000001 /* Frameworks */ = {
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (${
        IOS_ADS_ENABLED
          ? `
				A10000092B00000000000001 /* GoogleMobileAds in Frameworks */,`
          : ''
      }
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
		T30000012B00000000000001 /* Frameworks */ = {
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
		A40000012B00000000000001 = {
			isa = PBXGroup;
			children = (
				A40000022B00000000000001 /* DeepseaEvolution */,
				T40000022B00000000000001 /* DeepseaEvolutionTests */,
				A40000032B00000000000001 /* Products */,
			);
			sourceTree = "<group>";
		};
		A40000022B00000000000001 /* DeepseaEvolution */ = {
			isa = PBXGroup;
			children = (
${swiftGroupChildren}
				A20000102B00000000000001 /* Assets.xcassets */,
				A20000072B00000000000001 /* Assets */,
				A40000042B00000000000001 /* BundledAssets */,
				A20000112B00000000000001 /* PrivacyInfo.xcprivacy */,
				A20000152B00000000000001 /* DeepseaEvolution.entitlements */,
				A20000162B00000000000001 /* DeepseaEvolution.storekit */,
				A20000172B00000000000001 /* LaunchScreen.storyboard */,
				A20000122B00000000000001 /* InfoPlist.strings */,
				A20000082B00000000000001 /* Info.plist */,
			);
			path = DeepseaEvolution;
			sourceTree = "<group>";
		};
		T40000022B00000000000001 /* DeepseaEvolutionTests */ = {
			isa = PBXGroup;
			children = (
${testGroupChildren}
			);
			path = DeepseaEvolutionTests;
			sourceTree = "<group>";
		};
		A40000042B00000000000001 /* BundledAssets */ = {
			isa = PBXGroup;
			children = (
${assetGroupChildren}
			);
			name = BundledAssets;
			sourceTree = "<group>";
		};
		A40000032B00000000000001 /* Products */ = {
			isa = PBXGroup;
			children = (
				A00000012B00000000000001 /* DeepseaEvolution.app */,
				T00000012B00000000000001 /* DeepseaEvolutionTests.xctest */,
			);
			name = Products;
			sourceTree = "<group>";
		};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		A50000012B00000000000001 /* DeepseaEvolution */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = A80000022B00000000000001 /* Build configuration list for PBXNativeTarget "DeepseaEvolution" */;
			buildPhases = (
				A60000012B00000000000001 /* Sources */,
				A30000012B00000000000001 /* Frameworks */,
				A60000022B00000000000001 /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = DeepseaEvolution;${
        IOS_ADS_ENABLED
          ? `
			packageProductDependencies = (
				A99000022B00000000000001 /* GoogleMobileAds */,
			);`
          : ''
      }
			productName = DeepseaEvolution;
			productReference = A00000012B00000000000001 /* DeepseaEvolution.app */;
			productType = "com.apple.product-type.application";
		};
		T50000012B00000000000001 /* DeepseaEvolutionTests */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = T80000022B00000000000001 /* Build configuration list for PBXNativeTarget "DeepseaEvolutionTests" */;
			buildPhases = (
				T60000012B00000000000001 /* Sources */,
				T30000012B00000000000001 /* Frameworks */,
				T60000022B00000000000001 /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
				T70000022B00000000000001 /* PBXTargetDependency */,
			);
			name = DeepseaEvolutionTests;
			productName = DeepseaEvolutionTests;
			productReference = T00000012B00000000000001 /* DeepseaEvolutionTests.xctest */;
			productType = "com.apple.product-type.bundle.unit-test";
		};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		A70000012B00000000000001 /* Project object */ = {
			isa = PBXProject;
			attributes = {
				BuildIndependentTargetsInParallel = 1;
				LastSwiftUpdateCheck = 1500;
				LastUpgradeCheck = 1500;
				TargetAttributes = {
					T50000012B00000000000001 = {
						TestTargetID = A50000012B00000000000001;
					};
				};
			};
			buildConfigurationList = A80000012B00000000000001 /* Build configuration list for PBXProject "DeepseaEvolution" */;
			compatibilityVersion = "Xcode 14.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			knownRegions = (
				en,
				zh_CN,
				"zh-Hans",
				Base,
			);
			mainGroup = A40000012B00000000000001;${
        IOS_ADS_ENABLED
          ? `
			packageReferences = (
				A99000012B00000000000001 /* XCRemoteSwiftPackageReference "swift-package-manager-google-mobile-ads" */,
			);`
          : ''
      }
			productRefGroup = A40000032B00000000000001 /* Products */;
			projectDirPath = "";
			projectRoot = "";
			targets = (
				A50000012B00000000000001 /* DeepseaEvolution */,
				T50000012B00000000000001 /* DeepseaEvolutionTests */,
			);
		};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		A60000022B00000000000001 /* Resources */ = {
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				A10000082B00000000000001 /* Assets.xcassets in Resources */,
				A10000072B00000000000001 /* Assets in Resources */,
				A100000A2B00000000000001 /* PrivacyInfo.xcprivacy in Resources */,
				A100000B2B00000000000001 /* InfoPlist.strings in Resources */,
				A100000C2B00000000000001 /* LaunchScreen.storyboard in Resources */,
${assetResourceEntries}
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
		T60000022B00000000000001 /* Resources */ = {
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXResourcesBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		A60000012B00000000000001 /* Sources */ = {
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
${swiftSourcePhaseEntries}
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
		T60000012B00000000000001 /* Sources */ = {
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
${testSourcePhaseEntries}
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXSourcesBuildPhase section */

/* Begin PBXTargetDependency section */
		T70000022B00000000000001 /* PBXTargetDependency */ = {
			isa = PBXTargetDependency;
			target = A50000012B00000000000001 /* DeepseaEvolution */;
			targetProxy = T70000012B00000000000001 /* PBXContainerItemProxy */;
		};
/* End PBXTargetDependency section */

/* Begin PBXVariantGroup section */
		A20000122B00000000000001 /* InfoPlist.strings */ = {
			isa = PBXVariantGroup;
			children = (
				A20000132B00000000000001 /* en */,
				A20000142B00000000000001 /* zh-Hans */,
			);
			name = InfoPlist.strings;
			sourceTree = "<group>";
		};
/* End PBXVariantGroup section */

/* Begin XCBuildConfiguration section */
		A90000012B00000000000001 /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				COPY_PHASE_STRIP = NO;
				DEBUG_INFORMATION_FORMAT = dwarf;
				ENABLE_STRICT_OBJC_MSGSEND = YES;
				ENABLE_TESTABILITY = YES;
				GCC_DYNAMIC_NO_PIC = NO;
				GCC_OPTIMIZATION_LEVEL = 0;
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				MTL_ENABLE_DEBUG_INFO = INCLUDE_SOURCE;
				ONLY_ACTIVE_ARCH = YES;
				OTHER_LDFLAGS = "-ObjC";
				SDKROOT = iphoneos;
				SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;
				SWIFT_OPTIMIZATION_LEVEL = "-Onone";
				SWIFT_VERSION = "5.0";
			};
			name = Debug;
		};
		A90000022B00000000000001 /* Release */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ALWAYS_SEARCH_USER_PATHS = NO;
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				COPY_PHASE_STRIP = NO;
				DEBUG_INFORMATION_FORMAT = "dwarf-with-dsym";
				ENABLE_NS_ASSERTIONS = NO;
				ENABLE_STRICT_OBJC_MSGSEND = YES;
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				MTL_ENABLE_DEBUG_INFO = NO;
				OTHER_LDFLAGS = "-ObjC";
				SDKROOT = iphoneos;
				SWIFT_COMPILATION_MODE = wholemodule;
				SWIFT_OPTIMIZATION_LEVEL = "-O";
				SWIFT_VERSION = "5.0";
				VALIDATE_PRODUCT = YES;
			};
			name = Release;
		};
		A90000032B00000000000001 /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
				CODE_SIGN_ENTITLEMENTS = "DeepseaEvolution/DeepseaEvolution.entitlements";
				CODE_SIGN_STYLE = Automatic;
				COMPRESS_PNG_FILES = NO;
				CURRENT_PROJECT_VERSION = 1;
				DEVELOPMENT_TEAM = 3N2FUK7M23;
				GENERATE_INFOPLIST_FILE = YES;
				INFOPLIST_FILE = "DeepseaEvolution/Info.plist";
				INFOPLIST_KEY_CFBundleDisplayName = "Deepsea:evolution";${
          IOS_ADS_ENABLED
            ? `
				INFOPLIST_KEY_GADApplicationIdentifier = "${GOOGLE_ADS_CONFIG.admobAppId}";
				INFOPLIST_KEY_NSUserTrackingUsageDescription = "Your data will be used to deliver personalized ads to you.";`
            : ''
        }
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				LD_RUNPATH_SEARCH_PATHS = (
					"$(inherited)",
					"@executable_path/Frameworks",
				);
				MARKETING_VERSION = "1.0.0";
				OTHER_LDFLAGS = "-ObjC";
				PRODUCT_BUNDLE_IDENTIFIER = "com.deepsea.evolution";
				PRODUCT_NAME = "$(TARGET_NAME)";
				STRIP_PNG_TEXT = NO;
				SWIFT_EMIT_LOC_STRINGS = YES;
				SWIFT_VERSION = "5.0";
				TARGETED_DEVICE_FAMILY = "1,2";
			};
			name = Debug;
		};
		A90000042B00000000000001 /* Release */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
				CODE_SIGN_ENTITLEMENTS = "DeepseaEvolution/DeepseaEvolution.entitlements";
				CODE_SIGN_STYLE = Automatic;
				COMPRESS_PNG_FILES = NO;
				CURRENT_PROJECT_VERSION = 1;
				DEVELOPMENT_TEAM = 3N2FUK7M23;
				GENERATE_INFOPLIST_FILE = YES;
				INFOPLIST_FILE = "DeepseaEvolution/Info.plist";
				INFOPLIST_KEY_CFBundleDisplayName = "Deepsea:evolution";${
          IOS_ADS_ENABLED
            ? `
				INFOPLIST_KEY_GADApplicationIdentifier = "${GOOGLE_ADS_CONFIG.admobAppId}";
				INFOPLIST_KEY_NSUserTrackingUsageDescription = "Your data will be used to deliver personalized ads to you.";`
            : ''
        }
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				LD_RUNPATH_SEARCH_PATHS = (
					"$(inherited)",
					"@executable_path/Frameworks",
				);
				MARKETING_VERSION = "1.0.0";
				OTHER_LDFLAGS = "-ObjC";
				PRODUCT_BUNDLE_IDENTIFIER = "com.deepsea.evolution";
				PRODUCT_NAME = "$(TARGET_NAME)";
				STRIP_PNG_TEXT = NO;
				SWIFT_EMIT_LOC_STRINGS = YES;
				SWIFT_VERSION = "5.0";
				TARGETED_DEVICE_FAMILY = "1,2";
			};
			name = Release;
		};
		T90000032B00000000000001 /* Debug */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				BUNDLE_LOADER = "$(TEST_HOST)";
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = 1;
				DEVELOPMENT_TEAM = 3N2FUK7M23;
				GENERATE_INFOPLIST_FILE = YES;
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				LD_RUNPATH_SEARCH_PATHS = (
					"$(inherited)",
					"@executable_path/Frameworks",
					"@loader_path/Frameworks",
				);
				MARKETING_VERSION = "1.0.0";
				PRODUCT_BUNDLE_IDENTIFIER = "com.deepsea.evolutionTests";
				PRODUCT_NAME = "$(TARGET_NAME)";
				SWIFT_EMIT_LOC_STRINGS = NO;
				SWIFT_VERSION = "5.0";
				TARGETED_DEVICE_FAMILY = "1,2";
				TEST_HOST = "$(BUILT_PRODUCTS_DIR)/DeepseaEvolution.app/DeepseaEvolution";
			};
			name = Debug;
		};
		T90000042B00000000000001 /* Release */ = {
			isa = XCBuildConfiguration;
			buildSettings = {
				BUNDLE_LOADER = "$(TEST_HOST)";
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = 1;
				DEVELOPMENT_TEAM = 3N2FUK7M23;
				GENERATE_INFOPLIST_FILE = YES;
				IPHONEOS_DEPLOYMENT_TARGET = "16.0";
				LD_RUNPATH_SEARCH_PATHS = (
					"$(inherited)",
					"@executable_path/Frameworks",
					"@loader_path/Frameworks",
				);
				MARKETING_VERSION = "1.0.0";
				PRODUCT_BUNDLE_IDENTIFIER = "com.deepsea.evolutionTests";
				PRODUCT_NAME = "$(TARGET_NAME)";
				SWIFT_EMIT_LOC_STRINGS = NO;
				SWIFT_VERSION = "5.0";
				TARGETED_DEVICE_FAMILY = "1,2";
				TEST_HOST = "$(BUILT_PRODUCTS_DIR)/DeepseaEvolution.app/DeepseaEvolution";
			};
			name = Release;
		};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		A80000012B00000000000001 /* Build configuration list for PBXProject "DeepseaEvolution" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				A90000012B00000000000001 /* Debug */,
				A90000022B00000000000001 /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
		A80000022B00000000000001 /* Build configuration list for PBXNativeTarget "DeepseaEvolution" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				A90000032B00000000000001 /* Debug */,
				A90000042B00000000000001 /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
		T80000022B00000000000001 /* Build configuration list for PBXNativeTarget "DeepseaEvolutionTests" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
				T90000032B00000000000001 /* Debug */,
				T90000042B00000000000001 /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
/* End XCConfigurationList section */${
      IOS_ADS_ENABLED
        ? `

/* Begin XCRemoteSwiftPackageReference section */
		A99000012B00000000000001 /* XCRemoteSwiftPackageReference "swift-package-manager-google-mobile-ads" */ = {
			isa = XCRemoteSwiftPackageReference;
			repositoryURL = "https://github.com/googleads/swift-package-manager-google-mobile-ads.git";
			requirement = {
				kind = upToNextMajorVersion;
				minimumVersion = "11.2.0";
			};
		};
/* End XCRemoteSwiftPackageReference section */

/* Begin XCSwiftPackageProductDependency section */
		A99000022B00000000000001 /* GoogleMobileAds */ = {
			isa = XCSwiftPackageProductDependency;
			package = A99000012B00000000000001 /* XCRemoteSwiftPackageReference "swift-package-manager-google-mobile-ads" */;
			productName = GoogleMobileAds;
		};
/* End XCSwiftPackageProductDependency section */`
        : ''
    }
	};
	rootObject = A70000012B00000000000001 /* Project object */;
}
`;
}

/**
 * Validates that the generated project.pbxproj strictly conforms to Xcode's OpenStep PropertyList grammar:
 * 1. Pure ASCII only (prevents CFPropertyList encoding rejections).
 * 2. No unquoted multi-dot version numbers (e.g. minimumVersion = 11.2.0; or MARKETING_VERSION = 1.0.0;).
 * 3. No empty array elements / stray commas / balanced braces & parentheses.
 */
function validateOpenStepPbxproj(pbx: string): void {
  for (let i = 0; i < pbx.length; i++) {
    const code = pbx.charCodeAt(i);
    if (code > 127) {
      throw new Error(
        `[sync:ios] OpenStep Plist validation failed: Non-ASCII character (code ${code}) at offset ${i}`
      );
    }
  }
  const stripped = pbx.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/=\s*\d+\.\d+\.\d+\s*;/.test(stripped)) {
    throw new Error(
      `[sync:ios] OpenStep Plist validation failed: Unquoted semantic version detected in project.pbxproj`
    );
  }
  if (/,\s*,/.test(stripped) || /\(\s*,/.test(stripped)) {
    throw new Error(
      `[sync:ios] OpenStep Plist validation failed: Empty array item / stray comma detected in project.pbxproj`
    );
  }
  let braceDepth = 0;
  let parenDepth = 0;
  let inQuotes = false;
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (ch === '"' && stripped[i - 1] !== '\\') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === '{') braceDepth++;
      else if (ch === '}') braceDepth--;
      else if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth--;
      if (braceDepth < 0 || parenDepth < 0) {
        throw new Error(
          `[sync:ios] OpenStep Plist validation failed: Unbalanced delimiter at offset ${i}`
        );
      }
    }
  }
  if (inQuotes || braceDepth !== 0 || parenDepth !== 0) {
    throw new Error(
      `[sync:ios] OpenStep Plist validation failed: Unclosed quotes or delimiters (brace=${braceDepth}, paren=${parenDepth})`
    );
  }
}

function generateLaunchAssetsCatalog(appDir: string, srcAssetsDir: string): void {
  const xcassetsDir = path.join(appDir, 'Assets.xcassets');
  const appIconDir = path.join(xcassetsDir, 'AppIcon.appiconset');
  const launchBgDir = path.join(xcassetsDir, 'LaunchBg.colorset');
  const launchLogoDir = path.join(xcassetsDir, 'LaunchLogo.imageset');
  ensureDir(appIconDir);
  ensureDir(launchBgDir);
  ensureDir(launchLogoDir);

  writeFileIfChanged(
    path.join(xcassetsDir, 'Contents.json'),
    JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2) + '\n'
  );

  const iconCandidates = [
    path.join(srcAssetsDir, 'app_icon_1024.png'),
    path.join(srcAssetsDir, 'loading_mascot.png'),
  ];
  for (const candidate of iconCandidates) {
    if (fs.existsSync(candidate)) {
      copyIfChanged(candidate, path.join(appIconDir, 'AppIcon.png'));
      break;
    }
  }
  writeFileIfChanged(
    path.join(appIconDir, 'Contents.json'),
    JSON.stringify(
      {
        images: [
          {
            filename: 'AppIcon.png',
            idiom: 'universal',
            platform: 'ios',
            size: '1024x1024',
          },
        ],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2
    ) + '\n'
  );

  writeFileIfChanged(
    path.join(launchBgDir, 'Contents.json'),
    JSON.stringify(
      {
        colors: [
          {
            color: {
              'color-space': 'srgb',
              components: { alpha: '1.000', blue: '0x28', green: '0x15', red: '0x06' },
            },
            idiom: 'universal',
          },
          {
            appearances: [{ appearance: 'luminosity', value: 'dark' }],
            color: {
              'color-space': 'srgb',
              components: { alpha: '1.000', blue: '0x28', green: '0x15', red: '0x06' },
            },
            idiom: 'universal',
          },
        ],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2
    ) + '\n'
  );

  const iosBundledAssetsDir = path.join(appDir, 'Resources', 'Assets');
  const logoCandidates = [
    path.join(srcAssetsDir, 'loading_logo.png'),
    path.join(srcAssetsDir, 'title3_cae0290c.png'),
    path.join(iosBundledAssetsDir, 'loading_logo.png'),
    path.join(iosBundledAssetsDir, 'title3_cae0290c.png'),
  ];
  const srcLogoPath = logoCandidates.find((candidate) => fs.existsSync(candidate));

  const readPngSize = (filePath: string): { w: number; h: number } | null => {
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  };

  const resizePng = (src: string, dst: string, w: number, h: number): boolean => {
    const existing = readPngSize(dst);
    if (existing && existing.w === w && existing.h === h) {
      return true;
    }
    try {
      execFileSync('convert', [src, '-filter', 'Lanczos', '-resize', `${w}x${h}!`, dst], {
        stdio: 'ignore',
      });
      return true;
    } catch {
      // Fallback to macOS `sips`
      try {
        fs.copyFileSync(src, dst);
        execFileSync('sips', ['-z', String(h), String(w), dst], { stdio: 'ignore' });
        return true;
      } catch {
        return false;
      }
    }
  };

  // LaunchScreen.storyboard pins LaunchLogo across the safe-area width with contentMode="scaleAspectFit".
  // Keep full 1323x371 native pixels at @2x/@3x so edge-to-edge full-width rendering stays razor-sharp
  // on every iPhone (SE to 16 Pro Max) and iPad without upscaling blur.
  const variants: Array<{ filename: string; scale: '1x' | '2x' | '3x'; w: number; h: number }> = [
    { filename: 'loading_logo.png', scale: '1x', w: 662, h: 186 },
    { filename: 'loading_logo@2x.png', scale: '2x', w: 1323, h: 371 },
    { filename: 'loading_logo@3x.png', scale: '3x', w: 1323, h: 371 },
  ];

  let allResized = false;
  if (srcLogoPath) {
    allResized = variants.every((v) =>
      resizePng(srcLogoPath, path.join(launchLogoDir, v.filename), v.w, v.h)
    );
    if (!allResized) {
      // Safe fallback if neither ImageMagick nor sips is available: register raw 1323x371 at 3x (441x124pt)
      copyIfChanged(srcLogoPath, path.join(launchLogoDir, 'loading_logo@3x.png'));
    }
  }

  writeFileIfChanged(
    path.join(launchLogoDir, 'Contents.json'),
    JSON.stringify(
      {
        images: allResized
          ? variants.map((v) => ({
              filename: v.filename,
              idiom: 'universal',
              scale: v.scale,
            }))
          : [
              { idiom: 'universal', scale: '1x' },
              { idiom: 'universal', scale: '2x' },
              { filename: 'loading_logo@3x.png', idiom: 'universal', scale: '3x' },
            ],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2
    ) + '\n'
  );
}

function main(): void {
  ensureDir(SHARED_DIR);
  const assetsDst = path.join(APP_DIR, 'Resources', 'Assets');
  ensureDir(assetsDst);
  const xcodeprojDir = path.join(IOS_ROOT, 'DeepseaEvolution.xcodeproj');
  const xcworkspaceDir = path.join(xcodeprojDir, 'project.xcworkspace');
  ensureDir(xcodeprojDir);
  ensureDir(xcworkspaceDir);

  // Verify native Info.plist and Swift files exist (NEVER overwrite Swift code!)
  if (!fs.existsSync(path.join(APP_DIR, 'Info.plist'))) {
    throw new Error('[sync:ios] Missing ios-native/DeepseaEvolution/Info.plist.');
  }
  const swiftFiles = discoverSwiftSourceFiles(APP_DIR);
  const testSwiftFiles = discoverTestSwiftFiles(TESTS_DIR);

  // Clean stale Xcode user session caches (xcuserdata)
  for (const staleUserDir of [
    path.join(xcodeprojDir, 'xcuserdata'),
    path.join(xcworkspaceDir, 'xcuserdata'),
  ]) {
    if (fs.existsSync(staleUserDir)) {
      fs.rmSync(staleUserDir, { recursive: true, force: true });
    }
  }

  writeFileIfChanged(
    path.join(xcworkspaceDir, 'contents.xcworkspacedata'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<Workspace\n   version = "1.0">\n   <FileRef\n      location = "self:">\n   </FileRef>\n</Workspace>\n`
  );

  // Generate shared Xcode scheme pre-bound to DeepseaEvolution.storekit so StoreKit 2 payment sheets pop up immediately
  const sharedSchemesDir = path.join(xcodeprojDir, 'xcshareddata', 'xcschemes');
  ensureDir(sharedSchemesDir);
  writeFileIfChanged(
    path.join(sharedSchemesDir, 'DeepseaEvolution.xcscheme'),
    `<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "1500"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "A50000012B00000000000001"
               BuildableName = "DeepseaEvolution.app"
               BlueprintName = "DeepseaEvolution"
               ReferencedContainer = "container:DeepseaEvolution.xcodeproj">
            </BuildableReference>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES">
      <Testables>
         <TestableReference
            skipped = "NO">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "T50000012B00000000000001"
               BuildableName = "DeepseaEvolutionTests.xctest"
               BlueprintName = "DeepseaEvolutionTests"
               ReferencedContainer = "container:DeepseaEvolution.xcodeproj">
            </BuildableReference>
         </TestableReference>
      </Testables>
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "A50000012B00000000000001"
            BuildableName = "DeepseaEvolution.app"
            BlueprintName = "DeepseaEvolution"
            ReferencedContainer = "container:DeepseaEvolution.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
      <StoreKitConfigurationFileReference
         identifier = "../../DeepseaEvolution/Resources/DeepseaEvolution.storekit">
      </StoreKitConfigurationFileReference>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "A50000012B00000000000001"
            BuildableName = "DeepseaEvolution.app"
            BlueprintName = "DeepseaEvolution"
            ReferencedContainer = "container:DeepseaEvolution.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
`
  );

  // 1. Export cross-platform Shared JSON Data Contract (`shared/game_data.json` & `shared/configs/*.json` -> iOS Resources/Assets/)
  const payload = buildSharedGameData();
  const jsonContent = JSON.stringify(payload, null, 2) + '\n';
  writeFileIfChanged(SHARED_JSON_PATH, jsonContent);
  copyIfChanged(SHARED_JSON_PATH, path.join(assetsDst, 'game_data.json'));

  const expectedAssetFiles = new Set<string>([
    'game_data.json',
    // iOS-native hot-replaceable startup loading screen assets (preserved if present)
    'loading_background.png',
    'loading_logo.png',
    'loading_mascot.png',
  ]);

  if (fs.existsSync(SHARED_CONFIGS_DIR)) {
    for (const cfgFile of fs.readdirSync(SHARED_CONFIGS_DIR)) {
      if (!cfgFile.endsWith('.json')) continue;
      copyIfChanged(path.join(SHARED_CONFIGS_DIR, cfgFile), path.join(assetsDst, cfgFile));
      expectedAssetFiles.add(cfgFile);
    }
  }

  // 2. Sync compact WebP/PNG/JPG art assets (aistudio, 48 @3x sharks, 135 @3x prey + cyber_mine) & Launch Assets.xcassets
  // iOS 16+ ImageIO natively decodes WebP, shrinking Resources/Assets from ~61MB legacy PNGs to ~6MB.
  const srcAssetsDir = path.join(ROOT_DIR, 'public', 'assets', 'aistudio');
  generateLaunchAssetsCatalog(APP_DIR, srcAssetsDir);

  let syncedImageCount = 0;
  const syncAssetDir = (
    dirPath: string,
    predicate: (fileName: string) => boolean
  ): void => {
    if (!fs.existsSync(dirPath)) return;
    for (const file of fs.readdirSync(dirPath)) {
      if (!predicate(file)) continue;
      copyIfChanged(path.join(dirPath, file), path.join(assetsDst, file));
      expectedAssetFiles.add(file);
      syncedImageCount++;
    }
  };

  syncAssetDir(
    srcAssetsDir,
    (f) => f.endsWith('.webp') || f.endsWith('.png') || f.endsWith('.jpg')
  );
  syncAssetDir(
    path.join(ROOT_DIR, 'public', 'assets', 'sharks_3x'),
    (f) => f.endsWith('.webp') || f.endsWith('.png')
  );
  syncAssetDir(
    path.join(ROOT_DIR, 'public', 'assets', 'prey_140'),
    (f) => f.endsWith('@3x.webp') || f.endsWith('@3x.png')
  );

  // Prune obsolete legacy sprite sheets (sharks_ec921c3b, fish_24bdaa5a, fish2_fc857cfa),
  // retired non-fish prey, unused parallax PNGs, and stale PNG duplicates replaced by WebP.
  let prunedCount = 0;
  for (const existing of fs.readdirSync(assetsDst)) {
    if (!expectedAssetFiles.has(existing)) {
      fs.rmSync(path.join(assetsDst, existing), { force: true });
      prunedCount++;
    }
  }

  // 3. Refresh XcodeGen spec, Package.swift, and validated project.pbxproj
  writeFileIfChanged(path.join(IOS_ROOT, 'project.yml'), generateXcodeGenProjectYml());
  writeFileIfChanged(path.join(IOS_ROOT, 'Package.swift'), generatePackageSwift());

  const allBundledAssetFiles = fs
    .readdirSync(assetsDst)
    .filter(
      (f) => f.endsWith('.webp') || f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.json')
    );
  const pbxprojContent = generatePbxproj(swiftFiles, allBundledAssetFiles, testSwiftFiles);
  validateOpenStepPbxproj(pbxprojContent);
  writeFileIfChanged(path.join(xcodeprojDir, 'project.pbxproj'), pbxprojContent);

  try {
    const now = new Date();
    fs.utimesSync(assetsDst, now, now);
  } catch {
    // ignore utimes errors on read-only mounts
  }

  console.log(
    `[sync:ios] ✅ Exported shared/game_data.json (schema v${payload.schemaVersion}: ${payload.sharkForms.length} sharks, ${payload.preyTiers.length} prey, ${Object.keys(payload.i18n.zh).length} i18n keys)`
  );
  console.log(
    `[sync:ios] ✅ Synced ${syncedImageCount} WebP/PNG/JPG assets + game_data.json into ios-native/DeepseaEvolution/Resources/Assets/ (pruned ${prunedCount} obsolete legacy files)`
  );
  console.log(
    `[sync:ios] ✅ Updated project.pbxproj (${swiftFiles.length} app Swift sources, ${testSwiftFiles.length} test sources, ${allBundledAssetFiles.length} bundled resources)`
  );
  process.exit(0);
}

main();
