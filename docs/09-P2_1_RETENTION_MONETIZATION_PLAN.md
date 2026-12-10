# 09 · P2-1 中后期留存玩法与商业化闭环开发计划

> **最后更新**：2026-12-04 ｜ 状态：`[ ]` 待开发 ｜ `[-]` 进行中 ｜ `[x]` 已完成

## 1. 总进度概览

- [ ] **Phase A**：四大血统差异化主动技能（`0 / 6` 步）
- [ ] **Phase B**：三类剧本式阶段性 Boss 战（`0 / 6` 步；注：`2026-12-03` 已先行落地动态威胁度驱动的 `nemesisPursuit` 天敌追击）
- [-] **Phase C**：每日任务、5 星生涯成就、云存档与排行榜（`3 / 6`：`C1~C3` 已双端上线，`C4` 云存档 / `C5` 榜单待开发）
- [-] **Phase D**：混合变现闭环（**IAA 基座已完成**：5 广告位频控 + `SUPPLY_DROP` 6 代动态阶梯 + `DOUBLE_SETTLEMENT` 2x；IAP 商店与 StoreKit 2 待开发）

## 2. 工程约束

1. 遵循 [`00-AI_CONSTRAINTS.md`](./00-AI_CONSTRAINTS.md)：Phase A 技能仅绘周身能量/光环效果，严禁给鲨鱼加外挂部件；Phase B Boss 与投射物复用环形对象池；新配置统一纳入 `shared/configs/*.json` 与 `npm run sync:ios`；老存档保持无损兼容并严格走 `isEligibleForPermanentProgress`。

## 3. 已上线基线（Phase C1~C3 & IAA）

- [x] **Step C1~C3（每日悬赏 + 12 项 5 星生涯成就）**：已落地于 [`shared/configs/retention_missions_achievements_config.json`](../shared/configs/retention_missions_achievements_config.json)、`src/game/retentionSystem.ts`、`src/components/MissionsAndAchievementsModal.tsx` 及 iOS `MissionsAndAchievementsSheetView.swift` / `GameRules.swift` / `GameViewModel.swift`（`SharkMetaSaveData` 保持 `version: 1` 可选字段向后兼容；产出已调整为纯钻石奖励：G1~G6 每日悬赏+3/3补给箱合计 `20~60 💎/天`，12×5 生涯成就合计 `4,380 💎`，零金币/零基因）。
- [-] **Step D3 IAA 部分**：`src/game/adManager.ts` 与 `GoogleAdMobManager.swift` 已落地 `ads_and_monetization_config.json` 全量激励/插屏策略（待接入买断去广告与跳过券短路）。

## 4. 待开发分步清单

### Phase A · 四大血统主动技能（复用 `UI_LINEAGE_BIO / MECHA / ELEM / ABYSS`）

- [ ] **Step A1 · 技能配置与共享契约**：新增 `src/game/bloodlineSkills.ts`（或并入配置表），定义 `APEX_SAVAGE_ROAR`（减速+大嘴吸附+`+2T`）、`MECHA_EMP_OVERDRIVE`（震毁水雷+定身破甲+零耗冲刺）、`ELEMENTAL_SOLAR_NOVA`（烈阳范围秒杀黄金化+狂热充能）、`ABYSS_VOID_SINGULARITY`（黑洞牵引+停饿+高基因产出），接入 `sharedGameData.ts` / `GameConfigGenerated.swift` 与 `i18n.ts`。
- [ ] **Step A2 · 仿真状态机**：在 `SharkSimState`（`sim/types.ts`、`stepSimulation.ts`）与 iOS `GameViewModel` / `OceanGameScene` 新增 `skillState` 与 `triggerBloodlineSkill()`，零 GC 接入碰撞/掉血/水雷循环。
- [ ] **Step A3 · 双端视觉特效**：`canvasRenderer.ts`、`renderOceanWorld.ts`、`OceanFXSystem.swift` 绘制周身能量场与奇点漩涡（作用域严格对齐真相机变焦）。
- [ ] **Step A4 · 多指触控技能按键**：Web（`InGameHudOverlay.tsx` + `bindMultiTouchButton`）与 iOS（`ModalsAndSkillFanViews.swift` + `HudTelemetryStore`）新增带扇形 CD 蒙层的主动技按钮与快捷键。
- [ ] **Step A5 · 技能音效与触感**：`audio.ts` / `OceanAudioEngine.swift` 新增 4 种触发音效 + 重型震动。
- [ ] **Step A6 · Phase A 单测**：在 `rules.test.ts` 与 `GameRulesTests.swift` 校验映射、CD 缩减、`+2T` 与 EMP 清雷结算。

