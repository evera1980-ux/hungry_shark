# 03. 核心数值策划与系统公式圣经 (Game Balance & Numerical Design)

> **文档状态**：生效中（Active）
> **最后更新**：2026-11-26
> **关联约束**：全部核心平衡与成长配置参数已迁移至 **`shared/configs/*.json`** 六大域配置真源（严禁代码硬编码），经 `npm run sync:ios` 同步至 iOS `DomainConfigs.swift`。修改 `shared/configs/*.json`、`src/game/rules.ts`、`src/game/sharkEvolutionConfig.ts`、`src/game/config.ts`、`src/game/preyDatabase140.ts`、`src/game/infiniteProgressionManager.ts` 或 `ios-native/.../Core/GameRules.swift` 中的任何数值参数或公式时，**必须在同一次提交中更新本文档对应的章节与表格**（参见 [`docs/00-AI_CONSTRAINTS.md`](./00-AI_CONSTRAINTS.md)）。

---

## 1. 双轨等级系统（`Lv`）计算规则

本游戏采用 **“局内吞噬成长等级（In-Run `Lv`）” + “跨局鲨鱼躯体强化等级（Body Upgrade `Lv.1 ~ Lv.10`）”** 的双轨制设计，兼顾单局爽快感与长期跨局养成积累：

### 1.1 局内吞噬等级 `Lv.X`（顶部状态栏深蓝色徽章 `Lv.1, Lv.2, ...`）
- **重置规则 & 开局默认值**：每局新下潜从 `Lv.1` 开始（若观看 `TRIAL_SHARK` 试玩广告则按 `trialInRunLevel = 5`、`trialUpgradeLevel = 6`、`initialFrenzyDurationSec = 4.5s` 起步）；正式档案初始默认 `120 Coins / 20 Genes / bestDepthReached = 200m`（配置于 `world_and_progression_config.json`）。仅正式非试玩局（`isEligibleForPermanentProgress === true`）达到的历史最高单局等级才会永久记录在 `bestInRunLevel` 中，作为解锁高阶鲨鱼形态的门禁条件之一。
- **升级所需经验（XP）公式**（配置于 `world_and_progression_config.json`，计算位于 `getXpRequiredForLevel(level)`）：
  $$\text{XP}_{\text{req}}(L) = \begin{cases} 140, & L \le 1 \\ \text{round}\left(140 + (L - 1) \times 145 + (L - 1)^{1.75} \times 65\right), & L \ge 2 \end{cases}$$
- **前 10 级所需 XP 速查表**：
  | 当前局内等级 $L$ | 升至下一级所需 XP | 局内升级奖励 |
  | :---: | :---: | :--- |
  | `Lv.1 -> Lv.2` | `140` | 回复 `35%` 最大生命值 + `50%` 冲刺能量 + 提升移速/生命上限/咬合阶位 |
  | `Lv.2 -> Lv.3` | `350` | 同上 |
  | `Lv.3 -> Lv.4` | `649` | 同上 |
  | `Lv.4 -> Lv.5` | `1,020` | 同上 |
  | `Lv.5 -> Lv.6` | `1,458` | 同上 |
  | `Lv.8 -> Lv.9` | `3,111` | 同上 |
  | `Lv.10 -> Lv.11` | `4,487` | 同上 |
- **局内等级 `Lv` 对属性的加成**（位于 `computeEvolvedSharkStats`）：
  - **基础生命值加成**：每升 1 级额外增加 `+(Lv - 1) * 16` 基础最大生命值（`hpPerLevelFlat: 16`，再乘以躯体强化倍率与图鉴收集倍率）。
  - **基础能量值加成**：每升 1 级额外增加 `+(Lv - 1) * 4` 冲刺能量上限（`energyPerLevelFlat: 4`）。
  - **游动速度加成**：每升 1 级增加 `+(Lv - 1) * 2.8%` 基础移速（`speedPerLevel: 0.028`）。
  - **磁吸半径加成**：每升 1 级增加 `+(Lv - 1) * 10 px` 金币/基因吸附半径（`magnetPerLevel: 10`）。
  - **饥饿与续航成长**：每升 1 级饥饿掉血增加 `+(Lv - 1) * 0.65 / 秒`（`hpDrainGrowthPerLevel: 0.65`），吞噬回血倍率提升 `+2%`（`devourHealPerLevel: 0.02`），体长/体形缩放提升 `+2.8%`（`scalePerLevel: 0.028`）。
  - **咬合阶位 `T` 成长**：随着局内等级提升，于 `Lv.2 / 5 / 8 / 12` 自动增加 `inRunBiteBonus`（最高 `+4T`，详见第 2 节）。

### 1.2 跨局鲨鱼躯体强化等级 `Lv.1 ~ Lv.10`（左上角形态旁 `Lv.X` 与右下角 `⬆️ 强化躯体`）
- **持久化规则**：每只已解锁的鲨鱼形态都拥有独立的 `Lv.1 ~ Lv.10` 躯体强化等级，**永久保存在存档中，跨局绝不清零**。
- **消耗货币（金币高频强化 + 咬合突破节点 100% 对齐 `D7-1 U-B`）**：
  - **常规强化级（`Lv.1→2, 2→3, 3→4, 5→6, 6→7, 7→8, 8→9`）**：仅消耗**金币 `🪙`**（基因消耗为 `0`），金币升级指数收敛为 **`1.28`**（`coinCostExponent: 1.28`）。
  - **咬合阶级突破级（`Lv.4 → Lv.5` 与 `Lv.9 → Lv.10`）**：在 `D7-1 U-B` 统一方案下，基因收费节点与永久 **`+1T / +2T` 咬合阶位突破 + `+6% / +12% HP` 爆发加成**实现 100% 严格对齐：除金币外还需消耗**基因碎片 `🧬`**（由 `getSharkUpgradeGeneCost` 计算：`refGenes = max(12, form.unlockGenes)`，`Lv.4→5` 消耗 $\text{round}(\text{refGenes} \times 0.35 + 6)$，`Lv.9→10` 消耗 $\text{round}(\text{refGenes} \times 0.65 + 14)$，全图鉴 48 只满强合计 **`87,428 🧬`**）。
- **每级强化金币消耗公式**（配置于 `world_and_progression_config.json`，位于 `getSharkUpgradeCost`）：
  $$\text{Cost}_{\text{coin}}(L_{\text{upg}}) = \text{round}\left(\text{baseUpgradeCoinCost} \times 1.28^{(L_{\text{upg}} - 1)}\right)$$
- **每升 1 级躯体强化带来的永久属性提升**：
  - **最大生命值倍率**：`+8% / 级`（满级 `Lv.10` 为 `1.72x`，叠加 **`Lv.5` 额外 `+6%` HP 与 `Lv.10` 额外 `+12%` HP** 突破加成；且每次点击升级立即恢复 `25%` 最大生命值）。
  - **游动与冲刺移速**：`+2.2% / 级`（满级 `Lv.10` 为 `+19.8%` 移速）。
  - **饥饿掉血减免**：`+1.5% / 级`（满级 `Lv.10` 为 `-13.5%` 饥饿衰减）。
  - **冲刺耗能减免**：`+1.8% / 级`（满级 `Lv.10` 为 `-16.2%` 冲刺耗能）。
  - **咬合阶位 `T` 突破奖励（最多 `+2T`，节点与基因收费严格合一）**：
    - 强化达到 **`Lv.5`** 时：该鲨鱼永久获得 **`+1 咬合阶位 (T+1)` 与 `+6%` HP 突破加成**！
    - 强化达到 **`Lv.10`（满级）** 时：该鲨鱼永久获得 **`+2 咬合阶位 (T+2)` 与 `+12%` HP 突破加成**！
  - **解锁下一阶鲨鱼的前置条件**：G1~G6 门禁前置等级上限收敛为 `[3, 4, 5, 5, 5, 6]`（同代纵列父级 `(row-1)*8+col` 与线性前序 `index-1` 双路径任一达标即可）。

---

## 2. 咬合阶位（`T1 ~ T48`）计算规则与三级克制法则

`T`（Bite Tier，咬合阶位，显示为琥珀色徽章 `T1 ~ T48`）是决定**食物链吞噬关系**的核心指标。48 只进化鲨鱼（`#01 ~ #48`）一一对应 `T1 ~ T48` 基础咬合阶位；海洋中全部 134 种现役独立 `@3x` 海洋生物（`PREY-001 ~ PREY-210`）按真实生物体长与生态位划分为 6 大自然营养级（Trophic Bands），对应鲨鱼 6 代进化：
1. **T1 ~ T8（浅海幼体与珊瑚礁小鱼，$\le 40$cm，61 种）**：如小丑鱼（T1）、蓝倒吊（T2）、蝴蝶鱼（T3）、狮子鱼（T5）、箱鲀（T5）、红/绿鹦嘴鱼（T7）、黑斑叉鼻鲀/狗头鲀（T8）等。
2. **T9 ~ T16（沿海与中层猎物，41 ~ 100cm，28 种）**：如比目鱼（T11）、大西洋黑鲷（T11）、红鲷（T13）、黄尾笛鲷（T14）等。
3. **T17 ~ T24（远洋掠食鱼与大型底栖生物，101 ~ 250cm，19 种）**：如海鲈（T17）、梭鱼（T18）、金枪鱼（T20）、鲯鳅（T22）等。
4. **T25 ~ T48（大洋顶极掠食者、剑旗鱼、鲸类与深渊巨兽，$> 250$cm，26 种）**：如旗鱼、大白鲨、虎鲸、抹香鲸、大王乌贼、蓝鲸与克苏鲁利维坦等。

> **彻底解决小鱼异常放大怪象**：以往按每阶固定 3 种鱼生硬平铺的方案，导致体长仅 30cm 的狗头鲀、鹦嘴鱼被错误抬高到 T13~T15，致使 2.4 米的成年公牛鲨（T11）在浅海遇到小河鲀反而提示“⚠️ 致命天敌! 需T15”并被放大成 3 米巨兽。通过 6 大营养级重排，所有小鱼回归 T1~T8，公牛鲨可直接一口吞噬，比例 100% 真实。

### 2.1 鲨鱼当前咬合阶位 `T` 的完整合成公式
位于 `src/game/rules.ts` ➔ `computeEvolvedSharkStats()`：

$$T_{\text{shark}} = \begin{cases} 48, & \text{若处于黄金狂暴状态 (Frenzy Active)} \\ \min\Big(48,\; \min\big(T_{\text{genMax}},\; T_{\text{base}} + \Delta T_{\text{upgrade}} + \Delta T_{\text{inRun}}\big)\Big), & \text{常规状态} \end{cases}$$

其中各项含义如下：
1. **形态基础咬合阶位 $T_{\text{base}}$（`form.baseBiteTier`）**：
   - 48 只鲨鱼按序号 `index = 0..47` 严格一一对应 $T_{\text{base}} = \text{index} + 1 \in [1, 48]$：
     - **第一代·幼体期 (`#01 ~ #08`)**：`T1 ~ T8`。
     - **第二代·猎手期 (`#09 ~ #16`)**：`T9 ~ T16`。
     - **第三代·装甲期 (`#17 ~ #24`)**：`T17 ~ T24`。
     - **第四代·霸主期 (`#25 ~ #32`)**：`T25 ~ T32`。
     - **第五代·泰坦期 (`#33 ~ #40`)**：`T33 ~ T40`。
     - **第六代·神明期 (`#41 ~ #48`)**：`T41 ~ T48`（且第六代深渊系与机甲系自带直接吞噬深水雷特权 `canEatMines = true`）。
2. **躯体强化咬合加成 $\Delta T_{\text{upgrade}}$（`upgradeBiteBonus`，最高 `+2T`，与 `Lv.5/Lv.10` 基因突破点对齐）**：
   $$\Delta T_{\text{upgrade}} = \begin{cases} 2, & \text{当躯体强化等级 } L_{\text{upg}} = 10 \\ 1, & \text{当躯体强化等级 } 5 \le L_{\text{upg}} \le 9 \\ 0, & \text{当躯体强化等级 } 1 \le L_{\text{upg}} \le 4 \end{cases}$$
3. **局内等级咬合加成 $\Delta T_{\text{inRun}}$（`inRunBiteBonus`，最高 `+4T`）**：
   $$\Delta T_{\text{inRun}} = \begin{cases} 4, & L_{\text{inRun}} \ge 12 \\ 3, & 8 \le L_{\text{inRun}} \le 11 \\ 2, & 5 \le L_{\text{inRun}} \le 7 \\ 1, & 2 \le L_{\text{inRun}} \le 4 \\ 0, & L_{\text{inRun}} \le 1 \end{cases}$$
4. **单鲨鱼跨阶成长上限 $T_{\text{genMax}}$（`genMaxBiteTier`）**：
   $$T_{\text{genMax}} = \min(48,\; T_{\text{base}} + 6)$$
   - 每只鲨鱼通过局外躯体强化（`+2T`）与局内吞噬升级（`+4T`），最多可在其天生基础阶位 $T_{\text{base}}$ 上提升 **`+6 阶`**，支持满配鲨鱼跨代狩猎，且保证 48 只鲨鱼相邻晋升 **零负跃迁（0 Negative Bite Tier Transitions）**。

### 2.2 咬合阶位 `T` 的三级实战克制与碰撞判定规则
位于 `src/game/rules.ts` ➔ `resolvePreyEncounter()` 与 Swift `GameRules.swift`（配置于 `economy_predation_config.json`）：

设猎物的有效阶位为 $T_{\text{prey}}$（普通猎物为 `prey.tier`，若带有 `ABYSS_BEHEMOTH` 深渊巨兽变异词缀则为 $\min(50, \text{prey.tier} + 1)$）：

