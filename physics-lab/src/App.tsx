import { useEffect, useRef, useState } from "react";
import { Engine } from "./core/physics";
import type { ReadoutLine, Scenario } from "./core/types";
import { SCENARIOS } from "./scenarios";
import { drawScene, hitDrag, applyDrag, type View } from "./renderer";
import DataPanel from "./DataPanel";
import { drawChart } from "./chart";
import { MATERIALS, MATERIAL_OPTIONS, bodyMaterial } from "./materials";
import { G_PRESETS } from "./scenarios";
import { MEMORY, DEFAULT_MEMORY } from "./memory";
import { parseProblem, type ParsedProblem } from "./parser";
import WorkshopPanel from "./WorkshopPanel";
import {
  loadMyExps, persistMyExps, upsertMyExp, removeMyExp,
  encodeShareCode, decodeShareCode, type StoredExp,
} from "./workshop";

const SPEEDS = [0.1, 0.25, 1];
const W = 760;
const H = 470;

/** 实验库分组（产品化导航） */
const GROUPS: { name: string; icon: string; ids: string[]; fold?: boolean }[] = [
  {
    name: "必修一 · 运动与力",
    icon: "📐",
    ids: ["free-fall-01", "paper-tape-01", "inclined-plane-01", "newton2-01", "elevator-01"],
  },
  {
    name: "必修一 · 牛顿定律专题",
    icon: "🛤️",
    ids: ["conveyor-01", "plank-01"],
  },
  {
    name: "必修二 · 曲线运动与能量",
    icon: "🎯",
    ids: ["projectile-01", "vcircle-01", "mech-energy-01", "engine-power-01", "orbit-01"],
  },
  {
    name: "选择性必修一 · 动量 振动 波",
    icon: "〰️",
    ids: ["collision-01", "momentum-exp-01", "bulletplank-01", "spring-01", "pendulum-01", "wave-01"],
  },
  {
    name: "选择性必修二 · 磁场与电磁感应",
    icon: "🧲",
    ids: ["magnet-01", "emind-01"],
  },
  {
    name: "选择性必修三 · 热学 光学 原子",
    icon: "🔆",
    ids: ["gas-01", "optics-01", "photo-01"],
  },
  {
    name: "拓展 · 专题与强基",
    icon: "🚀",
    fold: true,
    ids: ["ramp-01", "altfield-01", "selector-01", "equiv-01", "massenergy-01"],
  },
];

/** 实验图标 */
const ICONS: Record<string, string> = {
  "free-fall-01": "🪂",
  "paper-tape-01": "🧾",
  "newton2-01": "🛒",
  "mech-energy-01": "⚖️",
  "elevator-01": "🛗",
  "engine-power-01": "🚗",
  "wave-01": "🌊",
  "magnet-01": "🧲",
  "emind-01": "⚡",
  "gas-01": "🌡️",
  "optics-01": "🔦",
  "photo-01": "💡",
  "momentum-exp-01": "🎳",
  "inclined-plane-01": "📐",
  "projectile-01": "🎯",
  "spring-01": "〰️",
  "pendulum-01": "🕰️",
  "orbit-01": "🛰️",
  "collision-01": "💥",
  "conveyor-01": "🛤️",
  "plank-01": "🧱",
  "ramp-01": "⛰️",
  "bulletplank-01": "🔫",
  "vcircle-01": "🎠",
  "altfield-01": "⚡",
  "selector-01": "🧭",
  "equiv-01": "🪐",
  "massenergy-01": "⚛️",
};

/** 带摩擦接触的实验才显示材料选择器 */
const FRICTION_KINDS = new Set(["inclinedPlane", "conveyor", "plank", "rampLaunch", "bulletPlank"]);

function defaultParams(s: Scenario): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of s.params) out[p.key] = p.default;
  return out;
}

