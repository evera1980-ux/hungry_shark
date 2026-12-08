# 01. 项目系统架构与模块职责

> **最后更新**：2026-12-04

## 1. 技术栈

- **Web**：React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `motion`（仅弹窗/边缘 HUD 入场）+ 原生 HTML5 Canvas 2D + Web Audio API。
- **配置真源**：[`shared/configs/*.json`](../shared/configs/) 7 域 JSON（Web TS、`tsconfig.json` `resolveJsonModule`、iOS `DomainConfigs.swift`、经济模拟器共用），外加 `shared/game_data.json` 跨端契约。
- **iOS 原生**：独立 Swift 5.9 + SpriteKit/Metal + SwiftUI 工程（`ios-native/HungrySharkEvolution/`：27 App Swift + 1 XCTest + 337 资源）。
- **测试**：`npx tsx --test src/game/rules.test.ts`（65 项）、`GameRulesTests.swift`（11 项 XCTest）。

## 2. 目录结构

```text
/
├── AGENTS.md / CLAUDE.md / README.md
├── package.json / tsconfig.json / vite.config.ts / .npmrc
├── public/assets/                     # Web 运行时 WebP 资源包（8.1 MB）
│   ├── aistudio/                      # UI 图集、深海科幻控制台、徽章、水幕、海床/生态/POI WebP（43 项）
│   ├── sharks_3x/                     # 48 阶鲨鱼 @3x.webp（1.1 MB）
│   └── prey_140/                      # 235 项 @3x.webp 猎物/水雷 + progress.json（236 文件，5.0 MB）
├── shared/
│   ├── configs/                       # 7 域数值真源
│   │   ├── world_and_progression_config.json
│   │   ├── economy_predation_config.json
│   │   ├── shark_evolution_config.json
│   │   ├── crown_mastery_config.json
│   │   ├── ads_and_monetization_config.json
│   │   ├── prey_ecology_config.json
│   │   └── retention_missions_achievements_config.json
│   └── game_data.json                 # Web -> iOS 共享静态导出契约
├── scripts/
│   ├── build-ios-native.ts            # npm run sync:ios（同步 JSON/资源与 pbxproj，不覆写 Swift）
│   ├── optimize-web-assets.ts         # npm run optimize:assets（离线预裁切与 WebP 编码）
│   ├── generate-abyss-prey-ai.ts      # npm run prey:generate-ai（PREY-301~400 AI 资产管线）
│   ├── build-sharks-3x.ts / build-seabed-strips.ts / build-ecology-sprites.ts / process-prey-140.ts / defringe-prey-sprites.ts
│   └── economy-simulator/             # 无头 Monte Carlo 经济模拟器
├── docs/                              # AGENTS.md + 00~09 + ECONOMY_BALANCE_IMPLEMENTATION_REPORT
├── src/
│   ├── main.tsx / index.css / App.tsx (薄编排容器)
│   ├── components/
│   │   ├── UiAtlasIcon.tsx / SharkEvolutionAtlasModal.tsx / PreyAtlasModal.tsx / DiamondAndGeneShopModal.tsx / MissionsAndAchievementsModal.tsx / SharkFormCanvasPreview.tsx / GoogleRewardedVideoAdOverlay.tsx
│   │   └── game/{DebugPanel,TitleScreen,InGameHud,PauseModal,GameOverModal}Overlay.tsx
│   └── game/
│       ├── config.ts / depthScale.ts / preyDatabase140.ts / sharkEvolutionConfig.ts
│       ├── rules.ts / rules.test.ts / retentionSystem.ts / adManager.ts / sharedGameData.ts / devEconomyAuditLogger.ts / i18n.ts / singleFileExporter.ts
│       ├── canvasRenderer.ts / spriteSheetManager.ts / parallaxBackground.ts / ecosystemSpawner.ts / infiniteWorldManager.ts / infiniteProgressionManager.ts / audio.ts
│       ├── sim/{types,SharkGameEngine,stepSimulation,renderOceanWorld}.ts
│       ├── worldGenerationSystem.ts   # 15 行兼容 Barrel 转发 src/game/world/*
│       └── world/{worldCore,terrainSystem,biomeSystem,ecologyAndPoi,chunkStateAndPersistence,worldAssetRegistry,seabedRenderer,worldRenderer,chunkLifecycleManager,worldDebug,proceduralWorldSystem}.ts
└── ios-native/HungrySharkEvolution/
    ├── HungrySharkEvolutionApp.swift
    ├── Core/{DevEconomyAuditLogger,DomainConfigs,GameRules,SeabedTerraceSystem,TerrainSystem}.swift
    ├── Generated/GameConfigGenerated.swift
    ├── Monetization/GoogleAdMobManager.swift
    ├── Audio/{HapticFeedbackManager,OceanAudioEngine}.swift
    ├── State/{GameViewModel,HudTelemetryStore}.swift
    ├── Rendering/{AtlasEnvironmentProcessor,AtlasUiSlicer,OceanFXSystem,OceanGameScene,PreySimulation,SeabedRenderer,SpriteAtlasManager}.swift
    └── UI/{ContentView,EvolutionAtlasSheetView,MissionsAndAchievementsSheetView,ModalsAndSkillFanViews,StartupLoadingView}.swift + Components/{AtlasUiKitViews,HudLeafViews,MultiTouchControls}.swift
```

