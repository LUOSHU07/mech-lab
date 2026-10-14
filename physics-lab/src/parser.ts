import type { ExperimentKind, Scenario } from "./core/types";
import { SCENARIOS } from "./scenarios";

/** 题目识别结果 */
export interface ParsedProblem {
  scenarioId: string | null;
  kind: ExperimentKind | null;
  /** 命中的关键词 */
  matched: string[];
  /** 从题面抽出的规范量 */
  canon: Record<string, number>;
  /** 目标实验的参数键值（含未识别项的省略） */
  params: Record<string, number>;
  /** 生成的分析步骤 */
  analysis: string[];
}

/** 关键词规则：顺序即优先级（同分时靠前的胜出） */
const RULES: { id: string; words: string[] }[] = [
  { id: "bulletplank-01", words: ["子弹", "射入", "打入木块", "击中木块"] },
  { id: "ramp-01", words: ["离开斜面", "滑出斜面", "斜面底端", "落点", "射程", "飞出"] },
  { id: "conveyor-01", words: ["传送带", "输送带"] },
  { id: "selector-01", words: ["速度选择器", "洛伦兹力", "选择器"] },
  { id: "altfield-01", words: ["交变电场", "交变场", "周期性改变"] },
  { id: "massenergy-01", words: ["质能", "质量亏损", "衰变", "相对论", "静能", "结合能"] },
  { id: "equiv-01", words: ["等效重力", "等效场", "电场力与重力"] },
  { id: "vcircle-01", words: ["竖直圆周", "圆周运动", "最高点", "轻绳", "轻杆"] },
  { id: "spring-01", words: ["弹簧", "振子", "简谐"] },
  { id: "collision-01", words: ["碰撞", "动量守恒"] },
  { id: "plank-01", words: ["木板", "板块模型", "滑上木板", "长木板"] },
  { id: "projectile-01", words: ["平抛", "水平抛出", "抛体"] },
  { id: "inclined-plane-01", words: ["斜面", "倾角"] },
  { id: "free-fall-01", words: ["自由落体", "落体", "由静止下落"] },
];

/** canon 键 → 各实验的参数键候选（按顺序取第一个存在的） */
const KEY_MAP: Record<string, string[]> = {
  theta: ["theta"],
  mu: ["mu"],
  mMass: ["m"],
  Mmass: ["M"],
  speed: ["v0"],
  beltSpeed: ["vb"],
  bulletMass: ["mb"],
  bulletSpeed: ["vb"],
  height: ["h0", "h"],
  heightLow: ["H"],
  radius: ["R"],
  period: ["T"],
  kSpring: ["k"],
  Efield: ["E", "E0"],
  Bfield: ["B"],
  beta: ["beta"],
  restE: ["E0"],
  dmu: ["dmu"],
  massNum: ["A"],
  eRest: ["e"],
  qCharge: ["q"],
  rRatio: ["r"],
};

function grab(text: string, patterns: RegExp[]): number | undefined {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1] !== undefined) {
      const v = Number(m[1]);
      if (Number.isFinite(v) && v > 0) return v;
    }
  }
  return undefined;
}

