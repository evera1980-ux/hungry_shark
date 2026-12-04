# 02. 渲染、UI/UX 与移动端多指交互规范

> **最后更新**：2026-12-04 ｜ **关联模块**：`src/game/canvasRenderer.ts`, `spriteSheetManager.ts`, `parallaxBackground.ts`, `audio.ts`, `src/components/*.tsx`, `src/components/game/*.tsx`, `src/App.tsx`

## 1. 鲨鱼本体形态渲染 (`spriteSheetManager.ts` & `canvasRenderer.ts`)

- **资产与按需加载**：48 阶预裁切 `@3x.webp` 独立单图（`public/assets/sharks_3x/shark_form_00@3x.webp ~ shark_form_47@3x.webp`；启动仅加载出战与下一阶共 2 张，图鉴通过 `selectSharkWindowIndices(activeIndex, 5)` 滑窗预加载；解码后零 `getImageData` 经 `drawPretrimmedImageToCanvas` 直绘）。`drawSharkWithOrgans` 仅保留向量占位兜底，**严禁绘制任何外挂器官、炮台或外围圆环**。
- **连续仿射脊柱丝带 (`drawUndulatingSpriteFrame`)**：
  - 沿水平轴（`u=0` 吻部到 `u=1` 尾鳍）自适应切分（主角 18 段 / 大型 12 / 中大 10 / 常规 8 / 小型 6），通过逆矩阵复位替代内层 `save/restore`；染色态（`GOLD`/`ABYSS`/`FLASH`/`LOCKED`/`AGGRO`）走 `WeakMap` 预烘焙缓存 `getPrebakedTintedFrame`。
  - 主角采用 `SHARK_APEX` 前躯刚性包络、转向 C 形脊柱弯曲 `turnBend`、水平急转甩尾（跨半球掉头）与 2.5D 透视翻转 `facingScaleX`。

## 2. 猎物渲染与“视觉体型 === 吞噬判定”铁律

- **单一真源**：`drawPreyEntity()` 与物理碰撞（`stepSimulation.ts`）必须共调 `getPreyRelativeVisualScale(prey, shark.stats, prey.mutationVariant, frenzyActive)` 并透传 `shark.stats.realBodyLengthM`；`frenzyActive === true` 时保持常态视觉体型不变，允许正面生吞巨兽。
- **五大步态 (`getPreySwimGait` in `preyDatabase140.ts`)**：`CARANGIFORM`、`SHARK_APEX`、`ANGUILLIFORM`、`PUFFER_BUOYANT`、`RIGID_PROPULSION`（海龟与 `cyber_mine`）。
- **水深带懒加载与情绪姿态**：235 项 `@3x.webp`（含 `PREY-301~400` AI 造型）已离线 `+2px` 预裁切（<=420px），按当前水深桶 `preloadPreyForDepth` 懒加载；`drawPreyEntity` / iOS `PreySimulation` 通过 `computeSmoothedPreyVisualOrientation` 平滑俯仰（`[-0.36, +0.36] rad`）与水平翻转迟滞防抖、配合扑咬微拉长及 `telegraphTimer > 0` 红色威胁闪耀（`AGGRO` / SpriteKit 着色）。

## 3. UI 图集、HUD 布局与全弹窗规范

### 3.1 现役 UI WebP 资产 (`public/assets/aistudio/`, 零 Emoji)
- `icons_f5128c12.webp`（6×4 = 24 枚技能/HUD/血统图标，256px 离屏缓存；`UI_JOYSTICK_BASE/KNOB` 为 384px `@3x` SDF）。
- `buttons_16e3a0cf.webp`（`UI_PLATE_AVATAR_BAR` + 绿/蓝/金横幅按钮）、`setting_83a7a273.webp`（9 合 1 暂停/结算框架与 5-Slice `SETTING_SHARK_CARD`）。
- `title3_cae0290c.webp`（首页 3.566:1 宽幅标题）、`devour_fx.webp`（吞噬粒子）。
- 深海科幻控制台套系：`missions_ui_modal_frame.webp`、`missions_ui_detail_popup_frame.webp`、`missions_ui_bounty_card_plate.webp`、`missions_ui_claim_button_plate.webp`、`missions_ui_supply_chest.webp`、`emblem_*.webp`（12 枚）、`evolution_ui_*.webp`、`crown_*.webp`（3 枚）、`nav_chevron_left.webp`。
- 字体与样式：Google Fonts `Oxanium` + `Chakra Petch` + `ZCOOL QingKe HuangYou`（关闭伪粗体，全局隐藏原生滚动条，禁止名称省略号截断；长标题统一用 `AutoMarqueeSpan` / iOS `AutoMarqueeBannerText` 平滑往返走马灯）。