## 3. 三层核心运行时架构

1. **纯函数规则层（零 DOM/副作用）**：`rules.ts`、`sharkEvolutionConfig.ts`、`retentionSystem.ts`、`depthScale.ts`、`preyDatabase140.ts`（iOS 对应 `Core/GameRules.swift` & `DomainConfigs.swift`）。
2. **60FPS 零 GC 仿真与渲染引擎**：`src/game/sim/SharkGameEngine.ts` + `stepSimulation.ts` + `renderOceanWorld.ts`（零 React 依赖；`particles` 220 / `pickups` 65 / `floatTexts` 36 预分配环形池；`breachedTerraceCells` 上限 512 LRU；`simClockMs` 在广告期间自动冻结；iOS 对应 `OceanGameScene.swift`、`OceanFXSystem.swift`、`PreySimulation.swift` 对象池复用与 30Hz 猎物形变节流）。
3. **声明式边缘 UI 层**：
   - Web：`App.tsx` 经 `SimEngineHost` 桥接，常规 120ms 节流同步 `hudState`，升级/进化/技能点击同帧立即同步。
   - iOS：高频数值经 `HudTelemetryStore`（~18Hz）推至叶子视图，连续吞噬任务计数/货币/深度更新在 `GameViewModel` 内存中 $O(1)$ 批处理（0.28s 视图同步 / 3.0s `JSONEncoder` 落盘）。

## 4. 跨局存档 (`SharkMetaSaveData`)

- **存储键**：Web `localStorage` `hungry_shark_evo_meta_v1` + 教程标记 `hungry_shark_tutorial_done_v1`（重温教程不重置 `onboardingGiftClaimed`）；iOS `UserDefaults`。
- **初始默认值来源**：`world_and_progression_config.json` `starterSaveDefaults` 与 `ads_and_monetization_config.json` `diamondShopConfig.starterDiamonds`（120 钻），由 `sharkEvolutionConfig.ts` `loadSharkMetaSave()` 与 Swift `GameRules.swift` `Codable init(from:)` 向后兼容补齐。
- **核心字段**：`version`, `bankedCoins`, `bankedGenes`, `bankedDiamonds`（钻石余额）, `unlockedSharkIds`, `selectedSharkId`, `sharkUpgradeLevels`, `bestInRunLevel`, `bestDepthReached`, `totalRunsPlayed`, `onboardingGiftClaimed`, `sharkBestScores`, `sharkMasteryTiers`, `dailyMissions`, `achievements`, `lifetimeStats`, `preyEatenCounts`（234 种猎物生态图鉴吞噬计数，三阶段门槛 `10 / 99 / 199`）, `claimedPreyGoldGeneIds`（已领取金框定额基因奖励的物种 ID 列表）, `firstRechargeClaimedIds`（已享受首充双倍的钻石档位 ID 列表）。
- **Trial 进度门控**：`isEligibleForPermanentProgress` / `getPermanentProgressEligibility` 允许 Trial 拾取金币/基因带回，禁止写入纪录、王冠、局内解锁升级切鲨、双倍结算、局数、每日悬赏、成就、猎物图鉴捕获计数与金框基因奖励领取（`allowEncyclopediaDiscovery`）。

## 5. 程序化海底世界与生态刷新

- **世界生成 (`src/game/world/*` 11 无环子模块 / `TerrainSystem.swift` & `SeabedTerraceSystem.swift`)**：
  - `worldCore`：Chunk `[3000×1500]` 左闭右开坐标、`WorldSeedService` 按 `'terrain' | 'flora' | 'fauna' | 'poi' | 'ambient'` 隔离随机流与稳定 ID。
  - `biomeSystem`：5 类水平宏区 `O(1)` 闭式选择 + $C^2$ 五次混合；`depthScale.ts` 5 层深度带（`worldY 0..20,000px ⇄ 0..11,000m`）。
  - `terrainSystem`：`getFloorDepthAt` / `getTerrainSlopeAt`（`<= 2.4`）、Chunk 接缝恒等、`SEABED_TERRACE_TIERS`（5 级两倍宽间距阶梯海床 `414..14200px` + 1.5 倍宽下潜洞口 + Tier 0~3 破壁与双向防穿透碰撞），渲染/碰撞/锚点单源共享。
  - `ecologyAndPoi` & `chunkStateAndPersistence` & `chunkLifecycleManager`：15 类生态对象、5 类跨 Chunk 唯一 POI、2ms 帧预算队列与 LRU 缓存；`seabedRenderer` / `worldRenderer` / `worldAssetRegistry` 负责 Catmull-Rom 细分海床与 4 层复合珊瑚礁渲染。
- **生态刷新 (`ecosystemSpawner.ts` & `PreySimulation.swift`)**：`prey_ecology_config.json` `spawnerRules` 控制同屏上限与群落生成；屏外刷怪 80% 朝屏内游入；85% 原生深度带过滤；`<= 520px` 阳光浅滩永久屏蔽水雷、主动掠食者、`Nemesis` 与深海巨兽。
