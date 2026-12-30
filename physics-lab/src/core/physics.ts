import type { Force, ReadoutLine, Scenario } from "./types";

/** 固定仿真步长：数值稳定的生命线（渲染帧率可变，仿真永远 1/120s 一步） */
export const FIXED_DT = 1 / 120;
const MAX_STEPS_PER_FRAME = 8;
const SERIES_CAP = 1500;
/** 斜面长度（m），世界坐标：顶点在左上，底边沿地面 */
export const PLANE_LEN = 3.6;
/** 传送带长度（m） */
export const BELT_LEN = 6;
/** 木板长度（m） */
export const PLANK_LEN = 3;

/** 地球半径（m）——轨道实验的地心系标尺 */
export const EARTH_R = 6.371e6;
/** 理想气体普适常数 J/(mol·K) */
export const GAS_R = 8.314;
/** 普朗克常数的电子伏特表达 h = 4.1357×10⁻¹⁵ eV·s */
export const PHOTO_H_EV = 4.135667696e-15;
/** 单摆悬点的世界坐标（m）：renderer 与拖拽共用同一锚点 */
export const PENDULUM_PIVOT: [number, number] = [2.0, 3.8];
/** 交变电场偏转：极板左端 x 与出口-荧光屏间距（m） */
export const ALT_X0 = 0.25;
export const ALT_SCREEN_GAP = 0.5;
/** 极板中线高度：底板离地面留 0.12m 余量 */
export function altCenterY(d: number): number {
  return d / 2 + 0.12;
}

export interface FreeFallState {
  kind: "freeFall";
  t: number;
  yA: number;
  vA: number;
  landTA: number | null;
  yB: number;
  vB: number;
  landTB: number | null;
}

export interface InclineState {
  kind: "inclinedPlane";
  t: number;
  /** 沿斜面从顶点向下的位移（m） */
  s: number;
  v: number;
  a: number;
  sliding: boolean;
  done: boolean;
}

export interface ProjectileState {
  kind: "projectile";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  /** 轨迹记录（世界坐标，供渲染层画抛物线） */
  trail: [number, number][];
  /** 已反弹次数（恢复系数 e>0 时落地会弹起） */
  bounces: number;
  /** 累计碰撞动能损失（单位质量，J/kg） */
  eLoss: number;
  /** 首次落地点 x（理论射程以此为准，null=未落地） */
  firstLandX: number | null;
  /** 落地反弹结束 → 地面滑行段（摩擦减速，真实多过程链） */
  sliding: boolean;
  /** 滑行段累计路程（m） */
  slideDist: number;
  /** 已完全停止 */
  stopped: boolean;
}

export interface SpringState {
  kind: "spring";
  t: number;
  /** 相对平衡位置的位移（m），右为正 */
  x: number;
  v: number;
}

export interface CollisionState {
  kind: "collision";
  t: number;
  x1: number;
  x2: number;
  v1: number;
  v2: number;
  collided: boolean;
  pBefore: number;
  ekBefore: number;
  pAfter: number | null;
  ekAfter: number | null;
}

export interface ConveyorState {
  kind: "conveyor";
  t: number;
  /** 物块在传送带上的位置（m），带长 BELT_LEN */
  x: number;
  v: number;
  phase: "sliding" | "coasting" | "done";
  /** 共速时刻（null = 还未共速） */
  tCommon: number | null;
  /** 相对滑动路程（m），用于摩擦热 Q=f·Δs */
  slideDist: number;
}

export interface PlankState {
  kind: "plank";
  t: number;
  /** 木板左端绝对位置（m） */
  Xp: number;
  vp: number;
  vb: number;
  /** 物块相对木板左端的位置（m），初始 0 */
  sRel: number;
  /** 相对滑动路程（m） */
  slideDist: number;
  phase: "sliding" | "coasting" | "stopped" | "off";
  /** 物块掉落到地面后的绝对位置（null=还在板上） */
  Xg: number | null;
  done: boolean;
}

/** 斜面-平抛衔接：滑下（或静止）→ 底端水平抛出 → 落地 → 地面滑行到停 */
export interface RampState {
  kind: "rampLaunch";
  t: number;
  /** 沿斜面从顶端向下的位移（m） */
  s: number;
  v: number;
  phase: "static" | "sliding" | "flying" | "ground" | "landed";
  /** 飞行阶段世界坐标（发射点为原点系中的绝对坐标） */
  x: number;
  y: number;
  vx: number;
  vy: number;
  range: number | null;
  /** 发射时刻（算飞行时间用，null=未发射） */
  launchT: number | null;
  /** 已反弹次数 */
  bounces: number;
  /** 累计碰撞动能损失（单位质量，J/kg） */
  eLoss: number;
  /** 飞行/反弹轨迹（世界坐标） */
  trail: [number, number][];
  /** 地面滑行段累计路程（m） */
  slideDist: number;
}

/** 子弹打木块-板块综合：瞬时完全非弹性碰撞 → 板上滑行 → 可能掉落 */
export interface BulletPlankState {
  kind: "bulletPlank";
  t: number;
  Xp: number;
  vp: number;
  vb: number;
  sRel: number;
  slideDist: number;
  phase: "sliding" | "coasting" | "stopped" | "off";
  Xg: number | null;
  /** 碰后共同速度（由动量守恒瞬时给出） */
  vCommon: number;
  done: boolean;
}

/** 单摆：精确 sinθ 积分（大摆角不失真），实测周期由同向过零间隔给出 */
export interface PendulumState {
  kind: "pendulum";
  t: number;
  /** 摆角（rad），0 = 竖直平衡位置，右偏为正 */
  theta: number;
  /** 角速度（rad/s） */
  omega: number;
  /** 实测周期：最近两次同向（同向左摆）经过平衡位置的间隔 */
  period: number | null;
  private_lastSameCrossT: number | null;
  private_prevTheta: number;
}

/** 卫星轨道：地心惯性系 2D（m/s），地球半径 R_E，地表重力 g 可换星球 */
export interface OrbitState {
  kind: "orbit";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 发射轨道半径 r0 = R_E + h（m） */
  r0: number;
  /** 圆轨道参考速度 √(μ/r0)（m/s） */
  vCirc: number;
  /** 由活力公式得半长轴（m），双曲线为 -1 */
  sma: number;
  /** 开普勒周期（s），逃逸轨道为 null */
  period: number | null;
  phase: "orbit" | "escaped" | "crashed";
  trail: [number, number][];
  private_lastTrailT: number;
  /** 轨迹采样间隔（s）：按周期自适应 ≈ 周期/600 */
  trailCadence: number;
}

export interface CircleState {
  kind: "verticalCircle";
  t: number;
  /** 相对最低点的圆心角（rad），逆时针为正 */
  phi: number;
  /** 运动方向 ±1（杆模型可反向摆动） */
  dir: 1 | -1;
  v: number;
  mode: "circular" | "ballistic" | "landed" | "stopped";
  /** 脱离圆轨道后：相对圆心的位置/速度（y 向上） */
  bx: number;
  by: number;
  bvx: number;
  bvy: number;
  passedTop: boolean;
}

export interface AltFieldState {
  kind: "alternatingField";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 已离开偏转电场（此后匀速打屏） */
  exited: boolean;
  screenY: number | null;
  trail: [number, number][];
  result: "flight" | "screen" | "plate";
}

export interface SelectorState {
  kind: "velocitySelector";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: [number, number][];
  result: "flight" | "passed" | "blocked";
}

export interface EquivState {
  kind: "equivGravity";
  t: number;
  /** 相对物理最低点的圆心角（rad） */
  phi: number;
  dir: 1 | -1;
  v: number;
  mode: "circular" | "ballistic" | "done";
  /** 脱离后相对悬点的位置/速度（y 向上） */
  bx: number;
  by: number;
  bvx: number;
  bvy: number;
  passedTop: boolean;
}

export interface MassEnergyState {
  kind: "massEnergy";
  t: number;
}

/** ===== 教材实验包 ===== */

/** 纸带分析：打点计时器（50Hz），小车匀加速拖纸带，逐差法求 a */
export interface PaperTapeState {
  kind: "paperTape";
  t: number;
  x: number;
  v: number;
  /** 打点位置序列（m），最多 24 个点 */
  dots: number[];
  private_lastDotT: number;
}

/** 验证牛顿第二定律：小车（m）+ 跨定滑轮沙桶（m0） */
export interface Newton2State {
  kind: "newton2";
  t: number;
  x: number;
  v: number;
  a: number;
}

/** 验证机械能守恒：重物拖纸带自由下落，比较 ΔEp=mgh 与 ΔEk=½mv² */
export interface MechEnergyState {
  kind: "mechEnergy";
  t: number;
  /** 下落距离（m） */
  d: number;
  v: number;
  /** 打点位置（下落距离坐标），最多 24 个点 */
  dots: number[];
  private_lastDotT: number;
}

/** 验证动量守恒：气垫导轨两滑块一维碰撞（恢复系数 e） */
export interface MomentumExpState {
  kind: "momentumExp";
  t: number;
  x1: number;
  x2: number;
  v1: number;
  v2: number;
  phase: "before" | "after";
  pBefore: number;
  pAfter: number;
  ekBefore: number;
  ekAfter: number;
}

/** ===== 课堂演示包 ===== */

/** 电梯超重失重：加速上升→匀速→减速→停，视重 N = m(g+a) 实时判定 */
export interface ElevatorState {
  kind: "elevator";
  t: number;
  y: number;
  v: number;
  /** 当前竖直加速度（向上为正） */
  aEff: number;
  phase: "accel" | "cruise" | "decel" | "done";
}

/** 机车恒功率启动：恒功率 a=(P/v−f)/m 或 恒加速度切换恒功率 */
export interface EnginePowerState {
  kind: "enginePower";
  t: number;
  x: number;
  v: number;
  a: number;
  /** 当前牵引力 */
  F: number;
  phase: "constA" | "constP";
}

/** 机械波：绳上横波 y(x,t)=A·sin(2π(x/λ−ft))，探针质点演示"质点不随波迁移" */
export interface WaveState {
  kind: "wave";
  t: number;
  /** 探针质点（固定 x0）的位移与速度 */
  probeY: number;
  probeV: number;
}

/** 有界磁场圆周：粒子从边界 O 点射入上半平面匀强磁场，洛伦兹力提供向心力（每步闭式旋转，圆弧零漂移） */
export interface MagnetState {
  kind: "magnet";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 角速率 ω=qB/m（每步顺时针旋转 ωdt） */
  omega: number;
  /** 轨道半径 R=mv/(qB) */
  R: number;
  phase: "inField" | "exited";
  /** 出射点到入射点的水平距离，未出射为 null */
  exitX: number | null;
  trail: [number, number][];
  private_lastTrailT: number;
}

/** 电磁感应导体棒：EMF=BLv，安培力 B²L²v/R 构成线性阻尼 → 每步闭式指数解（精确到达 v∞/停止） */
export interface EmindState {
  kind: "emind";
  t: number;
  x: number;
  v: number;
  /** 感应电动势 BLv (V) */
  emf: number;
  /** 感应电流 (A) */
  i: number;
  /** 安培力 (N)，方向与 v 相反 */
  fa: number;
  /** 累计通过电荷量 (C) */
  q: number;
  /** 累计焦耳热 (J) */
  heat: number;
}

/** 理想气体：准静态过程，P=nRT/V 每步重算，T/V 以时间常数 0.5s 弛豫到模式目标 */
export interface GasState {
  kind: "gas";
  t: number;
  /** 当前温度 (K) */
  T: number;
  /** 当前体积 (L) */
  V: number;
  /** reset 时刻基准温度/体积（等温锁 T0、等容锁 V0、等压按 V0·T/T0 膨胀） */
  T0: number;
  V0: number;
  /** 压强 (kPa) */
  P: number;
}

/** 光的折射与全反射：斯涅尔定律每步由滑杆参数即时重算（无积分，参数即状态） */
export interface OpticsState {
  kind: "optics";
  t: number;
  /** 折射角 (rad)，全反射时无意义 */
  theta2: number;
  /** 是否全反射 */
  tir: boolean;
  sin1: number;
  sin2: number;
  /** 临界角 (rad)，仅 n₁>n₂ 时存在 */
  thetaC: number | null;
}

/** 光电效应：EK=hν−W₀ 精确解；count 为示意光电子计数（∝ 光强） */
export interface PhotoState {
  kind: "photo";
  t: number;
  /** 光子能量 (eV) */
  eph: number;
  /** 最大初动能 (eV) */
  ek: number;
  emitted: boolean;
  /** 截止频率 (Hz) */
  nu0: number;
  /** 逸出光电子示意计数 */
  count: number;
}

export type SimState =
  | FreeFallState
  | InclineState
  | ProjectileState
  | SpringState
  | CollisionState
  | ConveyorState
  | PlankState
  | CircleState
  | AltFieldState
  | SelectorState
  | EquivState
  | MassEnergyState
  | RampState
  | BulletPlankState
  | PendulumState
  | OrbitState
  | PaperTapeState
  | Newton2State
  | MechEnergyState
  | MomentumExpState
  | ElevatorState
  | EnginePowerState
  | WaveState
  | MagnetState
  | EmindState
  | GasState
  | OpticsState
  | PhotoState;

/** 球半径（m）——质量的立方根缩放，渲染与碰撞共用 */
export function ballRadius(m: number): number {
  return 0.14 + 0.07 * Math.cbrt(m);
}

/** 逐差法求加速度（教材标准 6 段法）：a = [(Δx₄+Δx₅+Δx₆) − (Δx₁+Δx₂+Δx₃)] / (9T²) */
export function tapeAccel(dots: number[], T: number): number | null {
  if (dots.length < 7) return null;
  const dx = (i: number) => dots[i + 1] - dots[i];
  const late = dx(3) + dx(4) + dx(5);
  const early = dx(0) + dx(1) + dx(2);
  return (late - early) / (9 * T * T);
}

/** 大小速度格式化：≥10⁵ m/s 用科学计数（如核碎片速度） */
function vFmt(v: number): string {
  return v >= 1e5 ? v.toExponential(2) : v.toFixed(1);
}

export interface ChartSeries {
  label: string;
  color: string;
  points: { t: number; y: number }[];
}

export class Engine {
  readonly scenario: Scenario;
  params: Record<string, number>;
  state: SimState;
  running = false;
  /** 用户倍速（App 每帧写入；慢放时被临时覆盖） */
  scale = 1;
  /** 事件自动慢放开关（碰撞/反弹/击中等关键时刻自动 0.12×） */
  autoSlow = true;
  /** 当前慢放事件标签（HUD 显示用，null=未在慢放） */
  eventTag: string | null = null;
  /** 时间轴回放：历史快照（约 30Hz 记录，供 scrubber 拖动） */
  history: SimState[] = [];
  private slowUntil = -1;
  private lastSnapT = -1;
  series: ChartSeries[] = [];
  private acc = 0;
  private lastPush = -1;

  constructor(scenario: Scenario) {
    this.scenario = scenario;
    this.params = {};
    for (const p of scenario.params) this.params[p.key] = p.default;
    this.state = this.initialState();
    this.series = this.emptySeries();
    this.history = [structuredClone(this.state)];
  }

  /** 是否处于自动慢放窗口 */
  get slowActive(): boolean {
    return this.autoSlow && (this.state as { t: number }).t < this.slowUntil;
  }

  /** 关键事件脉冲：进入慢放窗口（dur 为仿真秒，0.12× 下约 3s 实际时长） */
  protected pulse(tag: string, dur = 0.35) {
    this.eventTag = tag;
    this.slowUntil = (this.state as { t: number }).t + dur;
  }

  /** 拖动时间轴到第 i 个快照（截断其后历史——回放后从该点继续仿真） */
  seek(i: number) {
    if (i < 0 || i >= this.history.length) return;
    this.state = structuredClone(this.history[i]);
    this.history = this.history.slice(0, i + 1);
    this.lastSnapT = (this.state as { t: number }).t;
    this.slowUntil = -1;
    this.eventTag = null;
    this.series = this.emptySeries();
    this.lastPush = -1;
    this.pushSeries();
  }

