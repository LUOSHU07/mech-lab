/** 场景 DSL —— 单位制锁死 SI（m/kg/s），y 轴向上 */

export interface ParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
  /** 可选：用下拉选择代替滑杆（如绳/杆模型切换） */
  options?: { label: string; value: number }[];
}

export interface PredictQuestion {
  prompt: string;
  answer: string;
}

export type ExperimentKind =
  | "freeFall"
  | "inclinedPlane"
  | "projectile"
  | "spring"
  | "collision"
  | "conveyor"
  | "plank"
  | "verticalCircle"
  | "alternatingField"
  | "velocitySelector"
  | "equivGravity"
  | "massEnergy"
  | "rampLaunch"
  | "bulletPlank"
  | "pendulum"
  | "orbit"
  /** 2026-11 课程补全包：磁场 / 电磁感应 / 热学 / 光学 / 原子 */
  | "magnet"
  | "emind"
  | "gas"
  | "optics"
  | "photo"
  /** 教材实验包 */
  | "paperTape"
  | "newton2"
  | "mechEnergy"
  | "momentumExp"
  /** 课堂演示包 */
  | "elevator"
  | "enginePower"
  | "wave";

export interface Scenario {
  id: string;
  title: string;
  grade: string;
  textbook: string;
  kind: ExperimentKind;
  world: { g: number; pixelsPerMeter: number };
  params: ParamDef[];
  questions: PredictQuestion[];
}

export type ForceId =
  | "gravity"
  | "normal"
  | "friction"
  | "drag"
  | "spring"
  | "electric"
  | "magnetic"
  | "resultant";

export interface Force {
  id: ForceId;
  label: string;
  /** 世界坐标矢量（N），y 向上 */
  vec: [number, number];
}

export interface ReadoutLine {
  label: string;
  value: string;
}

export const FORCE_COLORS: Record<ForceId, string> = {
  gravity: "#1d4ed8",
  normal: "#0e7c66",
  friction: "#b45309",
  drag: "#7c3aed",
  spring: "#0891b2",
  electric: "#ca8a04",
  magnetic: "#9333ea",
  resultant: "#dc2626",
};