| 阶位对比条件 | 屏幕视觉体型表现 | 触碰结果 (`resolvePreyEncounter`) |
| :--- | :--- | :--- |
| **$T_{\text{shark}} \ge T_{\text{prey}}$**<br>（或处于黄金狂暴 `Frenzy`） | **猎物体型严格小于玩家鲨鱼**（`16% ~ 64%` 鲨鱼大小） | **直接一口吞噬 (`DEVOUR`)**：恢复生命值，获得 XP、分数、金币与概率基因，叠加连击 `Combo` |
| **$T_{\text{shark}} + 1 \le T_{\text{prey}} \le T_{\text{shark}} + 3$**<br>且玩家**正在按住冲刺 (`isBoosting === true`)** | **猎物体型略大于玩家鲨鱼**（`118% ~ 130%` 鲨鱼大小，无外圈圆环） | **冲刺破甲撕咬 (`ARMOR_CRUSH`)**：普通猎物需 **`1` 次**、Boss/深渊巨兽需 **`2` 次**冲刺撕咬破甲，爆出 **`1.35x` 金币/基因/XP 与 `1.50x` 分数暴击奖励**（100% 必掉基因，且叠加鲨鱼产出乘数、计入悬赏击杀与黄金充能） |
| **$T_{\text{shark}} + 1 \le T_{\text{prey}} \le T_{\text{shark}} + 3$**<br>但玩家**未按冲刺 (`isBoosting === false`)** | **猎物体型略大于玩家鲨鱼**（`118% ~ 130%` 鲨鱼大小，无外圈圆环） | **未冲刺弹开 (`NEED_BOOST`)**：玩家受到 `0.85x` 阻尼反噬伤害并弹开（深渊巨兽反噬伤害再乘 `1.35x`，飘字提示 `冲刺可破甲! / BOOST TO CRUSH!`） |
| **$T_{\text{prey}} \ge T_{\text{shark}} + 4$**<br>（或触碰深水雷且无吞雷特权） | **猎物体型显著大于玩家鲨鱼**（`138% ~ 195%` 鲨鱼大小，无外圈圆环） | **致命天敌重创 (`DEADLY_PREDATOR`)**：即使按住冲刺也无法破甲，必须走位躲避（仅黄金狂暴可吞） |

---

## 3. 猎物屏幕相对体型动态算法 (`getPreyRelativeVisualScale`)

为了确保玩家在任何时候都能通过**“比我小的鱼一定能直接吃，略大于我的鱼可冲刺破甲，远大于我的巨兽必须躲避”**这一纯粹视觉体型直觉进行游戏，`src/game/rules.ts` 中的 `getPreyRelativeVisualScale()` 实施了严格的数学映射（猎物全身保持纯净自然渲染，不绘制任何人工外圈圆环）：

### 3.1 1:1 视觉等大基准线 (`sharkParityScale`)
- 玩家鲨鱼的基础绘制尺寸为 `SHARK_BASE_DRAW_SIZE = 96 px`，猎物半径转绘制尺寸系数为 `PREY_RADIUS_TO_DRAW_SIZE = 2.25`，因此鲨鱼等效半径为：
  $$R_{\text{sharkEq}} = \frac{96}{2.25} \approx 42.667$$
- 任意猎物在屏幕上与当前鲨鱼（缩放倍率为 $S_{\text{shark}}$）**视觉完全一样大（1:1 等大）**时的缩放系数为：
  $$\text{Scale}_{\text{parity}} = \frac{R_{\text{sharkEq}} \times S_{\text{shark}}}{\max(1,\; R_{\text{prey}})}$$

### 3.2 100% 真实生物体长线性物理换算公式（纯线性比例投影）
在全新架构中，彻底废除所有人造尺寸保底截断与人造阶位膨胀公式，**全屏猎物 100% 按照现实世界生物真实体长与当前出战鲨鱼体长的物理比例进行几何渲染**：
1. **真实物理比例计算**：
   $$\text{realRatio} = \frac{L_{\text{prey}}}{L_{\text{shark}}}$$
2. **变异与 Boss 词缀修正**：
   $$\text{targetRatio} = \text{realRatio} \times \text{behemothMult} \times \text{bossMult}$$
   其中：
   - 普通猎物：$\text{behemothMult} = 1.0, \text{bossMult} = 1.0$
   - 深渊巨兽变异（`ABYSS_BEHEMOTH`）：$\text{behemothMult} = 1.25$
   - 关底霸主（`isBoss`）：$\text{bossMult} = 1.20$
3. **最终屏幕绘制尺寸**：
   $$\text{VisualScale} = \text{Scale}_{\text{parity}} \times \text{targetRatio} \times \text{debugMultiplier}$$
   $$\text{preyDrawSize} = R_{\text{prey}} \times \text{VisualScale} \times 2.25 = (96 \times S_{\text{shark}}) \times \text{realRatio} \times \text{behemothMult} \times \text{bossMult}$$
   $$\frac{\text{preyDrawSize}}{\text{sharkDrawSize}} = \frac{L_{\text{prey}}}{L_{\text{shark}}} \times \text{behemothMult} \times \text{bossMult}$$
   **结论**：屏幕上猎物与鲨鱼的视觉体型比例，**100% 严格等于猎物与鲨鱼的真实生物体长比例**！绝无任何人造尺寸形变。

### 3.3 100% 按照体长真实尺寸分布 T 阶位体系（`getTierForPreyBodyLengthCm`）
为了让“物理体型”与“吞噬阶位”达成 100% 纯逻辑一致性，猎物的咬合阶位分配全面废除固定 3 鱼一阶或人工分档，**改由猎物的真实体长 $L_{\text{prey}}$ 动态匹配 48 阶鲨鱼矩阵的真实体长门槛**：
- **动态阶位匹配算法**：
  $$T_{\text{prey}} = \min \left\{ T \in [1, 48] \mid \text{round}(L_{\text{shark}}(T) \times 100) \ge L_{\text{prey}} \right\}$$
  （若体长超过 48 阶终极鲨鱼 45.0m 或标记为顶级 Boss，则归入 T48）。
- **自然阶位分布特性**：
  - 现役 134 种自然海洋生物体长从 2.5cm（微型小丑鱼苗）到 3000cm（蓝鲸），自然且精确地分布在 T1 至 T32 中。
  - 不强制各阶生物数量均匀分布，部分阶位允许留空（由后续新增物种逐步填充）。
  - **核心物理不变量保证**：
    $$L_{\text{prey}} \le L_{\text{shark}} \implies T_{\text{prey}} \le T_{\text{shark}}$$
    $$L_{\text{prey}} > L_{\text{shark}} \implies T_{\text{prey}} > T_{\text{shark}}$$
    任何在屏幕上物理尺寸小于玩家鲨鱼的鱼，其咬合阶位必定 $\le$ 玩家鲨鱼阶位（可直接吞噬）；任何在屏幕上物理尺寸大于玩家鲨鱼的鱼，其咬合阶位必定高于玩家鲨鱼阶位。视觉体型与吞噬规则达到自然生物学的大一统！

### 3.4 黄金狂暴阶段体型保持特例（Gold Frenzy Size-Preservation Exception）
- **设计初衷**：当玩家进入黄金狂暴（`frenzyActive === true`）时，虽然咬合能力临时跃升至最高阶 `T48`（可吞噬一切猎物与水雷），但如果此时把全屏原本巨大的鲸鱼、海怪与潜艇缩小成小鱼，会严重削弱“黄金狂暴正面生吞庞然大物”的视觉冲击力与猎杀成就感。
- **实现规则**：`ComputedSharkStats` 始终保留鲨鱼进入黄金阶段前的真实常态咬合阶位 `normalBiteTier`；`getPreyRelativeVisualScale()` 在计算猎物屏幕尺寸时**不随狂暴改变**。
- **最终表现**：
  1. **常态下（`frenzyActive === false`）**：100% 遵守“小于自己即可吞、大于等于自己即受伤/需破甲”的真实物理视觉铁律。
  2. **黄金狂暴期间（`frenzyActive === true` 特例）**：所有猎物**保持进入黄金阶段前的原始体型大小不变**，玩家操控金光鲨鱼直接撞碎并生吞比自己还大的深海巨兽！

### 3.5 鲨鱼真实体长驱动的远/中/近景光学分级缩小公式 (`getParallaxLayerGrowthScales`)
- **设计原理**：当鲨鱼通过单局升级或跨局进化变大时，体长从初始幼鲨 $0.8\text{m}$ 激增至终极巨兽 $45.0\text{m}+$。若背景各层保持原尺寸不变，画面会失去宏伟空间参照。`src/game/rules.ts` 中的 `getParallaxLayerGrowthScales(relativePreyScale)` 将生物微缩进度归一化为 $P_{\text{growth}} = \text{clamp}\left(\frac{1 - \text{relativePreyScale}}{1 - 0.015},\; 0,\; 1\right)$，并按透视景深物理距离衰减分配至各背景视差层：
  $$S_{\text{layer}} = 1 - k_{\text{layer}} \times P_{\text{growth}}$$
- **各层缩小权重与满阶巨兽缩放比速查表**（远:中:近变小比率为 **`0.132 : 0.27 : 0.42` $\approx$ `1 : 2.05 : 3.18`**）：
  | 景深层级 | 对应函数字段 | 衰减系数 $k_{\text{layer}}$ | 初始幼鲨 (`relativePreyScale = 1.00`) | 中期进化 (`relativePreyScale = 0.222`) | 满阶巨兽 (`relativePreyScale = 0.015`) | 最大缩小幅度 |
  | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
  | **猎物/海床绝对尺寸** | `relativePreyScale` | `1.00` | `1.000x` | `0.222x` | **`0.015x`** | **-98.5%** |
  | **近景海床层 (Near)** | `nearScale` | **`0.420`** | `1.000x` | `0.668x` | **`0.580x`** | **-42.0%** |
  | **远景氛围生物 (Ambient)** | `ambientScale` | **`0.330`** | `1.000x` | `0.739x` | **`0.670x`** | **-33.0%** |
  | **中景礁崖层 (Mid)** | `midScale` | **`0.270`** | `1.000x` | `0.787x` | **`0.730x`** | **-27.0%** |
  | **水体气泡微粒 (Particle)** | `particleScale` | **`0.270`** | `1.000x` | `0.787x` | **`0.730x`** | **-27.0%** |
  | **远景山脉/遗迹 (Far)** | `farScale` | **`0.132`** | `1.000x` | `0.896x` | **`0.868x`** | **-13.2%** |
  | **海面焦散光幕 (Water)** | `waterScale` | **`0.090`** | `1.000x` | `0.929x` | **`0.910x`** | **-9.0%** |

### 3.6 跨深度带景深错峰 $C^2$ 五次曲线与空间涌现过渡算法 (`computeParallaxBiomeTransitionState`)
- **设计原理**：为彻底消除下潜跨越 `520m`（阳光浅海 $\to$ 暮光深海）与 `1150m`（暮光深海 $\to$ 午夜深渊）时背景图“全层同步硬切/原地死板叠化”的突兀感，`src/game/rules.ts` 中的 `computeParallaxBiomeTransitionState(depthMeters)` 采用 **$C^2$ 五次平滑阶跃函数 + 光学景深平面错峰区间 + Porter-Duff 底层 Alpha 补偿 + 垂直空间涌现/沉降位移**：
  1. **$C^2$ 连续五次平滑阶跃 (`quinticSmoothstep(edge0, edge1, x)`)**：
     $$S_5(t) = 6t^5 - 15t^4 + 10t^3,\quad t = \text{clamp}\left(\frac{x - \text{edge}_0}{\text{edge}_1 - \text{edge}_0},\; 0,\; 1\right)$$
     保证在进入与离开过渡带的边界处一阶导数 $S_5'(0)=S_5'(1)=0$、二阶导数 $S_5''(0)=S_5''(1)=0$，消除线性插值的斜率折角。
  2. **光学景深错峰深度区间（远景先行浮现 $\to$ 中景跟进 $\to$ 近景海床收尾）**：
     | 生态带交界 | 水幕层 (`Water`) | 远景层 (`Far`) | 中景层 (`Mid`) | 近景海床 (`Near`) |
     | :--- | :---: | :---: | :---: | :---: |
     | **浅海 $\leftrightarrow$ 暮光 (`520m`)** | `290m ~ 770m` (`480m` 宽) | `320m ~ 730m` (`410m` 宽) | `390m ~ 720m` (`330m` 宽) | `445m ~ 705m` (`260m` 宽) |
     | **暮光 $\leftrightarrow$ 深渊 (`1150m`)** | `880m ~ 1420m` (`540m` 宽) | `920m ~ 1380m` (`460m` 宽) | `995m ~ 1355m` (`360m` 宽) | `1055m ~ 1335m` (`280m` 宽) |
  3. **Porter-Duff 底层覆盖补偿 (`compensateUnderLayerAlpha`)**：当两个半透明图层各自以 $0.5$ Alpha 叠加时，合成不透明度仅为 $1 - (1-0.5)^2 = 0.75$（造成过渡中段画面变暗漏底）。对被覆盖的旧生态带施加幂次包络补偿 $\alpha_{\text{under}} = \min(1, w^{0.62})$，使中段合成覆盖率维持在 $\sim 90\%+$。
  4. **非负垂直空间涌现与沉降位移 (`*TransitionOffsetY >= 0`)**：
     - 下潜时，新生态带从视口底边下方随进度向上升起（`OffsetY = (1 - t_in) * Span`），而旧生态带随进度向视口底边下方沉降（`OffsetY = (1 - w_out) * Span * 0.72`），其中 `Span` 按远/中/近景递增（`Far: 18~20px`、`Mid: 32~36px`、`Near: 48~54px`），且恒有 `OffsetY >= 0` 确保图层底边绝不脱离视口下沿。

---

## 4. 48 阶鲨鱼本体进化矩阵与三重门禁系统

### 4.1 6 代 × 8 列进化矩阵总览（配置真源：`shared/configs/shark_evolution_config.json`）

全图鉴 48 只鲨鱼总计解锁需 **`753,560 🪙 + 86,452 🧬`**（`D7-1 U-B` 对 G4~G6 实施 `1.25x / 1.55x / 1.85x` 金币梯级后移；线性紧邻前序 `index-1` 与同列上级 `(row-1)*8+col` 任一父级达标即可解锁），主线必经成长总需求 **`1,059,849 🪙 + 113,453 🧬`**：