/** 从题面抽取规范物理量（看不懂的量会安静地跳过） */
export function extractCanon(text: string): Record<string, number> {
  const n = String.raw`\d+(?:\.\d+)?`;
  const c: Record<string, number> = {};
  const put = (k: string, v: number | undefined) => {
    if (v !== undefined) c[k] = v;
  };
  put("theta", grab(text, [
    new RegExp(`倾角[^0-9]{0,8}(${n})`),
    new RegExp(`与水平(?:面)?成[^0-9]{0,8}(${n})`),
    new RegExp(`(${n})\\s*(?:°|度)`),
  ]));
  put("mu", grab(text, [
    new RegExp(`动摩擦因数[^0-9]{0,8}(${n})`),
    new RegExp(`摩擦(?:因数|系数)[^0-9]{0,8}(${n})`),
    new RegExp(`μ\\s*[=＝:：]?\\s*(${n})`),
  ]));
  put("mMass", grab(text, [
    new RegExp(`(?:木块|物块|小球|滑块|物体)质量[^0-9]{0,8}(${n})`),
    new RegExp(`质量为?\\s*(${n})\\s*(?:kg|千克)`),
    new RegExp(`m\\s*[=＝]\\s*(${n})\\s*(?:kg|千克)?`),
  ]));
  put("Mmass", grab(text, [
    new RegExp(`木板质量[^0-9]{0,8}(${n})`),
    new RegExp(`M\\s*[=＝]\\s*(${n})\\s*(?:kg|千克)?`),
  ]));
  put("speed", grab(text, [
    new RegExp(`(?:初速度|初速|速度|速率)[^0-9]{0,10}(${n})\\s*(?:m/s|米/秒)`),
    new RegExp(`(${n})\\s*(?:m/s|米/秒)`),
  ]));
  put("beltSpeed", grab(text, [
    new RegExp(`传送带[^0-9]{0,14}(${n})\\s*(?:m/s|米/秒)`),
    new RegExp(`带速[^0-9]{0,8}(${n})`),
  ]));
  put("bulletMass", grab(text, [
    new RegExp(`子弹质量[^0-9]{0,8}(${n})`),
    new RegExp(`(${n})\\s*(?:kg|千克)[^。]{0,10}子弹`),
  ]));
  put("bulletSpeed", grab(text, [
    new RegExp(`子弹[^0-9]{0,18}(${n})\\s*(?:m/s|米/秒)`),
    new RegExp(`射入速度[^0-9]{0,8}(${n})`),
  ]));
  put("heightLow", grab(text, [new RegExp(`离地[^0-9]{0,10}(${n})`)]));
  put("height", grab(text, [
    new RegExp(`高度[^0-9]{0,8}(${n})`),
    new RegExp(`(${n})\\s*(?:m|米)\\s*高`),
  ]));
  put("radius", grab(text, [
    new RegExp(`半径[^0-9]{0,8}(${n})`),
    new RegExp(`绳长[^0-9]{0,8}(${n})`),
  ]));
  put("period", grab(text, [new RegExp(`周期[^0-9]{0,8}(${n})`)]));
  put("kSpring", grab(text, [
    new RegExp(`劲度系数[^0-9]{0,8}(${n})`),
    new RegExp(`k\\s*[=＝]\\s*(${n})\\s*N/m`),
  ]));
  put("Efield", grab(text, [new RegExp(`电场(?:强度)?[^0-9]{0,12}(${n})\\s*V/m`)]));
  put("Bfield", grab(text, [new RegExp(`磁感应(?:强度)?[^0-9]{0,8}(${n})`)]));
  put("beta", grab(text, [new RegExp(`(?:β|v/c)[^0-9]{0,6}(${n})`)]));
  put("restE", grab(text, [new RegExp(`静能[^0-9]{0,8}(${n})`)]));
  put("dmu", grab(text, [new RegExp(`质量亏损[^0-9]{0,8}(${n})`)]));
  put("massNum", grab(text, [new RegExp(`质量数[^0-9]{0,8}(${n})`)]));
  put("eRest", grab(text, [new RegExp(`恢复系数[^0-9]{0,6}(${n})`)]));
  put("qCharge", grab(text, [new RegExp(`电荷量?[^0-9]{0,10}(${n})\\s*(?:μC|微库)`)]));
  put("rRatio", grab(text, [
    new RegExp(`电场力[^0-9]{0,10}(${n})\\s*倍`),
    new RegExp(`qE\\s*[=＝]\\s*(${n})\\s*mg`),
  ]));
  return c;
}

