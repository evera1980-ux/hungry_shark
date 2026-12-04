# 04. 协同开发、自动化测试与部署指南

> **最后更新**：2026-12-04

## 1. 环境与常用命令

- **Node.js**：`v20.x` / `v22.x` LTS；根目录 `.npmrc` 开启 `legacy-peer-deps=true`，`package.json` 锁定 `esbuild: "^0.28.0"` 匹配 `vite@^8.3.0`。

| 命令 | 用途 |
| :--- | :--- |
| `npm install` | 安装依赖（自动应用 `.npmrc`） |
| `npm run dev` | 启动本地 Vite 服务（`http://localhost:3000`） |
| `npx tsx --test src/game/rules.test.ts` | 运行核心纯函数与配置契约单测（58 项） |
| `npm run lint` | `tsc --noEmit` 类型检查 |
| `npm run build` | Vite 生产打包至 `dist/` |
| `npm run preview` | 预览 `dist/` |
| `npm run optimize:assets` | `scripts/optimize-web-assets.ts`（离线紧致裁切与 WebP 编码） |
| `npm run prey:generate-ai` | `scripts/generate-abyss-prey-ai.ts`（`PREY-301~400` 透明 AI 生图与 `@3x.webp` 管线） |
| `npm run sync:ios`（别名 `npm run build:ios`） | `scripts/build-ios-native.ts`：同步 7 域 `shared/configs/*.json`、`shared/game_data.json`、WebP/资源至 `ios-native/` 并刷新 Xcode `project.pbxproj` / `project.yml` / `Package.swift`（**绝不覆写任何 `.swift` 源码**） |

## 2. Git 与 PR 准入

- 分支：`main`（Vercel 自动生产部署）、`feat/*`、`fix/*`、`balance/*`。
- 合入 `main` 前必过：`npx tsx --test src/game/rules.test.ts` + `npm run lint` + `npm run build`；改动数值/配置或共享契约必跑 `npm run sync:ios` 并同步 [`AGENTS.md`](../AGENTS.md) 映射文档。

## 3. 核心单元测试守护范围 (`src/game/rules.test.ts`，58 项)

- `I18N` 中英键值零缺失、235 项猎物配置校验。
- `getXpRequiredForLevel`、48 阶进化与 `0/47` 咬合零负跃迁、`Lv.5/10` 突破节点、Additive 产出封顶 `2.40x`。
- `getPreyRelativeVisualScale` 视觉===碰撞守恒（含 Frenzy 保持原体型）、`getParallaxLayerGrowthScales`、`computeTrueCameraZoom` 与 `Tier 0~4` 破壁。
- `resolvePreyEncounter` 判定（含 `ARMOR_CRUSH`、`NEED_BOOST`、`LETHAL_NEMESIS` 与反杀）与 `stepPreyReactiveKinematics` 反应 AI。
- 11 子模块程序化世界确定性/防泄漏不变量、`depthScale.ts` 双向换算精度、`adManager` 合规与频控、7 域 `shared/configs/*.json` ⇄ `shared/game_data.json` 跨端契约、`isEligibleForPermanentProgress` Trial 隔离、`retentionSystem` 每日任务与 5 星成就、`audio.ts` 4 主题路由与静音隔离。

## 4. Vercel 部署参数

- Framework Preset: `Vite` ｜ Root: `./` ｜ Build: `npm run build` ｜ Output: `dist` ｜ Install: `npm install` ｜ 无需必填环境变量。
- **注意**：勿删 `.npmrc` 或将 `esbuild` 降级，避免云端 `ERESOLVE` 失败。

## 5. 纯原生 iOS 工程运行 (`ios-native/`)

1. 修改 `shared/configs/*.json`、规则配置、`i18n.ts` 或 `public/assets/` 后执行 `npm run sync:ios`（同步 337 资源与 8 份 JSON 至 `ios-native/HungrySharkEvolution/Resources/Assets/`）。
2. 在 macOS 打开 Xcode 运行或跑 XCTest（`HungrySharkEvolutionTests/GameRulesTests.swift`，11 项用例）：
   ```bash
   open ios-native/HungrySharkEvolution.xcodeproj
   ```
