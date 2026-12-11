# 08 · iOS 原生 Swift 工程基线与待办清单

> **状态说明**：`[x]` 已完成 ｜ `[-]` 进行中 ｜ `[ ]` 待启动 ｜ **最后更新**：2026-12-11

## 1. 当前工程规模（`ios-native/`）

- **源码**：**29 个 App `.swift`** + `DeepseaEvolutionTests/GameRulesTests.swift`（**13 个 XCTest 方法**）。
- **模块划分**：`Core/` (5)、`Rendering/` (7)、`UI/` (5 视图 + `Components/` 3)、`State/` (2)、`Audio/` (2)、`Monetization/` (3: `GoogleAdMobManager.swift`、`StoreKitIAPManager.swift`、`GameCenterManager.swift`)、`Generated/` (1)、`DeepseaEvolutionApp.swift`。
- **资源束**：`Resources/Assets/` 共 **337 个文件**（WebP 图集/鲨鱼/猎物 + 7 份 `shared/configs/*.json` + `game_data.json`），外加 `Resources/DeepseaEvolution.storekit`、`DeepseaEvolution.entitlements` 与 V3-A 1024×1024 `AppIcon.appiconset/AppIcon.png`，全量注册于 `project.pbxproj`。

## 2. 任务状态总览

| 任务 | 状态 | 现行落盘结果 |
| :--- | :---: | :--- |
| **iOS-P0-1 · AdMob 生产配置与 ATT** | `[x]` | 抽离 `Monetization/GoogleAdMobManager.swift`：`#if DEBUG` 隔离 `GADSimulatorID`/测试单元、先 ATT 后 `GADMobileAds.start`、移除 Swizzling、严格 `adDidEarnReward && adDidDismiss` 发奖与频控持久化 |
| **iOS-P0-2 · 对齐 P1-2 真相机与深潜** | `[x]` | `GameRules.swift` / `OceanGameScene.swift` 清除双空间补丁，回归 1:1 世界坐标 + `cameraZoom 0.22` + Tier 0~4 碎石海床、`worldYToMeterDepth` 换算及浅海深潜提示 |
| **iOS-P0-3 · 包体瘦身与防 OOM** | `[x]` | 同步原生 WebP（清理旧图集）；`SpriteAtlasManager` 启动仅预热窗口鲨鱼 + 浅海猎物；预览走有界 `NSCache`、`maxResidentPreyTextures = 140` + `didReceiveMemoryWarningNotification` 淘汰 |
| **iOS-P1-1 · 稳态 60FPS 与批处理优化** | `[x]` | 18Hz `HudTelemetryStore` 隔离叶子视图；连续吞噬写入在 `GameViewModel` 内存中 $O(1)$ 批处理（0.28s 视图 / 3.0s 落盘）；`OceanFXSystem` 全改用共享纹理对象池 `SKSpriteNode` + $O(1)$ 飘字 + `Calendar` 日期无分配 |
| **iOS-P1-2 · 生命周期与 UIKit 多指** | `[x]` | `scenePhase` / `willResignActive` 自动静默暂停并冻结物理/归零输入；`MultiTouchControls.swift` 按 `UITouch` 隔离多指摇杆与冲刺 |
| **iOS-P1-3 · 上帝文件模块化拆解** | `[x]` | 全部文件拆入职责子目录，`SeabedTerrainBlockCache` 加 `NSLock` + `@unchecked Sendable` 并发保护 |
| **iOS-P1-4 · 原生音频与 BGM 闭环** | `[x]` | `OceanAudioEngine.swift` 1:1 对齐 Web 四主题 64 步自适应 BGM、`GOLDEN_FRENZY` Sidechain 防爆音滤波、启动加载期静音隔离、`AVAudioSession .ambient`、Nemesis 咆哮/心跳与 52ms/85ms 音效触觉节流 |
| **iOS-P2-1 · XCTest 原生单测** | `[x]` | `GameRulesTests.swift`（13 用例）覆盖 7 域配置契约、`game_data.json` 解码、真实体长比、9 阶海床碰撞、水深映射、200 并发地形缓存、王冠/进化门禁、StoreKit 2 交易防重发与 Game Center 成就/排行榜映射 |
| **iOS-P2-2 · 发行合规、Game Center、图鉴双端对齐与 StoreKit 2 钻石内购** | `[x]` | `PrivacyInfo.xcprivacy`、`en`/`zh-Hans` `InfoPlist.strings`、`DeepseaEvolution.entitlements`（Game Center Capability）、`GameCenterManager.swift`（6 大无限扩容排行榜 `high_score`/`max_depth_m`/`total_prey_eaten`/`mastery_crowns`/`shark_atlas_level`/`prey_atlas_mastery` + 14 项成就：12 项五阶生涯荣誉 + 2 项固定基线分母 `234` 猎物图鉴成就 `ach_prey_species_discovered`/`ach_prey_gold_mastery` 自动上报与原生看板入口）、`StoreKitIAPManager.swift` + `DeepseaEvolution.storekit`（6 档晶钻消耗型内购、首充双倍、实时本地化价格、`Transaction.updates`/`Transaction.unfinished` 自动监听核销、`transactionId` 防重发账本与恢复购买）、V3-A 全尺寸 1024×1024 无透明通道 `AppIcon.png` |

## 3. 待办清单 (`iOS-P2-2` 剩余项 & 真机复测)

- [ ] **iCloud 云存档**：接入 `NSUbiquitousKeyValueStore` 与单调并集冲突合并（`CloudSaveManager.swift`）。
- [x] **Game Center 榜单与成就**：配置 Xcode Game Center Capability（`DeepseaEvolution.entitlements`）并接入 `GameKit` 提交高分/最大水深/累计捕食/总王冠/鲨鱼图鉴总等级(`shark_atlas_level`)/猎物图鉴总星数(`prey_atlas_mastery`) **6 大无限扩容排行榜**及 **14 项成就**（12 项生涯荣誉 + 2 项固定 `234` 基线分母猎物图鉴收集成就，`GameCenterManager.swift`），严格受 Rule 7 试玩隔离守门。
- [x] **StoreKit 2 晶钻内购与恢复购买**：接入 6 档深海晶钻包（`com.deepsea.evolution.diamond_pack_60 ~ 6480`）的 StoreKit 2 原生购买、交易签名校验、防重复入账账本与未完结交易恢复（`StoreKitIAPManager.swift` + `DeepseaEvolution.storekit` + `DiamondAndGeneShopSheetView`）。
- [ ] **macOS 真机终验**：执行 `xcodebuild test` 全量跑通 13 项 XCTest，用 Time Profiler / Allocations 实测真机内存峰值、Instruments 发热与 Sandbox IAP。
