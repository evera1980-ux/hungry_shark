# 06. 统一猎物生态数据库与资产索引

> **最后更新**：2026-12-04

## 1. 现役规模与资产状态

- **图库生图进度**：**240 / 240** 全部完成（普通 100 + 大型 30 + 巨型 10 + 深渊 `PREY-301~400` 100，`pendingAbyssIds: []`）。
- **现役运行时生态**：**234 种海洋生物 + `cyber_mine` = 235 项**（已剔除 `PREY-122..126, 209` 海牛/儒艮/海象/海狮等非鱼哺乳类）。

## 2. 配置与资产源码位置（唯一真源）

| 用途 | 路径 / 模块 | 说明 |
| :--- | :--- | :--- |
| **猎物数值与刷新配置真源** | [`shared/configs/prey_ecology_config.json`](../shared/configs/prey_ecology_config.json) | 235 项生物 `tier`/`minDepth`/`maxDepth`/`bodyLengthCm`/`baseSpeed`/`coinValue`/`geneValue`、`schoolingGroupSize`（0=独行，n=典型群游规模）、`descKey`（多语言文本统一维护于 `src/game/i18n.ts`，配置表不存双语正文）、`spawnerRules` 及 `atlasMasteryConfig`（`10 / 99 / 199` 三阶段门槛与二维金框基因奖励系数） |
| **TS 元数据、步态集合与三阶图鉴规则** | `src/game/preyDatabase140.ts` | `buildPrey140TiersWithMines()`、`computeMappedPrey140Config`、`PREY_140_*` 五步态 ID 集合、`getPreyAtlasStage`、`computePreyGoldGeneReward`、`claimPreyGoldGeneReward` / `claimAllPreyGoldGeneRewards` |
| **Web 运行时 `@3x` 贴图** | `public/assets/prey_140/` | `PREY-*@3x.webp`、`cyber_mine@3x.webp`、`progress.json`（总体积 5.0 MB，离线 `+2px` 紧致裁切） |
| **iOS 原生资源束** | `ios-native/HungrySharkEvolution/Resources/Assets/` | 通过 `npm run sync:ios` 与 `prey_ecology_config.json` 同步打包，由 `PreySimulation.swift` / `SpriteAtlasManager.swift` 加载 |
| **美术处理管线脚本** | `scripts/process-prey-140.ts`, `scripts/generate-abyss-prey-ai.ts`, `scripts/optimize-web-assets.ts` | 重新出图、纯黑去底、水平翻转校准朝右（`+X`）及 WebP 压缩入口 |

## 3. 阶位分布摘要 (`T1 ~ T48`)

- `T1 ~ T8`：102 种（浅海/珊瑚礁及中小型群游鱼；`T1` 共 89 种）
- `T9 ~ T16`：18 种（沿海与中层大型鱼）
- `T17 ~ T24`：8 种（远洋掠食鱼）
- `T25 ~ T32`：6 种（远洋巨鲸与大白鲨/虎鲸等顶级掠食者）
- `T33 ~ T35`：留空；`T36`：`cyber_mine`（`worldY 560~20,000px`）
- `T37 ~ T48`：100 种（`PREY-301 ~ PREY-400` 独立 AI 深渊/超深渊巨兽，每阶 8~9 种，`worldY 10,000~20,000px ⇄ 4,000~11,000m`）
- 全部精灵规范严格保持**侧面朝右**（`u=1` 鱼吻、`u=0` 尾鳍），禁止在配置文件中写入跨鱼图替换逻辑。
