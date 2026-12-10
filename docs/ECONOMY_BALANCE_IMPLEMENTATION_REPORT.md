# Task 05 & `[ECON-AUDIT]` 配置表驱动经济落地摘要

> **最后更新**：2026-12-04 ｜ 全部经济、成长、王冠、广告与任务参数已收敛至 [`shared/configs/*.json`](../shared/configs/)，以下仅保留结构与规则变更结果。

## 1. 七域配置真源与同步链路

- 配置位置：`shared/configs/` 下 7 份 JSON（`world_and_progression_config.json`、`economy_predation_config.json`、`shark_evolution_config.json`、`crown_mastery_config.json`、`ads_and_monetization_config.json`、`prey_ecology_config.json`、`retention_missions_achievements_config.json`）。
- 同步方式：Web TS（`tsconfig.json` `resolveJsonModule`）直读；运行 `npm run sync:ios` 同步至 iOS Bundle，由 `DomainConfigs.swift` 启动解码并与 `GameRules.swift` / `rules.ts` 同源运算。

## 2. 已落地经济与成长核心规则

- **单源结算与行为分层基因掉落**：Web/iOS 捕食奖励统一经 `buildPredationRewardPlan` / `computePredationSettlement` 拆出拾取物单次入账；`isEligibleForPermanentProgress` 保留 Trial 拾取货币并隔离纪录/王冠/解锁升级切鲨/任务成就/局数；普通猎物（`T1..17: 2.5%/24保底 -> 1🧬`，`T18+: 10%/8保底 -> 1~2🧬`）主产金币与经验，特殊捕食（黄金鱼 `1.5x`、冲刺破甲 `1.5x`、深渊巨兽 `2.2x`、Boss、宿敌反杀 `3.0x`）100% 必掉并按 `sqrt(geneValue)` 缩放，贡献单局 70%+ 基因产出。
- **王冠与图鉴（`D3-A` + `[ECON-AUDIT]`）**：48 阶王冠统一 `end_of_run` 定额发放（禁用 Trial 与双倍广告），Atlas 剥离王冠金币/基因加成；图鉴额外解锁与代际收益采用加法叠合并双端封顶 `<= 2.40x`。
- **成长门禁校准与双货币供需匹配（`2026-12-09`）**：躯体强化咬合突破点（`Lv.5` / `Lv.10`）与基因收费节点合一，48 阶晋升 `0/47` 负跃迁；`allowVerticalParentUnlock: false` 强制线性前序 `index-1` 解锁；48 阶 `reqMaxInRunLevel` 平滑映射至 `Lv.1 ~ Lv.20`（匹配 `exponent: 1.52` 下 4~5 分钟自然捕食可达等级，使 `Gene Surge` 回归加速/救命工具而非强制买路钱）；G4~G6 `unlockGenes`、`unlockCoins` 与 `baseUpgradeCoinCost` 按代际成长节奏重分布（48 阶解锁基因 `53,292 🧬`、主线必经总基因 `71,683 🧬`、全满级总基因 `107,563 🧬`，主线必经总金币 `576,532 💰`），确保单局金币流速始终领先于前置强化金币需求，杜绝“买/攒够基因却被金币卡死”。
- **狂暴、悬赏、广告与商城边界（`2026-12-09`）**：6 代阶梯 `SUPPLY_DROP` 基因奖励校准为 `15 / 35 / 70 / 120 / 200 / 320 🧬`（日限 6 次），钻石商城 5 档基因包提升为 `120 / 400 / 1,150 / 2,600 / 5,800 🧬`（`2.0 ~ 2.93 🧬/💎`），建立清晰的 IAA 与 IAP 价值边界；`retention_missions_achievements_config.json`（`schemaVersion: 2`）每日悬赏（G1..G6 每日全清 `20..60 💎`）与 12×5 生涯成就（60 档合计 `4,380 💎`）统一为纯钻石产出（`coins: 0, genes: 0`）。

## 3. 验证状态

- `npm run sync:ios`、`npx tsx --test src/game/rules.test.ts`（**65 / 65**）、`npm run lint`、`npm run build` 全绿通过。
