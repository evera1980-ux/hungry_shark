# AGENTS.md — AI 协同开发最高约束

修改代码前先读本文件与 [`docs/00-AI_CONSTRAINTS.md`](./docs/00-AI_CONSTRAINTS.md)。涉及架构、UI/触控、数值公式或配置的改动，须同步更新对应文档与配置真源。

## 1. 文档索引（Single Source of Truth）

| 文档 | 职责 |
| :--- | :--- |
| [`AGENTS.md`](./AGENTS.md) / [`CLAUDE.md`](./CLAUDE.md) | 顶层红线、同步映射与验证命令 |
| [`docs/00-AI_CONSTRAINTS.md`](./docs/00-AI_CONSTRAINTS.md) | 七大工程红线与改后同步检查 |
| [`docs/01-ARCHITECTURE.md`](./docs/01-ARCHITECTURE.md) | 技术栈、目录结构、60FPS 主循环与存档 Schema |
| [`docs/02-DESIGN_SPEC.md`](./docs/02-DESIGN_SPEC.md) | 渲染管线、HUD/弹窗、多指触控、视差与自适应音频 |
| [`docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`](./docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md) | 配置真源定位、核心公式、`Lv/T`、体长比、水深映射与 AI 规则 |
| [`docs/04-COLLABORATION_AND_DEPLOYMENT.md`](./docs/04-COLLABORATION_AND_DEPLOYMENT.md) | 开发脚本、单测守护、Vercel 部署与 iOS 同步流程 |
| [`docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md`](./docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md) | 跨平台移植避坑规范与上线检查表 |
| [`docs/06-PREY_DATABASE_140.md`](./docs/06-PREY_DATABASE_140.md) | 235 项猎物/水雷配置定位与 `@3x.webp` 资产索引 |
| [`docs/07-REVIEW_AND_ACTION_PLAN.md`](./docs/07-REVIEW_AND_ACTION_PLAN.md) | Web 工程 Review 状态与完成结果 |
| [`docs/08-IOS_SWIFT_REVIEW_AND_ACTION_PLAN.md`](./docs/08-IOS_SWIFT_REVIEW_AND_ACTION_PLAN.md) | iOS 原生 Swift 工程基线、完成项与待办清单 |
| [`docs/09-P2_1_RETENTION_MONETIZATION_PLAN.md`](./docs/09-P2_1_RETENTION_MONETIZATION_PLAN.md) | P2-1 留存/商业化待开发分步计划（Phase A/B/C 剩余/D） |
| [`docs/10-APP_STORE_CONNECT_SUBMISSION_GUIDE.md`](./docs/10-APP_STORE_CONNECT_SUBMISSION_GUIDE.md) | App Store Connect 上架全流程填表手册（中英双语文案/选项/IAP/Game Center/隐私直拷版） |
| [`docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md`](./docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md) | 配置表驱动经济体系与 `[ECON-AUDIT]` 落地摘要 |

## 2. 代码 ⇄ 文档同步映射

| 变更源码 / 配置 | 需同步文档 |
| :--- | :--- |
| `shared/configs/*.json`（7 域配置真源） | 执行 `npm run sync:ios`；更新 `docs/03`、`docs/06`、`docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md` |
| `src/game/rules.ts`, `depthScale.ts`, `infiniteProgressionManager.ts`, `ios-native/.../Core/GameRules.swift`, `DomainConfigs.swift` | `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| `src/game/sharkEvolutionConfig.ts` | `docs/01-ARCHITECTURE.md`（若改存档）、`docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| `src/game/preyDatabase140.ts`, `config.ts`, `ecosystemSpawner.ts` | `docs/01-ARCHITECTURE.md`、`docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`、`docs/06-PREY_DATABASE_140.md` |
| `src/game/retentionSystem.ts`, `adManager.ts`, `MissionsAndAchievementsModal.tsx`, `ios-native/.../MissionsAndAchievementsSheetView.swift`, `GoogleAdMobManager.swift` | `docs/01-ARCHITECTURE.md`、`docs/02-DESIGN_SPEC.md`、`docs/09-P2_1_RETENTION_MONETIZATION_PLAN.md` |
| `src/game/worldGenerationSystem.ts`, `world/*.ts`, `sim/*.ts` | `docs/01-ARCHITECTURE.md` |
| `src/game/canvasRenderer.ts`, `spriteSheetManager.ts`, `parallaxBackground.ts`, `audio.ts`, `src/App.tsx`, `src/components/game/*.tsx` | `docs/01-ARCHITECTURE.md`、`docs/02-DESIGN_SPEC.md` |
| `src/game/sharedGameData.ts`, `scripts/build-ios-native.ts`, `i18n.ts` | `docs/04-COLLABORATION_AND_DEPLOYMENT.md`、`docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md` |
| `package.json`, `.npmrc`, `vite.config.ts` | `docs/04-COLLABORATION_AND_DEPLOYMENT.md` |

## 3. 七大核心红线

1. **纯本体进化**：48 阶（6×8）独立 `@3x.webp`（`public/assets/sharks_3x/`）+ 程序化脊柱摆尾，严禁绘制外挂器官/炮台/外置推进器。
2. **视觉体型 === 物理碰撞同源**：`drawPreyEntity`（`canvasRenderer.ts`）与碰撞判定（`stepSimulation.ts`）必须共享 `getPreyRelativeVisualScale()`（`rules.ts`）并透传 `shark.stats.realBodyLengthM`。
3. **移动端多指触控零阻塞**：摇杆 `pointermove` 严禁触发 React `setState`（直接改 `joystickKnobRef` DOM）；局内按钮统一使用 `bindMultiTouchButton` 且隔离 `pointerId`。
4. **严格五层水深与浅海安全区**：234 海洋生物 + `cyber_mine` 分布于 `worldY ∈ [0, 20000]px`（`depthScale.ts` 映射 `0~11,000m`）；`ecosystemSpawner.ts` 严格钳制 `[minDepth, maxDepth]`，浅滩 `<= 520px` 禁止刷深海巨怪、主动掠食者、水雷与 Nemesis。
5. **60FPS 零 GC 与 Canvas 栈平衡**：`sim/` 主循环复用环形对象池；渲染函数（尤其 `world/seabedRenderer.ts`）用 `try/finally` 守恒 `ctx.save/restore`。
6. **配置真源与纯函数优先**：数值一律维护于 `shared/configs/*.json`（改后跑 `npm run sync:ios`），规则放纯函数。
7. **Trial 正式进度隔离**：正式成长/纪录/王冠/解锁/任务成就写盘统一由 `isEligibleForPermanentProgress` 守门。

## 4. 改后强制验证

```bash
npm run sync:ios                      # 改动 shared/configs/*.json 或共享数据/资源时
npx tsx --test src/game/rules.test.ts # 核心规则与契约单测
npm run lint && npm run build         # 类型检查 + 生产构建
```
