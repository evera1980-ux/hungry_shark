# 08 · iOS 原生 Swift 工程基线与待办清单

> **状态说明**：`[x]` 已完成 ｜ `[-]` 进行中 ｜ `[ ]` 待启动 ｜ **最后更新**：2026-12-04

## 1. 当前工程规模（`ios-native/`）

- **源码**：**27 个 App `.swift`（19,439 行）** + `HungrySharkEvolutionTests/GameRulesTests.swift`（**723 行，11 个 XCTest 方法**）。
- **模块划分**：`Core/` (5)、`Rendering/` (7)、`UI/` (5 视图 + `Components/` 3)、`State/` (2)、`Audio/` (2)、`Monetization/` (1)、`Generated/` (1)、`HungrySharkEvolutionApp.swift`。
- **资源束**：`Resources/Assets/` 共 **337 个文件**（WebP 图集/鲨鱼/猎物 + 7 份 `shared/configs/*.json` + `game_data.json`），全量注册于 `project.pbxproj`。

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
| **iOS-P2-1 · XCTest 原生单测** | `[x]` | `GameRulesTests.swift`（11 用例）覆盖 7 域配置契约、`game_data.json` 解码、真实体长比、9 阶海床碰撞、水深映射、200 并发地形缓存及王冠/进化门禁（`xcodebuild test` 需在 macOS 运行） |
| **iOS-P2-2 · 发行合规、留存、图鉴双端对齐与内购** | `[-]` | **已完成**：`PrivacyInfo.xcprivacy`、`en`/`zh-Hans` `InfoPlist.strings`、`MissionsAndAchievementsSheetView.swift`、首页双按钮（开始/免费试用）与局内右上 5 圆章（进化/图鉴/任务/BGM/暂停，支持窄屏双行零遮挡与顶中胶囊去得分）、`EvolutionAtlasSheetView.swift` 前置三段式装甲卡列表页（满级 `Lv.10` 解锁彩图，点击进详情页）与 `PreyAtlasSheetView` 234 物种生态图鉴（捕猎满 `99` 条解锁彩图与详情，复用 3D 惯性阻尼转盘水族馆，未满 99 条保持剪影与 `???` 未知状态；全部动态宽度按钮/底托铭牌改用 `.background(BundledWebpImageView(..., contentMode: .fill))` + `.clipShape` 杜绝 `ZStack + fixedSize` 位图宽度撑爆，横屏严格 16:9 模态框比例与 50/50 左右分栏 `.clipped()` 零溢出）、60FPS 视口矩形裁剪与 Nemesis/反应 AI 对齐；**待办见下节** |

## 3. 待办清单 (`iOS-P2-2` 剩余项 & 真机复测)

- [ ] **iCloud 云存档**：接入 `NSUbiquitousKeyValueStore` 与单调并集冲突合并（`CloudSaveManager.swift`）。
- [ ] **Game Center 榜单与成就**：配置 Xcode Game Center Capability 并接入 `GameKit` 提交高分/深度/图鉴成就（`GameCenterManager.swift`）。
- [ ] **StoreKit 2 内购与恢复购买**：接入免广告礼盒 / 基因月卡 / 限时特惠鲨及规范的 Restore Purchases（`StoreKitManager.swift` + `Products.storekit` + `ShopSheetView.swift`）。
- [ ] **macOS 真机终验**：执行 `xcodebuild test` 全量跑通 11 项 XCTest，用 Time Profiler / Allocations 实测真机内存峰值、Instruments 发热与 Sandbox IAP。
