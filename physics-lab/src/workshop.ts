/**
 * 实验工坊 —— 让任何人（老师/学生）不改代码自建实验
 *
 * 原理：自定义实验 = 一个普通 Scenario（id 前缀 custom-），与内置实验走同一引擎/渲染/读数。
 * 存储在浏览器 localStorage；跨设备流通用「分享码」（版本前缀 + Base64(JSON)）。
 */
import type { ExperimentKind, ParamDef, PredictQuestion, Scenario } from "./core/types";
import { SCENARIOS } from "./scenarios";

const STORE_KEY = "mechlab.myExperiments.v1";
export const CODE_PREFIX = "MECH1.";
const MAX_EXPS = 50;
const MAX_TITLE = 60;
const MAX_PROMPT = 200;
const MAX_ANSWER = 600;

const VALID_KINDS: ExperimentKind[] = [
  "freeFall", "inclinedPlane", "projectile", "spring", "collision", "conveyor",
  "plank", "verticalCircle", "alternatingField", "velocitySelector", "equivGravity",
  "massEnergy", "rampLaunch", "bulletPlank",
];

/** 我的实验存储条目（icon 从基础模型继承，供侧栏显示） */
export interface StoredExp {
  scenario: Scenario;
  createdAt: number;
  icon: string;
}

// ---------- 存储 ----------

export function loadMyExps(): StoredExp[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as StoredExp[];
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((e) => e && e.scenario && VALID_KINDS.includes(e.scenario.kind))
      .slice(0, MAX_EXPS);
  } catch {
    return [];
  }
}

export function persistMyExps(list: StoredExp[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX_EXPS)));
  } catch {
    /* 存储满/隐私模式：静默（内存中仍可用） */
  }
}

export function upsertMyExp(list: StoredExp[], exp: StoredExp): StoredExp[] {
  const rest = list.filter((e) => e.scenario.id !== exp.scenario.id);
  return [exp, ...rest].slice(0, MAX_EXPS);
}

export function removeMyExp(list: StoredExp[], id: string): StoredExp[] {
  return list.filter((e) => e.scenario.id !== id);
}

// ---------- 创建 ----------

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface WorkshopDraft {
  title: string;
  params: Record<string, number>;
  questions: PredictQuestion[];
}

/** 以内置实验为模板生成自定义实验：参数初值可改（钳制在量程内），标题/问答可自定义 */
export function makeCustom(
  base: Scenario,
  draft: WorkshopDraft,
  icon: string,
): StoredExp {
  const params: ParamDef[] = base.params.map((p) => ({
    ...p,
    default: clamp(draft.params[p.key] ?? p.default, p.min, p.max),
  }));
  const questions: PredictQuestion[] = draft.questions
    .filter((q) => q.prompt.trim() && q.answer.trim())
    .slice(0, 4)
    .map((q) => ({
      prompt: q.prompt.trim().slice(0, MAX_PROMPT),
      answer: q.answer.trim().slice(0, MAX_ANSWER),
    }));
  const scenario: Scenario = {
    ...base,
    id: `custom-${base.id}-${Date.now().toString(36)}`,
    title: draft.title.trim().slice(0, MAX_TITLE) || `我的·${base.title}`,
    params,
    questions,
  };
  return { scenario, createdAt: Date.now(), icon };
}

// ---------- 分享码（版本化前缀 + Base64，UTF-8 安全） ----------

function toB64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromB64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** 从自定义实验 id 提取基础实验（用于参数钳制与图标回退） */
export function baseIdOf(customId: string): string | null {
  const m = customId.match(/^custom-(.+)-[0-9a-z]+$/);
  return m ? m[1] : null;
}

export function encodeShareCode(s: Scenario): string {
  return CODE_PREFIX + toB64(JSON.stringify(s));
}

/** 解析并校验分享码：kind 必须合法、参数钳制回基础量程、文本截断，任何异常返回 null */
export function decodeShareCode(code: string): Scenario | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith(CODE_PREFIX)) return null;
    const obj = JSON.parse(fromB64(trimmed.slice(CODE_PREFIX.length))) as Scenario;
    if (!obj || typeof obj !== "object") return null;
    if (!VALID_KINDS.includes(obj.kind)) return null;
    if (typeof obj.title !== "string") return null;
    if (!obj.world || typeof obj.world.g !== "number" || typeof obj.world.pixelsPerMeter !== "number") return null;
    if (!Array.isArray(obj.params)) return null;
    const baseId = typeof obj.id === "string" ? baseIdOf(obj.id) : null;
    const base = baseId ? getBuiltinById(baseId) : null;
    const params: ParamDef[] = obj.params
      .filter((p) => p && typeof p.key === "string" && typeof p.min === "number" && typeof p.max === "number" && p.max >= p.min && typeof p.step === "number" && p.step > 0)
      .slice(0, 12)
      .map((p) => ({
        key: p.key.slice(0, 24),
        label: String(p.label ?? p.key).slice(0, 30),
        min: p.min,
        max: p.max,
        step: p.step,
        default: clamp(Number(p.default ?? p.min), p.min, p.max),
        unit: p.unit ? String(p.unit).slice(0, 10) : undefined,
        options: Array.isArray(p.options) ? p.options.slice(0, 6) : undefined,
      }));
    const questions: PredictQuestion[] = (Array.isArray(obj.questions) ? obj.questions : [])
      .filter((q) => q && typeof q.prompt === "string" && typeof q.answer === "string")
      .slice(0, 4)
      .map((q) => ({ prompt: q.prompt.slice(0, MAX_PROMPT), answer: q.answer.slice(0, MAX_ANSWER) }));
    // 有基础模型时，参数量程以内置为准（防篡改越界）
    if (base) {
      for (const p of params) {
        const bp = base.params.find((b) => b.key === p.key);
        if (bp) {
          p.min = bp.min;
          p.max = bp.max;
          p.step = bp.step;
          p.default = clamp(p.default, bp.min, bp.max);
        }
      }
    }
    const id = `custom-${obj.kind}-${Date.now().toString(36)}`; // 导入一律给新 id，避免覆盖冲突
    return {
      id,
      kind: obj.kind,
      title: obj.title.slice(0, MAX_TITLE),
      grade: typeof obj.grade === "string" ? obj.grade.slice(0, 20) : "自定义",
      textbook: typeof obj.textbook === "string" ? obj.textbook.slice(0, 60) : "实验工坊分享",
      world: {
        g: clamp(obj.world.g, 0.1, 30),
        pixelsPerMeter: clamp(obj.world.pixelsPerMeter, 10, 400),
      },
      params,
      questions,
    };
  } catch {
    return null;
  }
}

function getBuiltinById(id: string): Scenario | null {
  return SCENARIOS.find((s) => s.id === id) ?? null;
}
