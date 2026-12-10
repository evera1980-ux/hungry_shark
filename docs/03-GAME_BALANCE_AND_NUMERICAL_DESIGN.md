# 03. 数值配置定位与核心公式规范

> **最后更新**：2026-12-04 ｜ 所有静态数值均维护在 [`shared/configs/*.json`](../shared/configs/)，本文档仅索引配置位置并定义公式/判定契约，不重复抄录配置表常量。

## 1. 七域配置真源索引 (`shared/configs/*.json`)

修改任意配置后须执行 `npm run sync:ios` 同步至 `ios-native/DeepseaEvolution/Resources/Assets/`（由 `DomainConfigs.swift` 启动解码）：

| 配置文件 | 承载数值域 | Web 读取模块 | iOS 读取模块 |
| :--- | :--- | :--- | :--- |
| [`world_and_progression_config.json`](../shared/configs/world_and_progression_config.json) | 世界基准、区域边界、初始存档 `starterSaveDefaults`、躯体/局内成长曲线、Bite Tier 节点、G4~G6 门禁倍率、`allowVerticalParentUnlock`、Atlas 与 4 血统被动、`timeDifficulty` | `config.ts`, `rules.ts`, `sharkEvolutionConfig.ts`, `infiniteProgressionManager.ts` | `DomainConfigs.swift`, `GameRules.swift`, `GameViewModel.swift` |
| [`economy_predation_config.json`](../shared/configs/economy_predation_config.json) | 狂暴参数、`GOLDEN_MUTANT`/`ABYSS_BEHEMOTH`、破甲/受击、基因分层掉率+保底、拾取物、`HuntingHeat`、`GoldOverdrive`/`GeneSurge`、XP 倍率、`nemesisPursuit` | `rules.ts`, `infiniteProgressionManager.ts`, `stepSimulation.ts`, `sim/types.ts` | `DomainConfigs.swift`, `GameRules.swift`, `OceanGameScene.swift`, `PreySimulation.swift` |
| [`shark_evolution_config.json`](../shared/configs/shark_evolution_config.json) | 6×8 共 48 阶鲨鱼矩阵、体长/航速、`reqParentUpgradeLevel`、`reqMaxInRunLevel`、`reqMaxDepth`、解锁基础消耗与个体产出特性 | `sharkEvolutionConfig.ts`, `SharkEvolutionAtlasModal.tsx` | `DomainConfigs.swift`, `GameRules.swift`, `EvolutionAtlasSheetView.swift` |
| [`crown_mastery_config.json`](../shared/configs/crown_mastery_config.json) | 48 阶铜/银/金王冠门槛与定额奖、`end_of_run` 结算、Trial 与双倍广告禁用开关 | `sharkEvolutionConfig.ts`, `GameOverModalOverlay.tsx` | `DomainConfigs.swift`, `GameRules.swift`, `GameViewModel.swift` |
| [`ads_and_monetization_config.json`](../shared/configs/ads_and_monetization_config.json) | 6 广告位单元 ID/CD/日限、6 代 `SUPPLY_DROP` 阶梯、`GOLD_FRENZY`/`REVIVE`/`TRIAL_SHARK`/`INTERSTITIAL`、新手礼及 `diamondShopConfig`（初始 120 钻、6 档钻石充值含首充双倍、5 档钻石兑基因包） | `adManager.ts`, `sharkEvolutionConfig.ts`, `DiamondAndGeneShopModal.tsx`, `TitleScreenOverlay.tsx` | `DomainConfigs.swift`, `GameRules.swift`, `GoogleAdMobManager.swift`, `GameViewModel.swift` |
| [`prey_ecology_config.json`](../shared/configs/prey_ecology_config.json) | 234 海洋生物 + `cyber_mine` 属性（体长/深度/航速/金币/基因稀释/群游规模）、`spawnerRules` 及 `atlasMasteryConfig`（`10 / 99 / 199` 三阶门槛、按阶位分段基因基数与群居习性难度系数） | `preyDatabase140.ts`, `config.ts`, `ecosystemSpawner.ts`, `PreyAtlasModal.tsx` | `DomainConfigs.swift`, `GameRules.swift`, `PreySimulation.swift`, `EvolutionAtlasSheetView.swift` |
| [`retention_missions_achievements_config.json`](../shared/configs/retention_missions_achievements_config.json) | 9 每日悬赏模板、6 代赏金与宝箱纯钻石奖励（G1..G6 每日全清 `20..60 💎`，零金币/零基因）、免费/广告刷新上限、12 项 5 星成就里程碑纯钻石预算（60 档合计 `4,380 💎`） | `retentionSystem.ts`, `MissionsAndAchievementsModal.tsx` | `DomainConfigs.swift`, `GameRules.swift`, `MissionsAndAchievementsSheetView.swift` |