function matchScenario(text: string): { scenario: Scenario; matched: string[] } | null {
  let best: { scenario: Scenario; matched: string[]; score: number } | null = null;
  for (const rule of RULES) {
    const sc = SCENARIOS.find((s) => s.id === rule.id);
    if (!sc) continue;
    const matched = rule.words.filter((w) => text.includes(w));
    if (matched.length === 0) continue;
    if (!best || matched.length > best.score)
      best = { scenario: sc, matched, score: matched.length };
  }
  return best ? { scenario: best.scenario, matched: best.matched } : null;
}

/** 识别题目 → 模型 + 参数 + 分析步骤 */
export function parseProblem(text: string): ParsedProblem {
  const t = text.trim();
  const none: ParsedProblem = {
    scenarioId: null,
    kind: null,
    matched: [],
    canon: {},
    params: {},
    analysis: ["未识别到已知模型：试试包含'斜面 / 传送带 / 碰撞 / 子弹 / 木板 / 圆周 / 弹簧'等关键词。"],
  };
  if (!t) return none;

  // 组合规则：斜面 + 平抛/落点 → 多过程衔接模型
  let hit: { scenario: Scenario; matched: string[] } | null = null;
  if (t.includes("斜面") && /(平抛|落点|飞出|底端|离开斜面)/.test(t)) {
    const sc = SCENARIOS.find((s) => s.id === "ramp-01");
    if (sc) hit = { scenario: sc, matched: ["斜面", "平抛/落点（多过程衔接）"] };
  } else hit = matchScenario(t);
  if (!hit) return none;

  const canon = extractCanon(t);
  const params: Record<string, number> = {};
  for (const [canonKey, value] of Object.entries(canon)) {
    for (const k of KEY_MAP[canonKey] ?? []) {
      if (hit.scenario.params.some((p) => p.key === k)) {
        params[k] = value;
        break;
      }
    }
  }
  return {
    scenarioId: hit.scenario.id,
    kind: hit.scenario.kind,
    matched: hit.matched,
    canon,
    params,
    analysis: buildAnalysis(hit.scenario, params),
  };
}

