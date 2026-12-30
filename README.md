# 力学教学平台 MechLab

中学物理交互仿真实验平台（React + Vite + TypeScript）：固定步长（1/120 s）物理内核、内置 23 个教材实验与课堂演示实验，支持数据记录、自动判分与实验报告导出，可作为离线的 PWA 安装使用。

## 快速开始

```bash
cd physics-lab
npm install
npm run dev         # http://localhost:5173（开发）
npm run build       # tsc 严格类型检查 + 产物 dist/
npm run preview     # 预览生产构建（PWA）
npm run test:kernel # 内核黄金数字用例
```

## 目录

- `physics-lab/` — 可安装的离线 Web 应用（PWA）
  - `src/core/physics.ts` — 固定步长循环与各实验积分、受力分析
  - `src/scenarios.ts` — 实验库（23 个）
  - `src/App.tsx`、`src/renderer.ts`、`src/chart.ts` — 界面 / Canvas2D 渲染 / 实时图表
  - `tests/kernel.test.mjs` — 内核测试
  - `README.md` — 产品特性与完整实验清单
- `搭建方案.md` — 产品与教学设计方案
- `协作指南（从这里开始）.md` — 多 Agent 协作约定
- `开发进度_2026-10-02.md` — 开发进度记录
- `cdp_drag_smoke.mjs`、`cdp_teach_smoke.mjs` — CDP 冒烟脚本
- `sync_github.py` — 同步脚本

## 实验范围

力学基础（自由落体、斜面受力、平抛、圆周运动、机械能守恒、动量守恒、弹簧振子、单摆、横波、传送带、板块等）与课标实验（纸带逐差法、探究 a 与 F/m、电梯超失重、机车启动、万有引力与卫星轨道、验证动量守恒等）、拓展专题（交变电场偏转、复合场、等效重力场、质能方程、斜面平抛衔接等）。

完整实验清单与细节见 [`physics-lab/README.md`](physics-lab/README.md)。