| 代际 (Generation) | 图谱行号 | 编号范围 | 基础咬合 $T_{\text{base}}$ | 进化阶段定位 | 解锁所需前置躯体等级 | 解锁所需历史最高局内 `Lv` | 解锁所需历史最深下潜 `m` |
| :--- | :---: | :---: | :---: | :--- | :---: | :---: | :---: |
| **第一代·礁石幼体期** | Row 0 | `#01 ~ #08` | `T1 ~ T8` | 新手破局期（前 3 局平滑解锁） | `Lv.2 ~ Lv.3` | `Lv.1 ~ Lv.4` | `0m` |
| **第二代·远洋猎手期** | Row 1 | `#09 ~ #16` | `T9 ~ T16` | 进军暮光温跃层 | `Lv.4` | `Lv.4 ~ Lv.6` | `300m` |
| **第三代·重装异变期** | Row 2 | `#17 ~ #24` | `T17 ~ T24` | 装甲猎杀与中深海统治 | `Lv.5` | `Lv.6 ~ Lv.9` | `540m` |
| **第四代·深海霸主期** | Row 3 | `#25 ~ #32` | `T25 ~ T32` | 突破 850m 深渊交界（首阶 `#25 远古霸主巨齿鲨`，解锁金币 `1.25x`） | `Lv.5` | `Lv.9 ~ Lv.11` | `850m` |
| **第五代·深渊泰坦期** | Row 4 | `#33 ~ #40` | `T33 ~ T40` | 猎杀大型远洋鲨与巨型海怪（解锁金币 `1.55x`） | `Lv.5` | `Lv.11 ~ Lv.13` | `1180m` |
| **第六代·创世神明期** | Row 5 | `#41 ~ #48` | `T41 ~ T48` | 终极神明形态（可吞水雷，解锁金币 `1.85x`） | `Lv.6` | `Lv.13 ~ Lv.15` | `1450m` |

### 4.2 四大进化血统分支（Lineages）与专属特性乘数
每只鲨鱼归属于四大血统之一，被动配置于 `shared/configs/world_and_progression_config.json`（`lineagePassives`），由双端 `computeEvolvedSharkStats` 统一加载：
1. **🩸 狂暴血统 (`APEX_BIO`)**：拥有 **`1.18x` 巨口吸附判定半径 (`jawSuctionMult`)**，强化突进咬合容错。
2. **⚙️ 机甲血统 (`CYBER_MECHA`)**：协同词条 `MECHA`，第 6 代机甲鲨自带直接吞噬水雷 (`canEatMines = true`)。
3. **🔥 元素血统 (`ELEMENTAL_CORE`)**：黄金狂暴持续时间延长 **`+1.0s`**，冲刺破甲效率提升 **`1.4x` (`armorBreakMult`)**，协同词条 `MAGMA`。
4. **👁️ 深渊血统 (`ELDER_ABYSS`)**：`D6-X` 收敛为 **`+10%` 基因产出倍率 (`geneYieldMult: 1.10`)**，协同词条 `ABYSS`。
5. **专属个体特性全量实装（`D6-X` 产出封顶 `<= 1.50x` 收敛）**：
   - **进化面板与局内公式 100% 同源**：Web `SharkEvolutionAtlasModal.tsx` 与 iOS `EvolutionAtlasSheetView.swift` 均直接调用 `computeEvolvedSharkStats`，确保 `Lv.5 (+1T, +6% HP)` / `Lv.10 (+2T, +12% HP)` 突破与全图鉴/王冠被动在面板与局内 HUD 完全一致。
   - **代际与个体资源产出乘数 (`coinYieldMult` / `geneYieldMult`)**：代际加成 `1 + row * 0.12` 叠加图鉴加成与 8 项收敛产出特性：`#16` (`1.15x` 基因)、`#24` (`1.20x` 金/基)、`#32` (`1.25x` 金/基)、`#36` (`1.30x` 金/基)、`#40 克拉肯`（吞噬深渊 Boss **`1.50x`** 奖励）、`#41` (`1.35x` 基因)、`#45` (`1.40x` 金币)、`#46` (`1.40x` 基因)、`#48 奥米茄` (`1.50x` 金/基)。
   - **重甲减伤、抗震退与机动狂暴特性**：`#10 暴君公牛壮鲨`（碰撞减伤）、`#21 重装钛合金战鲨`（水雷减伤）、`#30 大地岩甲泰坦鲨`（震退减半）、`#45 圣光奥术神装炽天使鲨`（全伤减免）、`#29 虚空雷霆脉冲鲨` (`shark_28_void_lightning`，黄金狂暴充能需求 `-1` 至 `5`)、`#38 矩阵代码黑客幽灵鲨`（冲刺回能倍增）。

### 4.3 全图鉴与王冠收集被动光环 (`atlasPassives` in `world_and_progression_config.json`)
- **每多解锁 1 只额外鲨鱼（全 48 只收集）**：
  - **全局生命上限**：`+2.0% / 只`（满 48 只 `+94%`）
  - **全局游动速度**：`+0.8% / 只`（满 48 只 `+37.6%`）
  - **全局分数倍率**：`+2.5% / 只`（满 48 只 `+117.5%`）
  - **全局金币与基因收益**：`+2.5% / 只`（满 48 只 `+117.5%`）
- **每多解锁 1 顶统治王冠（`D3-A`，满分 144 冠）**：
  - **全局分数倍率**：**`+0.35% / 冠`**（满 144 冠 `+50.4%` 分数）
  - **全局生命上限**：**`+0.20% / 冠`**（满 144 冠 `+28.8%` HP）
  - **全局资源收益加成**：**`0%`**（严格剥离金币/基因直接滚雪球增益）

---

## 5. 双货币经济循环与防套利动态消耗（4:1 黄金产销比）

### 5.1 金币 `🪙` 与基因 `🧬` 的获取/消耗平衡（`D5-A / D6-X / D8` 双端统一经济模型）
- **金币 `🪙`（高频养成与战术货币）**：
  - **获取（单源拾取结算）**：全部 235 项现役猎物与障碍配置（`shared/configs/prey_ecology_config.json`）在吞噬时由 `resolvePreyEncounter` 与 `buildPredationRewardPlan`（iOS `computePredationSettlement`）计算唯一一次奖励，拆分为 `1..4` 个 `COIN` 拾取球与对应 `DNA_CRYSTAL` 拾取结晶（存活 **`14s`**、末 **`2.5s`** 闪烁、狂暴磁吸 **`1.45x`**、拾取半径 `38 * worldScale`、同场池化上限 `120` 枚，拾取单枚额外附带 `+10`/`+15` 分数），收集后单次入账并计入独立 `RunSummary`；**🎯 悬赏目标鱼**固定每 **`2`** 击杀结算 $\text{round}((36 + 2.2T)\times \text{coinM})$ 金币 + $\text{round}((6 + 0.35T)\times \text{geneM})$ 基因，刷新偏置 **`26%`** 且支持超长距离淘汰重生（`recycleAndRespawn`）。
  - **消耗**：① 强化当前鲨鱼躯体等级（`Lv.1 -> Lv.10`，指数 `1.28`）；② 破茧进化解锁新鲨鱼形态（48 阶合计 `753,560 🪙`）；③ 局内释放 `🪙 黄金狂暴` 战术爆发技能。
- **基因碎片 `🧬`（高价值突破与稀缺货币，`D6-X` 分层掉率 + 保底）**：
  - **获取**：移除旧版普通捕食 `Math.max(1)` 保底地板；改为 **`T1..T17` 基础 `30%` 掉率（连空 `3` 次第 `4` 杀必掉）**、**`T18+` 基础 `45%` 掉率（连空 `2` 次第 `3` 杀必掉）**，特殊击杀（黄金变异、深渊巨兽、冲刺破甲 `ARMOR_CRUSH`）**`100%`** 必掉；同时在 `prey_ecology_config.json` 中对 `T18..T48` `geneValue` 实施阶梯稀释。
  - **消耗**：① 破茧进化解锁新鲨鱼形态（48 阶合计 `86,452 🧬`）；② 躯体强化在 **`Lv.4 → Lv.5` 与 `Lv.9 → Lv.10` 咬合阶级突破点** 的基因消耗（满强合计 `87,428 🧬`）；③ 局内释放 `🧬 基因突破`（立即获得 `+55%` 当前等级所需 XP、支持连续多级跃迁、回复 `max(35, round(maxHp * 0.15))` HP、**100% 瞬间回满冲刺能量槽 ⚡**，且不跳过新手引导）。

### 5.2 局内技能与变现配置锚定（`economy_predation_config.json` & `ads_and_monetization_config.json`）
- **`🪙 黄金狂暴` 局内释放**：黄金狂暴激活期间**禁止再次付费释放**（`blockWhileFrenzy: true`）；释放后立即持续 **`6.0s`** 狂暴、恢复 **`50% maxHP`**、回满 `100%` 冲刺能量并授予 **`1.0s`** 无敌保护；消耗公式（`getGoldOverdriveCost`）：
  $$\text{Cost}_{\text{gold}}(n, \text{row}) = \text{round}\Big(\big(35 + 25n + 12n^2\big) \times \big(1 + 0.35 \times \max(0, \text{row})\big)\Big)$$
- **`🧬 基因突破` 局内消耗公式**（`getGeneSurgeCost`）：
  $$\text{Cost}_{\text{gene}}(L, n, \text{row}) = \text{round}\Big(\big(12 + 5(L - 1) + 10n + 6n^2\big) \times \big(1 + 0.25 \times \max(0, \text{row})\big)\Big)$$
- **五大广告位双端统一规则 (`D8`，配置真源 `ads_and_monetization_config.json`)**：
  - `DOUBLE_SETTLEMENT`：`30s CD / 日限 2 次`，`2.0x` 倍率（排除王冠奖励与 Trial 试玩局）。
  - `SUPPLY_DROP`：`90s CD / 日限 6 次`，按账号已解锁最高代际动态阶梯发放：**G1 `160C/14G` → G2 `480C/42G` → G3 `1,200C/100G` → G4 `3,000C/240G` → G5 `7,500C/560G` → G6 `16,000C/1,150G`**。
  - `REVIVE`：`15s CD / 日限 6 次 / 每局 1 次`，回满 HP/能量 + **`6.0s` 黄金狂暴 + `2.5s` 无敌**。
  - `TRIAL_SHARK`：`60s CD / 日限 4 次`，自动选择 `next_unowned_shark`，预设强化 `Lv.6` + 局内 `Lv.5` + 开局 **`4.5s` 黄金狂暴**。
  - `INTERSTITIAL`：`90s CD / 日限 12 次`，前 **`3`** 局新手局免插屏保护。

### 5.3 分数（Score）的双重核心定位：单物种统治王冠 `👑` + 局内狩猎热度 `Heat`
1. **单物种独立三段位王冠 (`crown_mastery_config.json`, `D3-A`)**：
   - 48 只鲨鱼各自独立记录最高分与已达成段位（`0 = 无, 1 = 🥉铜冠 (1.0x), 2 = 🥈银冠 (2.4x), 3 = 👑金冠 (4.8x)`；奖励倍率 `1.0x / 2.0x / 3.5x`）。
   - **全表定额发放**：48 阶全部 144 冠合计 **`44,940 🪙 + 9,619 🧬`**（其中 G1~G3 前三代仅 **`11,238 🪙 + 2,659 🧬`**，不再淹没前期金币需求）。
   - **统一 `end_of_run` 结算与 Trial 隔离**：局内仅触发轻量 HUD 达成提示（`hudUnlockNotificationOnly: true`），全部王冠奖励统一在正式局结算写入并排除 Trial 与双倍广告（`allowInTrial: false`, `allowDoubleSettlement: false`）；同时赋予全局 `+0.35% 分数 / +0.20% HP`（每冠）。
2. **局内狩猎热度被动增益 (`computeHuntingHeatBuff` in `economy_predation_config.json`, `D5-A`)**：
   - 按连续吞噬连击 `Combo` 分 **`Heat Lv.0 ~ Lv.4`**（断连窗口 `3.2s`）：
     | Heat 等级 | 连击门槛 (`minCombo`) | 得分倍率 | 磁吸半径加成 | 冲刺回能加成 |
     | :---: | :---: | :---: | :---: | :---: |
     | `Lv.0` | `0` | `1.00x` | `+0 px` | `+0 /s` |
     | `Lv.1` | `4` | `1.10x` | `+20 px` | `+2 /s` |
     | `Lv.2` | `10` | `1.20x` | `+40 px` | `+5 /s` |
     | `Lv.3` | `18` | `1.35x` | `+60 px` | `+8 /s` |
     | `Lv.4` | `28` | `1.45x` | `+80 px` | `+10 /s` |

---

## 6. 海洋深度生态分布规则（234 种现役真实水深生物 + `cyber_mine`，`0m ~ 20000m` 体大优先深海分层）

### 6.1 双因子映射算法 (`computeMappedPrey140Config` in `src/game/preyDatabase140.ts`) 与五大深海生态带
游戏生态库 `GAME_CONFIG.preyTiers` 由 `buildPrey140TiersWithMines()` 生成，包含 `docs/06-PREY_DATABASE_140.md` 中的 **234 种现役海洋生物（`PREY-001 ~ PREY-100` 普通鱼、`PREY-101 ~ PREY-130` 与 `PREY-201 ~ PREY-210` 大/巨型鱼类与鲸豚、以及 `P1-1` 新增的 `PREY-301 ~ PREY-400` 共 100 种 `T37~T48` 粉红深渊巨兽占位变体，已剔除 `PREY-122..126, 209` 海狮/海象/海牛/儒艮）** 与 **1 种保留的爆破障碍（`cyber_mine`：`T36`，`560m ~ 20000m`）**，总计 **235 项**（旧版 32 种混合生物、潜艇、辐射粘液及海底遗物全部移除）。