## 2. 等级 `Lv`、咬合阶位 `T1~T48` 与碰撞克制

- **双轨等级 (`rules.ts`, `sharkEvolutionConfig.ts`)**：
  - 局内 `Lv`：`getXpRequiredForLevel(level)` 驱动；升级按配置比例回血/回能并累加 `hpDrainGrowthPerLevel`（Trial 按独立起始配置，正式最高分/级/深由 `isEligibleForPermanentProgress` 守门）。
  - 躯体强化 `Lv.1~10`：金币消耗 `getSharkUpgradeCost` 指数成长；基因突破收费点（`getSharkUpgradeGeneCost`）与永久咬合加成 `Lv.5 (+1T)` / `Lv.10 (+2T)` 严格对齐。
- **咬合阶位 `T` 合成 (`computeEvolvedSharkStats`)**：
  - 常规：`min(48, min(T_base + 6, T_base + ΔT_upgrade + ΔT_inRun))`（`T_base = index + 1`，全 48 阶相邻晋升 0 负跃迁）；第六代机甲/深渊直接吞雷（`canEatMines = true`）。
  - 黄金狂暴：对普通猎物视为 `48`；对 `Nemesis` 天敌改为 `min(48, normalTier + nemesisFrenzyBonusTiers)`（`+6T`，由 `getEffectiveSharkBiteTierAgainstPrey` 计算）。
- **碰撞判定 (`resolvePreyEncounter`)**：
  - `ΔT = T_preyEffective - T_sharkEffective`：
  - `ΔT <= 0`（或普通目标狂暴）：`DEVOUR` 直接吞噬。
  - `1 <= ΔT <= 3`：冲刺时 `ARMOR_CRUSH`（普通 1 击 / Boss 与 `ABYSS_BEHEMOTH` 2 击破甲，享配置暴击倍率且 100% 必掉基因）；未冲刺时 `NEED_BOOST` 弹开减伤反噬。
  - `isNemesis && ΔT >= lethalTierDelta (6)`：`LETHAL_NEMESIS`（触碰直接秒杀 `HP -> 0`）；普通 `ΔT >= 4` 或无权触雷为 `DEADLY_PREDATOR`。

## 3. 真实物理体长比与视差缩放 (`rules.ts`)

- **线性体长渲染与碰撞同源 (`getPreyRelativeVisualScale`)**：
  $$\frac{S_{\text{prey}}}{S_{\text{shark}}} = \frac{L_{\text{prey}}}{L_{\text{shark}}} \times \text{behemothMult} \times \text{bossMult} \times \text{nemesisMult}$$
  黄金狂暴时固定按 `normalBiteTier` 与当前真实体长投影，**保持巨兽原体型**。
- **动态阶位匹配 (`getTierForPreyBodyLengthCm`)**：按猎物真实体长匹配 48 阶鲨鱼体长门槛，数学保证 $L_{\text{prey}} \le L_{\text{shark}} \implies T_{\text{prey}} \le T_{\text{shark}}$。
- **视差光学分级缩小 (`getParallaxLayerGrowthScales`)**：背景随鲨鱼成长或真相机缩放平滑收敛，保持 `nearScale < ambientScale < midScale < farScale < waterScale`。

## 4. 进化门禁、双货币结算与经济不变量