  private initialState(): SimState {
    const p = this.params;
    switch (this.scenario.kind) {
      case "freeFall":
        return {
          kind: "freeFall",
          t: 0,
          yA: p.h0,
          vA: 0,
          landTA: null,
          yB: p.h0,
          vB: 0,
          landTB: null,
        };
      case "inclinedPlane":
        return { kind: "inclinedPlane", t: 0, s: 0, v: 0, a: 0, sliding: false, done: false };
      case "projectile":
        return {
          kind: "projectile",
          t: 0,
          x: 0,
          y: p.h0,
          vx: p.v0,
          vy: 0,
          landed: false,
          trail: [[0, p.h0]],
          bounces: 0,
          eLoss: 0,
          firstLandX: null,
          sliding: false,
          slideDist: 0,
          stopped: false,
        };
      case "paperTape":
        return { kind: "paperTape", t: 0, x: 0, v: p.v0, dots: [0], private_lastDotT: 0 };
      case "newton2":
        return { kind: "newton2", t: 0, x: 0, v: 0, a: 0 };
      case "mechEnergy":
        return { kind: "mechEnergy", t: 0, d: 0, v: 0, dots: [0], private_lastDotT: 0 };
      case "momentumExp": {
        const pb = p.m1 * p.v1 + p.m2 * p.v2;
        return {
          kind: "momentumExp",
          t: 0,
          x1: p.x01 ?? 0.6,
          x2: p.x02 ?? 2.8,
          v1: p.v1,
          v2: p.v2,
          phase: "before",
          pBefore: pb,
          pAfter: pb,
          ekBefore: 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2,
          ekAfter: 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2,
        };
      }
      case "elevator":
        return { kind: "elevator", t: 0, y: 0, v: 0, aEff: 0, phase: "accel" };
      case "enginePower":
        return { kind: "enginePower", t: 0, x: 0, v: 0, a: 0, F: 0, phase: p.mode === 0 ? "constP" : "constA" };
      case "wave":
        return { kind: "wave", t: 0, probeY: 0, probeV: 0 };
      case "magnet": {
        const th = (p.theta * Math.PI) / 180;
        const omega = p.qm * p.B;
        return {
          kind: "magnet",
          t: 0,
          x: 0,
          y: 0,
          vx: p.v * Math.cos(th),
          vy: p.v * Math.sin(th),
          omega,
          R: p.v / omega,
          phase: "inField",
          exitX: null,
          trail: [],
          private_lastTrailT: 0,
        };
      }
      case "emind": {
        const v0 = p.mode === 1 ? 0 : p.v0; // 恒力模式从静止被拉动；阻尼模式带初速度
        const bl2 = p.B * p.L * (p.B * p.L);
        return {
          kind: "emind",
          t: 0,
          x: 0,
          v: v0,
          emf: p.B * p.L * v0,
          i: (p.B * p.L * v0) / p.R,
          fa: (bl2 * v0) / p.R,
          q: 0,
          heat: 0,
        };
      }
      case "gas": {
        const P = (p.n * GAS_R * p.T) / p.V;
        return { kind: "gas", t: 0, T: p.T, V: p.V, T0: p.T, V0: p.V, P };
      }
      case "optics": {
        const th1 = (p.theta1 * Math.PI) / 180;
        const s1 = Math.sin(th1);
        const s2 = (p.n1 * s1) / p.n2;
        const tir = p.n1 > p.n2 && s1 > p.n2 / p.n1 + 1e-12;
        return {
          kind: "optics",
          t: 0,
          theta2: Math.asin(Math.min(1, s2)),
          tir,
          sin1: s1,
          sin2: Math.min(1, s2),
          thetaC: p.n1 > p.n2 ? Math.asin(p.n2 / p.n1) : null,
        };
      }
      case "photo": {
        const f = p.nu * 1e14;
        const eph = PHOTO_H_EV * f;
        const ek = Math.max(0, eph - p.W0);
        return {
          kind: "photo",
          t: 0,
          eph,
          ek,
          emitted: ek > 0,
          nu0: p.W0 / PHOTO_H_EV,
          count: 0,
        };
      }
      case "spring":
        return { kind: "spring", t: 0, x: p.x0, v: 0 };
      case "pendulum": {
        const th0 = (p.theta0 * Math.PI) / 180;
        return {
          kind: "pendulum",
          t: 0,
          theta: th0,
          omega: 0,
          period: null,
          private_lastSameCrossT: null,
          private_prevTheta: th0,
        };
      }
      case "orbit": {
        const mu = p.g * EARTH_R * EARTH_R;
        const r0 = EARTH_R + p.h * 1000;
        const vCirc = Math.sqrt(mu / r0);
        const v = p.k * vCirc;
        const eps = (v * v) / 2 - mu / r0; // 比机械能
        const sma = eps < 0 ? -mu / (2 * eps) : -1; // 活力公式；双曲线记 -1
        const period = eps < 0 ? 2 * Math.PI * Math.sqrt(sma ** 3 / mu) : null;
        return {
          kind: "orbit",
          t: 0,
          x: r0,
          y: 0,
          vx: 0,
          vy: v,
          r0,
          vCirc,
          sma,
          period,
          phase: "orbit",
          trail: [[r0, 0]],
          private_lastTrailT: 0,
          trailCadence: period !== null ? Math.max(period / 600, 0.5) : 20,
        };
      }
      case "collision":
        return {
          kind: "collision",
          t: 0,
          x1: p.x01 ?? 0.6,
          x2: p.x02 ?? 2.8,
          v1: p.v1,
          v2: p.v2,
          collided: false,
          pBefore: 0,
          ekBefore: 0,
          pAfter: null,
          ekAfter: null,
        };
      case "conveyor": {
        const startsCoast = Math.abs(p.v0 - p.vb) < 1e-6;
        return {
          kind: "conveyor",
          t: 0,
          x: 0.2,
          v: p.v0,
          phase: startsCoast ? "coasting" : "sliding",
          tCommon: startsCoast ? 0 : null,
          slideDist: 0,
        };
      }
      case "plank": {
        const atRest = p.v0 <= 1e-6;
        return {
          kind: "plank",
          t: 0,
          Xp: 0,
          vp: 0,
          vb: p.v0,
          sRel: 0,
          slideDist: 0,
          phase: atRest ? "stopped" : "sliding",
          Xg: null,
          done: atRest,
        };
      }
      case "verticalCircle":
        return {
          kind: "verticalCircle",
          t: 0,
          phi: 0,
          dir: 1,
          v: p.v0,
          mode: "circular",
          bx: 0,
          by: 0,
          bvx: 0,
          bvy: 0,
          passedTop: false,
        };
      case "alternatingField":
        return {
          kind: "alternatingField",
          t: 0,
          x: 0.05,
          y: altCenterY(p.d),
          vx: p.v0,
          vy: 0,
          exited: false,
          screenY: null,
          trail: [[0.05, altCenterY(p.d)]],
          result: "flight",
        };
      case "velocitySelector":
        return {
          kind: "velocitySelector",
          t: 0,
          x: 0.6,
          y: 2,
          vx: p.v0,
          vy: 0,
          trail: [[0.6, 2]],
          result: "flight",
        };
      case "equivGravity":
        return {
          kind: "equivGravity",
          t: 0,
          phi: 0,
          dir: 1,
          v: p.v0,
          mode: "circular",
          bx: 0,
          by: 0,
          bvx: 0,
          bvy: 0,
          passedTop: false,
        };
      case "massEnergy":
        return { kind: "massEnergy", t: 0 };
      case "rampLaunch":
        return {
          kind: "rampLaunch",
          t: 0,
          s: 0,
          v: 0,
          phase: "sliding",
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          range: null,
          launchT: null,
          bounces: 0,
          eLoss: 0,
          trail: [],
          slideDist: 0,
        };
      case "bulletPlank": {
        const vCommon = (p.mb * p.vb) / (p.mb + p.m);
        return {
          kind: "bulletPlank",
          t: 0,
          Xp: 0,
          vp: 0,
          vb: vCommon,
          sRel: 0,
          slideDist: 0,
          phase: "sliding",
          Xg: null,
          vCommon,
          done: false,
        };
      }
    }
  }

  private emptySeries(): ChartSeries[] {
    switch (this.scenario.kind) {
      case "freeFall":
        return [
          { label: "v 无阻力", color: "#1d4ed8", points: [] },
          { label: "v 有阻力", color: "#7c3aed", points: [] },
        ];
      case "inclinedPlane":
        return [
          { label: "v 沿斜面 (m/s)", color: "#0e7c66", points: [] },
          { label: "a (m/s²)", color: "#b45309", points: [] },
        ];
      case "projectile":
        return [
          { label: "vx 水平 (m/s)", color: "#1d4ed8", points: [] },
          { label: "vy 竖直 (m/s)", color: "#b45309", points: [] },
        ];
      case "spring":
        return [
          { label: "x 位移 (m)", color: "#0e7c66", points: [] },
          { label: "v 速度 (m/s)", color: "#1d4ed8", points: [] },
        ];
      case "pendulum":
        return [
          { label: "θ 摆角 (°)", color: "#0e7c66", points: [] },
          { label: "v 线速度 (m/s)", color: "#1d4ed8", points: [] },
        ];
      case "orbit":
        return [
          { label: "高度 h (km)", color: "#0e7c66", points: [] },
          { label: "速度 v (km/s)", color: "#1d4ed8", points: [] },
        ];
      case "collision":
        return [
          { label: "v₁ (m/s)", color: "#1d4ed8", points: [] },
          { label: "v₂ (m/s)", color: "#b45309", points: [] },
        ];
      case "conveyor":
        return [
          { label: "v 物块 (m/s)", color: "#1d4ed8", points: [] },
          { label: "v 传送带 (m/s)", color: "#b45309", points: [] },
        ];
      case "plank":
        return [
          { label: "v 物块 (m/s)", color: "#1d4ed8", points: [] },
          { label: "v 木板 (m/s)", color: "#b45309", points: [] },
        ];
      case "verticalCircle":
        return [
          { label: "v 速率 (m/s)", color: "#0e7c66", points: [] },
          { label: "T 作用力 (N)", color: "#dc2626", points: [] },
        ];
      case "alternatingField":
        return [
          { label: "vy 侧向速度 (m/s)", color: "#1d4ed8", points: [] },
          { label: "a 侧向加速度 (m/s²)", color: "#b45309", points: [] },
        ];
      case "velocitySelector":
        return [
          { label: "vx 水平 (m/s)", color: "#0e7c66", points: [] },
          { label: "vy 竖直 (m/s)", color: "#dc2626", points: [] },
        ];
      case "equivGravity":
        return [
          { label: "v 速率 (m/s)", color: "#0e7c66", points: [] },
          { label: "T 绳拉力 (N)", color: "#dc2626", points: [] },
        ];
      case "massEnergy":
        return this.params.mode === 0
          ? [
              { label: "子核速度（示意）", color: "#1d4ed8", points: [] },
              { label: "轻碎片速度（示意）", color: "#dc2626", points: [] },
            ]
          : [
              { label: "γ 相对论", color: "#0e7c66", points: [] },
              { label: "1+½β² 经典", color: "#b45309", points: [] },
            ];
      case "rampLaunch":
        return [
          { label: "v 速率 (m/s)", color: "#0e7c66", points: [] },
          { label: "y 高度 (m)", color: "#1d4ed8", points: [] },
        ];
      case "bulletPlank":
        return [
          { label: "v 物块+子弹 (m/s)", color: "#1d4ed8", points: [] },
          { label: "v 木板 (m/s)", color: "#b45309", points: [] },
        ];
      case "paperTape":
        return [
          { label: "v 速度 (m/s)", color: "#1d4ed8", points: [] },
          { label: "x 位移 (m)", color: "#0e7c66", points: [] },
        ];
      case "newton2":
        return [
          { label: "v 速度 (m/s)", color: "#1d4ed8", points: [] },
          { label: "a 加速度 (m/s²)", color: "#dc2626", points: [] },
        ];
      case "mechEnergy":
        return [
          { label: "v 实测 (m/s)", color: "#1d4ed8", points: [] },
          { label: "v 理论(无阻力) (m/s)", color: "#94a3b8", points: [] },
        ];
      case "momentumExp":
        return [
          { label: "v₁ (m/s)", color: "#1d4ed8", points: [] },
          { label: "v₂ (m/s)", color: "#b45309", points: [] },
        ];
      case "elevator":
        return [
          { label: "视重 N (N)", color: "#0e7c66", points: [] },
          { label: "v 速度 (m/s)", color: "#1d4ed8", points: [] },
        ];
      case "enginePower":
        return [
          { label: "v 速度 (m/s)", color: "#1d4ed8", points: [] },
          { label: "a 加速度 (m/s²)", color: "#dc2626", points: [] },
        ];
      case "wave":
        return [
          { label: "探针位移 y (m)", color: "#0e7c66", points: [] },
          { label: "探针速度 v (m/s)", color: "#1d4ed8", points: [] },
        ];
      case "magnet":
        return [
          { label: "v 速率 (m/s)", color: "#0e7c66", points: [] },
          { label: "vy 竖直分量 (m/s)", color: "#9333ea", points: [] },
        ];
      case "emind":
        return [
          { label: "v 棒速 (m/s)", color: "#0e7c66", points: [] },
          { label: "I 感应电流 (A)", color: "#dc2626", points: [] },
        ];
      case "gas":
        return [
          { label: "P 压强 (kPa)", color: "#dc2626", points: [] },
          { label: "V 体积 (L)", color: "#0e7c66", points: [] },
        ];
      case "optics":
        return [
          { label: "sinθ₁ (入射)", color: "#0e7c66", points: [] },
          { label: "sinθ₂ (折射)", color: "#1d4ed8", points: [] },
        ];
      case "photo":
        return [
          { label: "hν 光子能量 (eV)", color: "#7c3aed", points: [] },
          { label: "EK 最大初动能 (eV)", color: "#dc2626", points: [] },
        ];
    }
  }

  reset() {
    this.state = this.initialState();
    this.series = this.emptySeries();
    this.acc = 0;
    this.lastPush = -1;
    this.running = false;
    this.history = [structuredClone(this.state)];
    this.lastSnapT = -1;
    this.slowUntil = -1;
    this.eventTag = null;
  }

  setParam(key: string, value: number) {
    this.params[key] = value;
  }

  private step(dt: number) {
    switch (this.scenario.kind) {
      case "freeFall":
        this.stepFreeFall(dt);
        break;
      case "inclinedPlane":
        this.stepIncline(dt);
        break;
      case "projectile":
        this.stepProjectile(dt);
        break;
      case "spring":
        this.stepSpring(dt);
        break;
      case "pendulum":
        this.stepPendulum(dt);
        break;
      case "orbit":
        this.stepOrbit(dt);
        break;
      case "paperTape":
        this.stepPaperTape(dt);
        break;
      case "newton2":
        this.stepNewton2(dt);
        break;
      case "mechEnergy":
        this.stepMechEnergy(dt);
        break;
      case "momentumExp":
        this.stepMomentumExp(dt);
        break;
      case "elevator":
        this.stepElevator(dt);
        break;
      case "enginePower":
        this.stepEnginePower(dt);
        break;
      case "wave":
        this.stepWave(dt);
        break;
      case "magnet":
        this.stepMagnet(dt);
        break;
      case "emind":
        this.stepEmind(dt);
        break;
      case "gas":
        this.stepGas(dt);
        break;
      case "optics":
        this.stepOptics(dt);
        break;
      case "photo":
        this.stepPhoto(dt);
        break;
      case "collision":
        this.stepCollision(dt);
        break;
      case "conveyor":
        this.stepConveyor(dt);
        break;
      case "plank":
        this.stepPlank(dt);
        break;
      case "verticalCircle":
        this.stepCircle(dt);
        break;
      case "alternatingField":
        this.stepAltField(dt);
        break;
      case "velocitySelector":
        this.stepSelector(dt);
        break;
      case "equivGravity":
        this.stepEquiv(dt);
        break;
      case "massEnergy":
        this.stepMassEnergy(dt);
        break;
      case "rampLaunch":
        this.stepRamp(dt);
        break;
      case "bulletPlank":
        this.stepPlank(dt); // 与板块同一状态机（子弹质量并入物块）
        break;
    }
  }

  private stepFreeFall(dt: number) {
    const st = this.state as FreeFallState;
    const { m, b, g } = this.params;
    st.t += dt;
    if (st.landTA === null) {
      st.vA -= g * dt;
      st.yA += st.vA * dt;
      if (st.yA <= 0) {
        st.yA = 0;
        st.landTA = st.t;
        st.vA = 0;
      }
    }
    if (st.landTB === null) {
      const aB = -g - (b / m) * st.vB;
      st.vB += aB * dt;
      st.yB += st.vB * dt;
      if (st.yB <= 0) {
        st.yB = 0;
        st.landTB = st.t;
        st.vB = 0;
      }
    }
    if (st.landTA !== null && st.landTB !== null) this.running = false;
  }

  private stepIncline(dt: number) {
    const st = this.state as InclineState;
    const { theta, mu, g } = this.params;
    const mus = this.params.mus ?? mu; // 静摩擦因数（默认=动摩擦，行为不变）
    st.t += dt;
    const th = (theta * Math.PI) / 180;
    const gPar = g * Math.sin(th);
    const gPerp = g * Math.cos(th);
    const holds = Math.abs(gPar) <= mus * gPerp + 1e-9; // 自锁判据用静摩擦 μs
    if (st.sliding && Math.abs(st.v) < 1e-6 && holds) {
      st.sliding = false;
      st.v = 0;
      st.a = 0;
    } else if (!st.sliding && holds) {
      st.a = 0;
      st.v = 0;
    } else {
      st.sliding = true;
      const dir = Math.abs(st.v) > 1e-6 ? Math.sign(st.v) : Math.sign(gPar) || 1;
      st.a = gPar - dir * mu * gPerp; // 滑动后用动摩擦 μ
      st.v += st.a * dt;
      st.s += st.v * dt;
      if (st.s <= 0) {
        st.s = 0;
        if (st.v < 0) st.v = 0;
      }
      if (st.s >= PLANE_LEN) {
        st.s = PLANE_LEN;
        st.v = 0;
        st.a = 0;
        st.done = true;
        this.running = false;
      }
    }
  }

