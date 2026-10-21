/** 教学配套：数据采样 / 自动判分 / CSV / 实验报告（纯逻辑，零 React） */
import { tapeAccel, type Engine } from "./core/physics";
import type { Scenario } from "./core/types";

export interface SampleRow {
  t: number;
  [key: string]: number | string;
}

const r = (v: number, d: number) => Number(v.toFixed(d));

/** 每个教材/演示实验的采样行（500ms 一次），null 表示该实验无数据表 */
export function sampleRow(engine: Engine): SampleRow | null {
  const st = engine.state as unknown as Record<string, number>;
  const p = engine.params as unknown as Record<string, number>;
  switch (engine.scenario.kind) {
    case "paperTape":
      return { t: r(st.t, 2), "x (m)": r(st.x, 3), "v (m/s)": r(st.v, 3) };
    case "newton2":
      return { t: r(st.t, 2), "x (m)": r(st.x, 2), "v (m/s)": r(st.v, 3), "a (m/s²)": r(st.a, 4) };
    case "mechEnergy":
      return {
        t: r(st.t, 2),
        "h (m)": r(st.d, 3),
        "v (m/s)": r(st.v, 3),
        "ΔEp (J)": r(p.m * p.g * st.d, 4),
        "ΔEk (J)": r(0.5 * p.m * st.v * st.v, 4),
      };
    case "momentumExp":
      return {
        t: r(st.t, 2),
        "v₁ (m/s)": r(st.v1, 3),
        "v₂ (m/s)": r(st.v2, 3),
        阶段: (engine.state as unknown as { phase: string }).phase === "before" ? "碰前" : "碰后",
      };
    case "elevator":
      return {
        t: r(st.t, 2),
        "v (m/s)": r(st.v, 2),
        "N (N)": r(p.m * (p.g + st.aEff), 2),
        状态: st.aEff > 0.01 ? "超重" : st.aEff < -0.01 ? "失重" : "正常",
      };
    case "enginePower":
      return { t: r(st.t, 2), "v (m/s)": r(st.v, 2), "a (m/s²)": r(st.a, 3), "F (N)": Math.round(st.F) };
    case "wave":
      return { t: r(st.t, 2), "探针y (m)": r(st.probeY, 3), "探针v (m/s)": r(st.probeV, 3) };
    default:
      return null;
  }
}

export interface ScoreInfo {
  pass: boolean;
  label: string;
  detail: string;
}

/** 教材实验自动判分（非教材实验返回 null） */
export function scoreInfo(engine: Engine): ScoreInfo | null {
  const st = engine.state as unknown as Record<string, number>;
  const p = engine.params as unknown as Record<string, number>;
  const kind = engine.scenario.kind;
  if (kind === "paperTape") {
    const state = engine.state as unknown as { dots: number[] };
    const aMeas = tapeAccel(state.dots, 1 / p.f);
    if (aMeas === null) return null;
    const err = ((aMeas - p.a) / p.a) * 100;
    return {
      pass: Math.abs(err) < 5,
      label: Math.abs(err) < 5 ? "✅ 逐差法达标" : "⚠️ 误差偏大",
      detail: `a测=${aMeas.toFixed(3)} vs a理=${p.a.toFixed(3)}，误差 ${err.toFixed(2)}%`,
    };
  }
  if (kind === "newton2") {
    const F = p.m0 * p.g;
    const aTheo = F / p.m;
    const err = ((st.a - aTheo) / aTheo) * 100;
    return {
      pass: Math.abs(err) < 5 && p.mu === 0,
      label: Math.abs(err) < 5 ? "✅ a∝F 成立" : "⚠️ 偏差大（m₀ ≪ m 被破坏？）",
      detail: `a=${st.a.toFixed(4)} vs F/m=${aTheo.toFixed(4)}，偏差 ${err.toFixed(2)}%${p.mu > 0 ? "（未平衡摩擦）" : ""}`,
    };
  }
  if (kind === "mechEnergy") {
    const dEp = p.m * p.g * st.d;
    const dEk = 0.5 * p.m * st.v * st.v;
    const loss = dEp > 1e-9 ? ((dEp - dEk) / dEp) * 100 : 0;
    return {
      pass: loss < 5,
      label: loss < 5 ? "✅ 机械能守恒成立" : "⚠️ 误差偏大（阻力）",
      detail: `ΔEp=${dEp.toFixed(4)} J，ΔEk=${dEk.toFixed(4)} J，损失 ${loss.toFixed(2)}%`,
    };
  }
  if (kind === "momentumExp") {
    const phase = (engine.state as unknown as { phase: string }).phase;
    if (phase === "before") return null; // 未碰撞不判分
    const dp = st.pBefore !== 0 ? ((st.pAfter - st.pBefore) / Math.abs(st.pBefore)) * 100 : 0;
    return {
      pass: Math.abs(dp) < 1,
      label: "✅ 动量守恒成立",
      detail: `p前=${st.pBefore.toFixed(4)}，p后=${st.pAfter.toFixed(4)}，Δp ${dp.toFixed(3)}%`,
    };
  }
  return null;
}

const CSV_KEYS_ORDER = (rows: SampleRow[]): string[] => {
  const keys = new Set<string>();
  for (const row of rows) for (const k of Object.keys(row)) keys.add(k);
  return [...keys];
};

export function toCsv(rows: SampleRow[]): string {
  if (rows.length === 0) return "";
  const keys = CSV_KEYS_ORDER(rows);
  const esc = (v: number | string) => (typeof v === "string" && /[,\"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
  return [keys.join(","), ...rows.map((row) => keys.map((k) => esc(row[k] ?? "")).join(","))].join("\n");
}

/** 实验报告（Markdown）：标题/教材/参数/判分/数据/问答 */
export function buildReport(scenario: Scenario, engine: Engine, rows: SampleRow[], score: ScoreInfo | null): string {
  const p = engine.params as unknown as Record<string, number>;
  const lines: string[] = [
    `# 力学实验室 · 实验报告`,
    ``,
    `- **实验**：${scenario.title}`,
    `- **教材**：${scenario.textbook}`,
    `- **时间**：${new Date().toLocaleString("zh-CN")}`,
    ``,
    `## 参数设置`,
    ``,
    `| 参数 | 值 |`,
    `|---|---|`,
    ...scenario.params.map((d) => `| ${d.label} | ${p[d.key]} ${d.unit ?? ""} |`),
    ``,
  ];
  if (score) lines.push(`## 判分结果`, ``, `${score.label} —— ${score.detail}`, ``);
  if (rows.length > 0) {
    lines.push(
      `## 数据记录（${rows.length} 行）`,
      ``,
      "```",
      toCsv(rows),
      "```",
      ``,
    );
  }
  lines.push(`## 探究问答`, ``);
  for (const q of scenario.questions) {
    lines.push(`**问：** ${q.prompt}`, ``, `**答：** ${q.answer}`, ``);
  }
  lines.push(`---`, `*由力学实验室（physics-lab）自动生成*`);
  return lines.join("\n");
}
