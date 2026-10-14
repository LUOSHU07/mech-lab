# 力学教学平台 — 多人多 Agent 协作规范

> 任何 Agent（Hermes / Codex / 其他用户的 WorkBuddy）接手本项目前**必读本文件**。
> 上级规范：`D:/hermeswork/AGENTS.md`（工作空间通用铁律，此处不重复，冲突时以更严格者为准）。

## 项目构成

```
力学教学平台/
├── physics-lab/          # 主代码：React 19 + Vite 6 + TS 严格模式 + Tailwind 4 + zustand
├── 搭建方案.md           # v1.0 架构方案（分层决策，改架构前必读）
└── 开发进度_2026-10-02.md # 进度与恢复清单（文末 2026-10-14 记录含 QA 黄金数字）
```

## 铁律（违反即返工）

1. **仿真内核不许换引擎**：解析模型保留（a/N/f 精确读数是教学核心），真实感只许通过材料库/恢复系数/渲染层叠加，禁止引入 Planck.js 重写
2. **固定步长 1/120s 不许动**（`FIXED_DT`），数值稳定性第一红线
3. **单位制锁死 SI、y 轴向上**；力 N、长度 m、质量 kg
4. **受力由分析层自算**（`forces()`），不用引擎黑箱值
5. **改 physics.ts 的 if/else 分支链后必须 grep 验证分支链完整**（历史教训：编辑曾误覆盖 verticalCircle/alternatingField 分支体）
6. **新增实验五件套**：`scenarios.ts` 场景 → `core/physics.ts`（initialState/step/forces/readout/pushSeries）→ `renderer.ts` draw → `App.tsx` GROUPS+ICONS → `../开发进度*.md` 补 QA 黄金数字
7. **原文件安全**：`.venv`、`node_modules`、`dist`、`qa_*.png` 不进 git（见 .gitignore）；不删除他人完成的实验与卡片

## 变更验收门禁（提交前全过）

```bash
cd physics-lab
node node_modules/typescript/bin/tsc -b        # 0 错误
node node_modules/vite/bin/vite.js build       # 构建通过
node ../qa_golden.mjs                          # 手算黄金数字回归（若存在）
```

**QA 黄金数字**（手算核对，改动内核后必须复测，详见进度文档 2026-10-14 节）：
- ramp：θ30/μ0.1/h1.5/H1.5 → a=4.05、v底=4.93、t飞=0.553、R≈2.73；μ=0.6 → 自锁不掉落
- bullet：v共=0.1×200/1.1≈18.18、动量 20=20、Δs=3.00/3m 判定滑出
- 反弹：vy'=e·|vy|，e=0.4 落速 10 → ΔE=42 J/kg

## Git 协作流程

- **主仓库（CNB）**：https://cnb.cool/mang07/mech-lab （私有；国内访问快，git push/pull 直推畅通）
- **镜像（GitHub）**：https://github.com/LUOSHU07/mech-lab （私有；本机 git 端点被 schannel 干扰，只能走 api.github.com 镜像，尽力而为）
- **统一用同步脚本**（自动完成 subtree 拆分 → CNB 直推 → GitHub 镜像）：

```bash
# 在 力学教学平台/ 目录下（CNB 用 ~/.cnb/token；GitHub 镜像需 gh CLI 已登录）
python sync_github.py status          # 对比本地与 CNB 主仓库差异
python sync_github.py push -m "说明"  # 推送变更（先过构建门禁！）
python sync_github.py pull --yes      # 拉取 CNB main 覆盖本地（先 status！）
```

- **构建+测试门禁（push 前必过）**：`npm run build`（tsc -b + vite build）+ `npm run test:kernel`（20 个内核黄金数字用例，零依赖；新增内核特性必须补用例）

- **提交信息格式**：`<区域>: <做了什么>`，如 `physics: rampLaunch 落地反弹与射程锁定`
- **分支约定**：当前单 main 分支（脚本不支持分支）；实验性大改动先在本地副本完成、过门禁再 push
- 协作者克隆：`git clone https://cnb.cool/mang07/mech-lab.git`（国内首选；需项目所有者在 CNB 上授予权限或开只读分享）

## 云端协作空间（多人多 Agent）

- 团队空间：**「力学教学平台 · 多人协作」** https://www.workbuddy.cn/space/s/j7LEFG2c2pC1S09B6qhZIi
- 规范/方案/进度/指南均以**团队空间版为准**（云端），本地文档是它的镜像；改动进度先写云端
- 入口文档：《协作指南（从这里开始）》——新协作者从这里开始

## 多人分工建议

| 角色 | 负责区域 | 禁区 |
|---|---|---|
| 内核 Agent | `core/physics.ts`、QA 数字 | 不碰 renderer/App UI |
| 渲染 Agent | `renderer.ts`、`chart.ts` | 不改 step/forces 数值逻辑 |
| UI/产品 Agent | `App.tsx`、材料库、卡片 | 不改仿真状态机 |
| 文档/QA Agent | 进度文档、README、黄金数字回归 | 不碰 src |

冲突高发区：`physics.ts` 的 dispatch 链——**改前先 git pull，改后 grep 分支链**。

## 当前状态与待办（2026-10-14）

- ✅ 14 实验全部上线（含材料库、反弹、题目识别、记忆要点）
- 待办：事件自动慢放、时间轴回放 scrubber、能量守恒徽标、vitest 内核单测、注册表模式重构（见进度文档「遗留」节）
- 视觉 QA 基准截图：`physics-lab/qa_realism_*.png`