/** 按识别出的模型生成分步分析（缺省值用该实验默认参数补齐） */
function buildAnalysis(scenario: Scenario, partial: Record<string, number>): string[] {
  const g = (k: string, d: number): number => {
    if (partial[k] !== undefined) return partial[k];
    const def = scenario.params.find((p) => p.key === k)?.default;
    return def ?? d;
  };
  const f = (v: number, n = 2) => v.toFixed(n);
  switch (scenario.kind) {
    case "inclinedPlane": {
      const th = g("theta", 30);
      const mu = g("mu", 0.2);
      const gg = g("g", 9.8);
      const tan = Math.tan((th * Math.PI) / 180);
      const slides = tan > mu;
      return [
        `① 受力：G=mg（竖直向下）、N=mg·cosθ、滑动摩擦 f=μN（沿斜面向上）`,
        `② 判定：tan${f(th, 0)}°=${f(tan, 3)} ${slides ? ">" : "≤"} μ=${f(mu)} → ${slides ? "物块下滑" : "物块静止（静摩擦=mg·sinθ）"}`,
        slides
          ? `③ 滑动加速度 a=g(sinθ−μcosθ)=${f(gg * (Math.sin((th * Math.PI) / 180) - mu * Math.cos((th * Math.PI) / 180)))} m/s²`
          : `③ 静止时 a=0，静摩擦 f=mg·sinθ=${f(gg * Math.sin((th * Math.PI) / 180))}·m N（与下滑分量平衡）`,
      ];
    }
    case "rampLaunch": {
      const th = g("theta", 30);
      const mu = g("mu", 0.1);
      const h = g("h", 1.5);
      const H = g("H", 1.5);
      const gg = g("g", 9.8);
      const rad = (th * Math.PI) / 180;
      const tan = Math.tan(rad);
      const slides = tan > mu;
      const a = gg * (Math.sin(rad) - mu * Math.cos(rad));
      const v = Math.sqrt(Math.max(0, 2 * a * (h / Math.sin(rad))));
      const tf = Math.sqrt((2 * H) / gg);
      return [
        `① 先判会不会滑：tan${f(th, 0)}°=${f(tan, 3)} ${slides ? ">" : "≤"} μ=${f(mu)} → ${slides ? "会下滑" : "静止不动（不会掉落！）"}`,
        `② 斜面段：a=g(sinθ−μcosθ)=${f(a)} m/s²，到底端 v=√(2ah/sinθ)=${f(v)} m/s`,
        `③ 平抛段：飞行时间 t=√(2H/g)=${f(tf)} s，水平射程 R=v·t=${f(v * tf)} m`,
        `④ 衔接要点：底端速度水平 → 直接当平抛初速度；两段独立求解再相乘`,
      ];
    }
    case "projectile": {
      const h = g("h0", 15);
      const v0 = g("v0", 8);
      const gg = g("g", 9.8);
      const t = Math.sqrt((2 * h) / gg);
      return [
        `① 水平匀速 x=v₀t；竖直自由落体 y=½gt²（两方向独立）`,
        `② 落地时间 t=√(2h/g)=${f(t)} s（只由高度决定）`,
        `③ 水平射程 R=v₀t=${f(v0 * t)} m`,
      ];
    }
    case "freeFall": {
      const h = g("h0", 24);
      const gg = g("g", 9.8);
      const b = g("b", 0.6);
      const m = g("m", 1);
      return [
        `① 只受重力：a=g，落地时间 t=√(2h/g)=${f(Math.sqrt((2 * h) / gg))} s`,
        `② 有阻力时合力=mg−bv，收尾速度 v=mg/b=${f((m * gg) / b)} m/s（之后匀速）`,
        `③ 对比实验看 Δt：阻力球落地更晚，A、B 落地时间差由 b 决定`,
      ];
    }
    case "spring": {
      const k = g("k", 100);
      const m = g("m", 1);
      return [
        `① 回复力 F=−kx（方向永远指向平衡位置）`,
        `② 周期 T=2π√(m/k)=${f(2 * Math.PI * Math.sqrt(m / k), 3)} s（与振幅无关）`,
        `③ 能量：Ek+Ep=E 恒定，图像上 E 曲线应是水平线`,
      ];
    }
    case "collision": {
      const e = g("e", 1);
      return [
        `① 系统合外力为零 → 动量守恒：m₁v₁+m₂v₂=m₁v₁′+m₂v₂′`,
        `② 恢复系数 e=${f(e)}：${e >= 1 ? "完全弹性（动能不损失）" : e <= 0.01 ? "完全非弹性（共速，动能损失最大）" : "非弹性（ΔEk<0，Δp=0）"}`,
        `③ 核对：Δp 读数必须为 0，ΔEk 符号与 e 对应`,
      ];
    }
    case "conveyor": {
      const v0 = g("v0", 0);
      const vb = g("vb", 2);
      const mu = g("mu", 0.4);
      const gg = g("g", 9.8);
      const dt = Math.abs(vb - v0) / (mu * gg);
      return [
        `① 摩擦力方向看相对速度：v带−v块=${f(vb - v0)} m/s → 摩擦力${vb > v0 ? "向前（加速）" : "向后（减速）"}`,
        `② 共速时间 t=|Δv|/(μg)=${f(dt)} s；共速后 f 突变为 0`,
        `③ 摩擦热 Q=f·Δs（相对路程），不能用对地位移`,
      ];
    }
    case "plank":
    case "bulletPlank": {
      const m = g("m", 1);
      const M = g("M", 3);
      const mu1 = g("mu1", 0.3);
      const mu2 = g("mu2", 0.1);
      const gg = g("g", 9.8);
      const f1 = mu1 * m * gg;
      const f2 = mu2 * (m + M) * gg;
      const mb = scenario.kind === "bulletPlank" ? g("mb", 0.1) : 0;
      const vb = scenario.kind === "bulletPlank" ? g("vb", 200) : 0;
      const vc = (mb * vb) / (mb + m);
      return [
        scenario.kind === "bulletPlank"
          ? `① 瞬时碰撞动量守恒：v共=m弹v弹/(m弹+m)=${f(vc)} m/s（打击瞬间摩擦冲量忽略）`
          : `① 阶段一（相对滑动）：f₁=μ₁mg=${f(f1)} N，f₂=μ₂(m+M)g=${f(f2)} N`,
        `② 判定木板会不会动：${f(f1)} ${f1 <= f2 ? "≤" : ">"} ${f(f2)} N → ${f1 <= f2 ? "木板被钉住不动" : "木板滑动"}`,
        `③ 共速后能否保持：μ₂ ${mu2 <= mu1 ? "≤" : ">"} μ₁ → ${mu2 <= mu1 ? "能保持相对静止一起减速" : "会再次相对滑动"}`,
        `④ 是否掉落看相对路程 vs 板长 L=3m（读数直接给结论）`,
      ];
    }
    case "verticalCircle":
    case "equivGravity": {
      const R = g("R", 0.8);
      const gg = g("g", 9.8);
      const r = scenario.kind === "equivGravity" ? g("r", 0.6) : 0;
      const ge = gg * (1 - r);
      return [
        `① 等效重力 g_eff=g(1−r)=${f(ge)} m/s²${r > 1 ? "（方向向上！最难点翻转到底部）" : r === 1 ? "（完全失重→匀速圆周）" : ""}`,
        `② 绳模型临界（最低点）v₀≥√(5g_effR)=${f(Math.sqrt(Math.max(0, 5 * Math.abs(ge) * R)))} m/s`,
        `③ 杆模型临界 v₀≥√(4g_effR)=${f(Math.sqrt(Math.max(0, 4 * Math.abs(ge) * R)))} m/s；绳 T≥0、杆 T 可为负`,
      ];
    }
    case "velocitySelector": {
      const E = g("E", 1);
      const B = g("B", 0.5);
      return [
        `① 三条力：qE（电场）、qvB（洛伦兹）、mg（重力，按题意取舍）`,
        `② 直线通过条件：qE=qvB → v=E/B=${f(E / B)} m/s（q、m 全部约掉）`,
        `③ v₀≠E/B 时先列牛顿第二定律，轨迹会向合力一侧弯曲`,
      ];
    }
    case "massEnergy": {
      const dmu = g("dmu", 0.0054);
      const beta = g("beta", 0.9);
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      return [
        `① 质量亏损换算：ΔE=Δm·c²，1u·c²=931.5MeV → Δm=${f(dmu, 4)}u ≈ ${f(931.5 * dmu, 3)} MeV`,
        `② 静止衰变：两碎片动量等大反向，动能与质量成反比（E∝A₂/A₁）`,
        `③ 高速情形：β=${f(beta)} → γ=${f(gamma, 3)}，经典½mv² 会明显偏低`,
      ];
    }
    case "alternatingField": {
      const v0 = g("v0", 8);
      const L = g("L", 1.5);
      const T = g("T", 0.15);
      const n = L / v0 / T;
      return [
        `① 穿越时间固定：t=L/v₀=${f(L / v0, 3)} s`,
        `② 多解自变量：Δφ=2π·t/T=${f(n, 2)}T≈${f(((2 * Math.PI * n * 180) / Math.PI) % 360, 0)}°`,
        `③ 出口 v_y 由穿越期冲量决定；Δφ 为 2π 整数倍时沿中线飞出`,
      ];
    }
    default:
      return [`① 先画受力图（隔离法/整体法）`, `② 分阶段列牛顿第二定律或动量、能量方程`, `③ 用读数面板核对数值与公式`];
  }
}
