# 00. AI 编码红线与文档同步契约

> **最后更新**：2026-12-04

## 1. 改前五步检查

1. 定位变更域（架构 / 渲染触控 / 数值配置 / 构建部署），仅按需读取对应 `docs/01~04.md`。
2. 核心配置一律改 [`shared/configs/*.json`](../shared/configs/)（7 域真源），改后运行 `npm run sync:ios`。**新增多语言文案一律使用标准 i18n Key**（配置表仅存 `*Key`，中英文正文统一写入 `src/game/i18n.ts`），严禁在配置表或业务代码里到处硬编码中英文。
3. 计算、解锁、体型缩放、碰撞与任务进度全部写在 `rules.ts` / `sharkEvolutionConfig.ts` / `retentionSystem.ts` / `depthScale.ts` 纯函数中，禁止硬编码进 JSX 或帧循环。
4. 核对下方 7 条刚性红线不被破坏。
5. 改完后同步更新 [`AGENTS.md`](../AGENTS.md) 映射表对应的文档。

## 2. 七大刚性红线

1. **纯本体进化（严禁外挂部件）**：48 阶（6×8）采用独立 `@3x.webp`（`public/assets/sharks_3x/`），`drawSharkEntity` 严禁绘制外挂武器/机关/推进器。
2. **视觉体型 === 物理碰撞同源**：`canvasRenderer.ts` `drawPreyEntity()` 与 `stepSimulation.ts` 碰撞检测必须共调 `rules.ts` `getPreyRelativeVisualScale()` 并透传 `shark.stats.realBodyLengthM`。
3. **移动端多指触控隔离**：`InGameHudOverlay.tsx` 摇杆 `pointermove` 只能改 `simRef.current.input` 与 `joystickKnobRef.current.style.transform`（零 `setState`）；所有局内按钮必须使用 `bindMultiTouchButton`；`simRef.current.input` 严格隔离 `joyPointerId` / `canvasPointerId` / `boostPointerId`。
4. **严格五层水深分布**：234 海洋生物 + `cyber_mine`（定义于 `shared/configs/prey_ecology_config.json`、`src/game/preyDatabase140.ts`）运行于 `worldY ∈ [0, 20000] px`（`depthScale.ts` 与 `GameRules.swift` 映射为 `0~11,000m`）；`ecosystemSpawner.ts` 强制钳制生成 Y 在 `[minDepth, maxDepth]`，`<= 520px` 浅滩严禁刷深海巨怪、主动掠食者、水雷与 Nemesis。
5. **60FPS 零 GC 与 Canvas 栈守恒**：`sim/` 主循环 `particles`、`pickups`、`floatTexts` 复用环形对象池，禁止每帧 `new` / `.filter()`；`seabedRenderer.ts` / `worldRenderer.ts` 优先使用 `try { ... } finally { ctx.restore(); }`；React HUD 采用 120ms 节流 + 离散交互同帧直刷。
6. **Vercel 构建兼容**：保留 `package.json` `esbuild: "^0.28.0"` 与根目录 `.npmrc`（`legacy-peer-deps=true`）。
7. **Trial 永久进度隔离**：双端统一调用 `isEligibleForPermanentProgress()` / `getPermanentProgressEligibility()` 守门，禁止 Trial 污染 `bestInRunLevel`、`bestDepthReached`、王冠、局内解锁升级切鲨、任务成就及 `totalRunsPlayed`。