export default function App() {
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[0]);
  const engineRef = useRef(new Engine(SCENARIOS[0]));
  const engine = engineRef.current;
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoSlow, setAutoSlow] = useState(true);
  const [slowTag, setSlowTag] = useState<string | null>(null);
  const [histLen, setHistLen] = useState(1);
  const [scrub, setScrub] = useState<number | null>(null);
  const [params, setParams] = useState<Record<string, number>>(() => defaultParams(SCENARIOS[0]));
  const [show, setShow] = useState({ forces: true, resultant: false, decompose: true });
  const [readout, setReadout] = useState<ReadoutLine[]>([]);
  const [revealed, setRevealed] = useState<number | null>(null);
  /** 材料选择（index into MATERIALS，默认木头=1；同时写入 engine.params.material 供渲染） */
  const [matIdx, setMatIdx] = useState(1);
  /** 题目识别 */
  const [problemText, setProblemText] = useState("");
  const [parsed, setParsed] = useState<ParsedProblem | null>(null);
  /** 实验工坊 */
  const [myExps, setMyExps] = useState<StoredExp[]>(() => loadMyExps());
  const [workshop, setWorkshop] = useState<{ open: boolean; editing: StoredExp | null }>({ open: false, editing: null });
  const [toast, setToast] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<HTMLCanvasElement>(null);
  /** NOBOOK 式画布拖拽：当前按住的锚点 id（null=未拖拽） */
  const dragRef = useRef<string | null>(null);
  /** 侧栏分组折叠状态（拓展组默认收起） */
  const [folded, setFolded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUPS.filter((g) => g.fold).map((g) => [g.name, true])),
  );
  /** 主循环脏标记：暂停时跳过每帧重绘，任何引擎改动入口置 true 请求一次重绘 */
  const dirtyRef = useRef(true);

  const runningRef = useRef(running);
  const speedRef = useRef(speed);
  const showRef = useRef(show);
  runningRef.current = running;
  speedRef.current = speed;
  showRef.current = show;

  // 自动慢放开关 → 引擎
  useEffect(() => {
    engine.autoSlow = autoSlow;
  }, [engine, autoSlow]);

  // 轻提示自动消失
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const view: View = {
    ox: 40,
    oy: H - 20,
    ppm: scenario.world.pixelsPerMeter,
    width: W,
    height: H,
  };

  // 固定步长仿真 + 可变帧率渲染（方案 7.1 节）；DPR 缩放保证高分屏清晰
  // 脏检查优化：暂停且无改动时跳过 drawScene/drawChart，教室大屏挂机不再空耗 CPU/GPU
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastRead = 0;
    let lastReadoutSig = ""; // 读数签名：内容没变就不 setState，避免暂停时每 150ms 空重渲染
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const paint = () => {
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx && canvasRef.current) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawScene(ctx, engine, view, showRef.current);
      }
      const cctx = chartRef.current?.getContext("2d");
      if (cctx && chartRef.current) {
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawChart(cctx, W, 200, engine.series, engine.scenario.kind === "orbit" ? 600 : 8);
      }
    };
    dirtyRef.current = true; // 实验切换/引擎更换后强制补一帧
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      engine.running = runningRef.current;
      engine.scale = speedRef.current;
      engine.tick(dt);
      if (runningRef.current || dirtyRef.current) {
        paint();
        dirtyRef.current = false;
      }
      if (now - lastRead > 150) {
        lastRead = now;
        const nextReadout = engine.readout();
        const sig = nextReadout.map((l) => `${l.label}\u0001${l.value}`).join("\u0002");
        if (sig !== lastReadoutSig) {
          lastReadoutSig = sig;
          setReadout(nextReadout);
        }
        setRunning(engine.running);
        setSlowTag(engine.slowActive ? engine.eventTag : null);
        setHistLen(engine.history.length);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, scenario]);

  function switchScenario(s: Scenario) {
    const e = new Engine(s);
    e.setParam("material", matIdx); // 材料延续到新实验
    engineRef.current = e;
    setScenario(s);
    setParams(defaultParams(s));
    setRunning(false);
    setRevealed(null);
    setParsed(null);
    setReadout(e.readout());
  }

  /** 材料切换：μ 写进当前实验的摩擦参数，e 写进恢复系数（若有），颜色供渲染 */
  function applyMaterial(idx: number) {
    setMatIdx(idx);
    const mat = MATERIALS[idx];
    engine.setParam("material", idx);
    const muKey = scenario.params.find((p) => p.key === "mu" || p.key === "mu1")?.key;
    if (muKey) {
      engine.setParam(muKey, mat.mu);
      setParams((old) => ({ ...old, [muKey]: mat.mu }));
    }
    if (scenario.params.some((p) => p.key === "e")) {
      engine.setParam("e", mat.e);
      setParams((old) => ({ ...old, e: mat.e }));
    }
    dirtyRef.current = true; // 材料颜色/摩擦即时反映到画布
  }

  /** 载入识别结果：切到目标实验并写入 clamp 后的参数 */
  function loadParsed(p: ParsedProblem) {
    if (!p.scenarioId) return;
    const s = SCENARIOS.find((x) => x.id === p.scenarioId);
    if (!s) return;
    switchScenario(s);
    const next = defaultParams(s);
    for (const [k, v] of Object.entries(p.params)) {
      const def = s.params.find((pd) => pd.key === k);
      if (!def) continue;
      next[k] = Math.min(def.max, Math.max(def.min, v));
    }
    setParams(next);
    const e = engineRef.current;
    for (const [k, v] of Object.entries(next)) e.setParam(k, v);
    e.setParam("material", matIdx);
    e.reset();
    setReadout(e.readout());
  }

  /** 产品功能：导出当前画布为 PNG */
  function exportPng() {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.download = `力学实验室-${scenario.title}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "")}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }

  /** 产品功能：全屏演示模式（教室大屏） */
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  // ===== NOBOOK 式画布直接拖拽（仅暂停且 t=0 时可拖小球/箭头设初值）=====
  /** 指针事件坐标 → 画布逻辑坐标（画布 CSS 宽与逻辑 W 不同需换算） */
  function canvasPos(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const rect = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - rect.left) * (W / rect.width), (e.clientY - rect.top) * (H / rect.height)];
  }

  /** 把拖拽产生的参数写入引擎并重建初值（setParam 后必须 reset 才生效） */
  function commitDrag(key: string, value: number) {
    // 按滑杆步长取整，避免拖出 14.44017… 这类碎值
    const step = scenario.params.find((p) => p.key === key)?.step ?? 0.1;
    const snapped = Math.round(value / step) * step;
    engine.setParam(key, snapped);
    engine.reset();
    setParams((prev) => ({ ...prev, [key]: snapped }));
    setScrub(null);
    setReadout(engine.readout());
    dirtyRef.current = true; // 暂停态拖拽 → 请求下一帧重绘（场景+图表）
  }

  function onCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (runningRef.current) return;
    const [x, y] = canvasPos(e);
    const hit = hitDrag(engine, view, x, y);
    if (!hit) return;
    dragRef.current = hit.id;
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = applyDrag(engine, view, hit.id, x, y);
    if (next) commitDrag(next.key, next.value);
    e.preventDefault();
  }

  function onCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const [x, y] = canvasPos(e);
    if (dragRef.current) {
      const next = applyDrag(engine, view, dragRef.current, x, y);
      if (next) commitDrag(next.key, next.value);
      return;
    }
    // 悬停提示：可拖对象上显示抓手光标
    if (!runningRef.current) {
      const hit = hitDrag(engine, view, x, y);
      e.currentTarget.style.cursor = hit ? "grab" : "default";
    }
  }

  function onCanvasPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (dragRef.current) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* 指针已释放，忽略 */
      }
    }
  }

  // 快捷键：空格 播放/暂停 · R 重置 · S 截图 · F 全屏
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (e.code === "Space") {
        e.preventDefault();
        setRunning((r) => !r);
      } else if (k === "r") {
        engineRef.current.reset();
        setRunning(false);
        setReadout(engineRef.current.readout());
        dirtyRef.current = true;
      } else if (k === "s") exportPng();
      else if (k === "f") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario.id]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-gradient-to-r from-[#092e27] via-[#0c5344] to-[#0e7c66] text-white px-5 py-3 flex items-center gap-4 flex-wrap shadow-[0_4px_20px_-6px_rgba(9,46,39,0.5)]">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 grid place-items-center text-2xl shadow-inner">
            🔬
          </span>
          <div className="leading-tight">
            <div className="text-base font-bold tracking-wide">
              力学实验室 <span className="font-normal text-emerald-100/90">MechLab</span>
            </div>
            <div className="text-[11px] text-emerald-200/85">
              中学物理交互仿真 · 28 个实验 · 真实材料库 · 固定步长 1/120s · 离线可用
            </div>
          </div>
        </div>
        <span className="hidden md:inline text-[11px] px-2 py-1 rounded bg-black/20 border border-white/15 font-mono">
          空格 播放/暂停 · R 重置 · S 截图 · F 全屏
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={exportPng}
            className="px-3 py-1.5 rounded-lg text-sm bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur transition-colors"
            title="导出当前画布 PNG"
          >
            📸 导出截图
          </button>
          <button
            onClick={toggleFullscreen}
            className="px-3 py-1.5 rounded-lg text-sm bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur transition-colors"
            title="教室大屏全屏演示"
          >
            ⛶ 全屏演示
          </button>
        </div>
      </header>

      <main className="max-w-[1560px] mx-auto p-4 grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)_340px]">
        <nav className="card p-2.5 h-fit lg:sticky lg:top-[84px]">
            <div className="px-2 pt-1 pb-2.5 text-[11px] font-semibold text-slate-400 tracking-widest">
              📚 实验库
            </div>

          {/* 我的实验（实验工坊产物） */}
          <div className="mb-2.5">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 tracking-wider">🧪 我的实验</div>
            {myExps.length === 0 && (
              <div className="px-2.5 py-1 text-[11px] text-slate-400 leading-relaxed">
                还没有自定义实验——
                <button
                  onClick={() => setWorkshop({ open: true, editing: null })}
                  className="text-[#0e7c66] underline underline-offset-2"
                >
                  去工坊创建
                </button>
              </div>
            )}
            <div className="space-y-0.5">
              {myExps.map((exp) => {
                const active = exp.scenario.id === scenario.id;
                return (
                  <div key={exp.scenario.id} className={`group flex items-center rounded-md ${active ? "bg-[#0e7c66]" : "hover:bg-[#f2f7f5]"}`}>
                    <button
                      onClick={() => switchScenario(exp.scenario)}
                      title={exp.scenario.title}
                      className={`flex-1 min-w-0 text-left px-2.5 py-1.5 text-[13px] flex items-center gap-1.5 ${active ? "text-white font-medium" : "text-slate-700"}`}
                    >
                      <span className="shrink-0">{exp.icon}</span>
                      <span className="truncate">{exp.scenario.title}</span>
                    </button>
                    <span className={`shrink-0 flex gap-0.5 pr-1 ${active ? "" : "opacity-0 group-hover:opacity-100"}`}>
                      <button
                        onClick={() => setWorkshop({ open: true, editing: exp })}
                        title="编辑"
                        className={`w-6 h-6 rounded text-[11px] ${active ? "text-white/80 hover:text-white" : "text-slate-400 hover:text-[#0e7c66]"}`}
                      >
                        ✎
                      </button>
                      <button
                        onClick={() => {
                          const code = encodeShareCode(exp.scenario);
                          navigator.clipboard?.writeText(code).then(
                            () => setToast("分享码已复制，发给同学粘贴导入即可"),
                            () => window.prompt("复制分享码：", code),
                          );
                        }}
                        title="导出分享码"
                        className={`w-6 h-6 rounded text-[11px] ${active ? "text-white/80 hover:text-white" : "text-slate-400 hover:text-[#0e7c66]"}`}
                      >
                        📤
                      </button>
                      <button
                        onClick={() => {
                          setMyExps((old) => {
                            const next = removeMyExp(old, exp.scenario.id);
                            persistMyExps(next);
                            return next;
                          });
                          if (exp.scenario.id === scenario.id) {
                            engine.reset();
                            dirtyRef.current = true;
                          }
                        }}
                        title="删除"
                        className={`w-6 h-6 rounded text-[11px] ${active ? "text-white/80 hover:text-white" : "text-slate-400 hover:text-red-500"}`}
                      >
                        🗑
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-1.5 px-2 pt-1.5">
              <button
                onClick={() => setWorkshop({ open: true, editing: null })}
                className="flex-1 text-[11px] px-2 py-1.5 rounded-lg bg-[#0e7c66]/10 text-[#0e7c66] hover:bg-[#0e7c66]/20 font-medium transition-colors"
                title="不改代码自建实验：选模板→调参数→写问答"
              >
                ➕ 实验工坊
              </button>
              <button
                onClick={() => {
                  const code = window.prompt("粘贴实验分享码（MECH1. 开头）：");
                  if (!code) return;
                  const s = decodeShareCode(code);
                  if (!s) {
                    setToast("分享码无效或已损坏");
                    return;
                  }
                  setMyExps((old) => {
                    const next = upsertMyExp(old, { scenario: s, createdAt: Date.now(), icon: "🧪" });
                    persistMyExps(next);
                    return next;
                  });
                  switchScenario(s);
                  setToast(`已导入：${s.title}`);
                }}
                className="flex-1 text-[11px] px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                title="粘贴别人的分享码，把实验加到我的实验"
              >
                📥 导入
              </button>
            </div>
          </div>

          {GROUPS.map((g) => (
            <div key={g.name} className="mb-2.5">
              <div
                className={`px-2 py-1 text-[11px] font-semibold text-slate-400 tracking-wider ${g.fold ? "cursor-pointer hover:text-slate-600" : ""}`}
                onClick={() => g.fold && setFolded((o) => ({ ...o, [g.name]: !o[g.name] }))}
                title={g.fold ? "点击展开/收起（拓展内容默认收起）" : undefined}
              >
                {g.icon} {g.name}
                {g.fold && <span className="float-right">{folded[g.name] ? "▸" : "▾"}</span>}
              </div>
              <div className={`space-y-0.5 ${g.fold && folded[g.name] ? "hidden" : ""}`}>
                {g.ids.map((id) => {
                  const s = SCENARIOS.find((x) => x.id === id);
                  if (!s) return null;
                  const active = s.id === scenario.id;
                  return (
                    <button
                      key={id}
                      onClick={() => switchScenario(s)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[13px] flex items-center gap-2 transition-all ${
                        active
                          ? "bg-[#0e7c66] text-white font-medium shadow-md shadow-[#0e7c66]/25"
                          : "hover:bg-[#eef5f2] text-slate-600 hover:text-slate-900"
                      }`}
                      title={s.title}
                    >
                      <span className="shrink-0">{ICONS[id] ?? "🧪"}</span>
                      <span className="truncate">{s.title.replace(/（.*?）/g, "")}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-4 min-w-0">

          <div className="card p-4">
            <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
              <div>
                <h2 className="font-semibold text-[15px] flex items-center gap-2 flex-wrap">
                  <span>{ICONS[scenario.id] ?? "🧪"}</span>
                  {scenario.title}
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      running
                        ? "text-emerald-700 bg-emerald-50 animate-pulse"
                        : "text-slate-500 bg-slate-100"
                    }`}
                  >
                    {running ? "● 运行中" : "○ 已暂停"}
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  {scenario.grade} · {scenario.textbook}
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setRunning((r) => !r)}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white bg-[#0e7c66] hover:bg-[#0b6554] shadow-sm shadow-[#0e7c66]/35 transition-colors"
                >
                  {running ? "⏸ 暂停" : "▶ 运行"}
                </button>
                <button
                  onClick={() => {
                    engine.stepOnce();
                    dirtyRef.current = true;
                  }}
                  className="px-3 py-1.5 rounded-lg text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                  title="单步推进 1/120 秒"
                >
                  单步
                </button>
                <button
                  onClick={() => {
                    engine.reset();
                    setRunning(false);
                    setReadout(engine.readout());
                    dirtyRef.current = true;
                  }}
                  className="px-3 py-1.5 rounded-lg text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  重置
                </button>
                <span className="w-px h-5 bg-slate-200 mx-1" />
                <div className="flex bg-slate-100 rounded-lg p-0.5">
                  {SPEEDS.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-0.5 rounded-md text-xs font-medium transition-all ${
                        speed === s
                          ? "bg-white text-[#0e7c66] shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
                <span className="w-px h-5 bg-slate-200 mx-1" />
                <button
                  onClick={() => setAutoSlow((v) => !v)}
                  title="碰撞/反弹/击中等关键时刻自动 0.12× 慢放约 3 秒"
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    autoSlow ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  🐢 自动慢放{autoSlow ? "开" : "关"}
                </button>
              </div>
              {slowTag && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
                  <span className="animate-pulse">🐢</span>
                  <span>慢放中：{slowTag}</span>
                </div>
              )}
            </div>
            <canvas
              ref={canvasRef}
              width={W * Math.min(window.devicePixelRatio || 1, 2)}
              height={H * Math.min(window.devicePixelRatio || 1, 2)}
              style={{ aspectRatio: `${W} / ${H}`, touchAction: "none" }}
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              className="w-full rounded-xl bg-[#fbfdfc] select-none ring-1 ring-slate-100"
            />
            {histLen > 2 && (
              <div className="mt-3 flex items-center gap-2.5 bg-[#f5f9f7] rounded-xl px-3 py-2">
                <span className="text-xs text-slate-500 shrink-0">⏪ 时间轴回放</span>
                <input
                  type="range"
                  min={0}
                  max={histLen - 1}
                  step={1}
                  value={scrub ?? histLen - 1}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setScrub(i);
                    engine.seek(i);
                    setRunning(false);
                    setReadout(engine.readout());
                    dirtyRef.current = true;
                  }}
                  className="w-full accent-[#0e7c66]"
                />
                <span className="text-xs font-mono text-slate-500 shrink-0 w-16 text-right">
                  t={(engine.history[scrub ?? histLen - 1] as { t: number } | undefined)?.t.toFixed(2) ?? "0.00"}s
                </span>
                <button
                  onClick={() => {
                    setScrub(null);
                    setRunning(true);
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg bg-white text-[#0e7c66] font-medium shadow-sm hover:bg-[#f0f6f3] shrink-0 transition-colors"
                  title="从当前时间点继续仿真（其后旧时间线被覆盖）"
                >
                  从此继续 ▶
                </button>
              </div>
            )}
          </div>

          <div className="card p-4">
            <div className="card-h3">
              实时图表{" "}
              <span className="text-slate-400 font-normal text-xs">
                {scenario.kind === "orbit"
                  ? "x 轴为最近 600 仿真秒（轨道尺度），y 轴自动缩放"
                  : "x 轴为最近 8 秒，y 轴自动缩放"}
              </span>
            </div>
            <canvas
              ref={chartRef}
              width={W * Math.min(window.devicePixelRatio || 1, 2)}
              height={200 * Math.min(window.devicePixelRatio || 1, 2)}
              style={{ aspectRatio: `${W} / 200` }}
              className="w-full"
            />
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <h3 className="card-h3">参数面板（拖动即时生效）</h3>
            <div className="space-y-3">
              {FRICTION_KINDS.has(scenario.kind) && (
                <label className="block">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-600">接触材料（真实手册值）</span>
                    <span className="font-mono text-[#0e7c66] font-semibold">
                      {bodyMaterial(matIdx).name}
                    </span>
                  </div>
                  <select
                    value={matIdx}
                    onChange={(e) => applyMaterial(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm bg-white"
                  >
                    {MATERIAL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {bodyMaterial(matIdx).note}
                  </p>
                </label>
              )}
              {scenario.params.map((p) => (
                <label key={p.key} className="block">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-600">{p.label}</span>
                    <span className="font-mono text-[#0e7c66] font-semibold">
                      {params[p.key]}
                      {p.unit ? ` ${p.unit}` : ""}
                    </span>
                  </div>
                  {p.options ? (
                    <select
                      value={params[p.key]}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setParams((old) => ({ ...old, [p.key]: v }));
                        engine.setParam(p.key, v);
                        engine.reset(); // 模型切换回到初始状态
                        dirtyRef.current = true;
                      }}
                      className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm bg-[#fbfdfc] focus:outline-none focus:ring-2 focus:ring-[#0e7c66]/30 focus:border-[#0e7c66]/40 transition-colors"
                    >
                      {p.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="range"
                      min={p.min}
                      max={p.max}
                      step={p.step}
                      value={params[p.key]}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setParams((old) => ({ ...old, [p.key]: v }));
                        engine.setParam(p.key, v);
                        // 初始条件/碰撞设置类参数：改动后回到新起点
                        if (
                          ["h0", "x0", "v0", "v1", "v2", "e", "m1", "m2", "model"].includes(
                            p.key,
                          )
                        )
                          engine.reset();
                        dirtyRef.current = true;
                      }}
                      className="w-full"
                    />
                  )}
                  {p.key === "g" && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {G_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          title={preset.note}
                          onClick={() => {
                            setParams((old) => ({ ...old, g: preset.value }));
                            engine.setParam("g", preset.value);
                            dirtyRef.current = true;
                          }}
                          className={`text-[11px] px-2 py-0.5 rounded-full font-medium transition-colors ${
                            Math.abs((params.g ?? 0) - preset.value) < 0.06
                              ? "bg-[#0e7c66] text-white shadow-sm shadow-[#0e7c66]/30"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </label>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="card-h3">显示开关</h3>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
              {(
                [
                  ["forces", "受力箭头"],
                  ["resultant", "合力 F合"],
                  ["decompose", "正交分解"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={show[key]}
                    onChange={(e) => setShow((s) => ({ ...s, [key]: e.target.checked }))}
                    className="accent-[#0e7c66]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="card-h3">实时读数</h3>
            <table className="w-full text-xs">
              <tbody>
                {readout.map((line) => (
                  <tr key={line.label} className="border-b border-slate-100 last:border-0 hover:bg-[#f7faf8] transition-colors">
                    <td className="py-1.5 text-slate-500">{line.label}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-[#14201c] tabular-nums">
                      {line.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-4">
            <h3 className="card-h3">🔬 预测—观察—解释</h3>
            <div className="space-y-3">
              {scenario.questions.map((q, i) => (
                <div key={i} className="rounded-xl bg-[#f0f6f3] p-3 text-sm">
                  <p className="leading-relaxed">{q.prompt}</p>
                  <button
                    onClick={() => setRevealed(revealed === i ? null : i)}
                    className="mt-1.5 text-xs text-[#0e7c66] font-medium hover:underline"
                  >
                    {revealed === i ? "收起答案 ▲" : "揭晓答案 ▼"}
                  </button>
                  {revealed === i && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 border-t border-emerald-100 pt-1.5">
                      ✅ {q.answer}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h3 className="card-h3">📝 题目识别 → 模型与分析</h3>
            <textarea
              value={problemText}
              onChange={(e) => setProblemText(e.target.value)}
              placeholder="粘贴题目原文，如：质量 2kg 的滑块从 θ=30°、μ=0.1 的斜面滑下，底端离地 1.5m，求落点到斜面底端的距离…"
              rows={4}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-[13px] leading-relaxed bg-[#fbfdfc] focus:outline-none focus:ring-2 focus:ring-[#0e7c66]/30 focus:border-[#0e7c66]/40 transition-colors"
            />
            <button
              onClick={() => setParsed(problemText.trim() ? parseProblem(problemText) : null)}
              disabled={!problemText.trim()}
              className="mt-2.5 w-full px-3 py-2 rounded-xl text-sm font-semibold text-white bg-[#0e7c66] hover:bg-[#0b6554] disabled:opacity-40 shadow-sm shadow-[#0e7c66]/30 transition-colors"
            >
              识别实验与参数
            </button>
            {parsed && (
              <div className="mt-2.5 space-y-2 text-xs">
                <div
                  className={`rounded-lg p-2.5 border ${
                    parsed.scenarioId
                      ? "bg-[#f2f7f5] border-emerald-100"
                      : "bg-amber-50 border-amber-200"
                  }`}
                >
                  <p className="font-semibold">
                    {parsed.scenarioId
                      ? `命中：${SCENARIOS.find((s) => s.id === parsed.scenarioId)?.title ?? parsed.scenarioId}`
                      : "未能识别实验类型（可尝试换关键词，如「斜面」「子弹」「传送带」）"}
                  </p>
                  {parsed.matched.length > 0 && (
                    <p className="text-slate-500 mt-1">关键词：{parsed.matched.join("、")}</p>
                  )}
                </div>
                {Object.keys(parsed.params).length > 0 && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <p className="font-semibold text-slate-600 mb-1">识别到的参数</p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(parsed.params).map(([k, v]) => (
                        <span
                          key={k}
                          className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200"
                        >
                          {k}={v}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {parsed.analysis.length > 0 && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <p className="font-semibold text-slate-600 mb-1">分步分析</p>
                    <ol className="space-y-1 list-decimal list-inside text-slate-600 leading-relaxed">
                      {parsed.analysis.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ol>
                  </div>
                )}
                {parsed.scenarioId && (
                  <button
                    onClick={() => loadParsed(parsed)}
                    className="w-full px-3 py-1.5 rounded-xl text-sm font-medium border border-[#0e7c66]/50 text-[#0e7c66] hover:bg-[#f0f6f3] transition-colors"
                  >
                    载入模型与参数 →
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="card p-4">
            <h3 className="card-h3">📖 记忆要点</h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600">
              {(MEMORY[scenario.id] ?? DEFAULT_MEMORY).map((line, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="text-[#0e7c66] shrink-0">◆</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <DataPanel engine={engine} running={running} scenario={scenario} />
        </aside>
      </main>

      <footer className="text-center text-xs text-slate-400 pb-6 pt-1 tracking-wide">
        力学实验室 MechLab v1.1 · 固定步长 1/120s · 单位制 SI · 实验工坊 ·
        可安装离线使用（PWA）· 数据不出本机
      </footer>

      {workshop.open && (
        <WorkshopPanel
          editing={workshop.editing}
          onClose={() => setWorkshop({ open: false, editing: null })}
          onSave={(exp) => {
            setMyExps((old) => {
              const next = upsertMyExp(old, exp);
              persistMyExps(next);
              return next;
            });
            setWorkshop({ open: false, editing: null });
            switchScenario(exp.scenario);
            setToast(`已保存：${exp.scenario.title}`);
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#085041] text-white text-sm px-4 py-2 rounded-full shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
