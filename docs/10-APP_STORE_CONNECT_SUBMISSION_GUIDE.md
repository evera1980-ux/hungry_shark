# 10 · App Store Connect 上架全流程填表手册（直接复制粘贴版）

> **用途**：本手册与 `ios-native/` 工程代码（`Info.plist`、`PrivacyInfo.xcprivacy`、`DeepseaEvolution.entitlements`、`StoreKitIAPManager.swift`、`GameCenterManager.swift`、`DeepseaEvolution.storekit`）**100% 严格对齐**。按步驟顺序从上到下依次复制粘贴、勾选对应选项即可一次性完成 App Store Connect 全部表单。

---

## 目录

1. [第一步：新建 App 与「App 信息 (App Information)」](#第一步新建-app-与app-信息-app-information)
2. [第二步：年龄分级问卷 (Age Rating) — 逐题勾选表](#第二步年龄分级问卷-age-rating--逐题勾选表)
3. [第三步：价格与销售范围 (Pricing and Availability)](#第三步价格与销售范围-pricing-and-availability)
4. [第四步：App 隐私 (App Privacy) — 与 PrivacyInfo.xcprivacy 严格一致](#第四步app-隐私-app-privacy--与-privacyinfoxcprivacy-严格一致)
5. [第五步：App 内购买项目 (In-App Purchases) — 6 档晶钻消耗品](#第五步app-内购买项目-in-app-purchases--6-档晶钻消耗品)
6. [第六步：Game Center — 6 项排行榜 + 14 项成就完整复制表](#第六步game-center--6-项排行榜--14-项成就完整复制表)
7. [第七步：1.0.0 版本信息页面 (Prepare for Submission) — 文案/关键词/审核备注](#第七步100-版本信息页面-prepare-for-submission--文案关键词审核备注)
8. [第八步：构建版本上传后弹窗（出口合规与 IDFA 选项）](#第八步构建版本上传后弹窗出口合规与-idfa-选项)

---

## 第一步：新建 App 与「App 信息 (App Information)」

### 1.1 新建 App 弹窗 (New App)

| 表单字段 | 应选/应填内容（直接复制） | 说明 |
| :--- | :--- | :--- |
| **平台 (Platforms)** | 勾选 **`iOS`** | 通用横屏支持 iPhone 与 iPad (`TARGETED_DEVICE_FAMILY = 1,2`) |
| **名称 (Name)** | 简体中文：`深海进化：饥饿狂鲨`<br>English (U.S.)：`Deepsea: Evolution` | 最多 30 个字符；若名称被占用可微调后缀如 `深海进化：狂鲨猎手` / `Deepsea Evolution: Shark` |
| **主要语言 (Primary Language)** | **`简体中文 (Simplified Chinese)`** 或 **`English (U.S.)`** | 建议添加双语本地化（简体中文 + English (U.S.)） |
| **套装 ID (Bundle ID)** | 选择 **`com.deepsea.evolution`** | 必须与 Xcode 工程 `PRODUCT_BUNDLE_IDENTIFIER` 完全一致 |
| **SKU** | `DEEPSEA_EVOLUTION_IOS_01` | 仅内部可见的唯一商品编号 |
| **用户访问权限 (User Access)** | 选择 **`完全访问权限 (Full Access)`** | 默认即可 |

---

### 1.2 App 信息页面 (App Information)

#### 本地化信息（右上角切换语言分别粘贴）

- **简体中文 (`zh-Hans`)**
  - **名称 (Name)**：
    ```text
    深海进化：饥饿狂鲨
    ```
  - **副标题 (Subtitle，限 30 字以内)**：
    ```text
    48阶巨鲨进化与万米深渊吞噬生存
    ```

- **English (U.S.) (`en-US`)**
  - **Name**：
    ```text
    Deepsea: Evolution
    ```
  - **Subtitle (Max 30 chars)**：
    ```text
    48-Tier Shark Abyss Survival
    ```

#### 综合信息 (General Information)

| 表单字段 | 应选下拉项 |
| :--- | :--- |
| **主要类别 (Primary Category)** | **`游戏 (Games)`** |
| **子类别 1 (Subcategory 1)** | **`动作游戏 (Action)`** |
| **子类别 2 (Subcategory 2)** | **`街机游戏 (Arcade)`** |
| **次要类别 (Secondary Category)** | **`冒险游戏 (Adventure)`**（或留空） |
| **内容版权 (Content Rights)** | 点击设置 -> 选择 **「否，此 App 不包含、显示或访问第三方内容 (No, it does not contain, show, or access third-party content)」**（或若勾选「是」，则勾选「我拥有使用该内容的必要权利」） |

---

## 第二步：年龄分级问卷 (Age Rating) — 逐题勾选表

在「App 信息」->「年龄分级 (Age Rating)」点击 **编辑 (Edit)**，按以下表格逐项选择单选框（最终评级为 **`9+`**）：

### 2.1 Apple 重点类别 (Apple Content Descriptions)

| 问卷题目 | 应选选项 | 原因说明 |
| :--- | :--- | :--- |
| **卡通或幻想暴力 (Cartoon or Fantasy Violence)** | **`偶尔/轻微 (Infrequent/Mild)`** | 鲨鱼捕食海洋鱼类与深海怪兽属于卡通/奇幻自然捕食表现 |
| **现实暴力 (Realistic Violence)** | **`无 (None)`** | 无人类写实暴力 |
| **长期图形或施虐现实暴力 (Prolonged Graphic or Sadistic Realistic Violence)** | **`无 (None)`** | 无 |
| **色情或裸露内容 (Profanity or Crude Humor)** | **`无 (None)`** | 无 |
| **成人/性暗示题材 (Mature/Suggestive Themes)** | **`无 (None)`** | 无 |
| **恐怖/惊悚题材 (Horror/Fear Themes)** | **`偶尔/轻微 (Infrequent/Mild)`**（或 **`无 (None)`**） | 深海天敌巨兽追击警告，选「无」则评级 `9+`，选「偶尔/轻微」也是 `9+` |
| **医疗/治疗信息 (Medical/Treatment Information)** | **`无 (None)`** | 无 |
| **饮酒、烟草或毒品使用或相关内容 (Alcohol, Tobacco, or Drug Use or References)** | **`无 (None)`** | 无 |
| **模拟赌博 (Simulated Gambling)** | **`无 (None)`** | 无随机开箱或赌博机制（商城为明码标价晶钻与固定基因礼包） |
| **色情内容或裸露 (Sexual Content or Nudity)** | **`无 (None)`** | 无 |
| **图形色情内容和裸露 (Graphic Sexual Content and Nudity)** | **`无 (None)`** | 无 |

### 2.2 附加问题 (Additional Questions)

| 问卷题目 | 应选选项 |
| :--- | :--- |
| **无限制的网页访问 (Unrestricted Web Access)** | **`否 (No)`** |
| **赌博与竞赛 (Gambling and Contests)** | **`否 (No)`** |
| **面向儿童专区 (Made for Kids)** | **不勾选**（不要勾选 Made for Kids，因为集成了 Google AdMob 激励视频与 ATT 追踪弹窗，勾选儿童专区会被苹果直接拒绝） |

---

## 第三步：价格与销售范围 (Pricing and Availability)

| 表单区块 | 应选选项 |
| :--- | :--- |
| **价格时间表 (Price Schedule)** | 基础国家/地区选中国大陆或美国 -> 价格选 **`免费 (Free / $0.00 / ¥0.00)`** |
| **销售范围 (App Availability)** | 选择 **「所有国家或地区 (All Countries or Regions)」**（若暂无中国大陆 ISBN 游戏版号，可先取消勾选「中国大陆 (China mainland)」，其余 174 个国家/地区全选即可立即上架） |
| **在 Mac 和 Apple Vision 上提供 (Mac & Apple Vision Availability)** | 可保留默认勾选（或取消勾选 Apple Vision，仅保留 iPhone / iPad） |

---

## 第四步：App 隐私 (App Privacy) — 与 `PrivacyInfo.xcprivacy` 严格一致

> **重要提醒**：工程已接入 Google Mobile Ads (`AdMob`) 激励视频与 `ATTrackingManager` (`NSUserTrackingUsageDescription`)，并在 `PrivacyInfo.xcprivacy` 声明了 `DeviceID` 与 `AdvertisingData`。此处填写必须与 `PrivacyInfo.xcprivacy` 一致，否则会被机审或人工审核打回。

### 4.1 隐私政策网址 (Privacy Policy URL)

- 填入你的隐私政策网页链接（例如 GitHub Pages / 官网静态页 `https://你的域名/privacy.html`）。

### 4.2 数据收集问卷 (Data Collection)

1. 点击 **开始 (Get Started)**：
   - **您或您的第三方合作伙伴是否从此 App 收集数据？**
   - 选择：**`是，我们会从此 App 收集数据 (Yes, we collect data from this app)`** -> 点击下一步。

2. **勾选收集的数据类型（仅勾选以下 2 项，其余全部不勾）**：
   - 在 **「标识符 (Identifiers)」** 下：勾选 **`设备 ID (Device ID)`**
   - 在 **「使用数据 (Usage Data)」** 下：勾选 **`广告数据 (Advertising Data)`**
   - 点击 **保存 (Save)**。

3. **分别点开刚刚勾选的 2 个卡片，按以下选项勾选**：

#### 卡片 A：设备 ID (Device ID)

| 问题 | 应勾选选项 |
| :--- | :--- |
| **1. 此数据用于什么目的？(How is this data used?)** | 勾选 **`第三方广告 (Third-Party Advertising)`** |
| **2. 从此 App 收集的设备 ID 是否与用户身份关联？(Is Device ID linked to the user's identity?)** | 选择 **`否，从此 App 收集的设备 ID 未与用户身份关联 (No, Device ID collected from this app is not linked to the user's identity)`** |
| **3. 您或您的第三方合作伙伴是否将设备 ID 用于追踪目的？(Do you or your third-party partners use Device ID for tracking purposes?)** | 选择 **`是，我们将设备 ID 用于追踪目的 (Yes, we use Device ID for tracking purposes)`** |

#### 卡片 B：广告数据 (Advertising Data)

| 问题 | 应勾选选项 |
| :--- | :--- |
| **1. 此数据用于什么目的？(How is this data used?)** | 勾选 **`第三方广告 (Third-Party Advertising)`** 和 **`分析 (Analytics)`** |
| **2. 从此 App 收集的广告数据是否与用户身份关联？(Is Advertising Data linked to the user's identity?)** | 选择 **`否，从此 App 收集的广告数据未与用户身份关联 (No, Advertising Data collected from this app is not linked to the user's identity)`** |
| **3. 您或您的第三方合作伙伴是否将广告数据用于追踪目的？(Do you or your third-party partners use Advertising Data for tracking purposes?)** | 选择 **`是，我们将广告数据用于追踪目的 (Yes, we use Advertising Data for tracking purposes)`** |

4. 完成后点击右上角 **发布 (Publish)**。

---

## 第五步：App 内购买项目 (In-App Purchases) — 6 档晶钻消耗品

进入左侧菜单 **「商业化 (Monetization)」 -> 「App 内购买项目 (In-App Purchases)」**，依次点击 **`+`** 创建以下 **6 个消耗型项目 (`Consumable`)**。

> **注意**：**产品 ID (Product ID)** 必须与下方代码块一字不差（区分大小写），客户端 `StoreKitIAPManager.swift` 通过这些 ID 拉取商品并唤起支付弹窗。

### 5.1 六档晶钻内购总表（直接复制）

#### 第 1 档：60 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`60 Abyssal Diamonds (Starter Pack)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_60
  ```
- **销售范围 (Availability)**：勾选「在所有国家或地区提供」
- **价格时间表 (Price Schedule)**：选择 **`$0.99 USD`**（对应中国区 **`¥6.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`60 深海晶钻（微光晶簇）`
    - 描述 (Description)：`立即获得 60 枚深海晶钻，首次购买享双倍特惠（共 120 晶钻），可用于基因转化与进化补给。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`60 Abyssal Diamonds`
    - Description：`Get 60 Abyssal Diamonds (120 Diamonds on first purchase 2X bonus) for gene synthesis and shark evolution.`

---

#### 第 2 档：300 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`300 Abyssal Diamonds (Reef Vein)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_300
  ```
- **价格时间表 (Price Schedule)**：选择 **`$4.99 USD`**（对应中国区 **`¥30.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`300 深海晶钻（珊瑚晶脉）`
    - 描述 (Description)：`获得 300 枚深海晶钻（首充双倍共 600 晶钻，常驻额外赠送 30 晶钻），助力解锁高阶基因礼包。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`300 Abyssal Diamonds`
    - Description：`Get 300 Abyssal Diamonds (600 on first purchase 2X bonus, or +30 bonus on repeat purchases).`

---

#### 第 3 档：680 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`680 Abyssal Diamonds (Twilight Core)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_680
  ```
- **价格时间表 (Price Schedule)**：选择 **`$9.99 USD`**（对应中国区 **`¥68.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`680 深海晶钻（暮光晶核）`
    - 描述 (Description)：`获得 680 枚深海晶钻（首充双倍共 1360 晶钻，常驻额外赠送 90 晶钻），快速强化深海鲨鱼躯体。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`680 Abyssal Diamonds`
    - Description：`Get 680 Abyssal Diamonds (1,360 on first purchase 2X bonus, or +90 bonus on repeat purchases).`

---

#### 第 4 档：1280 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`1280 Abyssal Diamonds (Trench Geode)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_1280
  ```
- **价格时间表 (Price Schedule)**：选择 **`$19.99 USD`**（对应中国区 **`¥128.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`1280 深海晶钻（海沟晶洞）`
    - 描述 (Description)：`获得 1280 枚深海晶钻（首充双倍共 2560 晶钻，常驻额外赠送 220 晶钻），加速突破远古霸主世代。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`1,280 Abyssal Diamonds`
    - Description：`Get 1,280 Abyssal Diamonds (2,560 on first purchase 2X bonus, or +220 bonus on repeat purchases).`

---

#### 第 5 档：3280 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`3280 Abyssal Diamonds (Hadal Vault)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_3280
  ```
- **价格时间表 (Price Schedule)**：选择 **`$49.99 USD`**（对应中国区 **`¥328.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`3280 深海晶钻（超深渊宝库）`
    - 描述 (Description)：`获得 3280 枚深海晶钻（首充双倍共 6560 晶钻，常驻额外赠送 680 晶钻），海量基因与进化资源一步到位。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`3,280 Abyssal Diamonds`
    - Description：`Get 3,280 Abyssal Diamonds (6,560 on first purchase 2X bonus, or +680 bonus on repeat purchases).`

---

#### 第 6 档：6480 深海晶钻

- **类型 (Type)**：**`消耗型项目 (Consumable)`**
- **参考名称 (Reference Name)**：`6480 Abyssal Diamonds (Leviathan Motherlode)`
- **产品 ID (Product ID)**：
  ```text
  com.deepsea.evolution.diamond_pack_6480
  ```
- **价格时间表 (Price Schedule)**：选择 **`$99.99 USD`**（对应中国区 **`¥648.00 CNY`**）
- **本地化版本 (App Store Localization)**：
  - **简体中文 (`zh-Hans`)**：
    - 显示名称 (Display Name)：`6480 深海晶钻（利维坦母矿）`
    - 描述 (Description)：`获得 6480 枚深海晶钻（首充双倍共 12960 晶钻，常驻额外赠送 1600 晶钻），尊享终极深渊霸主进化储备。`
  - **English (U.S.) (`en-US`)**：
    - Display Name：`6,480 Abyssal Diamonds`
    - Description：`Get 6,480 Abyssal Diamonds (12,960 on first purchase 2X bonus, or +1,600 bonus on repeat purchases).`

---

### 5.2 每个内购项底部的「审核信息 (Review Information)」

- **屏幕快照 (Screenshot)**：在模拟器打开游戏内的「晶钻与基因补给商城」切到「晶钻储值」页签截一张图（要求至少 `640 × 920` 或直接使用真机横屏截图），6 个内购项都可以上传同一张商城截图。
- **审核备注 (Review Notes)**（6 个内购项均可直接复制同一段）：
  ```text
  To test this Consumable Diamond Pack: tap the top-left Diamond "+" button on the main HUD or open the "进化图谱 (Evolution Atlas)" -> tap the Diamond counter to open the "晶钻与基因补给商城 (Diamond & Gene Supply Depot)" -> switch to the "晶钻储值 (Diamond Recharge)" tab and tap the corresponding diamond pack card.
  ```

---

## 第六步：Game Center — 6 项排行榜 + 14 项成就完整复制表

进入左侧菜单 **「增长与营销 (Growth & Marketing)」 -> 「Game Center」**。

### 6.1 六项无限扩容排行榜 (Leaderboards — 全部选 `Classic Leaderboard`)

所有 6 个排行榜的公共选项统一按如下勾选：
- **排行榜类型 (Type)**：**`经典排行榜 (Classic Leaderboard)`**
- **分数格式类型 (Score Format Type)**：**`整数 (Integer)`**
- **分数提交类型 (Score Submission Type)**：**`最佳分数 (Best Score)`**
- **排序顺序 (Sort Order)**：**`从高到低 (High to Low)`**
- **分数范围 (Score Range)**：**最小值填 `0`，最大值留空（不填上限，兼容未来版本无限扩容）**

| # | 参考名称 (Reference Name) | 排行榜 ID (Leaderboard ID — 直接复制) | 简体中文名称 | 中文单/复数后缀 | English (U.S.) Name | English Singular / Plural Suffix |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `High Score` | `com.deepsea.evolution.leaderboard.high_score` | `单局最高狩猎积分` | `分` / `分` | `Highest Hunting Score` | ` pt` / ` pts` |
| **2** | `Max Ocean Depth` | `com.deepsea.evolution.leaderboard.max_depth_m` | `极限深潜纪录 (米)` | `米` / `米` | `Deepest Ocean Dive` | ` m` / ` m` |
| **3** | `Total Prey Devoured` | `com.deepsea.evolution.leaderboard.total_prey_eaten` | `生涯累计吞噬猎物` | `条` / `条` | `Total Prey Devoured` | ` prey` / ` prey` |
| **4** | `Total Mastery Crowns` | `com.deepsea.evolution.leaderboard.mastery_crowns` | `深海专精王冠总榜` | `顶王冠` / `顶王冠` | `Shark Mastery Crowns` | ` Crown` / ` Crowns` |
| **5** | `Shark Atlas Level Score` | `com.deepsea.evolution.leaderboard.shark_atlas_level` | `鲨鱼进化图鉴总等级` | `级` / `级` | `Shark Atlas Total Level` | ` Lv` / ` Lv` |
| **6** | `Prey Atlas Mastery Stars` | `com.deepsea.evolution.leaderboard.prey_atlas_mastery` | `猎物生态图鉴总星数` | `星` / `星` | `Prey Atlas Mastery Stars` | ` Star` / ` Stars` |

> **排行榜图标**：准备一张 `512 × 512` 或 `1024 × 1024` 无透明通道的 PNG/JPG（可直接使用 `AppIcon.png` 缩放为 `512 × 512`）。

---

### 6.2 十四项 Game Center 成就 (Achievements — 总分刚好 1000 点)

所有 14 项成就的公共选项统一按如下勾选：
- **隐藏 (Hidden)**：**`否 (No)`**
- **可多次达成 (Achievable More Than Once)**：**`否 (No)`**
- **点数 (Point Value)**：按下方表格填写（单成就均 `<= 100`，14 项总和 = **980 点**，完全符合 Apple 总点数 `<= 1000` 规范）。

| # | 参考名称 | 成就 ID (Achievement ID — 直接复制) | 点数 | 简体中文：标题 / 达成前描述 / 达成后描述 | English (U.S.): Title / Pre-earned / Earned Description |
| :-: | :--- | :--- | :-: | :--- | :--- |
| **1** | `Genealogist of the Deep` | `com.deepsea.evolution.ach.ach_unlock_sharks` | `80` | **标题**：`基因谱系学家`<br>**达成前**：`累计解锁 48 阶进化图谱中的全部鲨鱼形态`<br>**达成后**：`已解锁 48 阶进化图谱中的全部鲨鱼形态！` | **Title**: `Genealogist of the Deep`<br>**Pre-earned**: `Unlock shark forms across the 48-tier evolution atlas`<br>**Earned**: `Unlocked all shark forms in the evolution atlas!` |
| **2** | `Apex Body Forging` | `com.deepsea.evolution.ach.ach_upgrade_levels` | `70` | **标题**：`完美躯体锻造`<br>**达成前**：`提升全图谱已解锁鲨鱼的累计躯体强化总等级`<br>**达成后**：`已达成暗金 V 阶全图谱躯体强化总等级！` | **Title**: `Apex Body Forging`<br>**Pre-earned**: `Upgrade shark body levels across the evolution atlas`<br>**Earned**: `Reached Abyssal V total shark body upgrade levels!` |
| **3** | `Crown Sovereign` | `com.deepsea.evolution.ach.ach_crown_collector` | `80` | **标题**：`深海王冠加冕`<br>**达成前**：`在正式海域累计赢取单鲨专精王冠`<br>**达成后**：`已加冕深海百冠之王！` | **Title**: `Crown Sovereign`<br>**Pre-earned**: `Earn Shark Mastery Crowns across the evolution atlas`<br>**Earned**: `Crowned as the Sovereign of Shark Mastery!` |
| **4** | `Maw of the Abyss` | `com.deepsea.evolution.ach.ach_total_devour` | `60` | **标题**：`无底深渊之口`<br>**达成前**：`在正式狩猎中累计吞噬海洋生物`<br>**达成后**：`生涯累计吞噬已达深渊主宰级！` | **Title**: `Maw of the Abyss`<br>**Pre-earned**: `Devour marine creatures across your hunting career`<br>**Earned**: `Devoured thousands of marine creatures in the deep!` |
| **5** | `Prime Bounty Hunter` | `com.deepsea.evolution.ach.ach_total_bounties` | `60` | **标题**：`头号赏金猎手`<br>**达成前**：`生涯累计完成每日悬赏狩猎任务`<br>**达成后**：`已成为深海头号传奇赏金猎手！` | **Title**: `Prime Bounty Hunter`<br>**Pre-earned**: `Complete Daily Bounty hunting missions across your career`<br>**Earned**: `Mastered the Daily Bounty hunting board!` |
| **6** | `Golden Alchemist` | `com.deepsea.evolution.ach.ach_golden_hunter` | `60` | **标题**：`黄金炼金术士`<br>**达成前**：`生涯累计吞噬稀有的黄金变异生物`<br>**达成后**：`已捕获海量黄金变异生物！` | **Title**: `Golden Alchemist`<br>**Pre-earned**: `Devour rare Golden Mutant creatures across your career`<br>**Earned**: `Harvested a fortune of Golden Mutant prey!` |
| **7** | `Juggernaut Crusher` | `com.deepsea.evolution.ach.ach_armor_crusher` | `60` | **标题**：`重装破甲狂潮`<br>**达成前**：`使用冲刺破甲击杀大型装甲猎物`<br>**达成后**：`以雷霆冲刺粉碎了无数深海重甲猎物！` | **Title**: `Juggernaut Crusher`<br>**Pre-earned**: `Crush armored prey using boost dash attacks`<br>**Earned**: `Shattered hundreds of heavily armored marine prey!` |
| **8** | `Abyssal Behemoth Slayer` | `com.deepsea.evolution.ach.ach_behemoth_slayer` | `80` | **标题**：`深渊巨兽屠夫`<br>**达成前**：`在深海击败危险的深渊变异巨兽`<br>**达成后**：`已征服深渊最致命的变异巨兽群！` | **Title**: `Abyssal Behemoth Slayer`<br>**Pre-earned**: `Slay dangerous Abyss Behemoth mutants in deep waters`<br>**Earned**: `Conquered the deadliest Abyss Behemoth mutants!` |
| **9** | `Lord of Gold Frenzy` | `com.deepsea.evolution.ach.ach_frenzy_unleashed` | `60` | **标题**：`黄金狂热主宰`<br>**达成前**：`在正式狩猎中累计触发黄金狂暴状态`<br>**达成后**：`已完全掌控黄金狂暴的毁灭洪流！` | **Title**: `Lord of Gold Frenzy`<br>**Pre-earned**: `Unleash Gold Frenzy overdrive in formal hunting runs`<br>**Earned**: `Mastered the unstoppable Golden Overdrive!` |
| **10** | `Hadal Trench Conqueror` | `com.deepsea.evolution.ach.ach_max_depth` | `80` | **标题**：`万米海沟征服者`<br>**达成前**：`向更深的海域进发，挑战万米超深渊海沟`<br>**达成后**：`已成功潜入 10,000 米超深渊带海床！` | **Title**: `Hadal Trench Conqueror`<br>**Pre-earned**: `Dive deeper into the ocean towards the 10,000m Hadal Trench`<br>**Earned**: `Conquered the 10,000m Hadal Trench abyss!` |
| **11** | `Relentless Combo Storm` | `com.deepsea.evolution.ach.ach_max_combo` | `60` | **标题**：`极速连杀风暴`<br>**达成前**：`在单局正式狩猎中不断刷新最高连击吞噬纪录`<br>**达成后**：`已在深海掀起势不可挡的极限连击风暴！` | **Title**: `Relentless Combo Storm`<br>**Pre-earned**: `Reach higher devour combo streaks in a single formal run`<br>**Earned**: `Unleashed an unstoppable 55x devour combo storm!` |
| **12** | `Seabed Breaker Leviathan` | `com.deepsea.evolution.ach.ach_terrace_breaker` | `60` | **标题**：`海床粉碎利维坦`<br>**达成前**：`驾驶巨型鲨鱼撞碎浅海阶梯岩层`<br>**达成后**：`已用庞大身躯撞碎了数百处海床岩层！` | **Title**: `Seabed Breaker Leviathan`<br>**Pre-earned**: `Shatter shallow seabed terrace shelves with giant sharks`<br>**Earned**: `Crushed hundreds of seabed terrace shelves!` |
| **13** | `Marine Encyclopedia Pioneer` | `com.deepsea.evolution.ach.ach_prey_species_discovered` | `70` | **标题**：`海洋博物学家`<br>**达成前**：`在猎物生态图鉴中点亮 234 种海洋生物档案 (单物种捕食 >= 10)`<br>**达成后**：`已点亮全部 234 种海洋生物的彩色生态档案！` | **Title**: `Marine Encyclopedia Pioneer`<br>**Pre-earned**: `Discover 234 marine species in the Prey Ecology Atlas (10+ devoured each)`<br>**Earned**: `Unlocked full color archives for 234 marine species!` |
| **14** | `Royal Gold Atlas Master` | `com.deepsea.evolution.ach.ach_prey_gold_mastery` | `100` | **标题**：`黄金生态全制霸`<br>**达成前**：`将 234 种海洋生物的生态图鉴全部提升至三阶黄金图鉴 (单物种捕食 >= 199)`<br>**达成后**：`已达成 234 种海洋生物的黄金图鉴全制霸！` | **Title**: `Royal Gold Atlas Master`<br>**Pre-earned**: `Master 234 marine species at Stage 3 Gold Frame in the Prey Atlas (199+ devoured each)`<br>**Earned**: `Achieved Royal Gold Frame mastery across 234 marine species!` |

---

## 第七步：1.0.0 版本信息页面 (Prepare for Submission) — 文案/关键词/审核备注

### 7.1 简体中文 (`zh-Hans`) 版本文案（直接复制）

#### 宣传文本 (Promotional Text，限 170 字符)
```text
从珊瑚礁幼鲨一路进化至万米海沟的赛博机械巨齿鲨！探索 5 大真实水深生态带、猎捕 234 种海洋生物，体验 6 大世代 48 阶纯正鲨鱼进化图谱！
```

#### 关键词 (Keywords，限 100 字符，英文逗号分隔无空格)
```text
鲨鱼,饥饿鲨,大鱼吃小鱼,吞噬进化,深海生存,巨齿鲨,海洋冒险,单机街机,海底世界,模拟猎杀,机械鲨,鱼群
```

#### 描述 (Description)
```text
潜入波澜壮阔的五层深海生态圈，开启一场从珊瑚浅滩直达 11,000 米超深渊海沟的基因进化之旅！在《深海进化：饥饿狂鲨》中，你将化身为处于海洋食物链攀升期的掠食者，通过不断捕食、破甲冲刺与基因蜕变，逐步解锁 6 大世代、48 阶形态各异的终极深海霸主！

【48 阶基因进化图谱 · 六大世代蜕变】
• 从灵动的「小丑幼鲨」、「大白鲨」到远古霸主「巨齿鲨」、「邓氏鱼」，再到融合深渊生物荧光与未来装甲的「赛博利维坦」与「黑洞奇点巨鲨」。
• 每一头鲨鱼均拥有独立的真实体长（0.25 米至 22 米以上）、脊柱摆尾物理反馈、专属捕食特质与三阶王冠专精挑战。

【234 种真实与深渊海洋生物 · 猎物生态图鉴】
• 横跨阳光浅海（0~200m）、暮光带（200~1000m）、午夜深海（1000~4000m）、深渊带（4000~6000m）与万米超深渊海沟（6000~11,000m）。
• 动态鱼群生态（Boids 群游）：成群结队的沙丁鱼饵球、主动反击的深海掠食者、携带丰厚奖励的黄金变异生物与压迫感十足的深渊变异巨兽。
• 收集控福音：234 种海洋生物独立计数，达成「点亮档案 -> 白银图鉴 -> 黄金图鉴」三阶段里程碑即可永久领取海量深海基因奖励！

【爽快多指操控 · 黄金狂暴与冲刺破甲】
• 原生 60FPS 丝滑物理手感，左手声呐摇杆精准转向、右手一键冲刺破甲与技能释放，多指触控零延迟。
• 累积吞噬连击唤醒「黄金狂暴 (Gold Frenzy)」，在沸腾的深海电音律动中将视线所及的一切猎物化为金币与基因结晶！
• 小心深海天敌（Apex Nemesis）的声呐锁定追猎——利用地形与成长反杀天敌，夺取巨额悬赏！

【丰富生涯荣誉 · Game Center 全球排行】
• 每日悬赏狩猎、12 项五阶生涯荣誉勋章与 Apple Game Center 6 大全球排行榜全面接入，与全球深海猎手一较高下！
```

---

### 7.2 English (U.S.) (`en-US`) 版本文案（直接复制）

#### Promotional Text (Max 170 chars)
```text
Evolve from a tiny reef fry into a 22-meter Cyber Megalodon! Dive 11,000m across 5 ocean zones, hunt 234 marine species, and master all 48 shark evolutions!
```

#### Keywords (Max 100 chars, comma-separated, no spaces after commas)
```text
shark,evolution,ocean,survival,eat,fish,megalodon,deep,sea,arcade,action,predator,abyss,monster,hunt
```

#### Description
```text
Plunge into a living five-layer ocean ecosystem and embark on an apex predator journey from sunlit coral atolls down to the crushing 11,000-meter Hadal Trench! In Deepsea: Evolution, you command an ever-evolving shark across 6 generations and 48 distinct evolutionary forms.

[48-TIER SHARK EVOLUTION ATLAS • 6 GENERATIONS]
• Evolve from nimble reef hunters and Great Whites into prehistoric titans like the Megalodon and Dunkleosteus, all the way to bioluminescent Abyssal Leviathans and Cyber-Mecha Apex predators.
• Authentic physical body-length scaling (from 0.25m fry to 22m+ behemoths), procedural spine-swimming physics, unique passive hunting traits, and 3-tier Mastery Crowns for every shark.

[234 MARINE SPECIES & ECOLOGICAL ATLAS]
• Explore 5 bathymetric zones: Sunlight Zone (0–200m), Twilight Zone (200–1,000m), Midnight Zone (1,000–4,000m), Abyssal Zone (4,000–6,000m), and the Hadal Trench (6,000–11,000m).
• Dynamic flocking bait-balls, aggressive deep-sea predators, rare Golden Mutants, and colossal Abyss Behemoths.
• Complete your 3-stage Prey Ecology Atlas (Discovery -> Silver Frame -> Royal Gold Frame) across 234 species to claim permanent Gene rewards!

[RESPONSIVE 60FPS MULTI-TOUCH ACTION & GOLD FRENZY]
• Precision sonar joystick steering paired with instant multi-touch dash boost to crush armored prey and shatter shallow seabed rock terraces.
• Chain devour combos to ignite Gold Frenzy overdrive, turning every creature in sight into a shower of coins and DNA crystals!
• Survive terrifying Apex Nemesis lock-on pursuits—outmaneuver or outgrow your hunter to turn the tables!

[DAILY MISSIONS, 5-TIER HONORS & GAME CENTER]
• Take on Daily Bounties, unlock 12 five-tier Career Honors, and compete on 6 global Apple Game Center leaderboards!
```

---

### 7.3 网址、版权与构建版本模块

| 字段名称 | 填写内容 |
| :--- | :--- |
| **技术支持网址 (Support URL)** | 填入你的支持页面链接（如 `https://你的域名/support` 或 GitHub Issues 页面 URL） |
| **营销网址 (Marketing URL)** | 可选填（留空或填官网首页） |
| **版本 (Version)** | `1.0.0` |
| **版权 (Copyright)** | `© 2026 Deepsea Evolution. All Rights Reserved.` |
| **Game Center 开关** | 在版本页面下方找到 **Game Center** 区块，打开开关，点击 **`+`** 勾选全部 **6 个排行榜** 和 **14 项成就** |
| **App 内购买项目和订阅** | 在版本页面下方找到 **App 内购买项目 (In-App Purchases)** 区块，点击 **`+`** 勾选全部 **6 个晶钻内购项目**（首次提审必须把内购挂到该版本下一起提交审核！） |

---

### 7.4 App 审核信息 (App Review Information)

- **登录信息 (Sign-In Information)**：**取消勾选「需要登录 (Sign-in required)」**（本游戏无需注册账号即可直接游玩全部内容）。
- **联系信息 (Contact Information)**：填写你的真实姓氏 (Last Name)、名字 (First Name)、带 `+86` 的手机号与常用邮箱。
- **备注 (Notes — 直接复制下方中英双语说明粘贴到审核备注框)**：
  ```text
  Thank you for reviewing Deepsea: Evolution!
  1. No account login is required; tap anywhere on the title splash or use the left sonar joystick to dive and hunt immediately.
  2. In-App Purchases (6 Consumable Diamond Packs): Tap the top-left Diamond "+" counter on the HUD (or open the "Evolution Atlas" button -> tap the Diamond counter) to open the "Diamond & Gene Supply Depot", then switch to the "Diamond Recharge" tab to test all 6 consumable diamond tiers and the "Restore Purchases" button.
  3. Apple Game Center: Tap the "Missions & Honors" button on the bottom-right HUD, then tap the "Game Center" button in the top command bar to open the native Game Center Leaderboards and Achievements dashboard.
  4. Orientation: The game runs exclusively in Landscape (Landscape Left / Landscape Right) on both iPhone and iPad.
  ```
- **版本发布 (Version Release)**：推荐选择 **「自动发布此版本 (Automatically release this version)」** 或 **「手动发布此版本 (Manually release this version)」**。

---

## 第八步：构建版本上传后弹窗（出口合规与 IDFA 选项）

当你在 Xcode 执行 `Product -> Archive -> Distribute App -> App Store Connect` 上传构建版本并在版本页面点击「选择构建版本」时，App Store Connect 会弹出两个合规问题，请按以下选项勾选：

### 8.1 出口合规证明 (Export Compliance Information)

| 弹窗问题 | 应选选项 |
| :--- | :--- |
| **您的 App 是否使用加密？ / 是否包含除标准加密以外的加密算法？** | 选择 **`仅使用获豁免的标准加密算法 (Uses standard/exempt encryption algorithms only)`** 或在询问是否使用专有加密时选 **`否 (No)`**（无需上传美国 BIS 或法国 ANSSI 文件） |

### 8.2 广告标识符 (Advertising Identifier / IDFA)

（若系统询问 IDFA 用途）：
- **此 App 是否使用广告标识符 (IDFA)？** -> 选择 **`是 (Yes)`**
- **勾选用途**：
  - [x] **`在此 App 中投放广告 (Serve advertisements within the app)`**
- **确认遵守隐私规范**：
  - [x] 勾选确认遵守 Apple 的广告跟踪透明度 (`AppTrackingTransparency`) 规范。