由于现实鱼类真实水深多集中在 `0~300m`、最深 `2000m`，而游戏世界深度为 `0m ~ 20000m`，系统采用 **「真实生存水深对数分位数 `depthFactor` + 尺寸级别 `sizeClass` 深海偏移」** 双因子纯函数映射到 5 大深度区间：
- **对数水深基准**：$\text{depthFactor} = \min\big(1,\; \ln(1 + \text{realMaxDepth}) / \ln(1 + 1200)\big)$。
- **同水层“体大优先靠近深海”递增映射**（针对 `realMinDepth < 50m` 物种）：
  - `XS`（`5~15cm`）：`T1`，覆盖 `25m ~ 530m`（阳光浅滩珊瑚鱼主体，如 `PREY-001` 小丑鱼、`PREY-003` 黄尾蓝雀鲷）。
  - `S`（`10~30cm`）：`T1 ~ T2`，覆盖 `45m ~ 760m`（如 `PREY-002` 蓝倒吊、`PREY-044` 沙丁鱼）。
  - `M`（`15~70cm`）：`T2 ~ T3`，覆盖 `115m ~ 1860m`（跨越浅海礁盘外缘至上暮光带）。
  - `L`（`40~300cm`）：`T3 ~ T4`，覆盖 `320m ~ 5450m`（`T4` 物种钳制 `minDepth >= 540m` 不侵扰浅滩）。
  - `XL`（`100~400cm`）：`T5 ~ T6`，覆盖 `640m ~ 12800m`（远洋中型鲨、海龟、海豚与大枪鱼）。
  - `XXL`（`250~800cm`）：`T6 ~ T7`，覆盖 `1650m ~ 20000m`（深海远洋虎鲨、鲸鲨、大白鲨、大旗鱼与深潜巨头）。
  - `巨型`（`400~2500cm`）：`T8`（含 `PREY-201/204/205/206` 深渊 Apex Boss），覆盖 `4200m ~ 20000m` 直达海沟底部。
- **深海基础食物链保底机制（`realMinDepth >= 50m`）**：灯笼鱼、银斧鱼、蝰鱼、尖牙鱼、深海龙鱼、斧头龙鱼等真实中深海小型生物（`PREY-041/042/079~088`）统一从 `minDepth >= 540m` 向下铺设至 `3600m ~ 20000m`（`realMaxDepth >= 2000` 直达 `20000m`），赋予 `T2 ~ T4` 阶位，确保玩家下潜至万米海沟时始终有发光小鱼群可吞噬续航。

### 6.2 85% 原生栖息地刷怪保护（严禁浅水鱼进深渊 / 深海鱼进浅滩）
在 `src/game/ecosystemSpawner.ts` 与 `src/App.tsx` 的 `createPreyEntity()` 中强制执行：
1. **深度优先筛选**：根据刷新点目标深度 `targetDepth`，85% 概率严格从满足 `minDepth <= targetDepth <= maxDepth` 的原生鱼种池中抽取，15% 概率允许在栖息地边界 `±140m` 过渡带抽取（兜底池按 `targetDepth <= 520m ? minDepth <= 520 : maxDepth >= 1150` 分流）。
2. **出生坐标硬钳制（Hard Depth Clamp）**：任何鱼种生成后，其最终 Y 坐标强制执行：
   $$y = \text{clamp}\big(y,\; \max(55,\; \text{chosenTier.minDepth}),\; \text{chosenTier.maxDepth}\big)$$
   且在阳光浅滩伴游成簇生成（`schoolClusterAnchor`）时额外执行 `shallowMateCap = sharkY <= 430 ? 515 : anchor.config.maxDepth`，数学上 **100% 杜绝浅水鱼刷到深海或深海鱼越界至浅水区**。

### 6.3 浅滩安全区与全深度分层刷新权重（Early-Run Sanctuary & 0~20000m Stratified Weights）
为保证阳光珊瑚浅海（`0~520m`）清爽解压且深海梯度平滑递增，实施四项保护与分层权重：
1. **浅海零主动攻击鱼类与水雷（Zero Active Chargers / Hazards in Shallow Reef）**：
   - `pickPreyConfigForDepth` 与 `spawnOnePrey` 在 `depth <= 520m` 时**全程永久过滤** `isHazard`（`cyber_mine`）、`isBoss`、`EEL_CHARGER` 与 `SUB_PATROL`；浅海区仅栖息 `T1 ~ T3` 珊瑚礁鱼群与小中型群游鱼。
2. **浅滩下界预刷新永久钳制**：当玩家在阳光浅海活动（`sharkY <= 430m`）时，屏幕外预生成目标深度钳制在 `<= 495m`（新手保护期 `<= 440m`），集群伴游鱼钳制在 `<= 515m`。
3. **纯按水深固定生态刷新 (`T1 ~ T48`，禁用旧图集猎物)**：
   - 刷新器严格过滤 `!p.isHazard && Boolean(p.externalPngUrl)`，100% 仅刷新 134 种 `@3x` 真实海洋生物（`PREY-001 ~ PREY-210`），不随玩家当前鲨鱼 `T` 阶改变刷新权重。
   - 在 `> 520m` 中深海与深渊区域，固定保留 `18%` 的深海发光伴生小鱼群（`T11 ~ T14`，如灯笼鱼、银斧鱼、闪光灯笼鱼、深海银鱼等），确保玩家下潜深渊时始终有基础口粮续航。
4. **同屏鱼群呼吸感与密度控制（`maxActivePreys = 20`，`debugPreySizeMultiplier = 0.8`）**：
   - 同屏活跃猎物数量默认配置为 `20` 条（iOS 端 `22` 条），生成环半径扩展至 `640px ~ 1650px`，猎物全局显示与碰撞尺寸缩放倍率默认 `0.8`；开局迎宾鱼群使用 `['PREY-001', 'PREY-003', 'PREY-015', 'PREY-002', 'PREY-044']`。
5. **新手引导第 3 步实操补给礼包**：首次完成新手引导第 2 步（按住冲刺 `0.7s`）时，一次性发放 **`+80 🪙 +20 🧬` 新手补给礼包**，确保玩家在引导第 3 步 100% 立即点亮并亲手体验 `强化`（60🪙）或 `突破`（12🧬）。

### 6.4 135 种生物独立游动速度与真实体长落地架构
为彻底消除以往“同阶鱼类同速”的千鱼一面违和感，全部 134 种现役真实海洋生物及 1 种水雷彻底移除全局统一速度与半径曲线，实装独立专属配置：
1. **独立真实游动航速 (`baseSpeed` in `[10, 154] px/s`)**：
   - 玩家巡航基准为 `140 px/s`（冲刺为 `280 px/s`）。
   - **超音速逃逸级（130~154 px/s）**：旗鱼（154）、黑枪鱼（150）、蓝枪鱼（146）、飞鱼（130）等海洋短跑冠军，常态下玩家无法追赶，必须消耗能量按住冲刺才能拦截。
   - **远洋掠食与高速鱼（100~128 px/s）**：虎鲸（126）、巨型梭鱼（125）、大眼金枪鱼（124）、宽吻海豚（116）、大白鲨（114）等。
   - **极慢速底栖/铠甲/伪装大师（23~39 px/s）**：躄鱼（23，特化胸鳍海底爬行）、长角牛角鱼（29）、黄箱鲀（31）、翻车鱼（38，无真尾鳍沉重划桨）、比目鱼（38）等，呈现极其逼真的呆萌笨拙步态。
   - **无动力悬浮水雷（10 px/s）**：随洋流极其缓慢游弋漂浮。
2. **基于真实体长 (`bodyLengthCm`) 的碰撞与显示半径 (`radius`)**：
   - 每种生物记录了真实生态体长范围 `[minLengthCm, maxLengthCm]` 与基准体长 `bodyLengthCm`（5cm ~ 2500cm）。
   - 碰撞物理半径由真实体长对数归一化生成：$R = \text{round}(14 + 48 \times \text{lenNorm}^{0.95}) \in [14, 62]$，使微小珊瑚鱼（14~20px）与深海巨兽（52~62px）具备天然体格差异。

### 6.5 海洋深度米制换算与五大深度带非线性拟合比例 (`meterDepthToWorldY` & `worldYToMeterDepth`)
游戏世界总垂直高度为 `20,000px`，完全对齐地球海洋最深处马里亚纳海沟挑战者深渊（`11,000m`）。为解决传统 1:1 坐标导致浅海珊瑚鱼群区间被瞬间穿透、下潜比例失真的问题，系统在 `src/game/depthScale.ts` 与 Swift `GameRules.swift` 中实装了分段拟合双向无损换算纯函数：

| 生态深度带 | 游戏世界坐标 ($Y$ 像素) | 真实海洋水深 ($D$ 米) | 比例关系 ($\text{px/m}$) | 生态与交互特征 |
| :--- | :--- | :--- | :--- | :--- |
| **阳光表层带 (Epipelagic)** | $0\text{px} \sim 2,000\text{px}$ | $0\text{m} \sim 200\text{m}$ | **$10.0\text{ px/m}$** ($1\text{m} = 10\text{px}$) | 珊瑚礁与阳光水域（$0\sim 30\text{m} = 0\sim 300\text{px}$），小丑鱼与蝴蝶鱼等高密度刷新 |
| **暮光中层带 (Mesopelagic)** | $2,000\text{px} \sim 6,000\text{px}$ | $200\text{m} \sim 1,000\text{m}$ | **$5.0\text{ px/m}$** ($1\text{m} = 5\text{px}$) | 弱光带，大王乌贼、皇带鱼与吞噬鳗出没，`520m`（$3600\text{px}$）跃温层提示 |
| **半深海午夜带 (Bathypelagic)** | $6,000\text{px} \sim 10,000\text{px}$ | $1,000\text{m} \sim 4,000\text{m}$ | **$1.33\text{ px/m}$** ($1\text{m} \approx 1.33\text{px}$) | 纯黑午夜海域，黑角安康鱼、发光银斧鱼群与抹香鲸活动带 |
| **深渊深层带 (Abyssopelagic)** | $10,000\text{px} \sim 16,000\text{px}$ | $4,000\text{m} \sim 6,000\text{m}$ | **$3.0\text{ px/m}$** ($1\text{m} = 3\text{px}$) | 深海平原与热液喷口群，深海巨型等足虫与发光深渊巨兽 |
| **超深渊海沟带 (Hadal-like)** | $16,000\text{px} \sim 20,000\text{px}$ | $6,000\text{m} \sim 11,000\text{m}$ | **$0.8\text{ px/m}$** ($1\text{m} = 0.8\text{px}$) | 马里亚纳海沟挑战者深渊底界，马里亚纳狮子鱼与超巨海怪栖息 |

**系统全局贯穿契约**：
1. **HUD 深度显示**：`hudState.depth = Math.round(worldYToMeterDepth(shark.y))`，潜入 $250\text{px}$ 时 HUD 准确显示为 **`25m`**（现实潜水珊瑚深度），直抵 $20,000\text{px}$ 沟底时准确显示为 **`11000m`**。
2. **进化门禁与成就判定**：鲨鱼 48 阶进化三重门禁中的 `reqMaxDepth`（300m, 540m, 850m, 1180m, 1450m）与 iOS 端 `GameRules.worldYToMeterDepth(sharkY)` 完全基于真实米制深度判断，彻底消除跨平台差异。
3. **视差水体与光照采样**：`sampleBathymetricWaterColor(depthMeters)` 与 C2 跃温层状态平滑函数统一接收真实米制深度，确保水色从浅蓝到暮光深蓝再到深渊熔岩红平滑演进。

### 6.5 100% 真实物理尺寸体系、海床真实等比还原与生态位刷新过滤架构
为彻底告别以往任何人为拟合参数的违和感，游戏物理底层全量重构为基于真实米制与物理时间的一致性体验：
1. **48 阶鲨鱼真实体长与泳速矩阵**：
   - 从初代拟态小丑幼鲨（`0.8m`，巡航 `1.2m/s`）沿代际单调递增至大白鲨（`5.2m`，巡航 `2.5m/s`）、远古巨齿鲨（`18.5m`，巡航 `4.0m/s`）与终焉奥米茄吞噬者（`45.0m`，巡航 `7.0m/s`）；
   - 局内成长：从 `Lv.1` 到 `Lv.12`，体长真实线性成长 `+27.5%`（`L_real = L_base * (1 + 0.025 * (Lv - 1))`）。
2. **基于出战鲨鱼体长的动态视口比例尺 ($k$)**：
   - 设定基准参考显示尺寸 $S_{\text{ref}} = 120\text{px}$，视口像素比例尺为 $k = (S_{\text{ref}} \times \text{scale}) / L_{\text{shark\_m}}$（单位: `px/m`）；
   - 屏幕上任意猎物与海床物体尺寸严格按几何比例呈现：$S_{\text{prey}} = L_{\text{prey\_m}} \times k$。
3. **巨型鲨鱼生态位刷新过滤（Trophic Spawning Filter）**：
   - 视觉/捕猎感知门限为 $L_{\text{min}} = L_{\text{shark\_m}} \times 0.133$（对应屏幕尺寸 $< 16\text{px}$）；
   - 当出战鲨鱼体型极大时（如 18.5m 巨齿鲨，$L_{\text{min}} \approx 2.46\text{m}$），在阳光珊瑚浅水区（$0 \sim 35\text{m}$，生物多为 $10\sim 80\text{cm}$），**生态刷新器完全不刷新微型小鱼（`spawnPreyOffScreen` 返回 `null`）**；
   - 巨型掠食者在浅滩捕不到任何有价值的猎物，也看不到微型小鱼，物理级还原“龙游浅滩”与营养级生态跃迁，驱使巨兽潜入中深海与深渊捕食大型巨鲸与深海巨怪。
4. **真相机变焦 + 单一 1:1 世界坐标系（P1-2 架构升级，彻底废除 `seabedScale` 微缩投影补丁）**：
   - 废除此前 56× 线性海床微缩补丁（`seabedScale = 0.8 / L_shark`），回归**单一 1:1 世界空间 + 原生 2D 相机变焦**：
     - **真相机变焦公式 (`computeTrueCameraZoom` in `src/game/rules.ts`)**：
       $$\text{cameraZoom}(L) = \text{clamp}\left(\left(\frac{0.8}{\max(0.8, L)}\right)^{0.376},\; 0.22,\; 1.0\right)$$
       （`CAMERA_ZOOM_MIN = 0.22`，叠加横竖屏 `aspectZoomFactor` 后的渲染变焦底线为 `MIN_RENDER_ZOOM_FLOOR = 0.14`）。代表体长对照：`0.8m -> 1.000`、`5.2m -> 0.495`、`18.5m -> 0.307`、`45.0m -> 0.220`。
     - **世界空间缩放因子 (`worldScale`) 与严格线性猎物体长比守恒**：
       $$\text{worldScale} = \frac{\text{scale}}{\text{cameraZoom}}$$
       玩家鲨鱼与全部猎物均在单一 1:1 世界空间中以 `worldScale` 为基准绘制与碰撞，经原生相机变焦 `ctx.scale(cameraZoom)` 投影至屏幕后：
       - 鲨鱼屏幕尺寸恒等于 $96 \times \text{worldScale} \times \text{cameraZoom} = 96 \times \text{scale}$（平滑压在 `1.00x ~ 1.28x` 黄金视野占比内，绝不占满屏幕）；
       - 猎物屏幕尺寸严格满足线性生物体长比 $\frac{S_{\text{prey}}}{S_{\text{shark}}} = \frac{L_{\text{prey}}}{L_{\text{shark}}} \times \text{behemothMult} \times \text{bossMult}$，与物理碰撞盒 100% 同源对齐；
       - 世界游动速度按 $V_{\text{world}} = V_{\text{screen}} / \text{cameraZoom}$ 换算，保证全进化阶段巡航/冲刺手感流畅且无任何相对海床漂移。
