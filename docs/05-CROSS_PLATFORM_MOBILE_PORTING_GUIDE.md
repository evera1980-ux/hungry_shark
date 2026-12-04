# 05. 移动端与跨平台原生移植规范

> **最后更新**：2026-12-04 ｜ **适用范围**：Web Canvas ⇄ 纯原生 iOS (SwiftUI + SpriteKit/Metal) 及未来 Android / 小游戏 / Cocos 移植契约。

## 1. 跨平台十大核心工程规范

| 领域 | 强制实现规范（Web / iOS 对齐基准） |
| :--- | :--- |
| **01. UI 图集切片** | 禁止退化为系统原生矢量色块；需离线/离屏实现 BFS 去底、内孔镂空、多宫格拉伸（含 `SETTING_SHARK_CARD` 5-Slice），对应 `spriteSheetManager.ts` 与 `AtlasUiSlicer.swift`。 |
| **02. `i18n` 与占位符** | 严禁业务层硬编码中文/英文分支（禁止 `lang === 'zh'`）；所有文案走 `i18n.ts` / `game_data.json` 并由 `translate(key, params)` 正则清除未替换 `{var}`。 |
| **03. 文本单行防折行** | HUD 与按钮标签加 `.lineLimit(1).minimumScaleFactor(...)` 或走马灯 `AutoMarqueeSpan` / `AutoMarqueeBannerText`，严禁省略号截断鲨鱼名或成就标题。 |
| **04. 窄横屏视野避让** | 镜头海面上界下压、连击/引导/Toast 收窄为第 2 行不遮挡主角且开启 `allowsHitTesting(false)` / `pointer-events-none`。 |
| **05. 背景无缝平铺** | 水体底图做余弦 Alpha 解混与 `14%` 水平循环无缝混合，GPU 平铺用 `ceil(tileW)` + `floor(startX)` 零重叠，严禁半透明瓦片重叠产生竖向黑线。 |
| **06. 猎物朝向与五步态** | 所有 `@3x` 鲨鱼/猎物贴图**默认鱼头朝右**（`u=1` 鱼吻、`u=0` 尾鳍，`tailProgress = 1.0 - u`）；按 `CARANGIFORM`/`ANGUILLIFORM`/`PUFFER_BUOYANT`/`SHARK_APEX`/`RIGID_PROPULSION` 驱动前躯稳定、尾鳍摆动，`stepPreyReactiveKinematics` 俯仰角 `±0.46 rad`。 |
| **07. 进化滚轮惯性** | 连续浮点位置 `wheelPosition` 驱动 2 阶段惯性滑行 + 磁吸落锁；SwiftUI `ForEach` 必须用固定虚拟槽位 `id: rawIdx`、单一 `highPriorityGesture(DragGesture(minimumDistance: 0))`、弹窗期暂停后台 `OceanGameScene.update`。 |
| **08. 吞噬五位一体反馈** | 紧致嘴部吸口牵引（不含全屏 `magnetRadius`）+ `biteAnim` + 粒子/震屏（iOS 用共享纹理对象池 `SKSpriteNode` 替代 `SKShapeNode`）+ 单源拾取飞入 + $O(1)$ 合并飘字。 |
| **09. 多指触控隔离** | Web 摇杆直改 DOM + `bindMultiTouchButton` + `pointerId` 隔离；iOS 摇杆与冲刺走 UIKit `MultiTouchControls.swift`（`isMultipleTouchEnabled = true`，`touchesCancelled`/退场必归零），高频数值隔离进 `HudTelemetryStore`（18Hz）。 |
| **10. 视觉===吞噬同源** | 双端碰撞与绘制半径必须共调 `getPreyRelativeVisualScale(..., realBodyLengthM)`（固定基于 `normalBiteTier`）。 |
| **11. 配置真源同源** | 禁止在原生长文件硬编码另一套数值；所有配置从 `shared/configs/*.json` + `shared/game_data.json` 经 `DomainConfigs.swift` & `GameConfigGenerated.swift` 解码。 |

## 2. iOS 原生工程关键实现要点

- **零黑屏启动 (`StartupLoadingView.swift`)**：系统 `UILaunchScreen` `#061528` 底色 -> 后台 `Task.detached` 分阶段解码 UI/当前鲨鱼窗口/浅海猎物/水幕海床并 `SKTexture.preload`（`maxResidentPreyTextures = 140`，`didReceiveMemoryWarningNotification` 自动淘汰；可选放 `loading_background.png` / `loading_logo.png` / `loading_mascot.png` 触发热替换，否则纯 SwiftUI Canvas 渲染光线与气泡）。
- **视图层级与输入状态**：`ContentView` 根 `ZStack` 严格显式递增 `.zIndex`（底色 0 < `SpriteView` 1 < `HUD` 10 < 弹窗 30 < 加载页 100），绑定 `scenePhase` / `willResignActive` 自动静默暂停并归零输入。
- **音频合规与防爆音 (`OceanAudioEngine.swift`)**：`AVAudioSession` 设为 `.ambient` + `[.mixWithOthers]` 响应静音键与中断恢复；启动预加载期禁播 BGM；4 主题循环加尾部滤波器预热、`18ms` 余弦归零包络与 `GOLDEN_FRENZY` Sidechain 低通滤波（`52ms` 音效 / `85ms` 触觉节流）。

## 3. 跨端打包上线前必检清单

- [ ] 冷启动 `#061528` 首屏零黑屏，后台预加载完毕平滑淡出。
- [ ] 全 UI 控件使用切图/SDF（无系统默认色块），无 Emoji，无 `hud_*`/`{var}` 裸露，无单行折行或省略号截断。
- [ ] 中心视野游至水面时 HUD 无遮挡，视差过渡无垂直/水平接缝。
- [ ] 全物种头朝右游动、5 步态正确、视觉体型 === 可吞噬性、吞噬特效与 $O(1)$ 批处理 60FPS 零卡顿。
- [ ] 左手持续摇杆 + 右手技能/冲刺并发 100% 响应，切后台/来电/看广告后自动暂停且不丢血、输入归零。
- [ ] 广告遵循 `#if DEBUG` 测试位隔离、ATT 先于 `GADMobileAds.start`、`adDidDismiss` 且赚取奖励才发放、`SUPPLY_DROP`/冷却日限严格持久化。
- [ ] 双端模型/JSON/枚举 100% 对齐；`npm run sync:ios`、`npx tsx --test src/game/rules.test.ts`、`npm run lint`、`npm run build` 及真机 `xcodebuild test` 全绿。