  /**
   * 平抛：水平匀速 + 竖直自由落体（可选二次空气阻力 F=kv²）；
   * 落地按恢复系数 e 反弹（真实材料库）→ 反弹结束后转地面滑行（μ地 摩擦减速）→ 停止
   */
  private stepProjectile(dt: number) {
    const st = this.state as ProjectileState;
    const { g, v0, e, m } = this.params;
    const kd = this.params.k ?? 0;
    const mug = this.params.mug ?? 0;
    if (st.stopped) return;
    st.t += dt;
    if (!st.landed) {
      if (kd > 0) {
        // 二次空气阻力：F=kv²，方向与速度相反（k 已折算 ½ρCdA，单位 kg/m）
        const v = Math.hypot(st.vx, st.vy);
        if (v > 1e-9) {
          const dec = (kd * v) / m;
          st.vx -= dec * st.vx * dt;
          st.vy += (-g - dec * st.vy) * dt;
        }
      } else {
        st.vx = v0; // 初速度可即时调整（无阻力时水平方向匀速）
        st.vy -= g * dt;
      }
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      if (st.y <= 0) {
        st.y = 0;
        const impact = -st.vy; // 落地速率
        const rest = e ?? 0;
        if (st.firstLandX === null) st.firstLandX = st.x; // 理论射程看首次落点
        if (rest > 0.05 && impact > 0.8 && st.bounces < 3) {
          // 牛顿碰撞定律：vy' = e·|vy|，损失的能量转入形变/声/热
          st.eLoss += 0.5 * (impact * impact - (impact * rest) ** 2);
          st.vy = impact * rest;
          st.bounces += 1;
          this.pulse(`第 ${st.bounces} 次落地反弹`, 0.3);
        } else {
          st.landed = true;
          st.sliding = mug > 0.01; // 有地面摩擦 → 继续滑行（多过程真实链）
          if (st.sliding) this.pulse("落地 → 地面滑行", 0.3);
          else this.running = false;
        }
      }
    } else {
      // 地面滑行段：a=μg 恒定减速，直到停止（或滑出画面）
      const decel = mug * g;
      st.slideDist += Math.abs(st.vx) * dt;
      if (Math.abs(st.vx) <= decel * dt) st.vx = 0;
      else st.vx -= Math.sign(st.vx) * decel * dt;
      st.vy = 0;
      st.y = 0;
      st.x += st.vx * dt;
      if (st.vx === 0 || st.x > 60) {
        st.stopped = true;
        this.running = false;
      }
    }
  }

  /** 半隐式欧拉（辛积分）：振荡系统长时间不丢能量的关键 */
  private stepSpring(dt: number) {
    const st = this.state as SpringState;
    const { k, m, c } = this.params;
    st.t += dt;
    const a = (-k * st.x - c * st.v) / m;
    st.v += a * dt;
    st.x += st.v * dt;
  }

  /** 打点计时器节拍：每 1/f 秒在纸带上打一个点（while 吸收 dt 抖动不丢拍） */
  private tapeDots(dots: number[], cap: number, coord: number) {
    const st = this.state as unknown as { t: number; private_lastDotT: number };
    const f = this.params.f as number;
    while (st.t - st.private_lastDotT >= 1 / f) {
      st.private_lastDotT += 1 / f;
      if (dots.length < cap) dots.push(coord);
      else return;
    }
  }

  private stepPaperTape(dt: number) {
    const st = this.state as PaperTapeState;
    if (st.dots.length >= 24) return; // 纸带打满自动停
    const { a, v0 } = this.params;
    st.t += dt;
    // 匀加速解析解（不用欧拉积分：逐差法教学要求数字干净，无积分滞后误差）
    st.v = v0 + a * st.t;
    st.x = v0 * st.t + 0.5 * a * st.t * st.t;
    this.tapeDots(st.dots, 24, st.x);
  }

  private stepNewton2(dt: number) {
    const st = this.state as Newton2State;
    const { m, m0, mu, g } = this.params;
    st.t += dt;
    // 精确整体动力学：a = (m0·g − μmg)/(m+m0)；拉不动（驱动力≤最大静摩擦近似）则静止
    const drive = m0 * g - mu * m * g;
    st.a = drive > 0 ? drive / (m + m0) : 0;
    st.v += st.a * dt;
    st.x += st.v * dt;
  }

  private stepMechEnergy(dt: number) {
    const st = this.state as MechEnergyState;
    if (st.dots.length >= 24) return; // 纸带打满自动停
    const { m, f0, g } = this.params;
    st.t += dt;
    const aNet = g - f0 / m; // 恒定阻力（限位孔摩擦）→ a = g − f0/m（解析解，无积分滞后）
    st.v = aNet * st.t;
    st.d = 0.5 * aNet * st.t * st.t;
    this.tapeDots(st.dots, 24, st.d);
  }

  private stepMomentumExp(dt: number) {
    const st = this.state as MomentumExpState;
    const { m1, m2, e } = this.params;
    st.t += dt;
    st.x1 += st.v1 * dt;
    st.x2 += st.v2 * dt;
    if (st.phase === "before" && st.x2 - st.x1 <= 0.3) {
      // 一维碰撞（恢复系数 e）：u1 = [m1v1+m2v2−e·m2(v1−v2)]/(m1+m2)
      const v1 = st.v1;
      const v2 = st.v2;
      st.v1 = (m1 * v1 + m2 * v2 - e * m2 * (v1 - v2)) / (m1 + m2);
      st.v2 = st.v1 + e * (v1 - v2);
      st.phase = "after";
      st.pAfter = m1 * st.v1 + m2 * st.v2;
      st.ekAfter = 0.5 * m1 * st.v1 * st.v1 + 0.5 * m2 * st.v2 * st.v2;
      this.pulse("滑块碰撞", 0.3);
    }
  }

  private stepElevator(dt: number) {
    const st = this.state as ElevatorState;
    const { a1, t1 } = this.params;
    st.t += dt;
    if (st.phase === "accel") {
      st.aEff = a1;
      st.v += a1 * dt;
      st.y += st.v * dt;
      if (st.t >= t1) st.phase = "cruise";
    } else if (st.phase === "cruise") {
      st.aEff = 0;
      st.y += st.v * dt;
      if (st.t >= 2 * t1) st.phase = "decel";
    } else if (st.phase === "decel") {
      st.aEff = -a1;
      st.v -= a1 * dt;
      st.y += st.v * dt;
      if (st.v <= 0) {
        st.v = 0;
        st.aEff = 0;
        st.phase = "done";
      }
    } else {
      st.aEff = 0;
    }
  }

  private stepEnginePower(dt: number) {
    const st = this.state as EnginePowerState;
    const { mode, P, m, f, a0 } = this.params;
    const Pw = P * 1e4; // 滑杆单位 ×10⁴ W → SI
    st.t += dt;
    if (mode === 0) {
      // 恒功率：F = P/v（v→0 时钳制防炸），a = (F−f)/m，v→vmax = P/f
      st.phase = "constP";
      const vSafe = Math.max(st.v, 0.5);
      st.F = Math.min(Pw / vSafe, 5 * f);
    } else {
      // 恒加速度启动：F = m·a0 + f 直到 v 达 P/(m·a0+f)，之后切恒功率
      const vSwitch = Pw / (m * a0 + f);
      if (st.phase === "constA" && st.v < vSwitch) {
        st.F = m * a0 + f;
      } else {
        st.phase = "constP";
        st.F = Math.min(Pw / Math.max(st.v, 0.5), 5 * f);
      }
    }
    st.a = (st.F - f) / m;
    st.v += st.a * dt;
    if (st.v < 0) st.v = 0;
    st.x += st.v * dt;
  }

  private stepWave(dt: number) {
    const st = this.state as WaveState;
    const { lambda, f, A } = this.params;
    const PROBE_X = 3.0; // 探针质点固定位置（m）
    st.t += dt;
    const ph = (2 * Math.PI * (PROBE_X / lambda - f * st.t));
    st.probeY = A * Math.sin(ph);
    st.probeV = -A * 2 * Math.PI * f * Math.cos(ph);
  }

  /** 有界磁场圆周：匀速圆周运动有闭式解——每步把位矢与速度绕圆心精确旋转 ωdt，圆弧零累积漂移 */
  private stepMagnet(dt: number) {
    const st = this.state as MagnetState;
    const { v, B, qm, theta } = this.params;
    // 滑杆实时生效：参数变化即按新参数重新入射（等效 reset，不打断运行）
    const omega = qm * B;
    if (Math.abs(st.omega - omega) > 1e-12 || Math.abs(Math.hypot(st.vx, st.vy) - v) > 1e-9) {
      const th = (theta * Math.PI) / 180;
      st.omega = omega;
      st.R = v / omega;
      st.t = 0;
      st.x = 0;
      st.y = 0;
      st.vx = v * Math.cos(th);
      st.vy = v * Math.sin(th);
      st.phase = "inField";
      st.exitX = null;
      st.trail = [];
      st.private_lastTrailT = 0;
    }
    if (st.phase !== "inField") return;
    st.t += dt;
    const phi = st.omega * dt;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    // 圆心 C = (x + vy/ω, y − vx/ω)（相对位矢 = −(vy,−vx)/ω，指向圆心即受力方向）
    const cx = st.x + st.vy / st.omega;
    const cy = st.y - st.vx / st.omega;
    const rx = st.x - cx;
    const ry = st.y - cy;
    // 顺时针旋转（B 垂直纸面向外 + q>0 时速度顺时针进动）
    const nrx = rx * c + ry * s;
    const nry = -rx * s + ry * c;
    const nx = nrx + cx;
    const ny = nry + cy;
    const nvx = st.vx * c + st.vy * s;
    const nvy = -st.vx * s + st.vy * c;
    // 越界检测（世界坐标 y = cy + r'y 落到边界下方）：线性插值求出射点
    const wyOld = cy + ry;
    const wyNew = cy + nry;
    if (wyNew <= 0 && wyOld > 0) {
      const frac = wyOld / (wyOld - wyNew);
      st.exitX = rx + frac * (nrx - rx) + cx;
      st.phase = "exited";
      st.x = st.exitX;
      st.y = 0;
      st.vx = nvx;
      st.vy = nvy;
      this.pulse("射出磁场", 0.4);
      return;
    }
    st.x = nx;
    st.y = ny;
    st.vx = nvx;
    st.vy = nvy;
    if (st.t - st.private_lastTrailT >= 0.05) {
      st.trail.push([st.x, st.y]);
      if (st.trail.length > 600) st.trail.shift();
      st.private_lastTrailT = st.t;
    }
  }

  /** 电磁感应导体棒：dv/dt=(F−k·v)/m 是线性 ODE，每步用闭式指数解（数值上精确命中 v∞ 与停止） */
  private stepEmind(dt: number) {
    const st = this.state as EmindState;
    const { mode, F, B, L, R, m } = this.params;
    const BL = B * L;
    const bl2 = BL * BL;
    const tau = (m * R) / bl2; // 时间常数 τ = mR/(B²L²)
    const vInf = mode === 1 ? (F * R) / bl2 : 0; // 恒力末速 v∞ = FR/(B²L²)
    st.t += dt;
    const decay = Math.exp(-dt / tau);
    const vNew = vInf + (st.v - vInf) * decay;
    // 精确位移：∫(v∞+(v−v∞)e^(−t/τ))dt = v∞·dt + (v−v∞)·τ·(1−e^(−dt/τ))
    st.x += vInf * dt + (st.v - vInf) * tau * (1 - decay);
    // 电荷量/热量用梯形积分（v 每步精确，误差仅梯形二阶小量）
    const i0 = (BL * st.v) / R;
    const i1 = (BL * vNew) / R;
    st.q += ((i0 + i1) / 2) * dt;
    st.heat += (((i0 * i0 + i1 * i1) / 2) * R) * dt;
    st.v = vNew;
    st.emf = BL * st.v;
    st.i = i1;
    st.fa = (bl2 * st.v) / R;
    // 导轨有限长（渲染区约 6.5m）：滑出即停
    if (st.x > 6.5) {
      st.x = 6.5;
      this.running = false;
      this.pulse("滑出导轨末端", 0.4);
    }
  }

  /** 理想气体准静态过程：目标态由模式决定，T/V 以 τ=0.5s 弛豫；P=nRT/V 每步精确重算 */
  private stepGas(dt: number) {
    const st = this.state as GasState;
    const { mode, n, T, V } = this.params;
    st.t += dt;
    let tT = T;
    let tV = V;
    if (mode === 0) tT = st.T0; // 等温：锁 reset 温度，只响应 V 滑杆
    else if (mode === 1) tV = st.V0 * (T / st.T0); // 等压：V=V₀·T/T₀，只响应 T 滑杆
    else tV = st.V0; // 等容：锁 reset 体积，只响应 T 滑杆
    const rel = Math.min(1, 2 * dt);
    st.T += (tT - st.T) * rel;
    st.V += (tV - st.V) * rel;
    st.P = (n * GAS_R * st.T) / st.V; // V 以 L 计时结果恰为 kPa
  }

  /** 光的折射：无积分过程，滑杆参数即时重算斯涅尔定律与全反射判定 */
  private stepOptics(dt: number) {
    const st = this.state as OpticsState;
    const { n1, n2, theta1 } = this.params;
    st.t += dt;
    const th1 = (theta1 * Math.PI) / 180;
    st.sin1 = Math.sin(th1);
    st.sin2 = Math.min(1, (n1 * st.sin1) / n2);
    st.thetaC = n1 > n2 ? Math.asin(n2 / n1) : null;
    st.tir = n1 > n2 && st.sin1 > n2 / n1 + 1e-12;
    st.theta2 = st.tir ? 0 : Math.asin(st.sin2);
  }

  /** 光电效应：EK=hν−W₀ 精确解，count 为 ∝ 光强的示意计数 */
  private stepPhoto(dt: number) {
    const st = this.state as PhotoState;
    const { W0, nu, I } = this.params;
    st.t += dt;
    st.eph = PHOTO_H_EV * nu * 1e14;
    st.ek = Math.max(0, st.eph - W0);
    st.emitted = st.ek > 0;
    st.nu0 = W0 / PHOTO_H_EV;
    if (st.emitted) st.count += I * 12 * dt;
  }

  private stepPendulum(dt: number) {
    const st = this.state as PendulumState;
    const { L, g } = this.params;
    st.t += dt;
    // 半隐式欧拉：α = -(g/L)·sinθ（精确非线性，大摆角不失真）
    st.omega += (-(g / L) * Math.sin(st.theta)) * dt;
    st.theta += st.omega * dt;
    // 实测周期：同向（omega<0）经过平衡位置 θ 过零的间隔
    if (st.private_prevTheta * st.theta <= 0 && st.private_prevTheta !== st.theta) {
      if (st.omega < 0) {
        if (st.private_lastSameCrossT !== null) st.period = st.t - st.private_lastSameCrossT;
        st.private_lastSameCrossT = st.t;
      }
    }
    st.private_prevTheta = st.theta;
  }

  private stepOrbit(dt: number) {
    const st = this.state as OrbitState;
    if (st.phase !== "orbit") return;
    const mu = this.params.g * EARTH_R * EARTH_R;
    st.t += dt;
    // velocity Verlet（二阶辛积分）：半隐式欧拉对开普勒轨道一圈进动达 ~7%，不可用
    let r = Math.hypot(st.x, st.y) || 1e-9;
    let acc = -mu / (r * r * r);
    st.vx += (acc * st.x * dt) / 2;
    st.vy += (acc * st.y * dt) / 2;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    r = Math.hypot(st.x, st.y) || 1e-9;
    acc = -mu / (r * r * r);
    st.vx += (acc * st.x * dt) / 2;
    st.vy += (acc * st.y * dt) / 2;
    if (r - st.private_lastTrailT >= st.trailCadence) {
      st.trail.push([st.x, st.y]);
      if (st.trail.length > 900) st.trail.shift();
      st.private_lastTrailT = r;
    }
    if (r <= EARTH_R) {
      st.phase = "crashed";
      this.running = false;
      this.pulse("卫星坠入大气层", 0.5);
    } else if (r > 40 * EARTH_R) {
      st.phase = "escaped";
      this.running = false;
      this.pulse("达到逃逸速度，飞离地球", 0.5);
    }
  }

  private stepCollision(dt: number) {
    const st = this.state as CollisionState;
    const { m1, m2, e } = this.params;
    st.t += dt;
    if (!st.collided) {
      st.v1 = this.params.v1; // 碰前初速度可即时调整
      st.v2 = this.params.v2;
    }
    st.x1 += st.v1 * dt;
    st.x2 += st.v2 * dt;
    const gap = st.x2 - st.x1 - (ballRadius(m1) + ballRadius(m2));
    if (!st.collided && gap <= 0 && st.v1 - st.v2 > 0) {
      // 一维碰撞解算：恢复系数 e 定义，动量恒守恒
      const p = m1 * st.v1 + m2 * st.v2;
      const ek = 0.5 * m1 * st.v1 ** 2 + 0.5 * m2 * st.v2 ** 2;
      const v1n = (p + m2 * e * (st.v2 - st.v1)) / (m1 + m2);
      const v2n = (p + m1 * e * (st.v1 - st.v2)) / (m1 + m2);
      st.v1 = v1n;
      st.v2 = v2n;
      st.collided = true;
      st.pBefore = p;
      st.ekBefore = ek;
      st.pAfter = m1 * st.v1 + m2 * st.v2;
      st.ekAfter = 0.5 * m1 * st.v1 ** 2 + 0.5 * m2 * st.v2 ** 2;
      this.pulse("碰撞瞬间", 0.4); // 自动慢放：看清动量交换的瞬间
      // 位置修正：按质心比例推开重叠部分
      const overlap = -gap;
      st.x1 -= overlap * (m2 / (m1 + m2));
      st.x2 += overlap * (m1 / (m1 + m2));
    }
    if (st.x1 < -0.4 || st.x2 > 4.4) this.running = false;
  }