5. **巨鲨撞碎上层阶梯海床规则 (`SEABED_TERRACE_TIERS[0..4].shatterLengthM`)**：
   - 为避免体型庞大的高阶巨鲨（世界碰撞半径可达 `~112` 世界单位）被浅中层阶梯海床狭小洞口卡死，对浅海与中层前 5 级阶梯海床配置破壁体长门槛，深海 4 级（Tiers 5~8）与主连续海床保留为不可破坏基岩：
     | 阶梯层级 | 深度带 | 破壁体长门槛 `shatterLengthM` | 行为规则 |
     | :--- | :---: | :---: | :--- |
     | `Tier 0` | `~414m`（珊瑚浅海） | **`8.0m`** | 达到门槛时无视阻挡并撞碎对应 `120` 宽局部单元，爆出珊瑚/礁岩碎屑与 `playRockShatter()` 音效 |
     | `Tier 1` | `~1220m`（上暮光） | **`12.0m`** | 同上 |
     | `Tier 2` | `~2220m`（中暮光） | **`18.0m`** | 同上 |
     | `Tier 3` | `~3460m`（深暮光） | **`26.0m`** | 同上 |
     | `Tier 4` | `~5040m`（半深海） | **`36.0m`** | 同上 |
     | `Tier 5 ~ 8` & 主海床 | `7060m ~ 19800m` | **`Infinity`** | 永久不可破坏深渊玄武岩基岩（任何体长均执行正常碰撞滑行） |
   - 保留 45m 巨鲨在浅海因 `minPreyLengthCm = L_shark * 13.3`（`~598.5cm`）呈现“浅海空海”生态：悬赏系统自动跳过过小小鱼而指派深海巨兽目标，且滞留无鱼浅海 `>= 1.5s` 后通过 HUD 深潜引导条精准指引下潜至可捕食深度（如 `750m+`）。

---

## 7. 无限成长、狂暴充能与深渊变异系统（`InfiniteProgressionManager` & `GameRules.swift`）

全部参数配置于 `world_and_progression_config.json`（`timeDifficulty`）与 `economy_predation_config.json`（`frenzy` / `mutations` / `xpMultipliers`），双端（Web + iOS 原生）100% 同源对齐：
- **全局时间难度乘数 (`timeDifficulty`)**：随单局存活时间 $t$（秒）每 **`60s`** 阶跃 **`+0.05`**，上限封顶 **`2.20x`**（Web 与 iOS 同步）：
  - 饥饿掉血同步按 `hpDrainScalingFactor = 0.52` 增长；猎物价值/分值按 `(globalDifficultyMultiplier)^0.65`（底线 `1.0`）放缩，避免长局无限暴涨。
- **黄金狂暴 (`frenzy`，`D4-A`)**：
  - **充能与节流**：默认需要 **`6` 次**金色充能激活（`#29 shark_28_void_lightning` `-1` 至 `5`，最低门槛 `3`）；开局 **`8.0s`** 初期保护，结束进入 **`15.0s`** 充能冷却，持续 **`6.0s`**（叠加血统/特性奖励）。
  - **收益倍率与反膨胀**：狂暴期间固定 **`1.5x` 金币 / `1.0x` 基因 / `2.0x` 分数 / `0.50x` XP**，**彻底废除 `frenzyStack` 无限叠层膨胀（`allowFrenzyStackInflation: false`）**。
- **全局 XP 倍率表 (`xpMultipliers`, `D7-2 Lv.15`)**：常规 `0.80x`、狂暴 `0.50x`、冲刺破甲 `1.35x`、黄金变异 `2.00x`、深渊巨兽 `1.50x`。
- **两大活跃深海变异词缀（已彻底移除未实装死分支 `FRENZY_PREY`）**：
  - `GOLDEN_MUTANT`（黄金丰饶）：生成概率 **`4.5% ~ 8.0%`**（按分值 `scoreScaleDivisor = 60,000` 渐增），提供 **`3.0x` 金币 / `1.0x` 基因 / `3.0x` 分数 / `2.0x` 经验**，**100% 必掉基因**。
  - `ABYSS_BEHEMOTH`（深渊巨兽）：仅在 **`preyTier >= 8 || depthMeters >= 220m`** 时激活，生成概率 **`6.0% ~ 16.0%`**（`scoreScaleDivisor = 80,000`）；体型 `1.25x`、移速 `1.25x`、有效阶位 **`T + 1`**、破甲需 **`2` 次**冲刺、碰撞反噬伤害 **`1.35x`**；击败提供 **`1.2x` 金币 / `2.0x` 基因 / `1.5x` 经验 / `2.2x` 分数**，**100% 必掉基因**。
- **深海巨物天敌追击与秒杀挑战机制 (`nemesisPursuit`)**：
  - **阶位差动态秒杀与反杀规则 (`lethalTierDelta = 6`)**：各水深层（除 `worldY <= 520px` 阳光浅滩安全区外）刷新的巨物天敌有效阶位为 $T_{\text{nemesis}} = \min(T_{\text{layerCap}}, \text{round}(T_{\text{depthBase}} + 6))$，其中五层水深上限 `layerMaxNemesisTier = [0, 18, 28, 38, 46, 54]`。当 $\Delta T = T_{\text{nemesis}} - T_{\text{sharkEffective}} \ge 6$ 时判定为 **`LETHAL_NEMESIS`（触碰直接秒杀，`HP -> 0`）**；黄金狂暴对巨物天敌提供 **`+6T`** 咬合加成（而非无条件 `T48`）。当玩家通过进化/强化/局内升级或开启狂暴使 $\Delta T \le 0$（或冲刺破甲 $\Delta T \in [1, 3]$）时即可**反杀吞噬**，获 **`2.5x` 金币 / `2.5x` 基因 / `3.0x` 分数**。
  - **连击热度与同层驻留触发 (`computeNemesisThreatHeatStep`)**：威胁热度 `nemesisThreatHeat ∈ [0, 100]` 随同水深层持续驻留（`1.25 + 0.085 * dwellSec / s`）与进食连击热度（`Heat Lv.0~4: +0.35 ~ +3.60 / s`）累积；当越级深潜（$T_{\text{depthBase}} - T_{\text{shark}} \ge 4$）时累积速率 **`×2.0`**；满 `100` 触发巨物天敌刷新并进入 `22s` 冷却。
  - **追击速度、角速度限制与逃出屏幕脱离**：天敌经 `1.0s` 锁定咆哮（`WARNING_LOCK`）后以 `1.12x` 玩家常态巡航速与 `2.45 rad/s` 最大角速度追击（`PURSUING`）；玩家靠 `2.0x` 冲刺或急转弯使其离开相机视口外满 **`0.55s`**（或退回 `<= 520m` 浅滩 / 撑过 `18s`）即停止追击（`DISENGAGING`），并奖励 **`500 + 45 * T_nemesis`** 极限逃生分。

---

## 8. 文档变更记录 (Changelog)