### Phase B · 三类剧本式阶段性 Boss 战

> 目标 Boss：`boss_hunter_warship`（表层）、`boss_nuclear_sub`（暮光半深海）、`boss_abyssal_kraken`（深渊海沟）；须屏蔽新手引导与浅海安全区。

- [ ] **Step B1 · 调度器与投射物池**：新增 `src/game/bossSystem.ts` 与投射物定长环形池（`MAX_BOSS_PROJECTILES = 16`），同步进 `sharedGameData.ts` / Swift。
- [ ] **Step B2 · 预警与雷达**：`4s` 顶部双语警报横幅 + 低频声呐 + 屏外雷达专属指示器。
- [ ] **Step B3 · 多阶段 AI 与破盾交互**：深水炸弹/跟踪鱼雷预警与拦截、冲刺命中弱点减盾、超距（`> 3,200px * invZoom` 持续 `> 8s`）自动脱战防死锁。
- [ ] **Step B4 · 专属 Boss HUD 血条**：仅 `ACTIVE` 期在顶部展示紧凑型护甲格与 HP 条。
- [ ] **Step B5 · `SUPPLY_CHEST` 宝箱**：激活既有 `'SUPPLY_CHEST'` 枚举，击败后掉落高额金/基因并触发 `5s` 狂热。
- [ ] **Step B6 · Phase B 单测**：覆盖触发门槛、引导期屏蔽、弱点破盾与奖励结算。

### Phase C · 剩余项（云存档 & 排行榜）

- [ ] **Step C4 · 跨端云存档 (`cloudSync.ts` & `CloudSaveManager.swift`)**：实现无损并集 `mergeMetaSaves(local, remote)`（Web 提供加密导入导出码 + 可选远端 Adapter，iOS 接 `NSUbiquitousKeyValueStore`）。
- [ ] **Step C5 · 排行榜 (`LeaderboardModal.tsx` & `GameCenterManager.swift`)**：最高分 / 最大潜深 / 图鉴王冠三榜；iOS 接 `GameKit`，无网络不阻塞结算。
- [-] **Step C6 · 留存单测**：`C1~C3` 已测试；待 `C4/C5` 补齐冲突合并与榜单边界用例。

### Phase D · 剩余项（IAP 内购、商店与埋点）

- [ ] **Step D1 · IAP 商品与权益配置**：在配置表定义 `iap_remove_ads_bundle`（买断去插屏+每日跳过券）、`iap_gene_monthly_pass`（30 天基因加成与技能减 CD）、`iap_flash_shark_offer`（限时进化礼包）及 `SharkMetaSaveData.entitlements`。
- [ ] **Step D2 · 支付适配器与 StoreKit 2**：新增 `src/game/storeAdapter.ts` 与 iOS `StoreKitManager.swift` / `Products.storekit`（含 `AppStore.sync()` 恢复购买，符合 App Store 3.1.1）。
- [-] **Step D3 · 接入去广告与跳过券短路**：在 `adManager.ts` / `GoogleAdMobManager.swift` 实现 `adFree` 跳过插屏与原子扣减 `adSkipTickets`。
- [ ] **Step D4 · 商店弹窗 UI**：新增 `ShopModalOverlay.tsx` & iOS `ShopSheetView.swift`（含显著「恢复购买」按钮与安全区适配）。
- [ ] **Step D5 · 商业化埋点 (`AnalyticsTracker`)**：新增 `src/game/analytics.ts` & `AnalyticsTracker.swift`（合规漏斗事件输出）。
- [ ] **Step D6 · Phase D 单测与上线门禁**：测试权益边界、幂等防重发奖与 StoreKit 沙盒；跑通 `npm run sync:ios`、`rules.test.ts`、`npm run lint`、`npm run build`、`xcodebuild test` 并同步更新 `docs/01~03, 07`。