- **解锁门禁 (`evaluateSharkUnlock`)**：受 `allowVerticalParentUnlock: false` 约束，严格要求紧邻前序 `index - 1` 达到 `reqParentUpgradeLevel`，并同时满足 `reqMaxInRunLevel`（单调至 `Lv.20`，匹配 4~5 分钟单局自然捕食成长上限）、`reqMaxDepth`（单调至 `8500m`）与 `unlockCoins / unlockGenes`（配置于 `shark_evolution_config.json` 与 `world_and_progression_config.json`）。
- **收益倍率公式 (`computeEvolvedSharkStats`)**：
  - 图鉴与代际采用**加法叠合**：`baseRewardMult = 1 + extraUnlocked * extraSharkRewardBonusPerShark + form.row * rowYieldStep`，再乘以血统与个体特性（均受 `economy_predation_config` / `rules.ts` 上限 **`<= 2.40x`** 约束）。
  - Atlas 王冠加成仅提升分数与 HP（资源加成为 `0%`）。
- **单源结算与主动技 (`rules.ts`, `stepSimulation.ts`, `sim/types.ts`, `OceanFXSystem.swift`)**：
  - 捕食通过 `buildPredationRewardPlan` 拆出 `COIN` / `DNA_CRYSTAL` 拾取物单次入账（已彻底移除旧版局内 `0/2` 随机小鱼悬赏，由 `retentionSystem.ts` 每日 3 悬赏+宝箱与 12×5 成就承接）；密集吞噬掉落按 `economy_predation_config.json` `pickups.coalesceRadiusWorldPx`（池占用 `>= coalescePoolOccupancyRatio` 时自动扩距聚拢）合并同类型拾取物，并在对象池满时保护 `DNA_CRYSTAL` 免受 `COIN` 覆盖；飘字在 `floatTextMergeWindowSec` 窗口内自动累加合并。
  - 基因掉落采用**行为与猎物价值分层机制**：普通猎物（`T1..17: 2.5% / 24连空保底`，`T18+: 10% / 8连空保底`）触发时单次掉落封顶 `1 🧬`（低阶）或 `1~2 🧬`（高阶），主要产出 XP 与金币；特殊/技术捕食（`GOLDEN_MUTANT` `1.5x`、`ARMOR_CRUSH` `1.5x`、`ABYSS_BEHEMOTH` `2.2x`、`Boss` 及 `Nemesis` 反杀 `3.0x`）100% 必掉基因，且基数按 `sqrt(geneValue)` 平滑缩放（单次 `2~22 🧬`），使特殊捕食贡献单局 70%+ 基因产出；主动技 `getGoldOverdriveAvailability`（狂暴期互斥 `blockWhileFrenzy`，每日限 **1 次**金币激活，次日起/当日耗尽后需观看 `GOLD_FRENZY` 激励广告获取免费资格并持久化于 `SharkMetaSaveData`）与 `getGeneSurgeCost`（支持连升多级、不跳新手引导）按代际+释放次数二次方递增；高难/Trial/王冠规则均读自对应 JSON。
- **猎物图鉴三阶段精通与二维金框基因奖励 (`preyDatabase140.ts`, `GameRules.swift`, `prey_ecology_config.json` `atlasMasteryConfig`)**：
  - 三阶段门槛：1 阶 `10` 条（解锁彩图与描述）、2 阶 `99` 条（解锁铂金银框）、3 阶 `199` 条（解锁皇家金框并可领取单物种一次性定额基因奖励，不扣除捕获计数，受 `allowEncyclopediaDiscovery` Trial 隔离保护）。
  - 二维金框基因公式：`GeneReward(prey) = round(BaseByTier(T1..T48) × SchoolingDifficultyMult(schoolingGroupSize, isApex))`：
    - 阶位基数 `BaseByTier`：`T1~T8` (`8~15`)、`T9~T16` (`16~26`)、`T17~T24` (`28~42`)、`T25~T36` (`45~70`)、`T37~T48` (`75~120`) 分段线性插值；
    - 群居习性难度乘数 `SchoolingDifficultyMult`：超大鱼群（`>= 30`）`1.00x`、中型鱼群（`12..29`）`1.20x`、小集群（`2..11`）`1.45x`、独行猎物（`<= 1`）`1.85x`、独行巨兽/霸主（`isBoss` / `巨型海洋生物` / `bodyLengthCm >= 350`）`2.20x`。