| 日期 | 变更摘要 | 关联代码文件 |
| :--- | :--- | :--- |
| 2026-12-03 | **重构猎物随机游动运动学与阶位感知反应 AI（`rollIndividualPreyKinematics` & `stepPreyReactiveKinematics`）**：① 每条猎物生成时独立随机速度倍率 `speedMultiplier ∈ [0.58, 1.52]`、对角巡游方向 `roamAngle`（`±45°`）、脉冲滑翔频率 `burstCadenceFreq ∈ [0.48, 1.36] Hz` 与自主转向周期 `roamTurnTimer ∈ [1.2s, 4.1s]`（到期随机变向/30% 概率水平掉头并微调速度倍率），彻底消除鱼群同速同向平移感；② 阶位驱动主动攻击（`ACTIVE_ATTACK`）：凡 `effectivePreyTier > effectiveSharkBiteTier` 的非水雷猎物在感知半径 `(270 + min(240, ΔT * 26)) * invZoom` 内主动拦截并以 `1.28x ~ 1.75x` 速度冲刺撕咬玩家（命中后 `1.35s` 冷却）；③ 阶位驱动危险闪避（`EVADE_DODGE`）：凡可被玩家吞噬或冲刺破甲的猎物在危险半径 `(245~315) * invZoom` 内触发 `0.48s ~ 0.92s` 侧向急闪切角（`±32° ~ ±52°`）与 `1.32x ~ 1.80x` 爆发逃逸 | `src/game/rules.ts`, `src/game/ecosystemSpawner.ts`, `src/game/canvasRenderer.ts`, `src/game/sim/stepSimulation.ts`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `ios-native/HungrySharkEvolution/Rendering/PreySimulation.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-12-03 | **新增深海巨物天敌追击与秒杀挑战机制（`nemesisPursuit`）**：① 在 `shared/configs/economy_predation_config.json` 新增 `nemesisPursuit` 配置块并同步至 iOS `DomainConfigs.swift`；② 在 `rules.ts` 与 `GameRules.swift` 实现 `computeNemesisThreatHeatStep`（连击热度 + 同层驻留时长 + 越级深潜 `2.0x` 威胁累积、`<=520m` 浅滩安全区）、`getEffectiveSharkBiteTierAgainstPrey`（狂暴对天敌 `+6T`）、`isLethalNemesisEncounter` 与 `resolvePreyEncounter` 阶位差动态判定（`ΔT >= 6` 直接秒杀，`ΔT < 6` 成长后可反杀获 `2.5x` 金币/基因与 `3.0x` 分数）；③ 在 `ecosystemSpawner.ts`、`stepSimulation.ts`、`canvasRenderer.ts` 与 `renderOceanWorld.ts` 实装屏幕边缘天敌生成、角速度受限追击、逃出屏幕外 `0.55s` 停止追击、擦肩 `0.45s` `0.38x` 慢镜头闪避与四周泛红咆哮预警 | `shared/configs/economy_predation_config.json`, `src/game/rules.ts`, `src/game/ecosystemSpawner.ts`, `src/game/canvasRenderer.ts`, `src/game/sim/stepSimulation.ts`, `src/game/sim/renderOceanWorld.ts`, `ios-native/HungrySharkEvolution/Core/DomainConfigs.swift`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-12-03 | **基于 `[ECON-AUDIT]` 实战日志的三项终局跳阶与经济膨胀修复**：① **封堵纵向跨列跳阶漏洞（`allowVerticalParentUnlock: false`）**：所有 48 阶鲨鱼严格要求紧邻前序鲨鱼 `index - 1` 达到 `reqParentUpgradeLevel`，彻底杜绝利用同列上一代鲨鱼（如 `#39 -> #47`）直接跳过中间三只高费终局鲨鱼；② **收敛后期收益乘区与 iOS 全屏吸鱼半径**：将 `extraSharkRewardBonusPerShark` 由 `0.025` 下调为 `0.01`、`rowYieldCoinBaseStep / rowYieldGeneBaseStep` 由 `0.12` 下调为 `0.06`，并将图鉴与代际收益由相乘改为相加且封顶 `coinYieldMultiplier / geneYieldMultiplier <= 2.40x`；同时移除 iOS `PreySimulation.swift` `suctionRadius` 中误混入的金币磁吸半径 `stats.magnetRadius * 0.35`，与 Web 统一为紧凑嘴部锥区 `28 * worldScale * 1.55 * jawSuctionMultiplier + eatHitRadius`；③ **拉伸中后期解锁门禁与收敛局内无限回血**：将 48 阶鲨鱼的 `reqMaxInRunLevel` 单调拉伸至 `1 -> 32`、`reqMaxDepth` 单调拉伸至 `0m -> 8500m`；将局内升级回血 `levelUpHealMaxHpPct` 下调为 `18%`（能量 `30%`）、`hpDrainGrowthPerLevel` 上调为 `0.85`，局内点击躯体强化回血收敛为保持当前血量比例 `+8% MaxHP`，局内解锁新鲨鱼收敛为保持当前血量/能量比例 `+20% / +25%`（移除 100% 免费满血重置） | `shared/configs/world_and_progression_config.json`, `shared/configs/shark_evolution_config.json`, `src/game/rules.ts`, `src/game/sim/stepSimulation.ts`, `src/App.tsx`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/PreySimulation.swift`, `ios-native/HungrySharkEvolution/State/GameViewModel.swift`, `src/game/rules.test.ts` |
| 2026-11-26 | **Task 05 成长体系、经济平衡及全配置表驱动（`D3~D8` Zero-Hardcode）全量落地**：① **六大域配置表唯一真源**：建立 `shared/configs/*.json`（`world_and_progression_config.json`、`economy_predation_config.json`、`shark_evolution_config.json`、`crown_mastery_config.json`、`ads_and_monetization_config.json`、`prey_ecology_config.json`），Web TS 与 iOS `DomainConfigs.swift`（经 `npm run sync:ios`）实时同源读取，彻底消除跨端硬编码；② **D3-A 王冠与图鉴平衡**：48 阶王冠收敛为 **`44,940C / 9,619G`**（G1~G3 `11,238C / 2,659G`），Atlas 王冠被动 `+0.35% Score / +0.20% HP`（`0%` 产出加成），统一 `end_of_run` 结算、局内仅轻量 HUD 提示且严格排除 Trial 与双倍广告；③ **D4-A 狂暴/变异/破甲对齐**：狂暴 `6` 充能（`#28` 减 1）/ `8s` 保护 / `15s` CD / `6s` 时长 / `1.5x C / 1.0x G / 2.0x Score`（废除 `frenzyStack` 膨胀），移除死分支 `FRENZY_PREY`，`ABYSS_BEHEMOTH` 门槛 `T>=8 || 220m`（1.2xC / 2.0xG / 1.5xXP / 2.2xScore，失败反噬 `1.35x`），`ARMOR_CRUSH` 普通 `1` 击 / Boss 与巨兽 `2` 击（`1.35x C/G/XP`、`1.5x Score`）并同步计入悬赏与充能；④ **D5-A/D6-X 经济收敛**：Starter `120C/20G/200m`、`#0` 基因 ref `12`（`32G`）、悬赏 `2` 杀加权公式 + `26%` 偏置 + 淘汰重生、拾取物 `14s / 2.5s闪烁 / 38*worldScale / 1.45x狂暴磁吸`、4 段 Combo `HuntingHeat`、双端统一时间难度 `+0.05/60s` 封顶 `2.20x`（指数 `0.65`），移除普通捕食保底 `1` 基因并实施 `T1..17 (30%/3保底)` 与 `T18+ (45%/2保底)` + `T18..T48` 稀释与 8 产出特性收敛（`<= 1.50x`）；⑤ **D7-1 U-B & D7-2 Lv.15 成长体系**：躯体强化咬合节点调整为 `Lv.5 (+1T, +6% HP)` / `Lv.10 (+2T, +12% HP)` 与基因突破完全重合，局内 `Lv.2/5/8/12`（0 负跃迁），金币强化指数 `1.28` + G4..G6 解锁金币 `1.25/1.55/1.85x`、全 XP 档 `0.8/0.5/1.35/2.0/1.5x`；⑥ **D8 广告与技能规范**：5 广告位参数统一 + 动态阶梯 `SUPPLY_DROP` + 纵/横双路径父级解锁 + `GoldOverdrive` 狂暴互斥与 `50% maxHp` 回复 + `GeneSurge` `0.55*xpReq` 多级跃迁与 `max(35, 15% HP)` 回复 | `shared/configs/*.json`, `scripts/build-ios-native.ts`, `src/game/rules.ts`, `src/game/sharkEvolutionConfig.ts`, `src/game/preyDatabase140.ts`, `src/game/config.ts`, `src/game/infiniteProgressionManager.ts`, `src/game/ecosystemSpawner.ts`, `src/game/adManager.ts`, `src/game/sim/*.ts`, `src/App.tsx`, `src/components/*.tsx`, `ios-native/HungrySharkEvolution/Core/DomainConfigs.swift`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Monetization/GoogleAdMobManager.swift`, `ios-native/HungrySharkEvolution/State/GameViewModel.swift`, `ios-native/HungrySharkEvolution/Rendering/*.swift`, `ios-native/HungrySharkEvolution/UI/**/*.swift`, `scripts/economy-simulator/*.ts`, `src/game/rules.test.ts`, `ios-native/HungrySharkEvolutionTests/GameRulesTests.swift`, `docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md` |
| 2026-11-25 | **Task 02 P0 经济与 Trial 进度完整性修复**：① Web 捕食结算收敛为 `buildPredationRewardPlan` + `collectPickupEntity` 单源拾取入账（对齐 iOS，彻底根除双重入账与 `T1~T17` 0% DNA 拾取死区，同步独立记录 `RunSummary`）；② 双端建立 `isEligibleForPermanentProgress` 统一 Trial 隔离门控（保留 `D1` 拾取/悬赏金币基因，严格阻断 Trial 污染 `bestInRunLevel` / `bestDepthReached` / 王冠 / `DOUBLE_SETTLEMENT` / 局内解锁升级切鲨 / `totalRuns`）；③ 修复双端重播新手引导无限刷礼并完成 iOS AdMob 频控 `UserDefaults` 持久化与并发互斥锁 | `src/game/rules.ts`, `src/game/sharkEvolutionConfig.ts`, `src/game/sim/types.ts`, `src/game/sim/stepSimulation.ts`, `src/App.tsx`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/State/GameViewModel.swift`, `ios-native/HungrySharkEvolution/Monetization/GoogleAdMobManager.swift`, `src/game/rules.test.ts`, `ios-native/HungrySharkEvolutionTests/GameRulesTests.swift`, `docs/P0_ECONOMY_FIX_REPORT.md` |
| 2026-11-25 | **P1-1 扩充 100 种 `T37 ~ T48` 粉红深渊/星穹猎物（`PREY-301 ~ PREY-400`，总生态 235 项）**：① 严格按原声明式元组规范在 `RAW_PREY_140_TUPLES` 录入 100 种深渊巨兽（`4000m ~ 11000m` 真实深海，通过 `meterDepthToWorldY` 映射为 `10,000px ~ 20,000px`，并同步校准双端刷新器 `targetTier` 与 `depthScale` 分段对齐，彻底杜绝 1,000m 提前刷出）；② 依据真实体长门槛（`26.2m ~ 45.0m`）填满 `T37 ~ T48`（每阶 8~9 种），`T1` 占比降至 `37.9%`；③ 在 `docs/06-PREY_DATABASE_140.md` 记录该 100 种为缺少正式素材清单，磁盘暂用 `PREY-001~100` 粉红占位 WebP 代替 | `src/game/preyDatabase140.ts`, `src/game/ecosystemSpawner.ts`, `ios-native/HungrySharkEvolution/Rendering/PreySimulation.swift`, `ios-native/HungrySharkEvolutionTests/GameRulesTests.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/06-PREY_DATABASE_140.md`, `docs/07-REVIEW_AND_ACTION_PLAN.md` |
| 2026-11-23 | **P1-2 废除 `seabedScale` 双空间微缩投影，切换为原生 2D 真相机变焦（`CAMERA_ZOOM_MIN = 0.22`）+ 严守线性猎物体长比 + 巨鲨撞碎上层阶梯海床（`Tier 0~4: 8/12/18/26/36m`）+ 浅海空海深潜引导闭环**：① `computeTrueCameraZoom(L)` 按幂律 $(0.8/L)^{0.376}$ 平滑拉远至 `0.22` 下限，`stats.worldScale = scale / cameraZoom` 使鲨鱼与猎物在单一 1:1 世界空间同时满足视觉 === 碰撞与严格线性 $L_{\text{prey}}/L_{\text{shark}}$ 屏幕比例；② `SEABED_TERRACE_TIERS[0..4]` 接入体长破壁门槛与 `breachedTerraceCells` 破口追踪，消除巨鲨卡洞问题，同时 `Tier 5..8` 与主海床维持深渊基岩碰撞；③ 保持 45m 巨鲨浅海无适口猎物的生态跃迁设定，升级 `EcosystemSpawner` 广角视口回收/刷怪半径与 `rollTargetBountySpecies` 体长过滤，新增滞留 `>1.5s` 深潜 HUD 提示 | `src/game/rules.ts`, `src/game/world/terrainSystem.ts`, `src/game/ecosystemSpawner.ts`, `src/game/sim/types.ts`, `src/game/sim/stepSimulation.ts`, `src/game/sim/renderOceanWorld.ts`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-20 | **生物力学体长与游动速度流体动力学协调重构（Biomechanical Swim Speed & Body Length Scaling Formula + Tail Cadence Coupling）**：① **定位并根除巨型鲨鱼屏幕游速塌缩缺陷**：在全环境等比微缩（`seabedScale = 0.8 / realBodyLengthM`，0.8m 幼鲨为 1.00，45m 巨兽降至 0.0178 即 56 倍缩小）体系下，原引擎世界速度（`moveSpeed = 140`）直接投影至屏幕后坍塌为 $V_{\text{visual}} = 140 \times \text{seabedScale} \approx 2.49 \sim 3.36\text{ px/s}$，导致终极巨兽在屏幕上移动自身体长需耗时 40 余秒（0.024 BL/s 龟速蠕动）而尾鳍却以 2.5Hz 疯狂摆动；② **视口屏幕目标速度与世界速度解耦换算**：在 `computeEvolvedSharkStats` 与 `computeSharkStats` 中引入生物体长成长因子 `lengthGrowthFactor = (realBodyLengthM / 0.8)^0.08`，屏幕视口目标速度定义为 $V_{\text{screen}} = V_{\text{base}} \times \text{lengthGrowthFactor} \times (1 + \text{speedBonus})$（0.8m 幼鲨常态 143px/s、冲刺 315px/s；45m 巨兽常态 260px/s、冲刺 574px/s，体现庞然巨物的磅礴动量与巡航推力）。引擎世界速度统一定义为 $V_{\text{world}} = V_{\text{screen}} / \text{curSeabedScale}$，使屏幕视觉位移严格恒等于 $V_{\text{screen}}$；③ **生物力学脊柱与尾摆节律缩放（Tail Cadence Factor）**：水生生物摆尾频率随体长按 $L^{-0.22}$ 幂律衰减，引入 `cadenceFactor = clamp((0.8 / L)^0.22, 0.42, 1.0)`。幼鲨摆尾频率 ~1.85Hz（轻快敏捷），终极巨神鲨摆尾频率平滑降至 ~0.77Hz（厚重威严、单次挥动推进巨大距离），彻底消除“小碎步狂摆但原地踏步”的视觉违和感；④ **海床物理碰撞半径与猎物 AI 速度同步缩放**：海床碰撞物理半径按 $(22 \times \text{scale}) / \text{curSeabedScale}$ 换算为真实物理尺度，猎物巡航/逃窜/冲撞速度及大嘴吸入速度统一按 `baseSpeed / curSeabedScale` 换算至微缩世界空间，确保全物种相对视口巡游速度与吞噬手感始终如一；⑤ **Web 与 iOS 原生 Swift 100% 契约对齐**：`src/App.tsx`、`src/game/rules.ts` 与 `scripts/build-ios-native.ts`、`GameRules.swift`、`OceanGameScene.swift` 同步全量适配，全量 45 项测试、TypeScript 零报错、Vite 构建及 Xcode 纯原生编译 100% PASS | `src/game/rules.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/02-DESIGN_SPEC.md` |
| 2026-11-20 | **彻底消除冲刺逆流感与猎物相对海床漂移的同源坐标空间投影重构（Unified Shrunk Coordinate Projection & Zero Relative Velocity Drift）+ 随机游动方向与平滑随机刷新计时器（Organic Staggered Edge Spawning & Direction Decoupling）**：① **消除冲刺相对海床漂移**：定位并解决原海床地貌以相机为中心按 `seabedScale` 几何微缩（$\text{screenX}_{\text{seabed}} = \text{viewW}/2 + (wx - C_x) \cdot \text{seabedScale} \cdot \text{zoom}$）而猎物/掉落物/飘字直接使用未缩放世界坐标（$\text{screenX}_{\text{prey}} = \text{viewW}/2 + (px - C_x) \cdot 1.0 \cdot \text{zoom}$）引发的逆流后移缺陷。当鲨鱼以速度 $V_x$ 冲刺时，相对屏幕速度差为 $-V_x \cdot (1 - \text{seabedScale}) \cdot \text{zoom}$，导致巨兽形态下猎物以冲刺速度的 90% 相对海床向鲨鱼逆向漂移。在 Web（`App.tsx`）与 iOS 原生 SpriteKit（`OceanGameScene.swift`）中全面统一猎物、掉落物、浮动跳字至同源微缩空间：$\text{screenX} = \text{viewW}/2 + (X - C_x) \cdot \text{seabedScale} \cdot \text{zoom}$，物理判定与吸入口距离同步使用 $\text{effPrey} = \text{shark} + (P - \text{shark}) \cdot \text{seabedScale}$。数学保证 $\frac{d}{dt}(\text{screenX}_{\text{prey}} - \text{screenX}_{\text{seabed}}) = v_{\text{prey}} \cdot \text{seabedScale} \cdot \text{zoom}$，鲨鱼冲刺速度在微分中完全抵消，猎物与海床 100% 相对静止，冲刺漂移彻底降为零；② **猎物游动方向随机化**：解绑边缘刷新方向耦合，猎物生成后 50% 朝左、50% 朝右游动（`dir = rng() < 0.5 ? 1 : -1`），消除所有鱼类扑向玩家的刻板感；③ **平滑随机刷新计时器**：移除每帧紧凑出怪与单帧倾泻，引入累加计时器 `spawnTimer`（$0.35\text{s} \sim 0.88\text{s}$ 随机单条涌入），杜绝一波一波出怪的波次顿挫感 | `src/App.tsx`, `src/game/ecosystemSpawner.ts`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `docs/02-DESIGN_SPEC.md`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-20 | **冲刺手感防逆流优化 + 屏幕边缘游入刷新系统（Screen-Edge Inward-Swimming Spawn System）**：① **冲刺手感防逆流优化**：将 `App.tsx` 冲刺加速度由迟缓的 `simDt * 7` 提升至极速即时响应的 `accelRate: isBoosting ? 28 : 18`，并将转向敏捷度提升至 `(isBoosting ? 15.0 : 12.0)`，彻底消除大角度转向时速度矢量落后于朝向导致的侧滑漂移与“逆水阻力”滞后感；在 `InfiniteWorldManager.ts` 与 Swift `OceanGameScene.swift` 中，当游速超过 240px/s 时将相机跟踪插值速度动态提升至 12.0+，消除高速位移下镜头的拖拽拉扯感；在 `parallaxBackground.ts` 与 iOS 端将环境微粒横向视差耦合系数由 `0.55` 降至 `0.16`（降低超 70% 倒灌飞窜速度），并将尾部喷射气泡调优为柔和自然尾迹气泡（频率降低至 40%，喷速降至 32~56px/s），彻底消除视觉上的强烈逆向水流冲击错觉；② **屏幕边缘游入刷新系统**：`ecosystemSpawner.ts`、`App.tsx` 与 iOS 原生 SpriteKit 统一重构，初始开局鱼及局内动态刷新猎物 100% 严格在视口左右屏幕边缘外侧（75px~180px）生成，游动速度矢量严格向视口内侧指向（左边缘生成 $vx > 0$ 向右游入，右边缘生成 $vx < 0$ 向左游入），使鱼群自然自屏幕边缘滑入视野，伴游鱼群（Poisson Disk 采样）锚定在领头鱼外侧同向跟随游入，并严格受限于物种原生水深带与海床碰撞限制，彻底杜绝在玩家身边瞬移刷新鱼群 | `src/game/infiniteWorldManager.ts`, `src/game/parallaxBackground.ts`, `src/game/ecosystemSpawner.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `docs/02-DESIGN_SPEC.md`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-19 | **全海底世界元素各向同性等比例微缩体系（Isotropic 2D World Geometric Shrinking Transform，`seabedScale = relativePreyScale = clamp(0.8 / L_shark_m, 0.015, 1.0)`）**：针对原仅在垂直方向衰减海床高度导致山体压扁、洞口宽度未缩小的问题，全面重构为以相机视口中心 $(C_x, C_y)$ 为锚点的各向同性 2D 几何缩放变换（`ctx.translate(Cx, Cy); ctx.scale(S, S); ctx.translate(-Cx, -Cy);`）。**鲨鱼以外的一切海底世界元素 100% 严格同比例动态微缩，绝无例外**：① **海床地形与地质**：山体长度 ($X$) 与高度 ($Y$) 严格同比例各向同性微缩，自然斜率 $\frac{\Delta y \cdot S}{\Delta x \cdot S} = \frac{\Delta y}{\Delta x}$ 绝对保持不变，彻底消除山峦扁平拉伸；② **连续阶梯海床与洞口**：9 级阶梯海床（`SEABED_TERRACE_TIERS`）的下潜通道开口跨度 ($X$) 与深邃弧形洞口凹陷深度 ($Y$)、洞唇礁石同步等比例微缩；③ **海床生态群落与地标**：复合珊瑚礁群落（`renderCompositeCoralReefMound`）、岩石露头/热液残骸（`renderAnchoredRockOrDebrisWithEpifauna`）、海草巨藻与大型 POI 地标（沉船/宝箱/骨架）在位置与绘制尺寸上随世界坐标系统一各向同性等比微缩；④ **局内掉落物**：金币（`UI_ICON_COIN`）与 DNA 晶体（`UI_ICON_GENE`）同步乘以 `pickupVisualScale = clamp(S * 1.25, 0.18, 1.0)` 等比缩小，杜绝终极巨兽拾取汽车般巨大金币的视觉违和；⑤ **视差背景层与猎物**：更新视差背景光学距离微缩公式 `getParallaxLayerGrowthScales`（将成长进度映射至 `0.015`），使背景近景（`0.58x`）、中景（`0.73x`）、远景（`0.868x`）与水幕（`0.910x`）平滑分层缩小，猎物生物严格按 $L_{\text{prey}} / L_{\text{shark}}$ 同步微缩；⑥ **iOS 原生 SpriteKit/Metal 100% 契约对齐**：`OceanGameScene.swift` 中 `toScreenX` 与 `toScreenY` 同步以相机 $(C_x, C_y)$ 为中心乘以 `seabedScale * zoom`，实现海床轮廓、洞口尺寸、底栖礁盘生态与金币掉落物全局等比例退缩，完美烘托出“鲨鱼真正成长为千米巨兽俯瞰微缩大洋”的史诗级视觉震撼 | `src/game/rules.ts`, `src/game/parallaxBackground.ts`, `src/game/worldGenerationSystem.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/02-DESIGN_SPEC.md` |
| 2026-11-19 | **100% 真实尺寸显示与 100% 体长动态 T 等级体系全面实装**：① `getPreyRelativeVisualScale` 彻底移除所有人造体型截断保底与非线性人工扭曲，全屏鱼类绘制尺寸与出战鲨鱼当前体长严格保持 1:1 物理比例（$\text{preyDrawSize} / \text{sharkDrawSize} = L_{\text{prey}} / L_{\text{shark}}$）；② 猎物咬合阶位分配废除固定每阶 3 鱼的粗暴分配，改由 `getTierForPreyBodyLengthCm` 纯动态对齐 48 阶鲨鱼真实体长门槛（$0.8\text{m} \sim 45.0\text{m}$），现役 134 种海洋生物纯自然分布于 T1..T32，无需人为均分，后续新增物种将自然填补空阶；③ 核心不变量 $L_{\text{prey}} \le L_{\text{shark}} \iff T_{\text{prey}} \le T_{\text{shark}}$ 得到绝对数学保证（视觉比玩家鲨鱼小的鱼 100% 可直接吞噬）；④ Web 与 iOS 原生 Swift 双端 100% 契约对齐，全量 45 项单元测试与 `xcodebuild` 纯原生工程编译 100% PASS | `src/game/preyDatabase140.ts`, `src/game/rules.ts`, `src/game/rules.test.ts`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/06-PREY_DATABASE_140.md` |
| 2026-11-18 | **全量实装 100% 真实物理尺寸、海床真实等比还原与生态位刷新过滤架构**：① 48 阶鲨鱼全量实装真实体长（`0.8m ~ 45.0m`）与真实游动速度（巡航 `1.2~7.0 m/s`、冲刺 `2.8~18.0 m/s`），局内升级实装 `+27.5%` 体长线性真实成长；② 视口以出战鲨鱼当前体长为基准动态换算像素比例尺 $k = (S_{\text{ref}} \times \text{scale}) / L_{\text{shark\_m}}$，全屏鱼类与海床以真实物理尺度 1:1 几何投影；③ `EcosystemSpawner` 实装巨兽物理感知过滤门限 $L_{\text{min}} = L_{\text{shark\_m}} \times 0.133$（$< 16\text{px}$ 猎物彻底不予刷新），巨齿鲨/利维坦游入阳光浅海区时微型小鱼 100% 停止刷新（浅海成为巨兽荒芜区，巨兽必须潜入深水捕杀大型巨物）；④ 海床彻底废除人工伪缩放（`seabedScale = 1.0`），珊瑚礁台、洞穴拱门、古代沉船与黑烟囱 100% 还原真实物理尺度，双端视口等比光学缩放；⑤ Web 与 iOS 原生 Swift 引擎 100% 契约对齐，新增第 45 号专项单元测试，全量 45 项测试与 `xcodebuild` 编译 100% PASS | `src/game/sharkEvolutionConfig.ts`, `src/game/rules.ts`, `src/game/ecosystemSpawner.ts`, `src/game/worldGenerationSystem.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `ios-native/HungrySharkEvolution/Generated/GameConfigGenerated.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-18 | **全量实装海洋深度米制单位与五大深度带非线性拟合比例 (`meterDepthToWorldY` & `worldYToMeterDepth`)**：① 彻底废除以往 1:1 硬编码单位（原 $1\text{m} = 1\text{px}$ 导致浅海珊瑚鱼瞬间被穿透、万米深海比例严重失真），将世界垂直高度 $20,000\text{px}$ 精准非线性拟合至地球海洋最深处马里亚纳海沟挑战者深渊 $11,000\text{m}$；② 确立五大生态深度带非线性物理比例：阳光表层带（$0\sim 2000\text{px} \leftrightarrow 0\sim 200\text{m}$，比例 $10\text{px/m}$，珊瑚礁 $0\sim 30\text{m} = 0\sim 300\text{px}$）、暮光中层带（$2000\sim 6000\text{px} \leftrightarrow 200\sim 1000\text{m}$，比例 $5\text{px/m}$）、半深海午夜带（$6000\sim 10000\text{px} \leftrightarrow 1000\sim 4000\text{m}$，比例 $1.33\text{px/m}$）、深渊深层带（$10000\sim 16000\text{px} \leftrightarrow 4000\sim 6000\text{m}$，比例 $3.0\text{px/m}$）、超深渊海沟带（$16000\sim 20000\text{px} \leftrightarrow 6000\sim 11000\text{m}$，比例 $0.8\text{px/m}$）；③ 在 `src/game/depthScale.ts` 中实现高精度单调且可逆的数学分段拟合纯函数，并在 `rules.ts`、`worldGenerationSystem.ts` 与 Swift `GameRules.swift` 中统一全局复用；④ 局内 HUD 深度仪表直显真实米制水深（游过 $250\text{px}$ 直显 $25\text{m}$，直抵海沟底显 $11000\text{m}$）；⑤ 破茧进化门禁 `reqMaxDepth`（300m, 540m, 850m, 1180m, 1450m）与跨局存档水深全面对接真实米数；⑥ 视差水体渐变与跃温层提示（520m, 1150m）100% 对齐真实深度；⑦ 新增第 44 号单元测试，全量 44 项测试与原生 iOS 编译 100% 通过 | `src/game/depthScale.ts`, `src/game/rules.ts`, `src/game/worldGenerationSystem.ts`, `src/game/preyDatabase140.ts`, `src/game/parallaxBackground.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-18 | **全量实装海洋深度米制单位与五大深度带非线性拟合比例 (`meterDepthToWorldY` & `worldYToMeterDepth`)**：① 彻底废除以往 1:1 硬编码单位（原 $1\text{m} = 1\text{px}$ 导致浅海珊瑚鱼瞬间被穿透、万米深海比例严重失真），将世界垂直高度 $20,000\text{px}$ 精准非线性拟合至地球海洋最深处马里亚纳海沟挑战者深渊 $11,000\text{m}$；② 确立五大生态深度带非线性物理比例：阳光表层带（$0\sim 2000\text{px} \leftrightarrow 0\sim 200\text{m}$，比例 $10\text{px/m}$，珊瑚礁 $0\sim 30\text{m} = 0\sim 300\text{px}$）、暮光中层带（$2000\sim 6000\text{px} \leftrightarrow 200\sim 1000\text{m}$，比例 $5\text{px/m}$）、半深海午夜带（$6000\sim 10000\text{px} \leftrightarrow 1000\sim 4000\text{m}$，比例 $1.33\text{px/m}$）、深渊深层带（$10000\sim 16000\text{px} \leftrightarrow 4000\sim 6000\text{m}$，比例 $3.0\text{px/m}$）、超深渊海沟带（$16000\sim 20000\text{px} \leftrightarrow 6000\sim 11000\text{m}$，比例 $0.8\text{px/m}$）；③ 在 `src/game/depthScale.ts` 中实现高精度单调且可逆的数学分段拟合纯函数，并在 `rules.ts`、`worldGenerationSystem.ts` 与 Swift `GameRules.swift` 中统一全局复用；④ 局内 HUD 深度仪表直显真实米制水深（游过 $250\text{px}$ 直显 $25\text{m}$，直抵海沟底显 $11000\text{m}$）；⑤ 破茧进化门禁 `reqMaxDepth`（300m, 540m, 850m, 1180m, 1450m）与跨局存档水深全面对接真实米数；⑥ 视差水体渐变与跃温层提示（520m, 1150m）100% 对齐真实深度；⑦ 新增第 44 号单元测试，全量 44 项测试与原生 iOS 编译 100% 通过 | `src/game/depthScale.ts`, `src/game/rules.ts`, `src/game/worldGenerationSystem.ts`, `src/game/preyDatabase140.ts`, `src/game/parallaxBackground.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-18 | **全量实装 135 种实体专属独立游速与真实体长体系**：① 彻底摒弃同阶梯级速度公式（原 $64 + 54 \times u^{0.78}$），在 `preyDatabase140.ts` 中为全部 134 种生物与水雷配置独立的真实游速 `baseSpeed`（10~154 px/s，旗鱼 154、虎鲸 126、沙丁鱼 68、小丑鱼 45、翻车鱼 38、躄鱼 23、水雷 10），配合玩家常态 140/冲刺 280 标尺带来超逼真追逐拉扯感；② 为每种生物赋予真实体长 `bodyLengthCm`（5cm~2500cm），并将物理碰撞与渲染基础半径 `radius` 绑定至真实体长对数映射曲线；③ `getPreyRelativeVisualScale` 引入体长调制因子 `lenMod` 与巨兽宏伟加成 `lenDangerBonus`，同时 100% 严格捍卫可吞鱼 `<= 64%`、不可吞鱼 `>= 118%` 绝对铁律；④ 局内 HUD 悬赏信息直显目标鱼真实体长与游速；⑤ Web 与 iOS 原生 Swift 双端 100% 契约对齐并全量通过构建与单元测试 | `src/game/config.ts`, `src/game/preyDatabase140.ts`, `src/game/rules.ts`, `src/App.tsx`, `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-18 | **Web 与 iOS 双端 48 阶咬合阶位与生态生成 100% 契约对齐**：① 修复 iOS 历史遗留的 8 阶咬合上限（`min(8, ...)` 彻底升级为 48 阶全量体系 `genMaxBiteTier = min(48, form.baseBiteTier + 6)`、`biteTier = frenzyActive ? 48 : normalBiteTier`）；② iOS 躯体强化加成与局内加成对齐 Web（`upgradeBiteBonus = upLv >= 10 ? 3 : (upLv >= 6 ? 2 : (upLv >= 3 ? 1 : 0))`，`inRunBiteBonus = inRunLevel >= 9 ? 3 : (inRunLevel >= 5 ? 2 : (inRunLevel >= 2 ? 1 : 0))`）；③ 修复 iOS 猎物视觉缩放 `pow(0.955, tierDiff)` 与深渊变异有效阶位 `min(50, prey.tier + 1)`；④ iOS 碰撞判定补齐 `EncounterOutcome.NEED_BOOST`（`+1T ~ +3T` 未冲刺时提示按住冲刺并减伤 15%）；⑤ iOS `OceanGameScene` 生态刷新彻底移除写死 8 项的 `tierWeights`，完整移植 Web `0m ~ 20000m` 连续深度目标阶位与洛伦兹钟形分布（Lorentzian Distribution），使 T1 ~ T48 全部猎物能在各自天然深度带正常繁衍刷新；⑥ 同步修正 Web `SharkEvolutionAtlasModal.tsx` 图谱中 `maxGenBiteTier` 历史遗留 `Math.min(8, ...)` 为 `Math.min(48, inspectedForm.baseBiteTier + 6)` | `scripts/build-ios-native.ts`, `ios-native/HungrySharkEvolution/Core/GameRules.swift`, `ios-native/HungrySharkEvolution/Rendering/OceanGameScene.swift`, `ios-native/HungrySharkEvolution/UI/ContentView.swift`, `src/components/SharkEvolutionAtlasModal.tsx`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-16 | **咬合阶位与猎物生态重构为 `T1 ~ T48`（48阶渐进式进化 + 134种独立 `@3x` 真实海洋生物细分 + 三级破甲/天敌机制）**：① 48只鲨鱼 `#01 ~ #48` 基础咬合阶位一一对应 `T1 ~ T48`，单鲨鱼通过躯体强化（`Lv.3/6/10` 获 `+1/+2/+3T`）与局内升级（`Lv.2/5/9` 获 `+1/+2/+3T`）最多可提升 `+6T` 实现跨代狩猎；② 134种 `@3x` 真实海洋生物（`PREY-001 ~ PREY-210`）按体型、体长与水深均匀细分至 `T1 ~ T48`（每阶 2~3 种）并应用 48 阶连续属性曲线，彻底禁用旧图集猎物与回退贴图；③ 实装三级碰撞判定（`<= T` 直接吞噬、`+1T ~ +3T` 冲刺破甲撕咬获 `1.35x` 暴击奖励、`>= +4T` 致命天敌必须躲避），保持猎物纯净无外圈圆环、完全依赖体型比例直观区分；④ `EcosystemSpawner` 改为 100% 纯按水深固定刷新 | `src/game/sharkEvolutionConfig.ts`, `src/game/preyDatabase140.ts`, `src/game/rules.ts`, `src/game/ecosystemSpawner.ts`, `src/game/spriteSheetManager.ts`, `src/game/canvasRenderer.ts`, `src/game/i18n.ts`, `src/App.tsx`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-16 | **剔除 6 种非鱼形态海洋哺乳类（海狮/海象/海牛/儒艮）并修正 `PREY-203` 灰鲸与 `PREY-110` 蝠鲼方向**：从 `preyDatabase140.ts` 中移除 `PREY-122` 海牛、`PREY-123` 儒艮、`PREY-124` 海象、`PREY-125` 北海狮、`PREY-126` 南美海狮、`PREY-209` 北极海象（现役调整为 134 种海洋生物 + `cyber_mine` = 135 项），并更新 `rules.test.ts` 校验及 `PREY-203`、`PREY-110` 右朝向贴图 | `src/game/preyDatabase140.ts`, `src/game/rules.test.ts`, `scripts/build-ios-native.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-15 | **全平台（Web + iOS 原生）猎物体系全面替换为 140 种新海洋生物（`PREY-001 ~ PREY-210`）+ 保留深海水雷 `cyber_mine`（共 141 项），按真实水深 + 体型加权分层铺满 `0m ~ 20000m`**：① 新增 `src/game/preyDatabase140.ts` 收录 140 种生物元数据、中英双语字典与 `computeMappedPrey140Config` 双因子映射公式（按 `realMinDepth/realMaxDepth` 与 `XS -> 巨型` 尺寸级别优先向深海偏移，同时为 `realMinDepth >= 50m` 的深海发光小鱼保留直达 `20000m` 的基础补给链）；② 替换 `GAME_CONFIG.preyTiers`、更新 `ecosystemSpawner.ts`（含 `shallowMateCap = 515m` 伴游钳制与五段 `0~20000m` 阶位权重）、`App.tsx` 开局迎宾鱼群及 `i18n.ts`；③ 升级 `spriteSheetManager.ts` 与 `canvasRenderer.ts`（分批/按需加载 `@3x.png` 透明资产并执行 420px 限宽与紧致透明边界裁切，新增 `SHARK_APEX` 步态）；④ 同步更新 `scripts/build-ios-native.ts`（唯一 `spriteKey`、`@3x` 打包、五步态分类与深海分层刷新）与 `rules.test.ts`（41/41 通过） | `src/game/preyDatabase140.ts`, `src/game/config.ts`, `src/game/i18n.ts`, `src/game/spriteSheetManager.ts`, `src/game/canvasRenderer.ts`, `src/game/ecosystemSpawner.ts`, `src/App.tsx`, `src/game/rules.test.ts`, `scripts/build-ios-native.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/06-PREY_DATABASE_140.md` |
| 2026-11-15 | **修复 9 层阶梯海床洞口悬崖与大陆坡嫁接山根（~633m）穿墙穿模 Bug（Web + iOS 原生双端同步）**：① 将 `getSeabedTerraceAt` 实体碰撞激活由 `graftedEdgeWeight > 0.02` 改为 `graftT > 0.03`，彻底清除洞口唇边 `0~22m` 碰撞盲区；② 在 `resolveSeabedCollision` 中识别无洞下走廊的实心嫁接山根楔块（`floorEngineY - bottomArchY <= radius * 1.25`），防止误判 `hitAtollUnderside` 反向压入地下；③ 在 `resolveSeabedKineticStep` 中新增 `hitsTerraceVerticalWallHorizontally` 二维水平悬崖阻挡（含 6 次二分精定位与狭窄山根楔形区防挤入） | `src/game/worldGenerationSystem.ts`, `scripts/build-ios-native.ts`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md` |
| 2026-11-12 | **世界海洋深度上限扩展至 `20000m`（`1m = 1 worldPx`）并补齐 `T3 ~ T6` 超深海原生鱼种覆盖（`maxDepth: 99999`）**：将 `WorldConfig.bounds.maxDepth` 统一为 `20000m`（海床深度范围 `[420m, 19800m]`），并将 `cyber_mine`（`T3`）、`glowing_lanternfish`（`T3`）、`giant_humboldt_squid`（`T4`）、`trench_blobfish`（`T5`）、`radioactive_slime_hazard`（`T6`）的栖息深度上限设为 `99999`，与原本即为 `maxDepth: 99999` 的 `T7 ~ T8` 深渊巨兽共同构成直达 `20000m` 海沟底部的完整食物链 | `src/game/config.ts`, `src/game/worldGenerationSystem.ts`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-10 | **新增第 3.6 节“跨深度带景深错峰 $C^2$ 五次曲线与空间涌现过渡算法 (`computeParallaxBiomeTransitionState`)”**：在 `src/game/rules.ts` 中新增 `quinticSmoothstep`（$6t^5 - 15t^4 + 10t^3$）、`compensateUnderLayerAlpha` 与 `computeParallaxBiomeTransitionState(depthMeters)`，实现 `Water -> Far -> Mid -> Near` 按光学景深距离错峰过渡、非负垂直空间涌现/沉降位移（`OffsetY >= 0`）与三生态带连续粒子权重插值 | `src/game/rules.ts`, `src/game/parallaxBackground.ts`, `scripts/build-ios-native.ts`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-09 | 为 `SharkFormConfig`（`src/game/sharkEvolutionConfig.ts`）新增 `sprite3xUrl`（`/assets/sharks_3x/shark_form_00@3x.png` .. `shark_form_47@3x.png`）与 `getShark3xImageUrl()` 辅助函数，使全部 48 阶鲨鱼配置具备独立 `@3x` 超分单图资源映射 | `src/game/sharkEvolutionConfig.ts`, `scripts/build-sharks-3x.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-06 | **全平台（Web + iOS 原生）游动速度下调 50%（冲刺速度对齐原常态移速）**：`GAME_CONFIG.world.baseSharkSpeed` 由 `280` 下调为 `140`（配合 `boostSpeedMultiplier: 2.0`，按住冲刺时 `boostSpeed = 280` 恰好等于原版常态速度，常态巡游速度 `140` 与全部 33 种猎物 `baseSpeed` 同步按 `0.5x` 等比下调），使深海巡游与冲刺爆发节奏更具层次感 | `src/game/config.ts`, `scripts/build-ios-native.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md` |
| 2026-11-05 | **新增第 3.5 节“鲨鱼成长驱动的远/中/近景光学分级缩小公式 (`getParallaxLayerGrowthScales`)”**：按景深距离权重（`近景 0.70 > 远景鱼群 0.55 > 中景 0.45 > 远景 0.22 > 海面水幕 0.15`）将 `relativePreyScale`（`1.00 -> 0.40`）映射为各背景视差层的动态缩放比（满阶时近景 `0.58x`、中景 `0.73x`、远景 `0.868x`），使鲨鱼长大时近处海床铁锚/珊瑚明显变小并自然显露更开阔的中远景深海奇观 | `src/game/rules.ts`, `src/game/parallaxBackground.ts`, `src/App.tsx`, `src/game/rules.test.ts`, `docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`, `docs/02-DESIGN_SPEC.md` |
| 2026-10-31 | **固化默认鱼群刷新数量 `20` 与猎物显示大小 `0.8`（保留调参功能、隐藏调参按钮）**：`ecosystemSpawner.ts` 默认 `maxActivePreys` 设为 `20`，`rules.ts` 默认 `debugPreySizeMultiplier` 设为 `0.8`，`App.tsx` 默认隐藏调参面板与调参按钮并保留全部实时调参代码 | `src/game/ecosystemSpawner.ts`, `src/game/rules.ts`, `src/App.tsx`, `src/game/rules.test.ts` |
| 2026-10-31 | **新增实时调参 Debug 调节器（`debugPreySizeMultiplier` & `syncPreyCountImmediate`）**：`rules.ts` 新增 `getDebugPreySizeMultiplier` / `setDebugPreySizeMultiplier`（支持 `0.35x ~ 2.50x` 实时缩放 `getPreyRelativeVisualScale` 输出，保持渲染与碰撞半径同步）；`ecosystemSpawner.ts` 新增 `syncPreyCountImmediate` 支持 `4 ~ 80` 同屏鱼数实时增删 | `src/game/rules.ts`, `src/game/ecosystemSpawner.ts`, `src/App.tsx`, `src/game/rules.test.ts` |
| 2026-10-31 | **降低同屏鱼群刷新密度 & 浅水区永久移除鳗鱼等主动攻击鱼类**：① `ecosystemSpawner.ts` 将 `maxActivePreys` 由 `50` 下调至 `28`、生成环扩展为 `640~1650px`、`T1` 成簇概率由 `55%`（3 条一簇）降为 `28%`（双鱼结伴），`App.tsx` 开局迎宾小鱼由 `10` 条减至 `5` 条、标题巡游鱼由 `32` 条减至 `18` 条；② 将 `green_moray_eel`（剧毒海鳝，`EEL_CHARGER`）栖息深度由 `130m~520m` 迁移至暮光带 `560m~1180m`，浅水区（`depth <= 520m`）全程永久屏蔽主动攻击鱼类 | `src/game/config.ts`, `src/game/ecosystemSpawner.ts`, `src/App.tsx`, `src/game/parallaxBackground.ts`, `src/game/rules.test.ts` |
| 2026-10-29 | **资深 QA 进化面板与实战计算全量对齐审计**：① `SharkEvolutionAtlasModal.tsx` 面板四维属性直连 `computeEvolvedSharkStats`，使躯体强化 `Lv.5`/`Lv.10` 咬合突破（`+1T`/`+2T`）与图鉴全局加成实时同步显示；② 统一全部 48 阶鲨鱼 `traitZh`/`traitEn` 特性文案数值与 `SHARK_EVOLUTION_FORMS` 实际参数；③ 在 `rules.ts` 与 `App.tsx` 完整实装代际收益加成（`+12%/row`）、四大血统被动及个体专属特性（巨口吸附、基因/金币专精倍率、碰撞/水雷减伤、抗震退、冲刺回能倍增、Boss 双倍猎首等）；④ 修复广告试驾鲨鱼 ID 为 `#42 shark_41_star_destroyer` | `src/game/sharkEvolutionConfig.ts`, `src/game/rules.ts`, `src/components/SharkEvolutionAtlasModal.tsx`, `src/App.tsx`, `src/game/rules.test.ts` |
| 2026-10-29 | 优化 `evaluateSharkUnlock` 前置鲨鱼解析规则：默认以 48 阶序列中的紧邻前序鲨鱼（`SHARK_EVOLUTION_FORMS[form.index - 1]`）作为明确特指的前置鲨鱼，并输出 `bestParentId`、`bestParentIndex`、`bestParentNameZh`、`bestParentNameEn` 供进化界面直显具体鲨鱼名称；移除海底洞穴系统相关内容 | `src/game/sharkEvolutionConfig.ts`, `src/components/SharkEvolutionAtlasModal.tsx`, `src/game/rules.test.ts` |
| 2026-10-28 | 新增第 6.3 节“浅滩安全区与咬合阶位感知刷新权重”：限制浅海玩家下方预刷新深度 `<= 440m`，在 `T1` 前期提升可吞食 `T1` 小鱼刷新占比至 `76%~84%` 并过滤主动追咬掠食者，配套新手引导第 3 步发放 `+80🪙 +20🧬` 实操补给礼包；新增第 5.3 节“单物种统治王冠与局内狩猎热度” | `src/game/ecosystemSpawner.ts`, `src/App.tsx`, `src/game/sharkEvolutionConfig.ts`, `src/game/rules.ts` |
| 2026-10-27 | 重构双货币经济系统：① 猎物金币/基因产出重构为 ~4:1 黄金比（普通拾取球 75% 金币 / 25% 基因，高浓度基因聚焦于悬赏鱼与深海巨兽）；② 躯体强化常规金币消耗下调 15%，并在 `Lv.4→5` 与 `Lv.9→10` 阶级突破点引入基因消耗 `getSharkUpgradeGeneCost`；③ 黄金狂暴与基因突破改为“代际锚定 + 二次方递增 (`n^2`)”公式 | `src/game/config.ts`, `src/game/sharkEvolutionConfig.ts`, `src/game/rules.ts`, `src/App.tsx`, `src/components/SharkEvolutionAtlasModal.tsx`, `src/game/rules.test.ts` |
| 2026-10-27 | 新增第 3.4 节“黄金狂暴阶段体型保持特例”：进入黄金阶段时不缩小其他鱼类，保持进入前的巨兽体型以强化猎杀成就感 | `src/game/rules.ts`, `src/game/canvasRenderer.ts`, `src/game/rules.test.ts` |
| 2026-10-26 | 编写完整数值策划案：明确双轨 `Lv`、咬合阶位 `T`、猎物相对体型算法 `getPreyRelativeVisualScale`、48 阶进化矩阵与深度分布规则 | `src/game/rules.ts`, `src/game/sharkEvolutionConfig.ts`, `src/game/config.ts` |