  /** 传送带模型：摩擦力方向由相对速度决定，共速后突变为 0 */
  private stepConveyor(dt: number) {
    const st = this.state as ConveyorState;
    const { vb, mu, g } = this.params;
    st.t += dt;
    if (st.phase === "done") return;
    if (st.phase === "sliding") {
      const rel = vb - st.v;
      if (Math.abs(rel) < 1e-4) {
        st.v = vb;
        st.phase = "coasting";
        if (st.tCommon === null) st.tCommon = st.t;
      } else {
        st.slideDist += Math.abs(rel) * dt;
        const vNext = st.v + mu * g * Math.sign(rel) * dt;
        if ((vb - vNext) * rel <= 0) {
          // 恰好追平带速
          st.v = vb;
          st.phase = "coasting";
          if (st.tCommon === null) st.tCommon = st.t;
        } else st.v = vNext;
      }
    } else st.v = vb;
    st.x += st.v * dt;
    if (st.x >= BELT_LEN || st.x <= 0) {
      st.x = Math.min(Math.max(st.x, 0), BELT_LEN);
      st.phase = "done";
      this.running = false;
    }
  }

  /** 交变电场偏转：E(t)=E₀sin(ωt+φ₀)，穿越期相位差 Δφ 决定侧移（多解问题） */
  private stepAltField(dt: number) {
    const st = this.state as AltFieldState;
    const { E0, T, phi0, q, m, L, d } = this.params;
    st.t += dt;
    if (st.result !== "flight") return;
    const omega = (2 * Math.PI) / T;
    const E = E0 * Math.sin(omega * st.t + (phi0 * Math.PI) / 180);
    const aY = (q * E) / m; // μC·V/m ÷ mg = m/s²
    if (!st.exited) {
      st.vy += aY * dt;
      st.y += st.vy * dt;
      st.x += st.vx * dt;
      const yC = altCenterY(d);
      if (st.y <= yC - d / 2 || st.y >= yC + d / 2) {
        st.y = Math.min(Math.max(st.y, yC - d / 2), yC + d / 2);
        st.result = "plate"; // 打在极板上——能否飞出的判定
        this.running = false;
      } else if (st.x >= ALT_X0 + L) {
        st.exited = true;
      }
    } else {
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      const xScreen = ALT_X0 + L + ALT_SCREEN_GAP;
      if (st.x >= xScreen) {
        st.x = xScreen;
        st.screenY = st.y;
        st.result = "screen";
        this.running = false;
      }
    }
  }

  /** 复合场：模式①E+B 速度选择器 ②G+E 等效重力 ③G+E+B（力的单位 μN：μC·V/m、mg·g、μC·T·m/s） */
  private stepSelector(dt: number) {
    const st = this.state as SelectorState;
    const { mode, E, B, q, m } = this.params;
    const g = this.params.g ?? this.scenario.world.g;
    st.t += dt;
    if (st.result !== "flight") return;
    let Fx = 0;
    let Fy = 0;
    if (mode === 0 || mode === 2) {
      Fy += q * E; // 电场力向上
      Fx += q * B * st.vy; // q(v×B)，B 垂直纸面向外
      Fy += -q * B * st.vx;
    }
    if (mode === 1 || mode === 2) Fy -= m * g;
    st.vx += (Fx / m) * dt;
    st.vy += (Fy / m) * dt;
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    if (st.x >= 6.5) {
      st.x = 6.5;
      st.result = "passed";
      this.running = false;
    } else if (st.y <= 0.05 || st.y >= 3.95) {
      st.y = Math.min(Math.max(st.y, 0.05), 3.95);
      st.result = "blocked";
      this.running = false;
    }
  }

