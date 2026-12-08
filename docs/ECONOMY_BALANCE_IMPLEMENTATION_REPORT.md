# Task 05 & `[ECON-AUDIT]` 配置表驱动经济落地摘要

> **最后更新**：2026-12-04 ｜ 全部经济、成长、王冠、广告与任务参数已收敛至 [`shared/configs/*.json`](../shared/configs/)，以下仅保留结构与规则变更结果。

## 1. 七域配置真源与同步链路

- 配置位置：`shared/configs/` 下 7 份 JSON（`world_and_progression_config.json`、`economy_predation_config.json`、`shark_evolution_config.json`、`crown_mastery_config.json`、`ads_and_monetization_config.json`、`prey_ecology_config.json`、`retention_missions_achievements_config.json`）。
- 同步方式：Web TS（`tsconfig.json` `resolveJsonModule`）直读；运行 `npm run sync:ios` 同步至 iOS Bundle，由 `DomainConfigs.swift` 启动解码并与 `GameRules.swift` / `rules.ts` 同源运算。

## 2. 已落地经济与成长核心规则

- **单源结算与 Trial 隔离**：Web/iOS 捕食奖励统一经 `buildPredationRewardPlan` 拆出拾取物单次入账；`isEligibleForPermanentProgress` 保留 Trial 拾取货币并隔离纪录/王冠/解锁升级切鲨/任务成就/局数；废除普通捕食 `Math.max(1)` 基因地板，改用分阶掉率+保底与高阶基因稀释。
- **王冠与图鉴（`D3-A` + `[ECON-AUDIT]`）**：48 阶王冠统一 `end_of_run` 定额发放（禁用 Trial 与双倍广告），Atlas 剥离王冠金币/基因加成；图鉴额外解锁与代际收益采用加法叠合并双端封顶 `<= 2.40x`。
- **成长与防跳阶（`D7` + `[ECON-AUDIT]`）**：躯体强化咬合突破点（`Lv.5` / `Lv.10`）与基因收费节点合一，48 阶晋升 `0/47` 负跃迁；`allowVerticalParentUnlock: false` 强制线性前序 `index-1` 解锁；48 阶 `reqMaxInRunLevel` / `reqMaxDepth` 单调拉伸至 `Lv.32 / 8500m`；收敛局内升级/强化/切鲨回血；统一 iOS 吸口锥区（移除误混入的 `magnetRadius`）。
- **狂暴、悬赏与广告（`D4` / `D8` / `2026-12`）**：废除 `frenzyStack` 与死分支 `FRENZY_PREY`；5 广告位（含 `next_unowned_shark` 试玩、6 代阶梯 `SUPPLY_DROP`、`DOUBLE_SETTLEMENT` 2x）统一频控；`2026-12-01` 移除旧版局内 `0/2` 随机小鱼悬赏链路，由 `retention_missions_achievements_config.json` 每日悬赏 + 12×5 生涯成就替代。

- **猎物图鉴三阶精通与钻石基因商城（`2026-12-07`）**：`prey_ecology_config.json` `atlasMasteryConfig` 定义三阶段门槛（`10` 解锁彩图与详情 / `99` 银框 / `199` 金框）与按 `生态阶位 T1~T48 × 群居习性难度 (1.0x~2.2x)` 的一次性金框基因奖励（不扣捕获数）；`ads_and_monetization_config.json` `diamondShopConfig` 定义 6 档钻石充值（首充双倍）与 5 档钻石兑换基因包（不含金币包）。

## 3. 验证状态

- `npm run sync:ios`、`npx tsx --test src/game/rules.test.ts`（**65 / 65**）、`npm run lint`、`npm run build` 全绿通过。
- `scripts/economy-simulator/simulator.test.ts` 为 `2026-11-26` Task 05 基线断言；自 `2026-12-03 [ECON-AUDIT]` 拉伸门禁至 `Lv.32 / 8500m` 并移除旧随机悬赏后，如再运行经济模拟需同步更新模拟器基线期望。
