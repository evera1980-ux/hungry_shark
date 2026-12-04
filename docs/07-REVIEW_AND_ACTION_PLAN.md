# 07 · Web 主工程 Review 状态与整改看板

> **状态说明**：`[x]` 已完成并验证 ｜ `[-]` 进行中 ｜ `[ ]` 待启动 ｜ **最后更新**：2026-12-04

## 1. 总览状态看板

| 任务 | 优先级 | 状态 | 现行落盘结果 |
| :--- | :---: | :---: | :--- |
| **P0-1 · 清理孤儿死代码与编译绿灯** | P0 | `[x]` | 已删除早年 `useSharkSimulation.ts` 等 6 个孤儿文件、外挂器官系统 `OrganCanvasPreview` / `legacy/` 及冗余分支，`tsc --noEmit` 0 Error |
| **P0-2 · Web 资产瘦身与懒加载** | P0 | `[x]` | `npm run optimize:assets` 离线紧致裁切与全量 WebP 转换（现含 235 猎物 + 48 鲨鱼共 `8.1 MB`）；移除旧图集与主线程 `getImageData`；按水深带/图鉴窗口懒加载 |
| **P0-3 · 广告配置与合规频控** | P0 | `[x]` | `adManager.ts` 与 `ads_and_monetization_config.json` 隔离 AdMob/微信/抖音单元，实装冷却/日上限/并发 `inFlight` 锁并移除非 Dev 白嫖兜底 |
| **P1-1 · 生态阶位扩充 (`T1~T48`)** | P1 | `[x]` | 新增 `PREY-301~400` 填满 `T37~T48`（总 235 项，T1 占比 37.9%），随后由 `npm run prey:generate-ai` 补齐 100/100 AI 独立造型 `@3x.webp` |
| **P1-2 · 真相机变焦与浅海深潜** | P1 | `[x]` | 废除 `seabedScale` 双空间补丁，回归 1:1 世界坐标 + `CAMERA_ZOOM_MIN = 0.22` + `SEABED_TERRACE_TIERS[0..4]` 体长破壁 + 浅海无鱼 `>=1.5s` 深潜提示 |
| **P1-3 · 上帝文件模块化拆解** | P1 | `[x]` | `worldGenerationSystem.ts` 拆为 `src/game/world/*` 11 个无环子模块；`App.tsx`（2,265 行）抽离 `src/game/sim/*` 60FPS 引擎与 `src/components/game/*` 5 个覆盖层 |
| **P1-4 · 听觉闭环与 BGM** | P1 | `[x]` | `src/game/audio.ts` 实装 4 主题自适应科幻 BGM 音序器、立体声混响、广告/暂停/静音平滑淡出、`onended` 释放与 Nemesis 咆哮/心跳 |
| **P2-2 · Web ↔ iOS 配置同源化** | P2 | `[x]` | 淘汰 TS 字符串拼 Swift；改由 `shared/configs/*.json`（7 域真源）+ `shared/game_data.json` + `npm run sync:ios` 同步至独立 Swift 工程 |
| **P2-1 · 长线留存与混合变现闭环** | P2 | `[-]` | **已完成**：`Phase C1~C3`（`retentionSystem.ts` 每日 3 悬赏 + 全清宝箱 + 12×5 星成就 + 科幻控制台）与 `IAA`（`SUPPLY_DROP`/`DOUBLE_SETTLEMENT`）+ `nemesisPursuit`（2026-12-03）；**待开发**：`Phase A` 4 血统主动技、`Phase B` 剧本式 Boss、`Phase C4~C6` 云存档/榜单、`Phase D` IAP/商店（详见 [`09-P2_1_RETENTION_MONETIZATION_PLAN.md`](./09-P2_1_RETENTION_MONETIZATION_PLAN.md)） |

## 2. 补充实装演进摘要（2026-11-26 ~ 12-03）

- **经济与 Trial 收敛（Task 02 / 05 / `[ECON-AUDIT]`）**：单源拾取结算（`buildPredationRewardPlan` + `collectPickupEntity`）、`isEligibleForPermanentProgress` Trial 隔离、7 域 `shared/configs/*.json`、关闭纵向跳阶（`allowVerticalParentUnlock: false`）、加法收益封顶 `2.40x`、门禁 `Lv.32 / 8500m`、收敛局内回血与移除旧版 `0/2` 随机小鱼悬赏链路。
- **体验与战斗 AI**：死亡直进单屏《猎杀结算报告》（含 480ms 防误触）、`nemesisPursuit` 天敌追击/秒杀/狂暴 `+6T` 反杀与慢镜头闪避、全物种独立巡游/阶位感知主动追咬与危险急闪 AI。
- **当前验证基线**：`rules.test.ts` **58 / 58** 通过、`npm run lint` 0 Error、`npm run build` 成功。