  /** 等效重力场圆周：qE=r·mg 向上 → g_eff 沿 y 分量 = g(r−1)；绳松弛转'等效场抛体' */
  private stepEquiv(dt: number) {
    const st = this.state as EquivState;
    const { r, R, model, v0, m } = this.params;
    const g = this.params.g ?? this.scenario.world.g;
    st.t += dt;
    if (st.mode === "done") return;

    if (st.mode === "ballistic") {
      // 脱离后只受恒定合力（重力+电场力）→ 等效场中的抛体
      st.bvy += g * (r - 1) * dt;
      st.bx += st.bvx * dt;
      st.by += st.bvy * dt;
      if (Math.abs(st.bx) > 2.5 || Math.abs(st.by) > 2.5) {
        st.mode = "done";
        this.running = false;
      }
      return;
    }

    const aY = g * (r - 1); // 等效重力加速度（向上为正）
    const vSq = v0 * v0 + 2 * aY * R * (1 - Math.cos(st.phi));
    if (vSq <= 0) {
      // 转折点：解析退回并反向（杆/绳下半圆摆动）
      const oneMinus = Math.min(2, (v0 * v0) / Math.max(2 * Math.abs(aY) * R, 1e-9));
      const phiT = Math.acos(Math.min(1, Math.max(-1, 1 - oneMinus)));
      st.phi = st.dir === 1 ? phiT : 2 * Math.PI - phiT;
      st.dir = st.dir === 1 ? -1 : 1;
      st.v = 0;
      return;
    }
    st.v = st.dir * Math.sqrt(vSq);

    // 绳拉力：T = mv²/R − qE·cosθ + mg·cosθ = mv²/R − mg(r−1)cosθ
    const T = (m * st.v * st.v) / R - m * g * (r - 1) * Math.cos(st.phi);
    if (model === 0 && T < 0) {
      const speed = Math.abs(st.v);
      st.bx = R * Math.sin(st.phi);
      st.by = -R * Math.cos(st.phi);
      st.bvx = speed * Math.cos(st.phi) * st.dir;
      st.bvy = speed * Math.sin(st.phi) * st.dir;
      st.mode = "ballistic";
      return;
    }

    const prev = st.phi;
    const next = st.phi + (st.v * dt) / R;
    st.phi = ((next % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (st.dir === 1 && prev < Math.PI && st.phi >= Math.PI) st.passedTop = true;
  }

  /**
   * 斜面-平抛衔接：先判会不会滑（或选实心球纯滚动）→ 底端水平抛出（可选空气阻力）
   * → 落地反弹 → 地面滑行到停（会不会掉、掉在哪、滑多远）
   */
  private stepRamp(dt: number) {
    const st = this.state as RampState;
    const { theta, mu, h, H, g, e } = this.params;
    const kd = this.params.k ?? 0;
    const m = this.params.m;
    st.t += dt;
    if (st.phase === "static" || st.phase === "landed") return;
    const rad = (theta * Math.PI) / 180;
    const xL = h / Math.tan(rad); // 斜面水平跨度（也是发射点 x）
    if (st.phase === "sliding") {
      if ((this.params.mode ?? 0) === 1) {
        // 实心球纯滚动：静摩擦不做功（无摩擦损耗），a = g·sinθ/(1+2/5) = (5/7)g·sinθ
        st.v += ((g * Math.sin(rad)) / 1.4) * dt;
        st.s += st.v * dt;
      } else {
        const a = g * (Math.sin(rad) - mu * Math.cos(rad));
        if (a <= 0) {
          st.phase = "static"; // tanθ≤μ：静止，不会掉落
          this.running = false;
          return;
        }
        st.v += a * dt;
        st.s += st.v * dt;
      }
      if (st.s >= h / Math.sin(rad)) {
        st.s = h / Math.sin(rad);
        st.x = xL;
        st.y = H;
        st.vx = st.v;
        st.vy = 0;
        st.launchT = st.t;
        st.phase = "flying";
        this.pulse("离开斜面瞬间", 0.3);
      }
      return;
    }
    if (st.phase === "ground") {
      // 地面滑行段：μ 摩擦减速到停止（或滑出画面）
      st.slideDist += Math.abs(st.vx) * dt;
      const decel = mu * g;
      if (Math.abs(st.vx) <= decel * dt) st.vx = 0;
      else st.vx -= Math.sign(st.vx) * decel * dt;
      st.vy = 0;
      st.y = 0;
      st.x += st.vx * dt;
      st.trail.push([st.x, st.y]);
      if (st.vx === 0 || st.x > 18) {
        st.phase = "landed";
        this.running = false;
      }
      return;
    }
    // 平抛阶段（含落地反弹；可选二次空气阻力）
    if (kd > 0) {
      const v = Math.hypot(st.vx, st.vy);
      if (v > 1e-9) {
        const dec = (kd * v) / m;
        st.vx -= dec * st.vx * dt;
        st.vy += (-g - dec * st.vy) * dt;
      }
    } else {
      st.vy -= g * dt;
    }
    st.x += st.vx * dt;
    st.y += st.vy * dt;
    st.trail.push([st.x, st.y]);
    if (st.y <= 0) {
      st.y = 0;
      if (st.range === null) st.range = st.x - xL; // 射程以首次落点为准
      const impact = -st.vy;
      const rest = e ?? 0.3;
      if (rest > 0.05 && impact > 0.8 && st.bounces < 3) {
        st.eLoss += 0.5 * (impact * impact - (impact * rest) ** 2);
        st.vy = impact * rest;
        st.bounces += 1;
        this.pulse(`第 ${st.bounces} 次落地反弹`, 0.3);
      } else {
        // 反弹结束 → 转地面滑行（μ>0 时），否则就地停
        if (mu > 0.01 && st.vx > 0.05) {
          st.phase = "ground";
        } else {
          st.phase = "landed";
          this.running = false;
        }
      }
    }
  }

  /** 质能方程：模式①衰变两碎片反向飞出（示意比例）；模式②静态相对论计算 */
  private stepMassEnergy(dt: number) {
    const st = this.state as MassEnergyState;
    st.t += dt;
  }

  private pushSeries() {
    const st = this.state;
    // 轨道尺度曲线放粗采样（1/30 s 采样在千秒轨道上没有意义）
    const cadence = this.scenario.kind === "orbit" ? 5 : 1 / 30;
    if (st.t - this.lastPush < cadence) return;
    this.lastPush = st.t;
    const cap = <T,>(arr: T[]) => {
      if (arr.length > SERIES_CAP) arr.splice(0, arr.length - SERIES_CAP);
    };
    switch (st.kind) {
      case "freeFall":
        this.series[0].points.push({ t: st.t, y: st.vA });
        this.series[1].points.push({ t: st.t, y: st.vB });
        break;
      case "inclinedPlane":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: st.a });
        break;
      case "projectile":
        this.series[0].points.push({ t: st.t, y: st.vx });
        this.series[1].points.push({ t: st.t, y: st.vy });
        st.trail.push([st.x, st.y]);
        if (st.trail.length > 800) st.trail.shift();
        break;
      case "spring":
        this.series[0].points.push({ t: st.t, y: st.x });
        this.series[1].points.push({ t: st.t, y: st.v });
        break;
      case "pendulum":
        this.series[0].points.push({ t: st.t, y: (st.theta * 180) / Math.PI });
        this.series[1].points.push({ t: st.t, y: st.omega * this.params.L });
        break;
      case "orbit":
        this.series[0].points.push({ t: st.t, y: (Math.hypot(st.x, st.y) - EARTH_R) / 1000 });
        this.series[1].points.push({ t: st.t, y: Math.hypot(st.vx, st.vy) / 1000 });
        break;
      case "paperTape":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: st.x });
        break;
      case "newton2":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: st.a });
        break;
      case "mechEnergy":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: Math.sqrt(2 * (this.params.g as number) * st.d) });
        break;
      case "momentumExp":
        this.series[0].points.push({ t: st.t, y: st.v1 });
        this.series[1].points.push({ t: st.t, y: st.v2 });
        break;
      case "elevator": {
        const { m, g } = this.params;
        this.series[0].points.push({ t: st.t, y: m * (g + st.aEff) });
        this.series[1].points.push({ t: st.t, y: st.v });
        break;
      }
      case "enginePower":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: st.a });
        break;
      case "wave":
        this.series[0].points.push({ t: st.t, y: st.probeY });
        this.series[1].points.push({ t: st.t, y: st.probeV });
        break;
      case "magnet":
        this.series[0].points.push({ t: st.t, y: Math.hypot(st.vx, st.vy) });
        this.series[1].points.push({ t: st.t, y: st.vy });
        break;
      case "emind":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: st.i });
        break;
      case "gas":
        this.series[0].points.push({ t: st.t, y: st.P });
        this.series[1].points.push({ t: st.t, y: st.V });
        break;
      case "optics":
        this.series[0].points.push({ t: st.t, y: st.sin1 });
        this.series[1].points.push({ t: st.t, y: st.tir ? 0 : st.sin2 });
        break;
      case "photo":
        this.series[0].points.push({ t: st.t, y: st.eph });
        this.series[1].points.push({ t: st.t, y: st.ek });
        break;
      case "collision":
        this.series[0].points.push({ t: st.t, y: st.v1 });
        this.series[1].points.push({ t: st.t, y: st.v2 });
        break;
      case "conveyor":
        this.series[0].points.push({ t: st.t, y: st.v });
        this.series[1].points.push({ t: st.t, y: this.params.vb });
        break;
      case "plank":
        this.series[0].points.push({ t: st.t, y: st.vb });
        this.series[1].points.push({ t: st.t, y: st.vp });
        break;
      case "verticalCircle":
        this.series[0].points.push({ t: st.t, y: Math.abs(st.v) });
        this.series[1].points.push({
          t: st.t,
          y:
            st.mode === "circular"
              ? (this.params.m * st.v * st.v) / this.params.R +
                this.params.m * this.params.g * Math.cos(st.phi)
              : 0,
        });
        break;
      case "alternatingField": {
        const { E0, T, phi0, q, m } = this.params;
        const E = E0 * Math.sin(((2 * Math.PI) / T) * st.t + (phi0 * Math.PI) / 180);
        this.series[0].points.push({ t: st.t, y: st.vy });
        this.series[1].points.push({ t: st.t, y: (q * E) / m });
        break;
      }
      case "velocitySelector":
        this.series[0].points.push({ t: st.t, y: st.vx });
        this.series[1].points.push({ t: st.t, y: st.vy });
        break;
      case "equivGravity": {
        const { r, R, m } = this.params;
        const g = this.params.g ?? this.scenario.world.g;
        this.series[0].points.push({ t: st.t, y: Math.abs(st.v) });
        this.series[1].points.push({
          t: st.t,
          y:
            st.mode === "circular"
              ? (m * st.v * st.v) / R - m * g * (r - 1) * Math.cos(st.phi)
              : 0,
        });
        break;
      }
      case "massEnergy":
        if (this.params.mode === 0) {
          const { A, A1 } = this.params;
          const A2 = Math.max(1, A - A1);
          this.series[0].points.push({ t: st.t, y: (3 * A2) / A1 }); // 示意速度与真实值成反比于质量
          this.series[1].points.push({ t: st.t, y: 3 });
        } else {
          const beta = this.params.beta;
          const gamma = 1 / Math.sqrt(1 - beta * beta);
          this.series[0].points.push({ t: st.t, y: gamma });
          this.series[1].points.push({ t: st.t, y: 1 + 0.5 * beta * beta });
        }
        break;
      case "rampLaunch": {
        const { theta, h, H } = this.params;
        const rad = (theta * Math.PI) / 180;
        const flying = st.phase === "flying" || st.phase === "ground" || st.phase === "landed";
        const speed = flying ? Math.hypot(st.vx, st.vy) : st.v;
        const y = flying ? st.y : H + h - st.s * Math.sin(rad);
        this.series[0].points.push({ t: st.t, y: speed });
        this.series[1].points.push({ t: st.t, y });
        if (flying) {
          st.trail.push([st.x, st.y]);
          if (st.trail.length > 800) st.trail.shift();
        }
        break;
      }
      case "bulletPlank":
        this.series[0].points.push({ t: st.t, y: st.vb });
        this.series[1].points.push({ t: st.t, y: st.vp });
        break;
    }
    for (const s of this.series) cap(s.points);
  }

  /** 固定步长循环：渲染帧率可变，仿真永远按 FIXED_DT 前进；慢放窗口内倍率降到 0.12 */
  tick(dtReal: number) {
    if (!this.running) return;
    // 轨道实验的时间尺度在千秒级：内置 240× 加速（LEO 一圈约 23s 实际时长），慢放仍生效
    const ts = this.scenario.kind === "orbit" ? 240 : 1;
    const eff = (this.slowActive ? 0.12 : this.scale) * ts;
    this.acc += Math.min(dtReal, 0.1) * eff;
    let n = 0;
    // 轨道尺度快照放粗到 5 仿真秒一份（2700 份 ≈ 2.4 圈 LEO）
    const snapCadence = this.scenario.kind === "orbit" ? 5 : 1 / 30;
    while (this.acc >= FIXED_DT && n < MAX_STEPS_PER_FRAME) {
      this.step(FIXED_DT);
      // 时间轴快照：约 30Hz 记一份（上限 2700 份 = 90s 仿真）
      const t = (this.state as { t: number }).t;
      if (t - this.lastSnapT >= snapCadence) {
        this.history.push(structuredClone(this.state));
        if (this.history.length > 2700) this.history.shift();
        this.lastSnapT = t;
      }
      this.acc -= FIXED_DT;
      n++;
    }
    if (!this.slowActive && this.eventTag !== null) this.eventTag = null;
    this.pushSeries();
  }

  stepOnce() {
    this.step(FIXED_DT);
    this.pushSeries();
  }

  /** 教学受力图：由分析层自算，引擎只做积分（与方案第 2 节决策 1 对应） */
  forces(target: "A" | "B" = "A", withResultant = false): Force[] {
    const out: Force[] = [];
    if (this.scenario.kind === "freeFall") {
      const { m, b, g } = this.params;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      if (target === "B" && b > 0) {
        const v = (this.state as FreeFallState).vB;
        out.push({ id: "drag", label: "f阻", vec: [0, -b * v] });
      }
    } else if (this.scenario.kind === "projectile") {
      const { m, g } = this.params;
      const st = this.state as ProjectileState;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      const kd = this.params.k ?? 0;
      if (kd > 0 && !st.landed) {
        // 二次空气阻力 F=kv²，与速度反向
        const v = Math.hypot(st.vx, st.vy);
        out.push({ id: "drag", label: "f阻", vec: [-kd * v * st.vx, -kd * v * st.vy] });
      }
    } else if (this.scenario.kind === "spring") {
      const { k, c } = this.params;
      const st = this.state as SpringState;
      out.push({ id: "spring", label: "F弹", vec: [-k * st.x, 0] });
      if (c > 0 && Math.abs(st.v) > 1e-6)
        out.push({ id: "drag", label: "f阻", vec: [-c * st.v, 0] });
    } else if (this.scenario.kind === "pendulum") {
      const { m, g, L } = this.params;
      const st = this.state as PendulumState;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      // 绳张力 T = mg·cosθ + m·L·ω²（沿绳指向悬点）
      const T = m * g * Math.cos(st.theta) + m * L * st.omega ** 2;
      out.push({ id: "spring", label: "T张", vec: [(-T * Math.sin(st.theta)) / 1, (T * Math.cos(st.theta)) / 1] });
    } else if (this.scenario.kind === "orbit") {
      const st = this.state as OrbitState;
      if (st.phase === "orbit") {
        const mu = this.params.g * EARTH_R * EARTH_R;
        const r = Math.hypot(st.x, st.y) || 1e-9;
        const F = (this.params.m * mu) / (r * r);
        out.push({ id: "gravity", label: "F引", vec: [(-F * st.x) / r, (-F * st.y) / r] });
      }
    } else if (this.scenario.kind === "collision") {
      return []; // 碰撞力是瞬时冲力，用速度矢量与动量读数表达更准确
    } else if (this.scenario.kind === "conveyor") {
      const { m, g, mu, vb } = this.params;
      const st = this.state as ConveyorState;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      out.push({ id: "normal", label: "N", vec: [0, m * g] });
      const rel = vb - st.v;
      if (st.phase === "sliding" && Math.abs(rel) > 1e-4)
        out.push({ id: "friction", label: "f", vec: [Math.sign(rel) * mu * m * g, 0] });
    } else if (this.scenario.kind === "plank" || this.scenario.kind === "bulletPlank") {
      const { m, M, g, mu1, mu2 } = this.params;
      // 子弹情形：物块等效质量 = 木块 + 子弹（与 stepPlank 一致）
      const mBlk = this.scenario.kind === "bulletPlank" ? m + this.params.mb : m;
      const st = this.state as PlankState;
      const eps = 1e-4;
      const rel = st.vb - st.vp;
      const f2max = mu2 * (mBlk + M) * g;
      if (st.phase === "off") {
        // 已掉落地面：物块只受地面摩擦，木板法向只剩 M（物块不在板上了）
        if (target === "A") {
          out.push({ id: "gravity", label: "G", vec: [0, -mBlk * g] });
          out.push({ id: "normal", label: "N", vec: [0, mBlk * g] });
          if (Math.abs(st.vb) > eps)
            out.push({
              id: "friction",
              label: "f地",
              vec: [-Math.sign(st.vb) * mu1 * mBlk * g, 0],
            });
        } else {
          out.push({ id: "gravity", label: "G", vec: [0, -M * g] });
          out.push({ id: "normal", label: "N", vec: [0, M * g] });
          if (Math.abs(st.vp) > eps)
            out.push({ id: "friction", label: "f₂", vec: [-Math.sign(st.vp) * f2max, 0] });
        }
      } else if (target === "B") {
        // 木板受力：物块给的反作用摩擦 f₁' + 地面摩擦 f₂
        let f1: number;
        if (Math.abs(rel) > eps) f1 = Math.sign(rel) * mu1 * mBlk * g;
        else if (Math.abs(st.vb) > eps) f1 = -Math.sign(st.vb) * mu2 * mBlk * g;
        else f1 = 0;
        let f2 = 0;
        if (Math.abs(st.vp) > eps) f2 = -Math.sign(st.vp) * f2max;
        else if (st.phase === "sliding" && f1 !== 0)
          f2 = Math.abs(f1) <= f2max ? -f1 : -Math.sign(f1) * f2max;
        if (f1 !== 0) out.push({ id: "friction", label: "f₁'", vec: [f1, 0] });
        if (f2 !== 0) out.push({ id: "friction", label: "f₂", vec: [f2, 0] });
      } else {
        // 物块受力：重力 + 支持力 + 摩擦 f₁（滑动或共速后的静摩擦）
        out.push({ id: "gravity", label: "G", vec: [0, -mBlk * g] });
        out.push({ id: "normal", label: "N", vec: [0, mBlk * g] });
        let f1: number;
        if (Math.abs(rel) > eps) f1 = -Math.sign(rel) * mu1 * mBlk * g;
        else if (Math.abs(st.vb) > eps) f1 = -Math.sign(st.vb) * mu2 * mBlk * g;
        else f1 = 0;
        if (f1 !== 0) out.push({ id: "friction", label: "f₁", vec: [f1, 0] });
      }
    } else if (this.scenario.kind === "rampLaunch") {
      const { theta, mu, m, g } = this.params;
      const st = this.state as RampState;
      const th = (theta * Math.PI) / 180;
      const kd = this.params.k ?? 0;
      if (st.phase === "flying" || st.phase === "landed") {
        // 飞行段：只受重力（抛体；k>0 时另有空气阻力）
        out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
        if (kd > 0 && st.phase === "flying") {
          const v = Math.hypot(st.vx, st.vy);
          out.push({ id: "drag", label: "f阻", vec: [-kd * v * st.vx, -kd * v * st.vy] });
        }
      } else if (st.phase === "ground") {
        // 地面滑行段：重力/支持力/滑动摩擦（水平，与速度反向）
        out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
        out.push({ id: "normal", label: "N", vec: [0, m * g] });
        if (Math.abs(st.vx) > 1e-6)
          out.push({ id: "friction", label: "f", vec: [-Math.sign(st.vx) * mu * m * g, 0] });
      } else if (st.phase === "sliding" && (this.params.mode ?? 0) === 1) {
        // 纯滚动：静摩擦沿斜面向上，大小 (2/7)mg·sinθ（提供转动力矩，不做功）
        const N = m * g * Math.cos(th);
        const fS = (2 / 7) * m * g * Math.sin(th);
        out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
        out.push({ id: "normal", label: "N", vec: [N * Math.sin(th), N * Math.cos(th)] });
        out.push({
          id: "friction",
          label: "f静",
          vec: [-fS * Math.cos(th), fS * Math.sin(th)],
        });
      } else if (st.phase === "sliding") {
        // 滑动段：G / N / f（沿斜面，方向与运动相反）
        const N = m * g * Math.cos(th);
        out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
        out.push({ id: "normal", label: "N", vec: [N * Math.sin(th), N * Math.cos(th)] });
        out.push({
          id: "friction",
          label: "f",
          vec: [-mu * N * Math.cos(th), mu * N * Math.sin(th)],
        });
      } else {
        // 静止在斜面上：静摩擦恰好平衡重力沿斜面分量
        const N = m * g * Math.cos(th);
        out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
        out.push({ id: "normal", label: "N", vec: [N * Math.sin(th), N * Math.cos(th)] });
        out.push({
          id: "friction",
          label: "f静",
          vec: [m * g * Math.sin(th) * Math.cos(th), -m * g * Math.sin(th) * Math.sin(th)],
        });
      }
    } else if (this.scenario.kind === "verticalCircle") {
      const { R, m, g, model } = this.params;
      const st = this.state as CircleState;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      if (st.mode === "circular") {
        const T = (m * st.v * st.v) / R + m * g * Math.cos(st.phi);
        out.push({
          id: "spring",
          label: model === 0 ? "T绳" : "T杆",
          vec: [T * -Math.sin(st.phi), T * Math.cos(st.phi)],
        });
      }
    } else if (this.scenario.kind === "alternatingField") {
      const { E0, T, phi0, q } = this.params;
      const st = this.state as AltFieldState;
      const E = E0 * Math.sin(((2 * Math.PI) / T) * st.t + (phi0 * Math.PI) / 180);
      out.push({ id: "electric", label: "qE", vec: [0, q * E] }); // μN
    } else if (this.scenario.kind === "velocitySelector") {
      const { mode, E, B, q, m } = this.params;
      const g = this.params.g ?? this.scenario.world.g;
      const st = this.state as SelectorState;
      if (mode === 1 || mode === 2) out.push({ id: "gravity", label: "mg", vec: [0, -m * g] });
      if (mode === 0 || mode === 2) {
        out.push({ id: "electric", label: "qE", vec: [0, q * E] });
        out.push({ id: "magnetic", label: "qvB", vec: [q * B * st.vy, -q * B * st.vx] });
      }
    } else if (this.scenario.kind === "equivGravity") {
      const { r, R, m, model } = this.params;
      const g = this.params.g ?? this.scenario.world.g;
      const st = this.state as EquivState;
      out.push({ id: "gravity", label: "mg", vec: [0, -m * g] });
      out.push({ id: "electric", label: "qE", vec: [0, r * m * g] });
      if (st.mode === "circular") {
        const T = (m * st.v * st.v) / R - m * g * (r - 1) * Math.cos(st.phi);
        out.push({
          id: "spring",
          label: model === 0 ? "T绳" : "T杆",
          vec: [T * -Math.sin(st.phi), T * Math.cos(st.phi)],
        });
      }
    } else if (this.scenario.kind === "massEnergy") {
      return []; // 质能计算用读数与示意图表达，无持续受力
    } else if (this.scenario.kind === "paperTape") {
      const { m, a, g } = this.params;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      out.push({ id: "normal", label: "N", vec: [0, m * g] });
      out.push({ id: "friction", label: "F拉", vec: [m * a, 0] }); // 等效拉力 ma（含纸带阻力不计）
    } else if (this.scenario.kind === "newton2") {
      const { m, a, g } = this.params;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      out.push({ id: "normal", label: "N", vec: [0, m * g] });
      out.push({ id: "friction", label: "T绳", vec: [m * a, 0] }); // T = ma（水平方向合力即绳拉力）
    } else if (this.scenario.kind === "mechEnergy") {
      const { m, f0, g } = this.params;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      if (f0 > 0) out.push({ id: "drag", label: "f阻", vec: [0, f0] }); // 恒定阻力（限位孔摩擦）
    } else if (this.scenario.kind === "momentumExp") {
      const { m1, g } = this.params;
      out.push({ id: "gravity", label: "G", vec: [0, -m1 * g] });
      out.push({ id: "normal", label: "N", vec: [0, m1 * g] }); // 气垫导轨：无摩擦（滑块 1 视角）
    } else if (this.scenario.kind === "elevator") {
      const { m, g } = this.params;
      const st = this.state as ElevatorState;
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      out.push({ id: "normal", label: "N视", vec: [0, m * (g + st.aEff)] });
    } else if (this.scenario.kind === "enginePower") {
      const st = this.state as EnginePowerState;
      out.push({ id: "friction", label: "f阻", vec: [-this.params.f, 0] });
      out.push({ id: "resultant", label: "F牵", vec: [st.F, 0] });
    } else if (this.scenario.kind === "wave") {
      return []; // 波用波形图与探针读数表达，无受力矢量
    } else {
      const st = this.state as InclineState;
      const { theta, mu, m, g } = this.params;
      const th = (theta * Math.PI) / 180;
      const n: [number, number] = [Math.sin(th), Math.cos(th)];
      const u: [number, number] = [-Math.cos(th), Math.sin(th)];
      const d: [number, number] = [Math.cos(th), -Math.sin(th)];
      const N = m * g * Math.cos(th);
      out.push({ id: "gravity", label: "G", vec: [0, -m * g] });
      out.push({ id: "normal", label: "N", vec: [n[0] * N, n[1] * N] });
      const fMag = st.sliding ? mu * N : m * g * Math.sin(th);
      const dir = st.v < -1e-6 ? d : u;
      out.push({ id: "friction", label: "f", vec: [dir[0] * fMag, dir[1] * fMag] });
    }
    if (withResultant) {
      const sum = out.reduce<[number, number]>((a, f) => [a[0] + f.vec[0], a[1] + f.vec[1]], [0, 0]);
      out.push({ id: "resultant", label: "F合", vec: sum });
    }
    return out;
  }

  /** 正交分解：重力 → 沿斜面 + 垂直斜面（虚线分量由渲染层画） */
  decomposeGravity(): { par: [number, number]; perp: [number, number]; theta: number } {
    const { theta, m, g } = this.params;
    const th = (theta * Math.PI) / 180;
    const d: [number, number] = [Math.cos(th), -Math.sin(th)];
    const n: [number, number] = [Math.sin(th), Math.cos(th)];
    const parMag = m * g * Math.sin(th);
    const perpMag = -m * g * Math.cos(th); // 与外法线 n 相反，指向斜面内部
    return { par: [d[0] * parMag, d[1] * parMag], perp: [n[0] * perpMag, n[1] * perpMag], theta: th };
  }

  readout(): ReadoutLine[] {
    if (this.scenario.kind === "freeFall") {
      const st = this.state as FreeFallState;
      const { m, b, g } = this.params;
      const E = m * g * st.yB + 0.5 * m * st.vB * st.vB;
      const landed = st.landTA !== null && st.landTB !== null;
      return [
        { label: "时间 t", value: `${st.t.toFixed(2)} s` },
        { label: "A 无阻力 v", value: `${st.vA.toFixed(2)} m/s` },
        { label: "B 有阻力 v", value: `${st.vB.toFixed(2)} m/s` },
        { label: "B 高度 h", value: `${st.yB.toFixed(2)} m` },
        { label: "落地时间差 Δt", value: landed ? `${(st.landTB! - st.landTA!).toFixed(2)} s` : "—" },
        { label: "B 机械能 E", value: `${E.toFixed(1)} J` },
        { label: "收尾速度 mg/b", value: b > 0 ? `${((m * g) / b).toFixed(2)} m/s` : "b=0 无阻力" },
      ];
    }
    if (this.scenario.kind === "projectile") return this.readoutProjectile();
    if (this.scenario.kind === "elevator") {
      const st = this.state as ElevatorState;
      const { m, g } = this.params;
      const N = m * (g + st.aEff);
      const ratio = N / (m * g);
      const status = st.phase === "done" ? "已停" : ratio > 1.001 ? "⬆ 超重" : ratio < 0.999 ? "⬇ 失重" : "正常";
      return [
        { label: "阶段", value: st.phase === "accel" ? "加速上升" : st.phase === "cruise" ? "匀速" : st.phase === "decel" ? "减速上升" : "已停" },
        { label: "视重 N", value: `${N.toFixed(1)} N` },
        { label: "N/mg", value: `${ratio.toFixed(3)} 倍` },
        { label: "状态", value: status },
        { label: "v / 位移 y", value: `${st.v.toFixed(2)} m/s · ${st.y.toFixed(1)} m` },
      ];
    }
    if (this.scenario.kind === "enginePower") {
      const st = this.state as EnginePowerState;
      const { P, f } = this.params;
      const vmax = (P * 1e4) / f; // 滑杆单位 ×10⁴ W
      return [
        { label: "模式", value: st.phase === "constP" ? "恒功率 P" : "恒加速度 a₀" },
        { label: "牵引力 F", value: `${st.F.toFixed(0)} N` },
        { label: "v", value: `${st.v.toFixed(2)} m/s（${((st.v / vmax) * 100).toFixed(0)}% vmax）` },
        { label: "a", value: `${st.a.toFixed(3)} m/s²` },
        { label: "最大速度 vmax=P/f", value: `${vmax.toFixed(1)} m/s（${(vmax * 3.6).toFixed(0)} km/h）` },
      ];
    }
    if (this.scenario.kind === "wave") {
      const st = this.state as WaveState;
      const { lambda, f, A } = this.params;
      return [
        { label: "波速 v = λf", value: `${(lambda * f).toFixed(2)} m/s` },
        { label: "波长 λ / 周期 T", value: `${lambda.toFixed(2)} m · ${(1 / f).toFixed(2)} s` },
        { label: "振幅 A", value: `${A.toFixed(2)} m` },
        { label: "探针位移 y", value: `${st.probeY.toFixed(3)} m` },
        { label: "探针速度 v", value: `${st.probeV.toFixed(3)} m/s` },
      ];
    }
    if (this.scenario.kind === "paperTape") {
      const st = this.state as PaperTapeState;
      const { a, f } = this.params;
      const T = 1 / f;
      const aMeas = tapeAccel(st.dots, T);
      const err = aMeas !== null && a > 0 ? ((aMeas - a) / a) * 100 : null;
      return [
        { label: "时间 t", value: `${st.t.toFixed(2)} s` },
        { label: "速度 v", value: `${st.v.toFixed(3)} m/s` },
        { label: "位移 x", value: `${st.x.toFixed(3)} m` },
        { label: "打点数", value: `${st.dots.length} 个（T=${T.toFixed(3)} s）` },
        { label: "逐差法 a测", value: aMeas !== null ? `${aMeas.toFixed(3)} m/s²` : "需 ≥7 个点" },
        { label: "理论 a", value: `${a.toFixed(3)} m/s²` },
        { label: "相对误差", value: err !== null ? `${err.toFixed(2)} %` : "—" },
      ];
    }
    if (this.scenario.kind === "newton2") {
      const st = this.state as Newton2State;
      const { m, m0, mu, g } = this.params;
      const F = m0 * g; // 近似：沙桶重力当拉力（要求 m0 ≪ m）
      const aTheo = F / m;
      const err = aTheo > 0 ? ((st.a - aTheo) / aTheo) * 100 : 0;
      return [
        { label: "时间 t", value: `${st.t.toFixed(2)} s` },
        { label: "拉力 F≈m₀g", value: `${F.toFixed(3)} N` },
        { label: "a 实测", value: `${st.a.toFixed(4)} m/s²` },
        { label: "a 理论 F/m", value: `${aTheo.toFixed(4)} m/s²` },
        { label: "偏差", value: `${err >= 0 ? "+" : ""}${err.toFixed(2)} %` },
        { label: "v / x", value: `${st.v.toFixed(2)} m/s · ${st.x.toFixed(2)} m` },
        { label: "提示", value: mu > 0 ? `未平衡摩擦（μ=${mu.toFixed(3)}，图线有横轴截距）` : "已平衡摩擦" },
      ];
    }
    if (this.scenario.kind === "mechEnergy") {
      const st = this.state as MechEnergyState;
      const { m, g } = this.params;
      const dEp = m * g * st.d;
      const dEk = 0.5 * m * st.v * st.v;
      const loss = dEp > 1e-9 ? ((dEp - dEk) / dEp) * 100 : 0;
      return [
        { label: "下落 h", value: `${st.d.toFixed(3)} m` },
        { label: "v 实测（点速）", value: `${st.v.toFixed(3)} m/s` },
        { label: "ΔEp = mgh", value: `${dEp.toFixed(4)} J` },
        { label: "ΔEk = ½mv²", value: `${dEk.toFixed(4)} J` },
        { label: "损失比例", value: `${loss.toFixed(2)} %` },
        { label: "判定", value: st.dots.length < 7 ? "打点中…" : loss < 5 ? "✅ 误差<5%，守恒成立" : "⚠️ 误差偏大（阻力）" },
      ];
    }
    if (this.scenario.kind === "momentumExp") {
      const st = this.state as MomentumExpState;
      const dp = st.pBefore !== 0 ? ((st.pAfter - st.pBefore) / Math.abs(st.pBefore)) * 100 : 0;
      const dek = st.ekBefore > 1e-9 ? ((st.ekBefore - st.ekAfter) / st.ekBefore) * 100 : 0;
      return [
        { label: "阶段", value: st.phase === "before" ? "碰前" : "碰后" },
        { label: "p 碰前 = m₁v₁+m₂v₂", value: `${st.pBefore.toFixed(4)} kg·m/s` },
        { label: "p 碰后", value: `${st.pAfter.toFixed(4)} kg·m/s` },
        { label: "Δp", value: `${dp >= 0 ? "+" : ""}${dp.toFixed(2)} %` },
        { label: "Ek 碰前", value: `${st.ekBefore.toFixed(4)} J` },
        { label: "Ek 碰后", value: `${st.ekAfter.toFixed(4)} J` },
        { label: "Ek 损失", value: `${dek.toFixed(2)} %（e=${(this.params.e as number).toFixed(2)}）` },
      ];
    }
    if (this.scenario.kind === "spring") return this.readoutSpring();
    if (this.scenario.kind === "pendulum") return this.readoutPendulum();
    if (this.scenario.kind === "orbit") return this.readoutOrbit();
    if (this.scenario.kind === "magnet") return this.readoutMagnet();
    if (this.scenario.kind === "emind") return this.readoutEmind();
    if (this.scenario.kind === "gas") return this.readoutGas();
    if (this.scenario.kind === "optics") return this.readoutOptics();
    if (this.scenario.kind === "photo") return this.readoutPhoto();
    if (this.scenario.kind === "collision") return this.readoutCollision();
    if (this.scenario.kind === "conveyor") return this.readoutConveyor();
    if (this.scenario.kind === "plank") return this.readoutPlank();
    if (this.scenario.kind === "bulletPlank") return this.readoutBulletPlank();
    if (this.scenario.kind === "rampLaunch") return this.readoutRamp();
    if (this.scenario.kind === "verticalCircle") return this.readoutCircle();
    if (this.scenario.kind === "alternatingField") return this.readoutAltField();
    if (this.scenario.kind === "velocitySelector") return this.readoutSelector();
    if (this.scenario.kind === "equivGravity") return this.readoutEquiv();
    if (this.scenario.kind === "massEnergy") return this.readoutMassEnergy();
    const st = this.state as InclineState;
    const { theta, mu, m, g } = this.params;
    const mus = this.params.mus ?? mu;
    const th = (theta * Math.PI) / 180;
    const N = m * g * Math.cos(th);
    const f = st.sliding ? mu * N : m * g * Math.sin(th);
    const holds = Math.tan(th) <= mus;
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "沿斜面位移 s", value: `${st.s.toFixed(2)} m` },
      { label: "速度 v", value: `${st.v.toFixed(2)} m/s` },
      { label: "加速度 a", value: `${st.a.toFixed(2)} m/s²` },
      { label: "支持力 N", value: `${N.toFixed(1)} N` },
      { label: "摩擦力 f", value: `${f.toFixed(1)} N（${st.sliding ? `滑动 μ=${mu}` : `静 μs=${mus}`}）` },
      { label: "状态", value: st.done ? "到达底端" : st.sliding ? "滑动中" : "静止" },
      {
        label: "自锁判定 tanθ vs μs",
        value: `${Math.tan(th).toFixed(3)} ${holds ? "≤" : ">"} ${mus} → ${holds ? "静止" : "下滑"}${!holds && mus > mu ? "（滑动后摩擦降为 μ）" : ""}`,
      },
    ];
  }

  private readoutProjectile(): ReadoutLine[] {
    const st = this.state as ProjectileState;
    const { g, h0, v0, m } = this.params;
    const kd = this.params.k ?? 0;
    const mug = this.params.mug ?? 0;
    const tFall = Math.sqrt((2 * h0) / g);
    const phaseText = st.stopped
      ? "已停止（滑行结束）"
      : st.sliding
        ? "地面滑行中（摩擦减速）"
        : st.landed
          ? "落地"
          : st.bounces > 0
            ? `反弹中（第 ${st.bounces} 次后）`
            : "飞行中";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "水平位移 x", value: `${st.x.toFixed(2)} m` },
      { label: "高度 y", value: `${st.y.toFixed(2)} m` },
      { label: "vx（水平分量）", value: `${st.vx.toFixed(2)} m/s` },
      { label: "vy（竖直分量）", value: `${st.vy.toFixed(2)} m/s` },
      { label: "合速度 |v|", value: `${Math.hypot(st.vx, st.vy).toFixed(2)} m/s` },
      ...(kd > 0
        ? [
            { label: "空气阻力 f=kv²", value: `${(kd * Math.hypot(st.vx, st.vy) ** 2).toFixed(2)} N` },
            { label: "收尾速度 √(mg/k)", value: `${Math.sqrt((m * g) / kd).toFixed(2)} m/s` },
          ]
        : []),
      {
        label: "落地时间 √(2h/g)",
        value: kd > 0 ? `${tFall.toFixed(2)} s（无阻力理论）` : `${tFall.toFixed(2)} s`,
      },
      {
        label: "理论射程 v₀·√(2h/g)",
        value: kd > 0 ? `${(v0 * tFall).toFixed(2)} m（无阻力理论）` : `${(v0 * tFall).toFixed(2)} m`,
      },
      { label: "首次落点 x", value: st.firstLandX !== null ? `${st.firstLandX.toFixed(2)} m` : "—" },
      { label: "反弹次数（e=恢复系数）", value: `${st.bounces}（e=${(this.params.e ?? 0).toFixed(2)}）` },
      { label: "碰撞能量损失", value: `${(m * st.eLoss).toFixed(1)} J` },
      ...(mug > 0
        ? [
            { label: "地面滑行路程", value: `${st.slideDist.toFixed(2)} m` },
            { label: "地面减速 a=μg", value: `${(mug * g).toFixed(2)} m/s²` },
          ]
        : []),
      { label: "状态", value: phaseText },
    ];
  }

  private readoutSpring(): ReadoutLine[] {
    const st = this.state as SpringState;
    const { k, m, c } = this.params;
    const Ek = 0.5 * m * st.v ** 2;
    const Ep = 0.5 * k * st.x ** 2;
    const T = 2 * Math.PI * Math.sqrt(m / k);
    // 阻尼参数：ζ=c/(2√(km))，欠阻尼 ζ<1 振荡衰减、临界 ζ=1 最快回零、过阻尼 ζ>1 缓慢爬回
    const zeta = c / (2 * Math.sqrt(k * m));
    const regime =
      c === 0 ? "无阻尼（机械能守恒）" : zeta < 1 ? "欠阻尼（振荡衰减）" : zeta === 1 ? "临界阻尼（最快回零不振荡）" : "过阻尼（缓慢爬回）";
    const w2 = k / m - (c / (2 * m)) ** 2;
    const Td = w2 > 0 ? 2 * Math.PI / Math.sqrt(w2) : NaN;
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "位移 x", value: `${st.x.toFixed(3)} m` },
      { label: "速度 v", value: `${st.v.toFixed(2)} m/s` },
      { label: "加速度 a=-kx/m", value: `${((-k * st.x) / m).toFixed(2)} m/s²` },
      { label: "动能 Ek=½mv²", value: `${Ek.toFixed(2)} J` },
      { label: "势能 Ep=½kx²", value: `${Ep.toFixed(2)} J` },
      { label: "总能量 E", value: `${(Ek + Ep).toFixed(2)} J${c === 0 ? "（守恒）" : "（衰减中）"}` },
      { label: "无阻尼周期 T=2π√(m/k)", value: `${T.toFixed(3)} s` },
      { label: "阻尼比 ζ=c/(2√(km))", value: `${zeta.toFixed(3)} → ${regime}` },
      ...(c > 0
        ? [
            {
              label: "有阻尼周期 T′",
              value: Number.isFinite(Td) ? `${Td.toFixed(3)} s（比无阻尼长）` : "—（不振荡）",
            },
            {
              label: "衰减时间常数 2m/c",
              value: `${(2 * m / c).toFixed(2)} s（振幅每过此时间×e^-1）`,
            },
          ]
        : []),
    ];
  }

  private readoutPendulum(): ReadoutLine[] {
    const st = this.state as PendulumState;
    const { L, g, theta0, m } = this.params;
    const T0 = 2 * Math.PI * Math.sqrt(L / g);
    const th0rad = (theta0 * Math.PI) / 180;
    // 大摆角修正（二阶）：T ≈ T0·(1 + θ₀²/16)
    const Tcorr = T0 * (1 + (th0rad * th0rad) / 16);
    const T = m * g * Math.cos(st.theta) + m * L * st.omega ** 2;
    const gMeas = st.period !== null ? (4 * Math.PI ** 2 * L) / st.period ** 2 : null;
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "摆角 θ", value: `${((st.theta * 180) / Math.PI).toFixed(1)} °` },
      { label: "线速度 v=Lω", value: `${(st.omega * L).toFixed(2)} m/s` },
      { label: "绳张力 T=mgcosθ+mLω²", value: `${T.toFixed(2)} N` },
      { label: "小角理论周期 T₀=2π√(L/g)", value: `${T0.toFixed(3)} s` },
      {
        label: "大角修正周期",
        value: theta0 > 15 ? `${Tcorr.toFixed(3)} s（θ₀=${theta0}° 偏大）` : `${Tcorr.toFixed(3)} s（θ₀≤15° 小角成立）`,
      },
      { label: "实测周期（过零法）", value: st.period !== null ? `${st.period.toFixed(3)} s` : "运行一个周期后显示" },
      { label: "测得 g=4π²L/T²", value: gMeas !== null ? `${gMeas.toFixed(2)} m/s²（真实 g=${g}）` : "—" },
      { label: "提示", value: "质量 m 不影响周期——试试改 m" },
    ];
  }

  private readoutOrbit(): ReadoutLine[] {
    const st = this.state as OrbitState;
    const r = Math.hypot(st.x, st.y);
    const h = (r - EARTH_R) / 1000;
    const v = Math.hypot(st.vx, st.vy) / 1000;
    const mu = this.params.g * EARTH_R * EARTH_R;
    const v1 = Math.sqrt(mu / EARTH_R) / 1000; // 第一宇宙速度
    const L2 = st.x * st.vy - st.y * st.vx; // 比角动量（z 分量）
    const eps = (st.vx ** 2 + st.vy ** 2) / 2 - mu / r;
    const e =
      eps < 0
        ? Math.sqrt(Math.max(0, 1 + (2 * eps * L2 * L2) / (mu * mu)))
        : Math.sqrt(1 + (2 * eps * L2 * L2) / (mu * mu));
    const sma = eps < 0 ? -mu / (2 * eps) : NaN;
    const rp = sma > 0 ? sma * (1 - e) : NaN;
    const ra = sma > 0 ? sma * (1 + e) : NaN;
    const period = st.period;
    const fmtKm = (x: number) => `${(x / 1000).toFixed(0)} km`;
    const kindText =
      st.phase === "crashed"
        ? "已坠毁（近地点进入地球）"
        : st.phase === "escaped"
          ? "已逃逸（≥第二宇宙速度）"
          : st.sma < 0
            ? "双曲线（将逃逸）"
            : Math.abs(st.vy - st.vCirc) < st.vCirc * 0.02 && e < 0.05
              ? "圆轨道"
              : e < 0.6
                ? "椭圆轨道"
                : "大偏心率椭圆";
    const T = period !== null ? 2 * Math.PI * Math.sqrt(sma ** 3 / mu) : NaN;
    return [
      { label: "时间 t", value: `${st.t.toFixed(0)} s${st.phase === "orbit" ? "" : "（已结束）"}` },
      { label: "当前高度 h", value: `${h.toFixed(0)} km（发射 ${((st.r0 - EARTH_R) / 1000).toFixed(0)} km）` },
      { label: "当前速度 v", value: `${v.toFixed(2)} km/s（圆轨道参考 ${(st.vCirc / 1000).toFixed(2)}）` },
      { label: "轨道类型", value: kindText },
      {
        label: "半长轴 a / 偏心率 e",
        value: Number.isFinite(sma) ? `${(sma / 1000).toFixed(0)} km / ${e.toFixed(3)}` : "双曲线（a<0）",
      },
      ...(st.phase !== "escaped" && Number.isFinite(sma)
        ? [
            { label: "近地点 rp", value: fmtKm(rp) },
            { label: "远地点 ra", value: fmtKm(ra) },
          ]
        : []),
      {
        label: "开普勒周期 T=2π√(a³/μ)",
        value: Number.isFinite(T)
          ? T > 7200
            ? `${(T / 3600).toFixed(2)} h`
            : `${(T / 60).toFixed(1)} min`
          : "—（逃逸轨道无周期）",
      },
      { label: "第一宇宙速度 √(GM/R)", value: `${v1.toFixed(2)} km/s（最大环绕速度）` },
      { label: "提示", value: "质量 m 不影响轨道——试试改 m" },
    ];
  }

  private readoutCollision(): ReadoutLine[] {
    const st = this.state as CollisionState;
    const { m1, m2, e } = this.params;
    const p = m1 * st.v1 + m2 * st.v2;
    const ek = 0.5 * m1 * st.v1 ** 2 + 0.5 * m2 * st.v2 ** 2;
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "v₁（m₁球）", value: `${st.v1.toFixed(2)} m/s` },
      { label: "v₂（m₂球）", value: `${st.v2.toFixed(2)} m/s` },
      { label: "总动量 p=m₁v₁+m₂v₂", value: `${p.toFixed(3)} kg·m/s` },
      {
        label: "碰前动量 / Δp",
        value: st.collided ? `${st.pBefore.toFixed(3)} / ${(p - st.pBefore).toFixed(3)}` : "—",
      },
      { label: "总动能 Ek", value: `${ek.toFixed(3)} J` },
      {
        label: `ΔEk（e=${e}）`,
        value: st.collided ? `${(ek - st.ekBefore!).toFixed(3)} J` : "—",
      },
      { label: "状态", value: st.collided ? "已碰撞" : "接近中" },
    ];
  }

  /** 板块模型：物块-木板-地面三层摩擦链，多过程状态机（滑动→共速→静止/掉落到地面各自滑行） */
  private stepPlank(dt: number) {
    const st = this.state as PlankState | BulletPlankState;
    const { m, M, mu1, mu2, g } = this.params;
    // 子弹已打进木块：等效物块质量 = 木块 + 子弹
    const mBlk = this.scenario.kind === "bulletPlank" ? m + this.params.mb : m;
    st.t += dt;
    if (st.done) return;
    // 子弹击中发生在 t=0（等效质量并入）：开局慢放，看清击中后的相对滑动
    if (this.scenario.kind === "bulletPlank" && st.t <= FIXED_DT * 1.5) {
      this.pulse("子弹击中木块瞬间", 0.3);
    }
    const eps = 1e-4;
    const f1max = mu1 * mBlk * g;
    const f2max = mu2 * (mBlk + M) * g;
    let rel = st.vb - st.vp;
    let aB = 0;
    let aP = 0;

    if (Math.abs(rel) <= eps) {
      const vc = st.vb;
      if (Math.abs(vc) <= eps) {
        // 无水平外力：整体保持静止
        st.vb = 0;
        st.vp = 0;
        st.phase = "stopped";
        st.done = true;
        this.running = false;
        return;
      }
      if (mu2 <= mu1) {
        // 共速后可保持相对静止：一起以 a=μ₂g 减速
        const aC = -Math.sign(vc) * mu2 * g;
        if ((st.vp + aC * dt) * st.vp <= 0) {
          st.vp = 0;
          st.vb = 0;
          st.phase = "stopped";
          st.done = true;
          this.running = false;
          return;
        }
        aB = aC;
        aP = aC;
        st.phase = "coasting";
      } else {
        // μ₂>μ₁：共速保持不住 → 立即再次相对滑动（趋势方向与运动方向相同）
        rel = Math.sign(vc) * 1e-3;
        st.phase = "sliding";
      }
    }

    if (st.phase === "coasting") {
      st.vb += aB * dt;
      st.vp += aP * dt;
    } else if (st.phase === "sliding" && Math.abs(rel) > 1e-6) {
      // 物块：摩擦力与相对速度方向相反
      aB = -Math.sign(rel) * mu1 * g;
      // 木板：物块给的摩擦 + 地面摩擦
      const forceP = Math.sign(rel) * f1max;
      let gnd: number;
      if (Math.abs(st.vp) > eps) gnd = -Math.sign(st.vp) * f2max;
      else if (Math.abs(forceP) <= f2max) gnd = -forceP; // 地面静摩擦把木板"钉住"
      else gnd = -Math.sign(forceP) * f2max;
      aP = (forceP + gnd) / M;
      st.slideDist += Math.abs(st.vb - st.vp) * dt;
      st.vb += aB * dt;
      st.vp += aP * dt;
      // 相对速度过零 → 收敛到共速，消除库仑摩擦在零点附近的数值抖动
      if ((st.vb - st.vp) * rel < 0 && Math.abs(rel) < 0.1) st.vb = st.vp;
    }

    if (st.phase === "off") {
      // 已掉落地面：物块与木板各自在地面摩擦下减速（真实化，不再冻结）
      const mu3 = mu1; // 块-地摩擦（同材料取 μ₁）
      const v0b = st.vb;
      const v0p = st.vp;
      aB = Math.abs(st.vb) > eps ? -Math.sign(st.vb) * mu3 * g : 0;
      aP = Math.abs(st.vp) > eps ? -Math.sign(st.vp) * mu2 * g : 0;
      st.vb += aB * dt;
      st.vp += aP * dt;
      if (v0b !== 0 && Math.sign(st.vb) !== Math.sign(v0b)) st.vb = 0; // 过零钳位
      if (v0p !== 0 && Math.sign(st.vp) !== Math.sign(v0p)) st.vp = 0;
      st.Xg = (st.Xg ?? 0) + st.vb * dt;
      st.Xp += st.vp * dt;
      if (st.vb === 0 && st.vp === 0) {
        st.done = true;
        this.running = false;
      }
      if ((st.Xg ?? 0) > 6.4 || st.Xp > 6.4) {
        st.done = true;
        this.running = false;
      }
      return;
    }
    st.Xp += st.vp * dt;
    st.sRel += (st.vb - st.vp) * dt;
    if (st.sRel >= PLANK_LEN || st.sRel <= 0) {
      // 物块滑出木板 → 掉落到地面（继续真实滑行）
      st.sRel = Math.min(Math.max(st.sRel, 0), PLANK_LEN);
      st.phase = "off";
      st.Xg = st.Xp + st.sRel + 0.2;
      this.pulse("物块滑出木板", 0.3);
    } else if (st.Xp + st.sRel > 6.0 || st.Xp > 6.4) {
      st.done = true; // 超出画面
      this.running = false;
    }
  }

  /** 竖直圆周：能量守恒求 v，绳松弛（T<0）自动转斜抛；杆模型可反向摆动 */
  private stepCircle(dt: number) {
    const st = this.state as CircleState;
    const { v0, R, m, g, model } = this.params;
    st.t += dt;
    if (st.mode === "landed" || st.mode === "stopped") return;

    if (st.mode === "ballistic") {
      st.bvy -= g * dt;
      st.bx += st.bvx * dt;
      st.by += st.bvy * dt;
      if (st.by <= -(R + 0.5)) {
        st.by = -(R + 0.5);
        st.mode = "landed";
        this.running = false;
      }
      return;
    }

    // 圆轨道阶段：v² 由机械能守恒直接给出（最低点为零势能面）
    const v2 = v0 * v0 - 2 * g * R * (1 - Math.cos(st.phi));
    if (v2 <= 0) {
      // 到达转折点：精确退回角度并反向（杆/绳在下半圆都适用）
      const arg = Math.min(1, Math.max(-1, 1 - (v0 * v0) / (2 * g * R)));
      const phiTurn = Math.acos(arg);
      st.phi = st.dir === 1 ? phiTurn : 2 * Math.PI - phiTurn;
      st.dir = st.dir === 1 ? -1 : 1;
      st.v = 0;
      return;
    }
    st.v = st.dir * Math.sqrt(v2);

    // 绳只能拉：T<0 → 绳松弛，小球脱离圆轨道做斜抛
    const T = (m * st.v * st.v) / R + m * g * Math.cos(st.phi);
    if (model === 0 && T < 0) {
      const speed = Math.abs(st.v);
      st.bx = R * Math.sin(st.phi);
      st.by = -R * Math.cos(st.phi);
      st.bvx = speed * Math.cos(st.phi) * st.dir;
      st.bvy = speed * Math.sin(st.phi) * st.dir;
      st.mode = "ballistic";
      return;
    }

    const prev = st.phi;
    const next = st.phi + (st.v * dt) / R;
    st.phi = ((next % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (st.dir === 1 && prev < Math.PI && st.phi >= Math.PI) st.passedTop = true;
  }

  private readoutConveyor(): ReadoutLine[] {
    const st = this.state as ConveyorState;
    const { m, mu, g, vb, v0 } = this.params;
    const rel = vb - st.v;
    const sliding = st.phase === "sliding" && Math.abs(rel) > 1e-4;
    const f = sliding ? mu * m * g : 0;
    const fDir = !sliding ? "无（共速后摩擦力为0）" : rel > 0 ? "→ 向右" : "← 向左";
    const tTheory = Math.abs(vb - v0) > 1e-6 ? Math.abs(vb - v0) / (mu * g) : 0;
    const Q = mu * m * g * st.slideDist;
    const phaseText =
      st.phase === "done" ? "已滑出传送带" : st.phase === "coasting" ? "共速匀速" : "相对滑动中";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "物块速度 v", value: `${st.v.toFixed(2)} m/s` },
      { label: "传送带速度 v带", value: `${vb.toFixed(2)} m/s` },
      { label: "相对速度 v带−v", value: `${rel.toFixed(2)} m/s` },
      { label: "摩擦力 f=μmg", value: `${f.toFixed(2)} N（${fDir}）` },
      { label: "共速时间 t=|Δv|/μg", value: st.tCommon !== null ? `${st.tCommon.toFixed(2)} s` : `${tTheory.toFixed(2)} s（理论）` },
      { label: "相对滑动路程 Δs", value: `${st.slideDist.toFixed(3)} m` },
      { label: "摩擦热 Q=f·Δs", value: `${Q.toFixed(2)} J` },
      { label: "状态", value: phaseText },
    ];
  }

  private readoutPlank(): ReadoutLine[] {
    const st = this.state as PlankState;
    const { m, M, mu1, mu2, g } = this.params;
    const f1max = mu1 * m * g;
    const f2max = mu2 * (m + M) * g;
    const Q = mu1 * m * g * st.slideDist;
    const off = st.phase === "off";
    const phaseText = off
      ? st.done
        ? "已掉落地面（均停止）"
        : "已掉落地面（各自滑行）"
      : st.phase === "sliding"
        ? "相对滑动"
        : st.phase === "coasting"
          ? "共速相对静止"
          : "整体静止";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "物块速度 v物", value: `${st.vb.toFixed(2)} m/s` },
      { label: "木板速度 v板", value: `${st.vp.toFixed(2)} m/s` },
      { label: "物块相对木板位置", value: `${st.sRel.toFixed(2)} / ${PLANK_LEN} m` },
      ...(off && st.Xg !== null
        ? [
            { label: "掉落位置（地面）", value: `X物=${st.Xg.toFixed(2)} m` },
            { label: "木板当前位置", value: `X板=${st.Xp.toFixed(2)} m` },
          ]
        : []),
      { label: "相对滑动路程", value: `${st.slideDist.toFixed(3)} m` },
      { label: "摩擦热 Q=μ₁mg·Δs", value: `${Q.toFixed(2)} J` },
      { label: "阶段", value: phaseText },
      {
        label: "木板会被钉住吗",
        value: `${f1max.toFixed(2)}N ${f1max <= f2max ? "≤" : ">"} ${f2max.toFixed(2)}N → ${f1max <= f2max ? "木板不动" : "木板滑动"}`,
      },
      {
        label: "共速后保持静止？",
        value: `μ₂ ${mu2 <= mu1 ? "≤" : ">"} μ₁ → ${mu2 <= mu1 ? "能保持相对静止" : "会再次相对滑动"}`,
      },
    ];
  }

  /** 子弹打木块-板块：动量守恒核对 + 掉落判定 */
  private readoutBulletPlank(): ReadoutLine[] {
    const st = this.state as BulletPlankState;
    const { mb, vb, m, mu1, mu2, g } = this.params;
    const mBlk = m + mb;
    const Q = mu1 * mBlk * g * st.slideDist;
    const pLHS = mb * vb;
    const pRHS = mBlk * st.vCommon;
    const willFall = st.phase === "off" || st.sRel >= PLANK_LEN;
    const off = st.phase === "off";
    const phaseText = off
      ? st.done
        ? "已掉落地面（均停止）"
        : "已掉落地面（各自滑行）"
      : st.phase === "coasting"
        ? "共速相对静止"
        : st.phase === "stopped"
          ? "整体静止"
          : "板上相对滑动";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "共同速度 v共", value: `${st.vCommon.toFixed(2)} m/s` },
      {
        label: "动量核对 m弹v弹=(m+m弹)v共",
        value: `${pLHS.toFixed(2)} = ${pRHS.toFixed(2)} kg·m/s ✓`,
      },
      { label: "子弹动能损失 ΔEk", value: `${(0.5 * mb * vb * vb - 0.5 * mBlk * st.vCommon ** 2).toFixed(1)} J（转摩擦热/形变）` },
      { label: "相对滑动路程 Δs", value: `${st.slideDist.toFixed(3)} m` },
      {
        label: "掉落判定 Δs vs 板长",
        value: `${st.sRel.toFixed(2)} / ${PLANK_LEN} m → ${willFall ? "⚠ 会滑出掉落" : "不会掉落"}`,
      },
      ...(off && st.Xg !== null
        ? [
            { label: "掉落位置（地面）", value: `X物=${st.Xg.toFixed(2)} m` },
            { label: "木板当前位置", value: `X板=${st.Xp.toFixed(2)} m` },
          ]
        : []),
      { label: "摩擦热 Q=μ₁(m+m弹)g·Δs", value: `${Q.toFixed(2)} J` },
      { label: "阶段", value: phaseText },
      {
        label: "掉落后减速",
        value: `物块 a=μ₁g=${(mu1 * g).toFixed(2)} m/s² · 木板 a=μ₂g=${(mu2 * g).toFixed(2)} m/s²`,
      },
    ];
  }

  /** 斜面-平抛衔接：会不会滑/滚动、v底、飞行时间、射程、反弹损失、地面滑行 */
  private readoutRamp(): ReadoutLine[] {
    const st = this.state as RampState;
    const { theta, mu, h, H, m, g, e } = this.params;
    const kd = this.params.k ?? 0;
    const rolling = (this.params.mode ?? 0) === 1;
    const th = (theta * Math.PI) / 180;
    const slides = rolling ? true : Math.tan(th) > mu;
    const vBottom = rolling
      ? Math.sqrt((2 * g * h) / 1.4) // 滚动：mgh→½mv²(1+2/5)
      : Math.sqrt(Math.max(0, 2 * g * h * (1 - mu / Math.tan(th))));
    const tFly = Math.sqrt((2 * H) / g);
    const eRest = e ?? 0.3;
    const phaseText =
      st.phase === "static"
        ? "静止（不掉落）"
        : st.phase === "sliding"
          ? rolling
            ? "实心球纯滚动 (5/7)g·sinθ"
            : "沿斜面下滑"
          : st.phase === "flying"
            ? "平抛飞行中"
            : st.phase === "ground"
              ? "地面滑行中（摩擦减速）"
              : st.bounces > 0
                ? `已停止（反弹 ${st.bounces} 次 + 滑行 ${(st.slideDist).toFixed(2)}m）`
                : "已停止";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      ...(rolling
        ? [{ label: "运动模式", value: "实心球纯滚动（静摩擦不做功，无摩擦损耗）" }]
        : [
            {
              label: "会不会滑（tanθ vs μ）",
              value: `${Math.tan(th).toFixed(3)} ${slides ? ">" : "≤"} ${mu} → ${slides ? "会下滑" : "静止不掉"}`,
            },
          ]),
      {
        label: rolling ? "加速度 a=(5/7)g·sinθ" : "加速度 a=g(sinθ−μcosθ)",
        value: slides
          ? rolling
            ? `${((g * Math.sin(th)) / 1.4).toFixed(2)} m/s²`
            : `${(g * (Math.sin(th) - mu * Math.cos(th))).toFixed(2)} m/s²`
          : "0（静止）",
      },
      { label: "底端速度 v底", value: slides ? `${vBottom.toFixed(2)} m/s` : "—" },
      {
        label: "飞行时间 √(2H/g)",
        value:
          st.phase === "flying" && st.launchT !== null
            ? `${(st.t - st.launchT).toFixed(3)} s`
            : kd > 0
              ? `${tFly.toFixed(3)} s（无阻力理论）`
              : `${tFly.toFixed(3)} s（理论）`,
      },
      { label: "射程 R（首次落点）", value: st.range !== null ? `${st.range.toFixed(2)} m` : "—" },
      ...(kd > 0
        ? [{ label: "空气阻力（飞行段）", value: `k=${kd} kg/m，f=kv² 随速度衰减` }]
        : []),
      { label: "材料恢复系数 e", value: `${eRest.toFixed(2)}（反弹 ${st.bounces} 次）` },
      { label: "碰撞能量损失", value: `${(m * st.eLoss).toFixed(1)} J（转入形变/声/热）` },
      { label: "地面滑行路程", value: `${st.slideDist.toFixed(2)} m（a=μg=${(mu * g).toFixed(2)} m/s²）` },
      { label: "状态", value: phaseText },
    ];
  }

  private readoutCircle(): ReadoutLine[] {
    const st = this.state as CircleState;
    const { v0, R, m, g, model } = this.params;
    const isRope = model === 0;
    const vTop = Math.sqrt(Math.max(v0 * v0 - 4 * g * R, 0));
    const vCrit = Math.sqrt((isRope ? 5 : 4) * g * R);
    const canPass = v0 >= vCrit;
    const T = (m * st.v * st.v) / R + m * g * Math.cos(st.phi);
    const tText =
      st.mode === "ballistic"
        ? "绳已松弛，T=0"
        : st.mode === "landed"
          ? "已落地"
          : `${T.toFixed(1)} N${isRope ? "（拉力）" : T < 0 ? "（杆支撑，向上）" : "（杆拉，向下）"}`;
    const modeText =
      st.mode === "circular"
        ? "圆周运动中"
        : st.mode === "ballistic"
          ? "绳松弛 → 脱轨斜抛"
          : st.mode === "landed"
            ? "斜抛后落地"
            : "停止";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "位置角 φ（自最低点）", value: `${((st.phi * 180) / Math.PI).toFixed(0)}°` },
      { label: "速率 v", value: `${Math.abs(st.v).toFixed(2)} m/s` },
      { label: isRope ? "绳拉力 T" : "杆作用力 T", value: tText },
      { label: "最高点速度（理论）", value: `${vTop.toFixed(2)} m/s` },
      { label: `临界初速度 v₀=√(${isRope ? 5 : 4}gR)`, value: `${vCrit.toFixed(2)} m/s` },
      {
        label: "能否过最高点",
        value: canPass ? "能 ✓" : isRope ? "不能（绳会松弛脱轨）" : "不能（到不了顶会摆回）",
      },
      { label: "最高点状态", value: st.passedTop ? "已通过 ✓" : "未通过" },
      { label: "状态", value: modeText },
    ];
  }

  private readoutAltField(): ReadoutLine[] {
    const st = this.state as AltFieldState;
    const { E0, T, phi0, q, m, L, d, v0 } = this.params;
    const omega = (2 * Math.PI) / T;
    const E = E0 * Math.sin(omega * st.t + (phi0 * Math.PI) / 180);
    const tCross = L / v0;
    const n = tCross / T;
    const yC = altCenterY(d);
    const res =
      st.result === "screen"
        ? `已打屏，偏离中线 ${(st.screenY! - yC).toFixed(3)} m`
        : st.result === "plate"
          ? "打在极板上（未飞出）"
          : st.exited
            ? "已飞出 → 匀速飞向荧光屏"
            : "电场中偏转…";
    return [
      { label: "时间 t", value: `${st.t.toFixed(3)} s` },
      { label: "瞬时场强 E(t)", value: `${E.toFixed(1)} V/m` },
      { label: "侧向加速度 a=qE/m", value: `${((q * E) / m).toFixed(1)} m/s²` },
      { label: "vx（水平）", value: `${st.vx.toFixed(2)} m/s` },
      { label: "vy（侧向）", value: `${st.vy.toFixed(2)} m/s` },
      { label: "侧移 y−中线", value: `${(st.y - yC).toFixed(3)} m` },
      { label: "穿越时间 L/v₀", value: `${tCross.toFixed(3)} s` },
      {
        label: "经历周期 n=t/T",
        value: `${n.toFixed(2)}（Δφ=${((2 * Math.PI * n * 180) / Math.PI).toFixed(0)}°）`,
      },
      { label: "结果", value: res },
    ];
  }

  private readoutSelector(): ReadoutLine[] {
    const st = this.state as SelectorState;
    const { mode, E, B, q, m } = this.params;
    const g = this.params.g ?? this.scenario.world.g;
    const FqE = q * E;
    const Fg = m * g;
    const res =
      st.result === "passed" ? "从右端飞出（通过）✓" : st.result === "blocked" ? "打在极板上（被挡）" : "飞行中…";
    const judge =
      mode === 0
        ? {
            label: "判定（速度选择器）",
            value: `E/B=${(E / B).toFixed(2)} m/s，当前 vx=${st.vx.toFixed(2)} → ${
              Math.abs(st.vx - E / B) < 0.05 ? "匀速直线 ✓" : "发生偏转"
            }`,
          }
        : mode === 1
          ? {
              label: "判定（qE vs mg）",
              value: `${FqE.toFixed(1)} vs ${Fg.toFixed(1)} μN → a_y=${((FqE - Fg) / m).toFixed(2)} m/s² ${
                Math.abs(FqE - Fg) < 0.05 ? "平衡直线" : FqE > Fg ? "向上类平抛" : "向下类平抛"
              }`,
            }
          : {
              label: "判定（三场合力）",
              value: `Fx=${(q * B * st.vy).toFixed(1)}、Fy=${(FqE - Fg - q * B * st.vx).toFixed(1)} μN → 漂移曲线`,
            };
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "位置 (x, y)", value: `(${st.x.toFixed(2)}, ${st.y.toFixed(2)}) m` },
      { label: "速度 (vx, vy)", value: `(${st.vx.toFixed(2)}, ${st.vy.toFixed(2)}) m/s` },
      { label: "电场力 qE（向上）", value: `${FqE.toFixed(1)} μN` },
      ...(mode === 1 || mode === 2 ? [{ label: "重力 mg（向下）", value: `${Fg.toFixed(1)} μN` }] : []),
      ...(mode === 0 || mode === 2
        ? [{ label: "洛伦兹力 qvB", value: `${(q * B * Math.hypot(st.vx, st.vy)).toFixed(1)} μN` }]
        : []),
      judge,
      { label: "结果", value: res },
    ];
  }

  private readoutEquiv(): ReadoutLine[] {
    const st = this.state as EquivState;
    const { r, R, model, v0, m } = this.params;
    const g = this.params.g ?? this.scenario.world.g;
    const ge = Math.abs(g * (r - 1));
    const geDir =
      ge < 1e-9 ? "为零（完全失重）" : r < 1 ? "向下（g(1−r)）" : "向上（g(r−1)）";
    let vCrit: number;
    if (Math.abs(r - 1) < 1e-9) vCrit = 0;
    else if (model === 0) vCrit = Math.sqrt(Math.abs(r - 1) * g * R * (r < 1 ? 5 : 1));
    else vCrit = r < 1 ? Math.sqrt(4 * g * (1 - r) * R) : 0;
    const can = v0 >= vCrit - 1e-9;
    const Tval = (m * st.v * st.v) / R - m * g * (r - 1) * Math.cos(st.phi);
    const topLabel =
      Math.abs(r - 1) < 1e-9
        ? "无等效场（匀速圆周）"
        : r < 1
          ? "等效最高点 = 物理最高点"
          : "等效最高点 = 物理最低点（出发处）";
    const modeText =
      st.mode === "circular"
        ? "圆周运动中"
        : st.mode === "ballistic"
          ? "绳已松弛 → 脱离（等效场抛体）"
          : "结束（飞出画面）";
    return [
      { label: "时间 t", value: `${st.t.toFixed(2)} s` },
      { label: "位置角 φ（自物理最低点）", value: `${((st.phi * 180) / Math.PI).toFixed(0)}°` },
      { label: "速率 v", value: `${Math.abs(st.v).toFixed(2)} m/s` },
      { label: "等效重力加速度 g_eff", value: `${ge.toFixed(2)} m/s²（${geDir}）` },
      {
        label: st.mode === "circular" ? (model === 0 ? "绳拉力 T" : "杆作用力 T") : "绳拉力 T",
        value: st.mode === "circular" ? `${Tval.toFixed(2)} N${Tval < 0 ? "（松弛！）" : ""}` : "0（已脱离）",
      },
      { label: "最难点位置", value: topLabel },
      { label: `临界初速度 v₀${model === 0 ? "（绳）" : "（杆）"}`, value: `${vCrit.toFixed(2)} m/s` },
      { label: "能否做完整圆周", value: can ? "能 ✓" : model === 0 ? "不能（绳会松弛）" : "不能（往复摆动）" },
      { label: "物理最高点", value: st.passedTop ? "已通过 ✓" : "未通过" },
      { label: "状态", value: modeText },
    ];
  }

  private readoutMassEnergy(): ReadoutLine[] {
    const st = this.state as MassEnergyState;
    if (this.params.mode === 1) {
      const { beta, E0 } = this.params;
      const gamma = 1 / Math.sqrt(1 - beta * beta);
      const ekRel = (gamma - 1) * E0;
      const ekCls = 0.5 * beta * beta * E0;
      const under = ekRel > 0 ? (1 - ekCls / ekRel) * 100 : 0;
      return [
        { label: "β = v/c", value: `${beta.toFixed(2)}` },
        { label: "速度 v", value: `${(beta * 299792.458).toFixed(0)} km/s` },
        { label: "γ = 1/√(1−β²)", value: gamma.toFixed(3) },
        { label: "静能 E₀=mc²", value: `${E0.toFixed(1)} MeV` },
        { label: "总能量 E=γE₀", value: `${(gamma * E0).toFixed(1)} MeV` },
        { label: "相对论动能 (γ−1)E₀", value: `${ekRel.toFixed(1)} MeV` },
        { label: "经典动能 ½β²E₀", value: `${ekCls.toFixed(1)} MeV` },
        { label: "经典值偏低", value: `${under.toFixed(1)}%` },
      ];
    }
    const { dmu, A, A1 } = this.params;
    const A2 = Math.max(1, A - A1);
    const dE_MeV = 931.5 * dmu;
    const dE_J = dE_MeV * 1.602176634e-13;
    const m1 = A1 * 1.66053907e-27;
    const m2 = A2 * 1.66053907e-27;
    const E1 = dE_J * (m2 / (m1 + m2)); // 静止衰变：动能与质量成反比
    const E2 = dE_J * (m1 / (m1 + m2));
    const p = Math.sqrt(2 * m1 * E1);
    return [
      { label: "质量亏损 Δm", value: `${dmu.toFixed(4)} u = ${(dmu * 1.66053907e-27).toExponential(3)} kg` },
      { label: "释放能量 ΔE=Δmc²", value: `${dE_MeV.toFixed(3)} MeV = ${dE_J.toExponential(3)} J` },
      { label: `子核(A₁=${A1}) 动能`, value: `${(E1 / 1.602176634e-13).toFixed(3)} MeV` },
      { label: `碎片(A₂=${A2}) 动能`, value: `${(E2 / 1.602176634e-13).toFixed(3)} MeV` },
      { label: "动能之比 E₁/E₂", value: `${(E1 / E2).toFixed(4)}（= A₂/A₁=${(A2 / A1).toFixed(4)}）` },
      { label: "动量 p₁ 与 p₂", value: `均为 ${p.toExponential(3)} kg·m/s（等大反向 ✓）` },
      { label: "速度 v₁ / v₂", value: `${vFmt(p / m1)} / ${vFmt(p / m2)} m/s` },
      { label: "能量守恒核对 E₁+E₂−ΔE", value: `${(E1 + E2 - dE_J).toExponential(1)} J` },
      { label: "示意时间", value: `${st.t.toFixed(2)} s` },
    ];
  }

  private readoutMagnet(): ReadoutLine[] {
    const st = this.state as MagnetState;
    const { v, B, qm, theta } = this.params;
    const R = v / (qm * B);
    const T = (2 * Math.PI) / (qm * B);
    const th = (theta * Math.PI) / 180;
    const dTheory = 2 * R * Math.sin(th);
    return [
      { label: "轨道半径 R=mv/(qB)", value: `${R.toFixed(3)} m` },
      { label: "周期 T=2πm/(qB)", value: `${T.toFixed(3)} s` },
      { label: "入射角 θ（与边界）", value: `${theta}°` },
      { label: "理论出射距离 2R·sinθ", value: `${dTheory.toFixed(3)} m` },
      { label: "实测出射距离", value: st.exitX !== null ? `${st.exitX.toFixed(3)} m` : "在磁场中" },
      { label: "速率（恒定）", value: `${Math.hypot(st.vx, st.vy).toFixed(3)} m/s（洛伦兹力不做功）` },
      { label: "状态", value: st.phase === "exited" ? "已射出磁场" : "圆周运动中" },
    ];
  }

  private readoutEmind(): ReadoutLine[] {
    const st = this.state as EmindState;
    const { mode, F, B, L, R, m } = this.params;
    const BL = B * L;
    const bl2 = BL * BL;
    const tau = (m * R) / bl2;
    const vInf = mode === 1 ? (F * R) / bl2 : 0;
    const wF = mode === 1 ? F * st.x : 0;
    const dEk = 0.5 * m * (st.v * st.v - (mode === 1 ? 0 : (this.params.v0 as number) ** 2));
    const residue = wF - dEk - st.heat;
    return [
      { label: "电动势 E=BLv", value: `${st.emf.toFixed(3)} V` },
      { label: "感应电流 I=BLv/R", value: `${st.i.toFixed(3)} A` },
      { label: "安培力 F安=BIL", value: `${st.fa.toFixed(3)} N（阻碍运动）` },
      { label: "棒速 v", value: `${st.v.toFixed(3)} m/s` },
      { label: mode === 1 ? "末速 v∞=FR/(B²L²)" : "理论滑行总位移 v₀τ", value: mode === 1 ? `${vInf.toFixed(3)} m/s` : `${((this.params.v0 as number) * tau).toFixed(3)} m` },
      { label: "时间常数 τ=mR/(B²L²)", value: `${tau.toFixed(3)} s` },
      { label: "通过电荷量 q=∫I·dt", value: `${st.q.toFixed(4)} C（=BLΔx/R=${((BL * st.x) / R).toFixed(4)}）` },
      { label: "焦耳热 Q=∫I²R·dt", value: `${st.heat.toFixed(4)} J` },
      ...(mode === 1
        ? [{ label: "能量核对 W_F−(ΔEk+Q)", value: `${residue.toExponential(2)} J` }]
        : [{ label: "动能→电能→内能", value: `Ek 已转化 ${(((this.params.v0 as number) ** 2 * m) / 2 - 0.5 * m * st.v * st.v).toFixed(3)} J` }]),
    ];
  }

  private readoutGas(): ReadoutLine[] {
    const st = this.state as GasState;
    const { mode, n, T, V } = this.params;
    const U = 1.5 * n * GAS_R * st.T;
    const modeHint =
      mode === 0
        ? "等温：调 V 滑杆（T 已锁）"
        : mode === 1
          ? "等压：调 T 滑杆（V 自动跟随）"
          : "等容：调 T 滑杆（V 已锁）";
    return [
      { label: "压强 P=nRT/V", value: `${st.P.toFixed(2)} kPa` },
      { label: "体积 V", value: `${st.V.toFixed(2)} L` },
      { label: "温度 T", value: `${st.T.toFixed(1)} K（${(st.T - 273.15).toFixed(1)} °C）` },
      { label: "PV/T = nR（守恒）", value: `${((st.P * st.V) / st.T).toFixed(3)} kPa·L/K` },
      { label: "内能 U=3nRT/2", value: `${U.toFixed(1)} J（单原子）` },
      { label: "分子示意动能 ∝T", value: `${Math.sqrt(st.T).toFixed(1)}（√T 标度）` },
      { label: "当前模式", value: modeHint },
      { label: "参数区设定", value: `T=${T.toFixed(0)}K · V=${V.toFixed(1)}L · n=${n.toFixed(1)}mol` },
    ];
  }

  private readoutOptics(): ReadoutLine[] {
    const st = this.state as OpticsState;
    const { n1, n2, theta1 } = this.params;
    return [
      { label: "入射角 θ₁", value: `${theta1}°` },
      { label: "折射角 θ₂", value: st.tir ? "—（全反射）" : `${((st.theta2 * 180) / Math.PI).toFixed(2)}°` },
      { label: "n₁sinθ₁ / n₂sinθ₂", value: `${(n1 * st.sin1).toFixed(4)} / ${(n2 * st.sin2).toFixed(4)}` },
      { label: "相对折射率 n₂/n₁", value: `${(n2 / n1).toFixed(4)}` },
      {
        label: "临界角 θc=arcsin(n₂/n₁)",
        value: st.thetaC !== null ? `${((st.thetaC * 180) / Math.PI).toFixed(2)}°` : "不存在（光疏→光密）",
      },
      { label: "全反射判定", value: st.tir ? "✅ 发生全反射" : st.thetaC !== null && theta1 > ((st.thetaC * 180) / Math.PI) ? "接近临界" : "未全反射" },
      { label: "光路可逆", value: "把 n₁/n₂ 对调试试：折射角变入射角" },
    ];
  }

  private readoutPhoto(): ReadoutLine[] {
    const st = this.state as PhotoState;
    const { W0, I } = this.params;
    const lambda0 = (299792458 / st.nu0) * 1e9; // 极限波长 nm
    return [
      { label: "光子能量 hν", value: `${st.eph.toFixed(3)} eV` },
      { label: "逸出功 W₀", value: `${W0.toFixed(2)} eV` },
      { label: "最大初动能 EK=hν−W₀", value: `${st.ek.toFixed(3)} eV` },
      { label: "遏止电压 Uc=EK/e", value: `${st.ek.toFixed(3)} V` },
      { label: "截止频率 ν₀=W₀/h", value: `${(st.nu0 / 1e14).toFixed(3)} ×10¹⁴ Hz` },
      { label: "极限波长 λ₀=c/ν₀", value: `${lambda0.toFixed(0)} nm` },
      { label: "能否逸出", value: st.emitted ? "✅ 光电子逸出（瞬时发生）" : "❌ 频率不足，光再强也不逸出" },
      { label: "光电流（示意）", value: st.emitted ? `${(I * 12).toFixed(1)} μA（∝ 光强，与频率无关）` : "0" },
      { label: "光电子计数", value: `${Math.floor(st.count)} 个` },
    ];
  }
}