### 3.2 四态界面结构
1. **标题页 (`TitleScreenOverlay.tsx`)**：左上角头像数据卡 + 置顶宽幅 Logo + 底部 4 按钮（开始潜入 / 进化图谱 / 任务成就含红点 / 免费试玩动态 `next_unowned_shark`）。
2. **局内 HUD (`InGameHudOverlay.tsx`)**：
   - 左上：`UI_PLATE_AVATAR_BAR`（中空圆环实时预览 + XP 环 + `T{N}` + `Lv.X` + `图谱 X/48` + 斜切 HP/`ghostHp`/BOOST），点击直达图谱。
   - 顶中：对齐上沿的单行 `hud-telemetry-pill`（得分、基因、金币、水深、`0/6` 狂暴充能）；第 2 行动态浮现连击/狂暴、3 步 `tutorialStep` 实操引导、`hud-retention-toast` 与 `pointer-events-none` 的 `hud-deep-dive-cue`（浅海无鱼 `>=1.5s` 触发）。
   - 右上：`hud-missions-btn`（带红点）、`hud-bgm-toggle-btn`、`hud-pause-btn`（调试面板按钮默认 `hidden`）。
   - 左下：`.landscape-thumb-joy.hud-joystick-ergonomic` 声呐摇杆。
   - 右下：以 `UI_BTN_BOOST` 为锚点的 90° 极坐标技能弧（`UI_BTN_GOLD_FRENZY` 含充能环与金币/看广告/免费就绪状态角标、`UI_BTN_GENE_SURGE`、`UI_BTN_BODY_UPGRADE` + 常驻 `inrun-fixed-evolution-btn` + 缺资源时自动亮起的 `inrun-supply-drop-btn`）。
3. **暂停 (`PauseModalOverlay.tsx`) / 结算 (`GameOverModalOverlay.tsx`)**：暂停含继续、语言/静音、任务、重温引导、重开、主菜单；死亡直进单屏《猎杀结算报告》（含 480ms 防误触保护、可选复活与可选双倍结算、无死亡强制插屏）。
4. **进化图谱 (`SharkEvolutionAtlasModal.tsx`) & 任务成就 (`MissionsAndAchievementsModal.tsx`)**：
   - 进化图谱：16:9 外框 + 全息水族馆舞台 + 连续浮点惯性弧形转盘（支持拖拽、点击、方向键、滚轮）+ 右侧 4 维属性/王冠/固定 `58% : 42%` 底部按钮；移除 `G1~G6` Tab 与 `#01~#48` 序号，前置未解锁直接显示具体前置鲨鱼全名并可点击跳转。
   - 任务成就：16:9 宽屏，每日悬赏（左宝箱与右 3 卡底部严格水平对齐）+ 生涯成就（4 分类 5 星 3 列网格 + 二级详情简报弹窗）。

## 4. 移动端多指触控、视口与视差引擎

- **多指触控 (`InGameHudOverlay.tsx`)**：摇杆 `pointermove` 仅改 `simRef.current.input` 与 `joystickKnobRef.current.style.transform`（**零 React `setState`**）；全部局内按钮统一使用 `bindMultiTouchButton`（`onPointerDown` + `onTouchStart` + `onClick` 320ms 防重）并隔离 `joyPointerId` / `canvasPointerId` / `boostPointerId`。
- **视口锁比**：`index.html` `viewport-fit=cover` + `100dvh`；`syncCanvasBufferToDisplayBox()` 仅在挂载/resize/orientation/visualViewport 事件读取 `getBoundingClientRect()` 并缓存 `{ dpr, viewW, viewH, scaleX, scaleY }`（零帧内重排）。
- **视差海洋 (`parallaxBackground.ts` & `world/seabedRenderer.ts`)**：活跃纹理 `OCEAN_LAYER_ASSET_PATHS` 为 4 张 WebP（`bg_shallow_0_water_0e65cb68.webp`、`bg_twilight_0_17bcb84c.webp`、`bg_abyss_0_1bbf506a.webp`、`bg_ambient_sprites_0c6882ce.webp`），经 `14%` 余弦无缝混合、$C^2$ 五次跨深度带错峰过渡 `computeParallaxBiomeTransitionState` 及光学分级缩放 `getParallaxLayerGrowthScalesFromZoom` 与程序化 1.0x 实体海床叠合。

## 5. 自适应音频与天敌预警演出

- **自适应 BGM (`audio.ts` / `OceanAudioEngine.swift`)**：Web Audio 4 主题 4 轨音序器（`resolveActiveBgmTheme`: `TITLE_OVERTURE` / `SHALLOW_CRUISE` / `ABYSS_SONAR` / `GOLDEN_FRENZY` + 立体声延迟混响），在广告、暂停、模态框、结算、静音期间平滑淡出静音，所有音频节点绑定 `onended = disconnect()`。
- **Nemesis 天敌反馈 (`renderOceanWorld.ts` / `canvasRenderer.ts` / `stepSimulation.ts`)**：`WARNING_LOCK`/`PURSUING` 期间叠加四周脉冲暗角与顶部双语警戒横幅（`ΔT >= 6` 深红秒杀态，可反杀切换琥珀金）、水下双层警示环、离屏雷达最高优先级 `DANGER` 标、`playNemesisRoar()` + 擦肩 `0.45s` `0.38x` 慢镜头 `playNemesisHeartbeat()`。