- **钻石充值与基因兑换商城 (`sharkEvolutionConfig.ts`, `GameRules.swift`, `ads_and_monetization_config.json` `diamondShopConfig`)**：
  - `rechargeDiamonds` 提供 6 档钻石充值（`60 ~ 6480` 钻，每档独立记录 `firstRechargeClaimedIds` 首充双倍 `2x`）；`purchaseGeneBundleWithDiamonds` 提供 5 档钻石兑换基因包（`120 ~ 5800` 基因，`2.0 ~ 2.93 🧬/💎`），严禁包含金币兑换包。

## 5. 水深换算、真相机变焦、生态与 AI

- **非均匀米制水深 (`src/game/depthScale.ts` & `GameRules.swift`)**：`meterDepthToWorldY` / `worldYToMeterDepth` 将游戏纵坐标 `worldY ∈ [0, 20,000] px` 无损映射为真实五层海洋深度 `0 ~ 11,000 m`（`0~2000px: 10px/m`, `2000~6000px: 5px/m`, `6000~10000px: 1.33px/m`, `10000~16000px: 3px/m`, `16000~20000px: 0.8px/m`）；门禁、HUD、成就与水色采样统一使用米数，物种生成区间使用 `worldY` 配置值。
- **真相机变焦与破壁 (`computeTrueCameraZoom`, `world/terrainSystem.ts`)**：以 `CAMERA_ZOOM_MIN = 0.22`（最低渲染底线 `0.14`）单一 1:1 世界坐标系缩放，已废除 `seabedScale`；5 级两倍宽间距阶梯海床 `SEABED_TERRACE_TIERS[0..3]`（`414 / 2050 / 4600 / 8500 px`）达到体长门槛（`8 / 15 / 24 / 34 m`）可撞碎通行，`Tier 4`（`14200 px`）与主海床为基岩；各层下潜洞口加宽 1.5 倍（`openingHalfWidth: 348..624 px`）；巨鲨浅海无鱼触发 `>= 1.5s` 深潜提示。
- **生态、鱼群与安全区 (`ecosystemSpawner.ts`, `prey_ecology_config.json` `spawnerRules`)**：85% 原生栖息地 + 边界硬钳制，`worldY <= 520px` 阳光浅滩永久禁止刷新水雷、主动攻击鱼类、`ABYSS_BEHEMOTH` 与 `Nemesis`；鱼群规模、饵球体型/阶位门槛（`baitBallMaxBodyLengthCm` / `baitBallMaxTier`）、掠食鱼编队上限（`predatorPackMaxCount`）、槽位权重（`normalSchoolSlotWeight` / `megaSchoolSlotWeight`）、鱼群内变异过滤（`resolveSchoolMemberMutation`：禁止多鱼群整群刷 `ABYSS_BEHEMOTH`，按 `schoolMateGoldenMutationProb` 与 `maxGoldenMatesPerSchool` 封顶金鱼数）及 Boids-lite 群游系数全部由 `spawnerRules` 配置表驱动。
- **天敌追击与反应 AI (`rules.ts`, `stepSimulation.ts`, `PreySimulation.swift`)**：
  - `nemesisPursuit`：受连击热度与同层驻留累积（越级下潜 `2.0x`），满 100 在屏外刷新高阶天敌（1.0s 咆哮锁定 $\to$ 受角速度限制追击 $\to$ 逃离屏外 `0.55s` 或退入浅滩 `<= 520m` 脱离获生还分）。
  - `rollIndividualPreyKinematics` / `stepPreyReactiveKinematics` / `computeSchoolFlockingVelocity`（Web `rules.ts` ⇄ iOS `GameRules.swift`）：每条猎物独立速度倍率（`0.58x~1.52x`）、随机对角游向（含 Title 界面）与 `computePreyMotionZoomScaleFromInvZoom` 镜头速度补偿；主动追击（`ACTIVE_ATTACK` 与 `isNemesis`）跨向掉头时自动执行制动对齐（`alignFactor`）与转向增益（`turnBoost`），咬击后保持沿鲨鱼方向低速顺势跟进（严禁反向倒退滑行）；Web 环形世界下鱼群质心与间距采用 `getShortestDeltaX` 跨接缝无损求均值，并在 `computeSchoolFlockingVelocity` 合成后再经 `computeSmoothedPreyVisualOrientation`（追击态 `isPursuing` 鱼头平滑锁定鲨鱼且带垂直窄死区防抖）平滑朝向。
