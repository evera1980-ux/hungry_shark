# CLAUDE.md — AI 协同开发入口

改动前先读 [`AGENTS.md`](./AGENTS.md) 与 [`docs/00-AI_CONSTRAINTS.md`](./docs/00-AI_CONSTRAINTS.md)。所有核心数值唯一真源位于 [`shared/configs/`](./shared/configs/)（7 域 JSON），禁止在业务代码硬编码；改动代码后须同步对应 `docs/` 文档。

## 文档速查

- [`docs/01-ARCHITECTURE.md`](./docs/01-ARCHITECTURE.md) — 技术栈、文件树、60FPS 主循环与存档 Schema
- [`docs/02-DESIGN_SPEC.md`](./docs/02-DESIGN_SPEC.md) — 渲染管线、UI/HUD、多指触控与自适应音频
- [`docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md`](./docs/03-GAME_BALANCE_AND_NUMERICAL_DESIGN.md) — 配置表映射、核心公式、`Lv/T`、体长比与生态/AI 规则
- [`docs/04-COLLABORATION_AND_DEPLOYMENT.md`](./docs/04-COLLABORATION_AND_DEPLOYMENT.md) — 常用命令、测试守门、Vercel 与 iOS 同步
- [`docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md`](./docs/05-CROSS_PLATFORM_MOBILE_PORTING_GUIDE.md) — Web ↔ iOS 跨端移植规范与必检表
- [`docs/06-PREY_DATABASE_140.md`](./docs/06-PREY_DATABASE_140.md) — 235 项猎物配置源与 `@3x.webp` 状态
- [`docs/07-REVIEW_AND_ACTION_PLAN.md`](./docs/07-REVIEW_AND_ACTION_PLAN.md) / [`docs/08-IOS_SWIFT_REVIEW_AND_ACTION_PLAN.md`](./docs/08-IOS_SWIFT_REVIEW_AND_ACTION_PLAN.md) — Web & iOS Review 状态与待办
- [`docs/09-P2_1_RETENTION_MONETIZATION_PLAN.md`](./docs/09-P2_1_RETENTION_MONETIZATION_PLAN.md) — P2-1 留存/商业化待开发计划
- [`docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md`](./docs/ECONOMY_BALANCE_IMPLEMENTATION_REPORT.md) — 配置表驱动经济与 `[ECON-AUDIT]` 摘要

## 常用验证命令

```bash
npm run sync:ios
npx tsx --test src/game/rules.test.ts
npm run lint
npm run build
```
