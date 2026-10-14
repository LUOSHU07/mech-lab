/**
 * 真实材料库 —— 摩擦因数与恢复系数取工程手册/教材典型值
 * （《物理教学手册》常用配对 + Young & Freedman 表 5.1 量级）
 * 每个"材料"给出它与常规硬质表面（木地面/钢板）配对时的动摩擦因数，
 * 以及小球落地反弹的恢复系数 e（牛顿碰撞定律）。
 */
export interface Material {
  id: string;
  name: string;
  /** 动摩擦因数（典型配对值） */
  mu: number;
  /** 恢复系数：落地反弹 vy' = -e·vy（e=0 完全非弹性，e=1 完全弹性） */
  e: number;
  /** 画布主色 */
  color: string;
  /** 画布深色（描边/文字） */
  dark: string;
  /** 教学备注：数据来源量级提示 */
  note: string;
}

/** index 1（木头）是全站默认——颜色沿用墨玉青，保持既有视觉识别 */
export const MATERIALS: Material[] = [
  {
    id: "steel",
    name: "钢",
    mu: 0.2,
    e: 0.55,
    color: "#64748b",
    dark: "#334155",
    note: "钢-钢 μ≈0.2；轴承滚珠抛光后可低至 0.05",
  },
  {
    id: "wood",
    name: "木头",
    mu: 0.35,
    e: 0.3,
    color: "#0e7c66",
    dark: "#0e4d40",
    note: "木-木 μ≈0.35（教材典型值）；木块落地反弹弱",
  },
  {
    id: "rubber",
    name: "橡胶",
    mu: 0.75,
    e: 0.82,
    color: "#334155",
    dark: "#1e293b",
    note: "橡胶-混凝土 μ≈0.7~0.8；弹力球 e≈0.8，反弹最猛",
  },
  {
    id: "glass",
    name: "玻璃",
    mu: 0.4,
    e: 0.66,
    color: "#93c5fd",
    dark: "#1d4ed8",
    note: "玻璃珠在硬地面上 e≈0.66，声音清脆、反弹高",
  },
  {
    id: "ice",
    name: "冰",
    mu: 0.03,
    e: 0.1,
    color: "#67e8f9",
    dark: "#0e7490",
    note: "冰-冰 μ≈0.03（0°C）；近乎不反弹，一滑到底",
  },
];

/** 材料下拉选项（ParamDef.options 兼容格式） */
export const MATERIAL_OPTIONS = MATERIALS.map((m, i) => ({
  label: `${m.name}（μ≈${m.mu.toFixed(2)}，e≈${m.e.toFixed(2)}）`,
  value: i,
}));

/** 读取物体的渲染材料（未设置时回落到木头=默认墨玉青） */
export function bodyMaterial(materialParam: number | undefined): Material {
  const i = Math.round(materialParam ?? 1);
  return MATERIALS[i] ?? MATERIALS[1];
}
