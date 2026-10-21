import type {
  AltFieldState,
  BulletPlankState,
  CircleState,
  CollisionState,
  ConveyorState,
  Engine,
  EquivState,
  FreeFallState,
  InclineState,
  MassEnergyState,
  MechEnergyState,
  MomentumExpState,
  Newton2State,
  OrbitState,
  PaperTapeState,
  PendulumState,
  PlankState,
  ProjectileState,
  RampState,
  SelectorState,
  SpringState,
  ElevatorState,
  EnginePowerState,
  WaveState,
} from "./core/physics";
import {
  ALT_SCREEN_GAP,
  ALT_X0,
  BELT_LEN,
  EARTH_R,
  PLANE_LEN,
  PLANK_LEN,
  PENDULUM_PIVOT,
  altCenterY,
  ballRadius,
} from "./core/physics";
import { FORCE_COLORS } from "./core/types";
import { bodyMaterial } from "./materials";

/** 物体投影：真实感的核心细节（贴地物体投影弱，空中物体投影随高度扩散变淡） */
function applyShadow(
  ctx: CanvasRenderingContext2D,
  heightAboveGroundPx: number,
) {
  const h = Math.max(0, heightAboveGroundPx);
  ctx.shadowColor = `rgba(15, 23, 42, ${Math.max(0.12, 0.28 - h / 400)})`;
  ctx.shadowBlur = 4 + h / 24;
  ctx.shadowOffsetY = Math.max(2, 3 - h / 300);
}
function clearShadow(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

/** 世界坐标 → 画布坐标：原点在左下，y 向上 */
export interface View {
  ox: number;
  oy: number;
  ppm: number;
  width: number;
  height: number;
}

export function w2s(v: View, x: number, y: number): [number, number] {
  return [v.ox + x * v.ppm, v.oy - y * v.ppm];
}

export function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size = 9,
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - size * Math.cos(angle - 0.42), y - size * Math.sin(angle - 0.42));
  ctx.lineTo(x - size * Math.cos(angle + 0.42), y - size * Math.sin(angle + 0.42));
  ctx.closePath();
  ctx.fill();
}

function drawForceVector(
  ctx: CanvasRenderingContext2D,
  from: [number, number],
  vec: [number, number],
  color: string,
  pxPerN: number,
  label: string,
  unit = "N",
) {
  const dx = vec[0] * pxPerN;
  const dy = -vec[1] * pxPerN; // 世界 y 向上 → 画布 y 向下
  if (Math.hypot(dx, dy) < 4) return;
  const [x1, y1] = from;
  const [x2, y2] = [x1 + dx, y1 + dy];
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  drawArrowHead(ctx, x2, y2, angle);
  ctx.restore();
  const mag = Math.hypot(vec[0], vec[1]);
  const lx = x2 + Math.cos(angle) * 14;
  const ly = y2 + Math.sin(angle) * 14;
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`${label} ${mag.toFixed(1)}${unit}`, lx, ly);
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  ctx.clearRect(0, 0, view.width, view.height);
  // 实验室背景：墙面渐变 + 顶灯高光（真实仪器感）
  const wall = ctx.createLinearGradient(0, 0, 0, view.height);
  wall.addColorStop(0, "#f8fafc");
  wall.addColorStop(0.72, "#eef3f8");
  wall.addColorStop(1, "#e3e9f1");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, view.width, view.height);
  const lamp = ctx.createRadialGradient(
    view.width / 2,
    -60,
    20,
    view.width / 2,
    -60,
    view.width * 0.75,
  );
  lamp.addColorStop(0, "rgba(255,255,255,0.9)");
  lamp.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, view.width, view.height);
  drawGrid(ctx, view);

function drawGrid(ctx: CanvasRenderingContext2D, v: View) {
  // 次网格（0.25 单位，坐标纸质感）
  ctx.strokeStyle = "#f1f4f8";
  ctx.lineWidth = 1;
  const minor = v.ppm / 4;
  if (minor >= 4) {
    for (let x = v.ox; x <= v.width; x += minor) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, v.height);
      ctx.stroke();
    }
    for (let y = v.oy; y >= 0; y -= minor) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(v.width, y);
      ctx.stroke();
    }
  }
  // 主网格（1 单位）——轨道实验 ppm 为 1e-6 量级，网格无意义必须跳过（否则死循环）
  ctx.strokeStyle = "#e2e8f0";
  const step = v.ppm;
  if (step >= 4) {
    for (let x = v.ox; x <= v.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, v.height);
      ctx.stroke();
    }
    for (let y = v.oy; y >= 0; y -= step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(v.width, y);
      ctx.stroke();
    }
  }
  // 地面
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, v.oy);
  ctx.lineTo(v.width, v.oy);
  ctx.stroke();
}

function drawFreeFall(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as FreeFallState;
  const ax = w2s(view, 2.4, 0)[0];
  const bx = w2s(view, 3.6, 0)[0];
  const pa = w2s(view, 2.4, st.yA);
  const pb = w2s(view, 3.6, st.yB);
  const r = Math.max(7, Math.cbrt(engine.params.m) * 8);

  // 下落轨迹虚线 + 高度标注
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(ax, w2s(view, 0, engine.params.h0)[1]);
  ctx.lineTo(ax, view.oy);
  ctx.moveTo(bx, w2s(view, 0, engine.params.h0)[1]);
  ctx.lineTo(bx, view.oy);
  ctx.stroke();
  ctx.setLineDash([]);

  // 两球
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(pa[0], pa[1], r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7c3aed";
  ctx.beginPath();
  ctx.arc(pb[0], pb[1], r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`A 无阻力  h=${st.yA.toFixed(1)}m  v=${st.vA.toFixed(1)}m/s`, ax - 60, pa[1] - r - 8);
  ctx.fillText(`B 有阻力  h=${st.yB.toFixed(1)}m  v=${st.vB.toFixed(1)}m/s`, bx - 60, pb[1] - r - 8);

  if (show.forces) {
    const forces = engine.forces("A");
    const all = [...forces, ...engine.forces("B", show.resultant)];
    const maxMag = Math.max(...all.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    drawForceVector(ctx, pa, forces[0].vec, "#1d4ed8", pxPerN, "G");
    if (engine.params.b > 0) {
      const fB = engine.forces("B", show.resultant);
      drawForceVector(ctx, pb, fB[0].vec, "#1d4ed8", pxPerN, "G");
      if (fB[1]) drawForceVector(ctx, pb, fB[1].vec, "#7c3aed", pxPerN, "f阻");
      const res = fB.find((f) => f.id === "resultant");
      if (res) drawForceVector(ctx, pb, res.vec, "#dc2626", pxPerN, "F合");
    } else {
      drawForceVector(ctx, pb, forces[0].vec, "#1d4ed8", pxPerN, "G");
    }
  }
}

/** ===== 教材实验包绘图 ===== */

function drawCarBlock(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, label: string) {
  ctx.fillStyle = "#0e7c66";
  ctx.beginPath();
  ctx.roundRect(cx, cy - h, w, h, 4);
  ctx.fill();
  // 车轮
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(cx + w * 0.22, cy, 4, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.78, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(label, cx + w / 2 - ctx.measureText(label).width / 2, cy - h / 2 + 4);
}

function drawPaperTape(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as PaperTapeState;
  const ppm = view.ppm;
  const stripY = view.oy - 44;
  const startX = view.ox + 66;
  const carX = startX + st.x * ppm;

  // 打点计时器
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.roundRect(startX - 52, stripY - 16, 44, 32, 4);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "10px system-ui";
  ctx.fillText("计时器", startX - 46, stripY + 3);

  // 纸带
  const tapeEnd = Math.max(carX, startX);
  ctx.fillStyle = "#f5f0e6";
  ctx.fillRect(startX, stripY - 9, tapeEnd - startX, 18);
  ctx.strokeStyle = "#d6cfc0";
  ctx.strokeRect(startX, stripY - 9, tapeEnd - startX, 18);

  // 打点序列 + 前 6 段间距标注
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < st.dots.length; i++) {
    const px = startX + st.dots[i] * ppm;
    ctx.beginPath();
    ctx.arc(px, stripY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#b45309";
  ctx.font = "10px system-ui";
  for (let i = 0; i < Math.min(6, st.dots.length - 1); i++) {
    const a = startX + st.dots[i] * ppm;
    const b = startX + st.dots[i + 1] * ppm;
    ctx.fillText(`Δx${i + 1}`, (a + b) / 2 - 10, stripY - 14);
  }

  // 小车（在纸带右端）
  drawCarBlock(ctx, carX - 46, view.oy - 8, 52, 26, "m");
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText(`x=${st.x.toFixed(2)}m  v=${st.v.toFixed(2)}m/s`, carX - 60, stripY - 34);
  ctx.fillText(`已打 ${st.dots.length}/24 点`, view.width - 130, view.oy - 8);
}

function drawNewton2(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as Newton2State;
  const ppm = view.ppm;
  const pulleyX = view.width - 52;
  const carW = 62;
  const carX = Math.min(view.ox + 8 + st.x * ppm, pulleyX - carW - 60);
  const tableY = view.oy - 4;

  // 定滑轮 + 桌沿支架
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pulleyX + 12, tableY - 14, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pulleyX + 12, tableY - 26);
  ctx.lineTo(pulleyX + 12, tableY);
  ctx.stroke();

  // 绳：车 → 滑轮 → 沙桶
  const carTopY = tableY - 20;
  ctx.strokeStyle = "#64748b";
  ctx.beginPath();
  ctx.moveTo(carX + carW, carTopY);
  ctx.lineTo(pulleyX + 12, tableY - 26);
  ctx.stroke();
  const bucketDrop = Math.min(st.x * ppm, 210);
  const bucketY = tableY - 26 + bucketDrop;
  ctx.beginPath();
  ctx.moveTo(pulleyX + 12, tableY - 26);
  ctx.lineTo(pulleyX + 12, bucketY - 20);
  ctx.stroke();

  // 沙桶
  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.moveTo(pulleyX + 4, bucketY - 18);
  ctx.lineTo(pulleyX + 20, bucketY - 18);
  ctx.lineTo(pulleyX + 16, bucketY);
  ctx.lineTo(pulleyX + 8, bucketY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "11px system-ui";
  ctx.fillText("m₀", pulleyX + 6, bucketY - 6);

  // 小车
  drawCarBlock(ctx, carX, tableY, carW, 22, "m");
  ctx.fillStyle = "#475569";
  ctx.font = "12px system-ui";
  ctx.fillText(`x=${st.x.toFixed(2)}m  v=${st.v.toFixed(2)}m/s`, view.ox + 6, tableY - 34);
  ctx.fillText(`a=${st.a.toFixed(3)}m/s²  F≈m₀g`, view.ox + 6, tableY + 18);
}

function drawMechEnergy(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as MechEnergyState;
  const ppm = view.ppm;
  const tapeX = view.ox + 130;
  const topY = 34;

  // 打点计时器（上）
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.roundRect(tapeX - 56, topY - 20, 46, 30, 4);
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "10px system-ui";
  ctx.fillText("计时器", tapeX - 50, topY - 1);

  // 竖直纸带
  const weightY = topY + st.d * ppm;
  ctx.fillStyle = "#f5f0e6";
  ctx.fillRect(tapeX - 7, topY, 14, Math.max(weightY - topY, 2));
  ctx.strokeStyle = "#d6cfc0";
  ctx.strokeRect(tapeX - 7, topY, 14, Math.max(weightY - topY, 2));

  // 打点序列
  ctx.fillStyle = "#1e293b";
  for (let i = 0; i < st.dots.length; i++) {
    const py = topY + st.dots[i] * ppm;
    ctx.beginPath();
    ctx.arc(tapeX, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // 点序号标注（每 5 个点标一次）
  ctx.fillStyle = "#b45309";
  ctx.font = "10px system-ui";
  for (let i = 0; i < st.dots.length; i += 5) {
    ctx.fillText(`${i}`, tapeX + 12, topY + st.dots[i] * ppm + 3);
  }

  // 重物
  const r = 14;
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(tapeX, weightY + r + 8, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px system-ui";
  ctx.fillText("m", tapeX - 4, weightY + r + 12);

  // 高度标尺
  ctx.strokeStyle = "#cbd5e1";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(tapeX - 90, topY);
  ctx.lineTo(tapeX - 90, weightY);
  ctx.moveTo(tapeX - 96, topY);
  ctx.lineTo(tapeX - 84, topY);
  ctx.moveTo(tapeX - 96, weightY);
  ctx.lineTo(tapeX - 84, weightY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#475569";
  ctx.fillText(`h=${st.d.toFixed(3)}m`, tapeX - 118, (topY + weightY) / 2);

  // 右侧对比条：ΔEp vs ΔEk
  const { m, g } = engine.params;
  const dEp = m * g * st.d;
  const dEk = 0.5 * m * st.v * st.v;
  const maxE = Math.max(dEp, 1e-9);
  const barX = view.width - 150;
  const barMax = 260;
  ctx.font = "12px system-ui";
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(barX, view.oy - (dEp / maxE) * barMax, 44, (dEp / maxE) * barMax);
  ctx.fillText("ΔEp=mgh", barX - 6, view.oy + 14);
  ctx.fillStyle = "#0e7c66";
  ctx.fillRect(barX + 66, view.oy - (dEk / maxE) * barMax, 44, (dEk / maxE) * barMax);
  ctx.fillText("ΔEk=½mv²", barX + 52, view.oy + 14);
  ctx.fillStyle = "#64748b";
  ctx.fillText(`v=${st.v.toFixed(2)}m/s`, barX + 40, 40);
}

function drawMomentumExp(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as MomentumExpState;
  const ppm = view.ppm;
  const trackY = view.oy - 30;
  const gw = 34; // 滑块宽
  const x1 = view.ox + st.x1 * ppm;
  const x2 = view.ox + st.x2 * ppm;

  // 气垫导轨 + 喷气孔
  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.roundRect(view.ox - 10, trackY, view.width - view.ox - 40, 10, 4);
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  for (let px = view.ox; px < view.width - 60; px += 26) {
    ctx.beginPath();
    ctx.arc(px, trackY + 5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 滑块
  const drawGlider = (px: number, color: string, label: string, v: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(px - gw / 2, trackY - 26, gw, 26, 5);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px system-ui";
    ctx.fillText(label, px - 8, trackY - 9);
    ctx.fillStyle = "#475569";
    ctx.font = "12px system-ui";
    ctx.fillText(`v=${v.toFixed(2)}`, px - 20, trackY - 34);
  };
  drawGlider(x1, "#1d4ed8", "m₁", st.v1);
  drawGlider(x2, "#b45309", "m₂", st.v2);

  // 数据记录卡（碰撞前后）
  const cardX = view.width - 236;
  const cardY = 30;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, 216, 96, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(st.phase === "before" ? "碰撞前（等待…）" : "碰撞发生 ✓", cardX + 12, cardY + 20);
  ctx.font = "11px system-ui";
  ctx.fillStyle = "#334155";
  ctx.fillText(`p前 = ${st.pBefore.toFixed(4)} kg·m/s`, cardX + 12, cardY + 40);
  ctx.fillText(`p后 = ${st.pAfter.toFixed(4)} kg·m/s`, cardX + 12, cardY + 57);
  ctx.fillText(`Ek前 = ${st.ekBefore.toFixed(4)} J`, cardX + 12, cardY + 76);
  ctx.fillStyle = st.phase === "after" ? "#0e7c66" : "#94a3b8";
  ctx.fillText(`Ek后 = ${st.ekAfter.toFixed(4)} J`, cardX + 12, cardY + 93);
}

function drawElevator(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as ElevatorState;
  const { m, g } = engine.params;
  const N = m * (g + st.aEff);
  const shaftX = view.width / 2 - 55;
  const shaftTop = 24;
  const shaftBottom = view.oy;
  const carH = 92;

  // 井道
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 3;
  ctx.strokeRect(shaftX, shaftTop, 110, shaftBottom - shaftTop);
  // 楼层线
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  for (let fy = shaftBottom - 60; fy > shaftTop; fy -= 60) {
    ctx.beginPath();
    ctx.moveTo(shaftX, fy);
    ctx.lineTo(shaftX + 110, fy);
    ctx.stroke();
  }

  // 轿厢（y 向上为正 → 屏幕向上移动）
  const carY = shaftBottom - carH - Math.min(st.y * view.ppm, shaftBottom - shaftTop - carH - 4);
  ctx.fillStyle = "#0e7c66";
  ctx.beginPath();
  ctx.roundRect(shaftX + 5, carY, 100, carH, 6);
  ctx.fill();

  // 轿厢内：弹簧秤吊砝码（长度 ∝ N）
  const nRatio = N / (m * g);
  const springLen = Math.max(14, Math.min(44, 26 * nRatio - 4));
  const sx = shaftX + 55;
  const sy0 = carY + 8;
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const yy = sy0 + (springLen * i) / 6;
    ctx.lineTo(sx + (i % 2 === 0 ? -5 : 5), yy);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  const massY = sy0 + springLen;
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(sx - 12, massY, 24, 18);
  ctx.fillStyle = "#78350f";
  ctx.font = "bold 11px system-ui";
  ctx.fillText(`${N.toFixed(0)}N`, sx - 13, massY + 13);

  // 人在秤旁
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.arc(shaftX + 24, carY + 26, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(shaftX + 19, carY + 35, 10, 24);

  // 状态徽标
  const status =
    st.phase === "done" ? "已到站" : nRatio > 1.001 ? "⬆ 超重" : nRatio < 0.999 ? "⬇ 失重" : "匀速 · 正常";
  ctx.fillStyle = nRatio > 1.001 ? "#dc2626" : nRatio < 0.999 ? "#2563eb" : "#475569";
  ctx.font = "bold 15px system-ui";
  ctx.fillText(status, shaftX + 130, carY + 30);
  ctx.fillStyle = "#475569";
  ctx.font = "12px system-ui";
  ctx.fillText(`N = m(g+a) = ${N.toFixed(1)} N`, shaftX + 130, carY + 52);
  ctx.fillText(`a = ${st.aEff.toFixed(2)} m/s²`, shaftX + 130, carY + 72);
  ctx.fillText(`v = ${st.v.toFixed(2)} m/s`, shaftX + 130, carY + 92);
}

function drawEnginePower(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = st0(engine) as EnginePowerState;
  const roadY = view.oy - 14;
  // 路面 + 滚动标线（车固定在屏幕，路面以 v 后退 → 无限公路感）
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, roadY, view.width, 16);
  ctx.fillStyle = "#94a3b8";
  const spacing = 46;
  const offset = (st.x * view.ppm) % spacing;
  for (let px = -offset; px < view.width; px += spacing) {
    ctx.fillRect(px, roadY + 7, 24, 3);
  }
  // 路旁里程桩（每 100 m 一根，滚动）
  ctx.fillStyle = "#cbd5e1";
  const postSpacing = 100 * view.ppm;
  const postOffset = (st.x * view.ppm) % postSpacing;
  for (let px = -postOffset; px < view.width; px += postSpacing) {
    ctx.fillRect(px, roadY - 34, 4, 34);
  }

  // 机车
  const cx = 150;
  const cy = roadY;
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.roundRect(cx - 52, cy - 34, 104, 30, 8);
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(cx - 28, cy - 2, 9, 0, Math.PI * 2);
  ctx.arc(cx + 28, cy - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  // 速度线（车尾拖影，速度越快越长）
  ctx.strokeStyle = "rgba(29,78,216,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 56, cy - 20);
  ctx.lineTo(cx - 56 - Math.min(st.v * 3, 120), cy - 20);
  ctx.stroke();
  ctx.lineWidth = 1;

  // 信息区
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 14px system-ui";
  ctx.fillText(st.phase === "constP" ? "恒功率段 P=Fv" : "恒加速度段", cx + 70, cy - 44);
  ctx.font = "12px system-ui";
  ctx.fillStyle = "#475569";
  const { P, f } = engine.params;
  ctx.fillText(`F牵 = ${st.F.toFixed(0)} N`, cx + 70, cy - 24);
  ctx.fillText(`v = ${st.v.toFixed(1)} m/s`, cx + 70, cy - 6);
  ctx.fillText(`a = ${st.a.toFixed(2)} m/s²`, cx + 70, cy + 12);
  ctx.fillStyle = "#0e7c66";
  ctx.fillText(`vmax = P/f = ${((P * 1e4) / f).toFixed(1)} m/s`, cx + 70, cy + 30);
}

/** 取 engine.state（wave 等场景直接用） */
function st0(engine: Engine) {
  return engine.state;
}

function drawWave(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as WaveState;
  const { lambda, f, A } = engine.params;
  const pxPerM = 90;
  const baseY = view.height / 2 - 10;
  const ampPx = A * 220;
  const x0 = 0.5;

  // 平衡位置虚线
  ctx.strokeStyle = "#e2e8f0";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(20, baseY);
  ctx.lineTo(view.width - 20, baseY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 绳波形
  ctx.strokeStyle = "#0e7c66";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let px = 20; px <= view.width - 20; px += 2) {
    const xm = x0 + (px - 20) / pxPerM;
    const y = baseY - ampPx * Math.sin((2 * Math.PI * (xm / lambda - f * st.t)));
    if (px === 20) ctx.moveTo(px, y);
    else ctx.lineTo(px, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1;

  // 探针质点（固定位置，仅上下振动）
  const probePx = 20 + (3.0 - x0) * pxPerM;
  const probePy = baseY - ampPx * st.probeY / Math.max(A, 1e-9);
  ctx.fillStyle = "#ea580c";
  ctx.beginPath();
  ctx.arc(probePx, probePy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(234,88,12,0.4)";
  ctx.beginPath();
  ctx.moveTo(probePx, baseY - ampPx);
  ctx.lineTo(probePx, baseY + ampPx);
  ctx.stroke();

  // 波长标尺（相邻波峰间）
  const crest = 0.25 * lambda + 0; // 第一正峰位置（相位 π/2 时 sin=1）
  const c1 = 20 + (crest + lambda * Math.ceil((x0 - crest) / lambda) - x0) * pxPerM;
  const c2 = c1 + lambda * pxPerM;
  if (c2 < view.width - 20) {
    ctx.strokeStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(c1, 34);
    ctx.lineTo(c2, 34);
    ctx.moveTo(c1, 28);
    ctx.lineTo(c1, 40);
    ctx.moveTo(c2, 28);
    ctx.lineTo(c2, 40);
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.font = "12px system-ui";
    ctx.fillText(`λ = ${lambda.toFixed(1)} m`, (c1 + c2) / 2 - 30, 26);
  }

  // 传播方向箭头 + 提示
  ctx.fillStyle = "#475569";
  ctx.font = "bold 13px system-ui";
  ctx.fillText("波 →→", view.width - 90, 26);
  ctx.font = "12px system-ui";
  ctx.fillStyle = "#ea580c";
  ctx.fillText("● 橙点=探针质点：只上下振动，不随波迁移", 24, view.height - 12);
  ctx.fillStyle = "#475569";
  ctx.fillText(`v = λf = ${(lambda * f).toFixed(2)} m/s   探针 y=${st.probeY.toFixed(3)} m`, view.width - 250, view.height - 12);
}

function drawIncline(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as InclineState;
  const { theta, m } = engine.params;
  const th = (theta * Math.PI) / 180;
  const top = w2s(view, 0, PLANE_LEN * Math.sin(th));
  const bottom = w2s(view, PLANE_LEN * Math.cos(th), 0);
  const gnd = w2s(view, Math.max(PLANE_LEN * Math.cos(th) + 0.3, 3.9), 0);

  // 斜面楔形
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(bottom[0], bottom[1]);
  ctx.lineTo(gnd[0], gnd[1]);
  ctx.lineTo(w2s(view, 0, 0)[0], w2s(view, 0, 0)[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 物块（沿斜面 s 处，材料质感 + 投影）
  const bw = 0.4;
  const bh = 0.24;
  const mat = bodyMaterial(engine.params.material);
  const cx = st.s * Math.cos(th) + (bh / 2) * Math.sin(th);
  const cy = PLANE_LEN * Math.sin(th) - st.s * Math.sin(th) + (bh / 2) * Math.cos(th);
  const [px, py] = w2s(view, cx, cy);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(th); // 斜面向下倾斜 → 画布顺时针
  applyShadow(ctx, cy * 0.35);
  ctx.fillStyle = mat.color;
  ctx.fillRect((-bw / 2) * view.ppm, (-bh / 2) * view.ppm, bw * view.ppm, bh * view.ppm);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.strokeRect((-bw / 2) * view.ppm, (-bh / 2) * view.ppm, bw * view.ppm, bh * view.ppm);
  clearShadow(ctx);
  ctx.restore();
  ctx.fillStyle = mat.dark;
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m=${m}kg  s=${st.s.toFixed(2)}m`, px - 44, py - 24);

  if (show.forces) {
    const forces = engine.forces("A", show.resultant);
    const maxMag = Math.max(...forces.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 80 / maxMag;
    const origin: [number, number] = [px, py];
    for (const f of forces) {
      const color = f.id === "resultant" ? FORCE_COLORS.resultant : FORCE_COLORS[f.id];
      drawForceVector(ctx, origin, f.vec, color, pxPerN, f.label);
    }
    if (show.decompose) {
      const { par, perp } = engine.decomposeGravity();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#1d4ed8";
      for (const comp of [par, perp]) {
        ctx.beginPath();
        ctx.moveTo(origin[0], origin[1]);
        ctx.lineTo(origin[0] + comp[0] * pxPerN, origin[1] - comp[1] * pxPerN);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "12px system-ui";
      ctx.fillText(
        `G∥=${Math.hypot(par[0], par[1]).toFixed(1)}N  G⊥=${Math.hypot(perp[0], perp[1]).toFixed(1)}N`,
        px + 10,
        py + 34,
      );
    }
  }

  // 角度标注
  ctx.fillStyle = "#475569";
  ctx.font = "12px system-ui";
  ctx.fillText(`θ=${theta}°  ${st.sliding ? "滑动" : st.done ? "到达底端" : "静止"}`, top[0] + 6, top[1] + 16);
}

  switch (engine.scenario.kind) {
    case "freeFall":
      drawFreeFall(ctx, engine, view, show);
      break;
    case "paperTape":
      drawPaperTape(ctx, engine, view);
      break;
    case "newton2":
      drawNewton2(ctx, engine, view);
      break;
    case "mechEnergy":
      drawMechEnergy(ctx, engine, view);
      break;
    case "momentumExp":
      drawMomentumExp(ctx, engine, view);
      break;
    case "elevator":
      drawElevator(ctx, engine, view);
      break;
    case "enginePower":
      drawEnginePower(ctx, engine, view);
      break;
    case "wave":
      drawWave(ctx, engine, view);
      break;
    case "inclinedPlane":
      drawIncline(ctx, engine, view, show);
      break;
    case "projectile":
      drawProjectile(ctx, engine, view, show);
      break;
    case "spring":
      drawSpring(ctx, engine, view, show);
      break;
    case "pendulum":
      drawPendulum(ctx, engine, view, show);
      break;
    case "orbit":
      drawOrbit(ctx, engine, view, show);
      break;
    case "collision":
      drawCollision(ctx, engine, view, show);
      break;
    case "conveyor":
      drawConveyor(ctx, engine, view, show);
      break;
    case "plank":
    case "bulletPlank":
      drawPlank(ctx, engine, view, show);
      break;
    case "rampLaunch":
      drawRamp(ctx, engine, view, show);
      break;
    case "verticalCircle":
      drawCircle(ctx, engine, view, show);
      break;
    case "alternatingField":
      drawAltField(ctx, engine, view, show);
      break;
    case "velocitySelector":
      drawSelector(ctx, engine, view, show);
      break;
    case "equivGravity":
      drawEquiv(ctx, engine, view, show);
      break;
    case "massEnergy":
      drawMassEnergy(ctx, engine, view, show);
      break;
  }

  // 状态角标
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  const st = engine.state;
  const time = st.kind === "freeFall" ? st.t : st.t;
  ctx.fillText(`t = ${time.toFixed(2)} s`, 12, 20);

  // 能量徽标（右上角：守恒绿 / 耗散琥珀）
  drawEnergyBadge(ctx, engine, view);

  // NOBOOK 式初态拖拽层（绿色速度箭头 + 🖐 提示，仅暂停 t=0 显示）
  drawDragLayer(ctx, engine, view);
}

/** 能量守恒徽标：右上有意义的实验显示「守恒/耗散」+ 当前机械能 */
function drawEnergyBadge(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const kind = engine.scenario.kind;
  const p = engine.params;
  const st = engine.state as unknown as { t: number } & Record<string, unknown>;
  const g = (p.g as number) ?? engine.scenario.world.g;
  let badge: { text: string; color: string; bg: string } | null = null;
  if (kind === "mechEnergy") {
    const dEp = (p.m as number) * g * (st.d as number);
    const dEk = 0.5 * (p.m as number) * (st.v as number) ** 2;
    const loss = dEp > 1e-9 ? ((dEp - dEk) / dEp) * 100 : 0;
    badge = (p.f0 as number) === 0
      ? { text: `⚡ 机械能守恒 ΔEk=ΔEp`, color: "#065f46", bg: "rgba(6,95,70,0.08)" }
      : { text: `⚠️ ΔEk/ΔEp = ${(100 - loss).toFixed(1)}%（阻力耗散）`, color: "#92400e", bg: "rgba(146,64,14,0.08)" };
  } else if (kind === "momentumExp") {
    const st2 = engine.state as unknown as { pBefore: number; pAfter: number; ekBefore: number; ekAfter: number };
    const dek = st2.ekBefore > 1e-9 ? ((st2.ekBefore - st2.ekAfter) / st2.ekBefore) * 100 : 0;
    badge = { text: `⚡ 动量守恒 Δp≈0 · Ek 损失 ${dek.toFixed(1)}%`, color: "#065f46", bg: "rgba(6,95,70,0.08)" };
  } else if (kind === "spring") {
    const E = 0.5 * (p.k as number) * (st.x as number) ** 2 + 0.5 * (p.m as number) * (st.v as number) ** 2;
    const c = (p.c as number) ?? 0;
    badge = c === 0
      ? { text: `⚡ 机械能守恒 E=${E.toFixed(2)} J`, color: "#065f46", bg: "rgba(6,95,70,0.08)" }
      : { text: `⏳ 阻尼耗散 E=${E.toFixed(2)} J（ζ=${(c / (2 * Math.sqrt((p.k as number) * (p.m as number)))).toFixed(2)}）`, color: "#92400e", bg: "rgba(146,64,14,0.08)" };
  } else if (kind === "projectile") {
    const m = p.m as number;
    const E = 0.5 * m * ((st.vx as number) ** 2 + (st.vy as number) ** 2) + m * g * (st.y as number);
    if (!(p.k as number)) {
      badge = { text: `⚡ 飞行中机械能守恒 E=${E.toFixed(1)} J`, color: "#065f46", bg: "rgba(6,95,70,0.08)" };
    } else if (!(st.landed as boolean)) {
      badge = { text: `⏳ 空气阻力耗能 E=${E.toFixed(1)} J`, color: "#92400e", bg: "rgba(146,64,14,0.08)" };
    }
  } else if (kind === "collision") {
    const pNow = (p.m1 as number) * (st.v1 as number) + (p.m2 as number) * (st.v2 as number);
    if (st.collided as boolean) {
      const ek = 0.5 * (p.m1 as number) * (st.v1 as number) ** 2 + 0.5 * (p.m2 as number) * (st.v2 as number) ** 2;
      badge = p.e === 1
        ? { text: `⚖ 动量守恒 p=${pNow.toFixed(2)}｜动能也守恒 Eₖ=${ek.toFixed(1)} J`, color: "#065f46", bg: "rgba(6,95,70,0.08)" }
        : { text: `⚖ 动量守恒 p=${pNow.toFixed(2)}｜非弹性：动能损失 Δ=${((st.ekBefore as number) - ek).toFixed(1)} J`, color: "#92400e", bg: "rgba(146,64,14,0.08)" };
    }
  } else if (kind === "rampLaunch") {
    const rolling = (p.mode as number) === 1;
    const phase = st.phase as string;
    const m = p.m as number;
    if (phase === "sliding" && rolling) {
      const h = p.h as number;
      const s = st.s as number;
      const y = h - s * Math.sin((p.theta as number) * Math.PI / 180);
      const v = st.v as number;
      const E = m * g * y + 0.5 * m * 1.4 * v * v; // 平动+转动（I=⅖mR² → 等效 1.4m）
      badge = { text: `⚡ 滚动机械能守恒 E=${E.toFixed(1)} J`, color: "#065f46", bg: "rgba(6,95,70,0.08)" };
    } else if (phase === "flying" && !(p.k as number)) {
      const E = 0.5 * m * ((st.vx as number) ** 2 + (st.vy as number) ** 2) + m * g * (st.y as number);
      badge = { text: `⚡ 飞行中机械能守恒 E=${E.toFixed(1)} J`, color: "#065f46", bg: "rgba(6,95,70,0.08)" };
    }
  }
  if (!badge) return;
  ctx.font = "bold 12px system-ui";
  const w = ctx.measureText(badge.text).width + 20;
  const x = view.width - w - 12;
  ctx.fillStyle = badge.bg;
  ctx.beginPath();
  ctx.roundRect(x, 8, w, 22, 11);
  ctx.fill();
  ctx.strokeStyle = badge.color;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = badge.color;
  ctx.fillText(badge.text, x + 10, 23);
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as ProjectileState;
  const { h0, m } = engine.params;
  const p0 = w2s(view, 0, h0);
  const p = w2s(view, st.x, st.y);
  const arrow = (from: [number, number], dx: number, dy: number, color: string, label: string) => {
    if (Math.hypot(dx, dy) < 4) return;
    const x2 = from[0] + dx;
    const y2 = from[1] + dy;
    const ang = Math.atan2(dy, dx);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawArrowHead(ctx, x2, y2, ang);
    ctx.font = "bold 12px system-ui";
    ctx.fillText(label, x2 + 6, y2 - 4);
  };

  // 抛出点参考线
  ctx.strokeStyle = "#cbd5e1";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p0[0] + 70, p0[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText(`抛出点 h=${h0}m`, p0[0] + 4, p0[1] - 8);

  // 抛物线轨迹
  if (st.trail.length > 1) {
    ctx.strokeStyle = "#0e7c66";
    ctx.lineWidth = 2;
    ctx.beginPath();
    st.trail.forEach(([tx, ty], i) => {
      const [sx, sy] = w2s(view, tx, ty);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }

  // 小球（带高度扩散投影 + 高光，真实弹体质感）
  const r = Math.max(7, Math.cbrt(m) * 8);
  applyShadow(ctx, (st.y / Math.max(engine.params.h0, 1)) * 60);
  ctx.fillStyle = "#0e7c66";
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  ctx.fill();
  clearShadow(ctx);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(p[0] - r * 0.32, p[1] - r * 0.32, r * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // 正交分解：vx / vy / 合速度（5px 每 m/s）
  if (show.decompose) {
    const vScale = 5;
    arrow(p, st.vx * vScale, 0, "#1d4ed8", `vx=${st.vx.toFixed(1)}m/s`);
    arrow(p, 0, -st.vy * vScale, "#b45309", `vy=${st.vy.toFixed(1)}m/s`);
    arrow(
      p,
      st.vx * vScale,
      -st.vy * vScale,
      "#ea580c",
      `|v|=${Math.hypot(st.vx, st.vy).toFixed(1)}m/s`,
    );
    // 分量虚线投影
    ctx.strokeStyle = "#cbd5e1";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p[0] + st.vx * vScale, p[1]);
    ctx.lineTo(p[0] + st.vx * vScale, p[1] - st.vy * vScale);
    ctx.lineTo(p[0], p[1] - st.vy * vScale);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 重力箭头
  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, p, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
  }

  // 落点标记（射程以首次落点为准；反弹次数>0 时额外提示）
  const landX = st.firstLandX ?? st.x;
  if (st.landed || st.bounces > 0) {
    const [lx, ly] = w2s(view, landX, 0);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx, ly - 26);
    ctx.stroke();
    ctx.fillStyle = "#dc2626";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(`射程 ${landX.toFixed(1)}m`, lx - 16, ly - 32);
    if (st.bounces > 0) {
      ctx.fillStyle = "#b45309";
      ctx.font = "12px system-ui";
      ctx.fillText(
        `反弹 ${st.bounces} 次 · 碰撞损失 ${(engine.params.m * st.eLoss).toFixed(1)} J`,
        lx - 16,
        ly - 48,
      );
    }
  }
}

function drawSpring(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as SpringState;
  const { m } = engine.params;
  const baseY = view.oy - 70;
  const sx = (x: number) => w2s(view, x + 1.0, 0)[0];
  const wallX = sx(-1.0);
  const blockX = sx(st.x);
  const eqX = sx(0);

  // 桌面
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 24);
  ctx.lineTo(view.width, baseY + 24);
  ctx.stroke();

  // 固定墙
  ctx.fillStyle = "#cbd5e1";
  ctx.strokeStyle = "#64748b";
  ctx.fillRect(wallX - 12, baseY - 46, 12, 70);
  ctx.strokeRect(wallX - 12, baseY - 46, 12, 70);

  // 平衡位置参考线
  ctx.strokeStyle = "#94a3b8";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(eqX, baseY - 60);
  ctx.lineTo(eqX, baseY + 24);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText("平衡位置 x=0", eqX - 36, baseY - 66);

  // 弹簧锯齿
  const x1 = blockX - 46;
  const n = 24;
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wallX, baseY);
  for (let i = 1; i <= n; i++) {
    const px = wallX + ((x1 - wallX) * i) / n;
    const py = i === n ? baseY : i % 2 === 1 ? baseY - 13 : baseY + 13;
    ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 振子
  const bw = 90;
  const bh = 46;
  ctx.fillStyle = "#0e7c66";
  ctx.fillRect(blockX - bw / 2, baseY - bh / 2, bw, bh);
  ctx.fillStyle = "#0e4d40";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m=${m}kg`, blockX - 20, baseY - bh / 2 - 8);

  // 位移标注
  if (Math.abs(st.x) > 0.02) {
    ctx.strokeStyle = "#0e7c66";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(eqX, baseY + bh / 2 + 14);
    ctx.lineTo(blockX, baseY + bh / 2 + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#0e7c66";
    ctx.fillText(`x=${st.x.toFixed(2)}m`, (eqX + blockX) / 2 - 24, baseY + bh / 2 + 30);
  }

  // 弹力 / 阻尼箭头
  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const origin: [number, number] = [blockX, baseY];
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, origin, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
  }
}

function drawCollision(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as CollisionState;
  const { m1, m2 } = engine.params;
  const rad1 = ballRadius(m1);
  const rad2 = ballRadius(m2);
  const c1 = w2s(view, st.x1, rad1);
  const c2 = w2s(view, st.x2, rad2);
  const r1 = rad1 * view.ppm;
  const r2 = rad2 * view.ppm;

  // 两球
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(c1[0], c1[1], r1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.arc(c2[0], c2[1], r2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#14201c";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m₁=${m1}kg`, c1[0] - 24, c1[1] - r1 - 8);
  ctx.fillText(`m₂=${m2}kg`, c2[0] - 24, c2[1] - r2 - 8);

  // 速度矢量（10px 每 m/s）
  if (show.forces) {
    const vScale = 10;
    for (const [c, v, color, label] of [
      [c1, st.v1, "#1d4ed8", `v₁=${st.v1.toFixed(1)}m/s`],
      [c2, st.v2, "#b45309", `v₂=${st.v2.toFixed(1)}m/s`],
    ] as const) {
      const dx = v * vScale;
      if (Math.abs(dx) < 4) continue;
      const x2 = c[0] + dx;
      const y = c[1];
      const ang = Math.atan2(0, dx);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c[0], y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      drawArrowHead(ctx, x2, y, ang);
      ctx.font = "bold 12px system-ui";
      ctx.fillText(label, x2 + 6, y - 8);
    }
  }

  // 动量核对条（自洽验证：Δp 恒为 0）
  const p = m1 * st.v1 + m2 * st.v2;
  ctx.font = "13px system-ui";
  ctx.fillStyle = st.collided ? "#0e7c66" : "#64748b";
  const pText = st.collided
    ? `碰撞前 p=${st.pBefore.toFixed(3)} → 碰撞后 p=${p.toFixed(3)}（Δp=${(p - st.pBefore).toFixed(3)}，守恒 ✓）`
    : `总动量 p=m₁v₁+m₂v₂=${p.toFixed(3)} kg·m/s`;
  ctx.fillText(pText, 40, view.oy + 18);
  if (st.collided) {
    ctx.fillStyle = "#dc2626";
    ctx.fillText(`💥 已碰撞（e=${engine.params.e}）`, view.width - 210, 20);
  }
}

function drawConveyor(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as ConveyorState;
  const { vb, m } = engine.params;
  const topY = w2s(view, 0, 0.16)[1];
  const xL = w2s(view, 0, 0)[0];
  const xR = w2s(view, BELT_LEN, 0)[0];
  const ppm = view.ppm;

  // 带体 + 滚轮
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.fillRect(xL, topY, xR - xL, 14);
  ctx.strokeRect(xL, topY, xR - xL, 14);
  for (const px of [xL + 12, xR - 12]) {
    ctx.beginPath();
    ctx.arc(px, topY + 7, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    ctx.fillStyle = "#64748b";
  }

  // 带面运动刻度（虚线滚动 = 传送带在动，方向/快慢即带速）
  ctx.save();
  ctx.beginPath();
  ctx.rect(xL, topY, xR - xL, 14);
  ctx.clip();
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 15]);
  ctx.lineDashOffset = -st.t * vb * ppm;
  ctx.beginPath();
  ctx.moveTo(xL, topY + 7);
  ctx.lineTo(xR, topY + 7);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // 物块
  const bw = 0.35;
  const bh = 0.25;
  const [bx, by] = w2s(view, st.x, 0.16 + bh / 2);
  ctx.fillStyle = "#0e7c66";
  ctx.fillRect(bx - (bw * ppm) / 2, by - (bh * ppm) / 2, bw * ppm, bh * ppm);
  ctx.fillStyle = "#0e4d40";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m=${m}kg  v=${st.v.toFixed(2)}m/s`, bx - 52, by - bh * ppm * 0.7 - 6);

  // 带速 / 状态标注
  ctx.fillStyle = "#475569";
  ctx.font = "13px system-ui";
  ctx.fillText(`传送带 v带=${vb.toFixed(1)}m/s（向${vb >= 0 ? "右" : "左"}）`, xR - 210, topY - 10);
  ctx.fillStyle = st.phase === "sliding" ? "#b45309" : "#0e7c66";
  ctx.fillText(
    st.phase === "sliding" ? "⚡ 相对滑动中（滑动摩擦力）" : st.phase === "coasting" ? "✓ 已共速（摩擦力=0）" : "已滑出",
    xL + 10,
    topY + 44,
  );

  // 受力：重力 / 支持力 / 摩擦力
  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const origin: [number, number] = [bx, by];
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, origin, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
  }
}

function drawPlank(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as PlankState | BulletPlankState;
  const isBullet = engine.scenario.kind === "bulletPlank";
  const { m, M, mu1, mu2 } = engine.params;
  const mBlk = isBullet ? m + engine.params.mb : m;
  const mat = bodyMaterial(engine.params.material);
  const ppm = view.ppm;
  const ph = 0.14; // 木板厚
  const bw = 0.4;
  const bh = 0.24;
  const [pl, pt] = w2s(view, st.Xp, ph);
  const w = PLANK_LEN * ppm;
  const off = st.phase === "off";

  // 地面小段阴影（板下）
  ctx.save();
  ctx.fillStyle = "rgba(15,23,42,0.08)";
  ctx.fillRect(pl + 3, view.oy - 2, w, 4);
  ctx.restore();

  // 木板（木纹质感：底色 + 两条深色木纹线）
  applyShadow(ctx, 0);
  ctx.fillStyle = "#a8a29e";
  ctx.strokeStyle = "#57534e";
  ctx.lineWidth = 2;
  ctx.fillRect(pl, pt, w, ph * ppm);
  ctx.strokeRect(pl, pt, w, ph * ppm);
  clearShadow(ctx);
  ctx.strokeStyle = "rgba(87,83,78,0.35)";
  ctx.lineWidth = 1;
  for (const frac of [0.3, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(pl + 4, pt + ph * ppm * frac);
    ctx.lineTo(pl + w - 4, pt + ph * ppm * frac);
    ctx.stroke();
  }

  if (isBullet) {
    // 子弹圆点嵌在物块内（打进后不再分离）
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(w2s(view, st.Xp + st.sRel + 0.12, ph + bh / 2)[0], w2s(view, 0, ph + bh / 2)[1], 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#991b1b";
    ctx.font = "bold 11px system-ui";
    ctx.fillText("子弹", w2s(view, st.Xp + st.sRel - 0.1, ph + bh / 2)[0] - 12, w2s(view, 0, ph + bh / 2)[1] - 18);
  }

  // 划痕：物块在板上滑过的轨迹（相对位移的可视化）
  const [bx, by] = w2s(view, st.Xp + st.sRel + bw / 2, ph + bh / 2);
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(pl + (bw * ppm) / 2, pt + 2);
  ctx.lineTo(bx, pt + 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 物块：板上或掉落地面（off 阶段画在 Xg 处，带高度扩散投影）
  if (off && st.Xg !== null) {
    const [gx, gy] = w2s(view, st.Xg + bw / 2, bh / 2);
    applyShadow(ctx, 0);
    ctx.fillStyle = mat.color;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.fillRect(gx - (bw * ppm) / 2, gy - (bh * ppm) / 2, bw * ppm, bh * ppm);
    ctx.strokeRect(gx - (bw * ppm) / 2, gy - (bh * ppm) / 2, bw * ppm, bh * ppm);
    clearShadow(ctx);
    ctx.fillStyle = "#57534e";
    ctx.font = "12px system-ui";
    ctx.fillText("↓ 已掉落，在地面滑行", gx - 40, gy + bh * ppm * 0.5 + 18);
  } else {
    applyShadow(ctx, ph * ppm);
    ctx.fillStyle = mat.color;
    ctx.fillRect(bx - (bw * ppm) / 2, by - (bh * ppm) / 2, bw * ppm, bh * ppm);
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - (bw * ppm) / 2, by - (bh * ppm) / 2, bw * ppm, bh * ppm);
    clearShadow(ctx);
  }
  ctx.fillStyle = mat.dark;
  ctx.font = "bold 12px system-ui";
  ctx.fillText(
    isBullet ? `m+m弹=${mBlk}kg` : `m=${m}kg`,
    bx - 22,
    by - bh * ppm * 0.7 - 6,
  );
  ctx.fillStyle = "#57534e";
  ctx.fillText(`M=${M}kg 板长 ${PLANK_LEN}m`, pl + 8, pt + ph * ppm + 16);

  // 阶段与判定角标
  ctx.font = "13px system-ui";
  ctx.fillStyle = st.phase === "sliding" ? "#b45309" : st.phase === "coasting" ? "#0e7c66" : "#64748b";
  const phaseText = off
    ? st.done
      ? "✓ 已掉落地面（均停止）"
      : "⚠ 已掉落地面（各自在地面摩擦下滑行）"
    : st.phase === "sliding"
      ? isBullet
        ? "⚡ 击中后共同滑动（f₁=μ₁(m+m弹)g）"
        : "⚡ 相对滑动（f₁=μ₁mg）"
      : st.phase === "coasting"
        ? "✓ 共速相对静止（静摩擦）"
        : "整体静止";
  ctx.fillText(phaseText, 96, 24);
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText(
    `μ₁=${mu1}（块-板）  μ₂=${mu2}（板-地）  ${mu2 <= mu1 ? "μ₂≤μ₁→共速后可保持静止" : "μ₂>μ₁→共速后会再滑"}`,
    96,
    42,
  );

  // 受力：物块（A）与木板（B）分别画
  if (show.forces) {
    const forcesA = engine.forces("A", show.resultant);
    const forcesB = engine.forces("B", show.resultant);
    const all = [...forcesA, ...forcesB];
    if (all.length) {
      const maxMag = Math.max(...all.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
      const pxPerN = 60 / maxMag;
      const originA: [number, number] = off && st.Xg !== null
        ? w2s(view, st.Xg + bw / 2, bh / 2)
        : [bx, by];
      const originB: [number, number] = [pl + w / 2, pt + (ph * ppm) / 2];
      for (const f of forcesA) drawForceVector(ctx, originA, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
      for (const f of forcesB)
        drawForceVector(ctx, originB, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
    }
  }
}

/** 斜面-平抛衔接：楔形斜面 + 滑块 + 抛体轨迹（含反弹）+ 落点标记 */
function drawRamp(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as RampState;
  const { theta, mu, h, H, m } = engine.params;
  const mat = bodyMaterial(engine.params.material);
  const ppm = view.ppm;
  const th = (theta * Math.PI) / 180;
  const xL = h / Math.tan(th); // 斜面底端水平位置（发射点）
  const bw = 0.4;
  const bh = 0.24;

  // 斜面楔形：顶 (0,H+h)、底 (xL,H)、右下 (xL+wEdge,H)、左下 (0,H)
  const top = w2s(view, 0, H + h);
  const bot = w2s(view, xL, H);
  const ledge = w2s(view, Math.min(xL + 0.9, 6.6), H);
  const ltop = w2s(view, 0, H);
  ctx.save();
  applyShadow(ctx, 0);
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(bot[0], bot[1]);
  ctx.lineTo(ledge[0], ledge[1]);
  ctx.lineTo(ltop[0], ltop[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  clearShadow(ctx);
  ctx.restore();

  // 平台边沿阴影线 + 高度标注
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bot[0], bot[1]);
  ctx.lineTo(w2s(view, Math.min(xL + 3.6, 6.6), H)[0], bot[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#475569";
  ctx.font = "12px system-ui";
  ctx.fillText(`h=${h}m（斜面段）`, top[0] + 8, top[1] + 16);
  ctx.fillText(`H=${H}m（离地）`, w2s(view, Math.min(xL + 1.2, 6.2), H)[0], w2s(view, 0, H / 2)[1]);

  // 滑块/滚球位置
  const rolling = (engine.params.mode ?? 0) === 1;
  let px: number;
  let py: number;
  let blockAngle = 0;
  if (st.phase === "sliding" || st.phase === "static") {
    // 沿斜面：x = s·cosθ，y = H + h − s·sinθ（中心抬离半块厚/球半径）
    const rOff = rolling ? bw / 2 : bh / 2;
    px = st.s * Math.cos(th) + rOff * Math.sin(th);
    py = H + h - st.s * Math.sin(th) + rOff * Math.cos(th);
    blockAngle = rolling ? 0 : th;
  } else {
    // 飞行/地面/落地：状态里就是绝对坐标
    px = st.x + (st.phase === "flying" ? 0 : bw / 2);
    py = st.y + (st.phase === "flying" ? bh / 2 : bh / 2);
  }
  const [cx, cy] = w2s(view, px, py);

  // 平抛/反弹轨迹（虚线渐隐）
  if (st.trail.length > 1) {
    ctx.strokeStyle = "rgba(29,78,216,0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    st.trail.forEach(([tx, ty], i) => {
      const [sx, sy] = w2s(view, tx, ty);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 落点标记 + 射程
  if (st.range !== null) {
    const [rx] = w2s(view, xL + st.range, 0);
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(rx, view.oy - 3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 12px system-ui";
    ctx.fillText(`射程 R=${st.range.toFixed(2)}m`, rx - 30, view.oy - 12);
    // 首落点到当前点的水平连线
    ctx.strokeStyle = "rgba(220,38,38,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w2s(view, xL, H)[0], bot[1]);
    ctx.lineTo(rx, view.oy);
    ctx.stroke();
  }

  // 滑块/滚球本体（带角度与投影）
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(blockAngle);
  const hAbove = Math.max(0, (py - bh / 2) * ppm) + (st.phase === "flying" ? 20 : 0);
  applyShadow(ctx, hAbove);
  ctx.fillStyle = mat.color;
  if (rolling && (st.phase === "sliding" || st.phase === "static")) {
    // 实心球：圆形 + 辐条（视觉上能看出滚动）
    const r = (bw / 2) * ppm;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    ctx.rotate(st.s / (bw / 2)); // 纯滚动：转角 = s/r
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillRect((-bw / 2) * ppm, (-bh / 2) * ppm, bw * ppm, bh * ppm);
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.strokeRect((-bw / 2) * ppm, (-bh / 2) * ppm, bw * ppm, bh * ppm);
  }
  clearShadow(ctx);
  ctx.restore();
  ctx.fillStyle = mat.dark;
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m=${m}kg`, cx - 24, cy - bh * ppm * 0.7 - 8);

  // 阶段角标
  ctx.font = "13px system-ui";
  ctx.fillStyle =
    st.phase === "static"
      ? "#64748b"
      : st.phase === "flying"
        ? "#1d4ed8"
        : st.phase === "ground"
          ? "#b45309"
          : "#0e7c66";
  const phaseText =
    st.phase === "static"
      ? "✓ tanθ≤μs → 静止，不会掉落"
      : st.phase === "sliding"
        ? rolling
          ? "⚙ 实心球纯滚动 a=(5/7)g·sinθ（静摩擦不做功）"
          : "⚡ 沿斜面下滑 a=g(sinθ−μcosθ)"
        : st.phase === "flying"
          ? "🌀 平抛飞行中（k>0 时受空气阻力）"
          : st.phase === "ground"
            ? "🛞 地面滑行中（摩擦减速到停）"
            : st.bounces > 0
              ? `✓ 已停止（反弹 ${st.bounces} 次 + 滑行）`
              : "✓ 已停止";
  ctx.fillText(phaseText, 96, 24);
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText(`θ=${theta}°  μ=${mu}  ${Math.tan(th) > mu ? "tanθ>μ→滑动" : "tanθ≤μ→自锁"}`, 96, 42);

  if (show.forces) {
    const forces = engine.forces("A", show.resultant);
    if (forces.length) {
      const maxMag = Math.max(...forces.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
      const pxPerN = 70 / maxMag;
      const origin: [number, number] = [cx, cy];
      for (const f of forces)
        drawForceVector(ctx, origin, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
    }
  }
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as CircleState;
  const { R, m, model } = engine.params;
  const ppm = view.ppm;
  const cx = view.width / 2;
  const cy = view.oy - (R + 0.5) * ppm; // 圆心高度 = R + 支架 0.5m
  const Rp = R * ppm;

  // 支架
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy + Rp);
  ctx.lineTo(cx, view.oy);
  ctx.stroke();
  ctx.lineWidth = 1;

  // 虚线圆轨道
  ctx.strokeStyle = "#cbd5e1";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, Rp, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 最高/最低点标注
  ctx.fillStyle = "#64748b";
  ctx.font = "12px system-ui";
  ctx.fillText("最高点", cx + 8, cy - Rp - 8);
  ctx.fillText("最低点", cx + 8, cy + Rp + 16);
  ctx.fillText(model === 0 ? "绳模型" : "杆模型", 44, 24);

  // 小球位置（圆周 or 脱轨斜抛）
  const ballistic = st.mode === "ballistic" || st.mode === "landed";
  let px: number;
  let py: number;
  let vxw: number;
  let vyw: number;
  if (ballistic) {
    px = cx + st.bx * ppm;
    py = cy - st.by * ppm;
    vxw = st.bvx;
    vyw = st.bvy;
  } else {
    px = cx + Rp * Math.sin(st.phi);
    py = cy + Rp * Math.cos(st.phi);
    const speed = Math.abs(st.v);
    vxw = speed * st.dir * Math.cos(st.phi);
    vyw = speed * st.dir * Math.sin(st.phi);
  }

  const r = Math.max(8, Math.cbrt(m) * 8);
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e3a8a";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`m=${m}kg  v=${Math.abs(st.v).toFixed(2)}m/s`, px + r + 4, py - 6);

  // 速度矢量（切向，4px 每 m/s）
  const vScale = 4;
  const dx = vxw * vScale;
  const dy = -vyw * vScale;
  if (Math.hypot(dx, dy) > 5) {
    const ang = Math.atan2(dy, dx);
    ctx.strokeStyle = "#0e7c66";
    ctx.fillStyle = "#0e7c66";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx, py + dy);
    ctx.stroke();
    drawArrowHead(ctx, px + dx, py + dy, ang);
  }

  // 受力：重力 + 绳/杆作用力（合力即向心力来源）
  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const origin: [number, number] = [px, py];
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, origin, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
  }

  // 状态角标
  ctx.font = "13px system-ui";
  if (st.mode === "ballistic") {
    ctx.fillStyle = "#dc2626";
    ctx.fillText("⚡ T<0 绳已松弛 → 脱离圆轨道做斜抛", 44, 42);
  } else if (st.mode === "landed") {
    ctx.fillStyle = "#64748b";
    ctx.fillText("斜抛后落地（仿真结束）", 44, 42);
  }
  if (st.passedTop) {
    ctx.fillStyle = "#0e7c66";
    ctx.fillText("✓ 已通过最高点", 44, st.mode === "circular" ? 42 : 60);
  }
}

function drawAltField(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as AltFieldState;
  const { E0, T, phi0, L, d } = engine.params;
  const ppm = view.ppm;
  const yC = altCenterY(d);
  const xL = ALT_X0;
  const xR = ALT_X0 + L;
  const xScreen = xR + ALT_SCREEN_GAP;
  const E = E0 * Math.sin(((2 * Math.PI) / T) * st.t + (phi0 * Math.PI) / 180);
  const [lx] = w2s(view, xL, 0);
  const [rx] = w2s(view, xR, 0);
  const [sx] = w2s(view, xScreen, 0);
  const [, pbY] = w2s(view, 0, yC - d / 2); // 下极板顶面
  const [, ptY] = w2s(view, 0, yC + d / 2); // 上极板底面

  // 上下极板
  ctx.fillStyle = "#cbd5e1";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.fillRect(lx, pbY, rx - lx, 12);
  ctx.strokeRect(lx, pbY, rx - lx, 12);
  ctx.fillRect(lx, ptY - 12, rx - lx, 12);
  ctx.strokeRect(lx, ptY - 12, rx - lx, 12);

  // 极板极性随场方向翻转（E 向上 → 下正上负）
  ctx.fillStyle = "#475569";
  ctx.font = "bold 13px system-ui";
  const up = E >= 0;
  for (let i = 1; i <= 4; i++) {
    const px = lx + ((rx - lx) * i) / 5;
    ctx.fillText(up ? "+" : "−", px, pbY + 11);
    ctx.fillText(up ? "−" : "+", px, ptY - 13);
  }

  // 交变电场箭头（方向随符号、长度随幅值）
  const len = (Math.abs(E) / Math.max(E0, 1)) * (d * 0.8);
  const dir = up ? -1 : 1; // 画布 y：向上为负
  ctx.strokeStyle = "#ca8a04";
  ctx.fillStyle = "#ca8a04";
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const px = lx + ((rx - lx) * i) / 4;
    const [, ycPx] = w2s(view, 0, yC);
    const y2 = ycPx + dir * (len * ppm) * 0.5;
    ctx.beginPath();
    ctx.moveTo(px, ycPx - (dir * (len * ppm) * 0.5));
    ctx.lineTo(px, y2);
    ctx.stroke();
    drawArrowHead(ctx, px, y2, dir < 0 ? -Math.PI / 2 : Math.PI / 2, 8);
  }

  // 中线（虚线）与荧光屏
  ctx.strokeStyle = "#94a3b8";
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  const [, ycPx] = w2s(view, 0, yC);
  ctx.moveTo(lx, ycPx);
  ctx.lineTo(sx, ycPx);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#334155";
  ctx.fillRect(sx - 4, ptY - 12, 8, pbY - ptY + 36);
  ctx.font = "12px system-ui";
  ctx.fillText("荧光屏", sx - 20, ptY - 20);

  // 轨迹
  if (st.trail.length > 1) {
    ctx.strokeStyle = "#0e7c66";
    ctx.lineWidth = 2;
    ctx.beginPath();
    st.trail.forEach(([tx, ty], i) => {
      const [px, py] = w2s(view, tx, ty);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // 粒子
  const [px, py] = w2s(view, st.x, st.y);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px system-ui";
  ctx.fillText("+", px - 3, py + 4);
  ctx.fillStyle = "#dc2626";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`q=${engine.params.q}μC`, px + 12, py - 8);

  // 打屏点
  if (st.result === "screen" && st.screenY !== null) {
    const [, hit] = w2s(view, 0, st.screenY);
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(sx, hit, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(`落点偏离 ${((st.screenY - yC) * 100).toFixed(1)}cm`, sx - 60, hit - 12);
  }

  // 侧移/结果标注
  ctx.fillStyle = st.result === "plate" ? "#dc2626" : "#475569";
  ctx.font = "13px system-ui";
  ctx.fillText(
    st.result === "plate" ? "✕ 打在极板上（未能飞出）" : st.result === "screen" ? "✓ 打在荧光屏上" : "偏转中…",
    lx,
    pbY + 34,
  );

  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, [px, py], f.vec, FORCE_COLORS[f.id], pxPerN, f.label, "μN");
  }
}

function drawSelector(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as SelectorState;
  const { mode, E, B, v0 } = engine.params;
  const xL = 0.2;
  const xR = 6.8;
  const [, topY] = w2s(view, 0, 4); // 上极板
  const [lx] = w2s(view, xL, 0);
  const [rx] = w2s(view, xR, 0);

  // 上下极板
  ctx.fillStyle = "#cbd5e1";
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.fillRect(lx, view.oy, rx - lx, 10);
  ctx.strokeRect(lx, view.oy, rx - lx, 10);
  ctx.fillRect(lx, topY - 10, rx - lx, 10);
  ctx.strokeRect(lx, topY - 10, rx - lx, 10);

  // 洛伦兹力区域：⊙ 表示 B 垂直纸面向外
  ctx.fillStyle = "#9333ea";
  ctx.font = "12px serif";
  if (mode === 0 || mode === 2) {
    for (let gx = 0.6; gx < 6.6; gx += 0.75) {
      for (let gy = 0.4; gy < 4; gy += 0.65) {
        const [dx, dy] = w2s(view, gx, gy);
        ctx.fillText("⊙", dx, dy);
      }
    }
    ctx.font = "bold 12px system-ui";
    ctx.fillText("B ⊙ 向外", rx - 70, topY + 20);
  }

  // 电场箭头（向上）
  if (mode === 0 || mode === 2 || mode === 1) {
    ctx.strokeStyle = "#ca8a04";
    ctx.fillStyle = "#ca8a04";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const [ax] = w2s(view, xL + ((xR - xL) * i) / 5, 0);
      const [, y0] = w2s(view, 0, 0.35);
      const [, y1] = w2s(view, 0, 1.05);
      ctx.beginPath();
      ctx.moveTo(ax, y0);
      ctx.lineTo(ax, y1);
      ctx.stroke();
      drawArrowHead(ctx, ax, y1, -Math.PI / 2, 8);
    }
    ctx.font = "bold 12px system-ui";
    ctx.fillText(`E=${E}V/m ↑`, lx + 6, view.oy - 8);
  }

  // 轨迹
  if (st.trail.length > 1) {
    ctx.strokeStyle = "#0e7c66";
    ctx.lineWidth = 2;
    ctx.beginPath();
    st.trail.forEach(([tx, ty], i) => {
      const [pxx, pyy] = w2s(view, tx, ty);
      if (i === 0) ctx.moveTo(pxx, pyy);
      else ctx.lineTo(pxx, pyy);
    });
    ctx.stroke();
  }

  // 粒子
  const [px, py] = w2s(view, st.x, st.y);
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px system-ui";
  ctx.fillText("+", px - 3, py + 4);

  // 速度选择器平衡速度标注
  ctx.font = "13px system-ui";
  if (mode === 0) {
    ctx.fillStyle = "#0e7c66";
    ctx.fillText(`平衡速度 v平=E/B=${(E / B).toFixed(2)} m/s（当前 v₀=${v0}）`, lx + 6, topY + 42);
  }
  ctx.fillStyle = st.result === "blocked" ? "#dc2626" : st.result === "passed" ? "#0e7c66" : "#475569";
  ctx.fillText(
    st.result === "passed" ? "✓ 通过（从右端飞出）" : st.result === "blocked" ? "✕ 打在极板上" : "飞行中…",
    rx - 150,
    view.oy - 8,
  );

  if (show.forces) {
    const fs = engine.forces("A", show.resultant);
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of fs) drawForceVector(ctx, [px, py], f.vec, FORCE_COLORS[f.id], pxPerN, f.label, "μN");
  }
}

function drawEquiv(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as EquivState;
  const { R, r, model, m } = engine.params;
  const ppm = view.ppm;
  const cx = view.width / 2;
  const pivotY = 70;
  const Rp = R * ppm;
  const ballistic = st.mode === "ballistic" || st.mode === "done";

  // 圆轨道虚线 + 悬点
  ctx.strokeStyle = "#cbd5e1";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(cx, pivotY, Rp, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(cx, pivotY, 4, 0, Math.PI * 2);
  ctx.fill();

  // 最低点/最高点与等效最难点标注
  ctx.font = "12px system-ui";
  ctx.fillStyle = "#64748b";
  ctx.fillText("物理最低点", cx + 8, pivotY + Rp + 16);
  ctx.fillText("物理最高点", cx + 8, pivotY - Rp - 6);
  const hard = Math.abs(r - 1) < 1e-9 ? null : r < 1 ? "top" : "bottom";
  if (hard) {
    ctx.fillStyle = "#dc2626";
    ctx.fillText(
      "★等效最难点",
      hard === "top" ? cx + 8 : cx + 8,
      hard === "top" ? pivotY - Rp - 22 : pivotY + Rp + 32,
    );
  }

  // 小球位置
  let px: number;
  let py: number;
  let vxw: number;
  let vyw: number;
  if (ballistic) {
    px = cx + st.bx * ppm;
    py = pivotY - st.by * ppm;
    vxw = st.bvx;
    vyw = st.bvy;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, pivotY);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    px = cx + Rp * Math.sin(st.phi);
    py = pivotY + Rp * Math.cos(st.phi);
    const speed = Math.abs(st.v);
    vxw = speed * st.dir * Math.cos(st.phi);
    vyw = speed * st.dir * Math.sin(st.phi);
    // 绳/杆
    ctx.strokeStyle = model === 0 ? "#475569" : "#0891b2";
    ctx.lineWidth = model === 0 ? 2 : 4;
    ctx.beginPath();
    ctx.moveTo(cx, pivotY);
    ctx.lineTo(px, py);
    ctx.stroke();
  }

  const rBall = Math.max(8, Math.cbrt(m) * 7);
  ctx.fillStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(px, py, rBall, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e3a8a";
  ctx.font = "bold 12px system-ui";
  ctx.fillText(`v=${Math.abs(st.v).toFixed(2)}m/s`, px + rBall + 4, py - 6);

  // 速度矢量（切向，3px 每 m/s）
  const vScale = 3;
  const dx = vxw * vScale;
  const dy = -vyw * vScale;
  if (Math.hypot(dx, dy) > 5) {
    const ang = Math.atan2(dy, dx);
    ctx.strokeStyle = "#0e7c66";
    ctx.fillStyle = "#0e7c66";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx, py + dy);
    ctx.stroke();
    drawArrowHead(ctx, px + dx, py + dy, ang);
  }

  // 受力：mg / qE / 绳拉力（合力即向心力来源）
  if (show.forces && !ballistic) {
    const fs = engine.forces("A", show.resultant);
    const origin: [number, number] = [px, py];
    const maxMag = Math.max(...fs.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 60 / maxMag;
    for (const f of fs) drawForceVector(ctx, origin, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
  }

  // 状态角标
  ctx.font = "13px system-ui";
  const ge = Math.abs(9.8 * (r - 1));
  ctx.fillStyle = "#475569";
  ctx.fillText(
    `qE=${r}mg  g_eff=${ge.toFixed(2)}m/s²（${Math.abs(r - 1) < 1e-9 ? "为零→匀速圆周" : r < 1 ? "向下" : "向上"}）`,
    44,
    24,
  );
  if (st.mode === "ballistic") {
    ctx.fillStyle = "#dc2626";
    ctx.fillText("⚡ T<0 绳已松弛 → 脱离圆轨道（等效场抛体）", 44, 44);
  }
  if (st.passedTop) {
    ctx.fillStyle = "#0e7c66";
    ctx.fillText("✓ 已通过物理最高点", 44, st.mode === "circular" ? 44 : 64);
  }
}

function drawMassEnergy(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  _show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as MassEnergyState;
  const { mode } = engine.params;

  if (mode === 1) {
    // γ(β) 曲线：相对论 vs 经典
    const { beta, E0 } = engine.params;
    const boxX = 70;
    const boxY = 40;
    const boxW = view.width - 140;
    const boxH = view.height - 110;
    const gMax = 8;
    const gx = (b: number) => boxX + b * boxW;
    const gy = (g: number) => boxY + boxH - ((g - 1) / (gMax - 1)) * boxH;
    // 轴
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX, boxY);
    ctx.lineTo(boxX, boxY + boxH);
    ctx.lineTo(boxX + boxW, boxY + boxH);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.font = "11px system-ui";
    for (let b = 0; b <= 1; b += 0.25) ctx.fillText(b.toFixed(2), gx(b) - 8, boxY + boxH + 16);
    for (let g = 1; g <= gMax; g += 1) ctx.fillText(String(g), boxX - 18, gy(g) + 4);
    ctx.fillText("β=v/c", boxX + boxW - 50, boxY + boxH + 30);
    ctx.fillText("γ", boxX - 30, boxY - 8);
    // 两条曲线
    const curves: [string, (b: number) => number][] = [
      ["#0e7c66", (b) => 1 / Math.sqrt(1 - b * b)],
      ["#b45309", (b) => 1 + 0.5 * b * b],
    ];
    for (const [color, fn] of curves) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const b = (i / 100) * 0.995;
        const g = Math.min(fn(b), gMax);
        if (i === 0) ctx.moveTo(gx(b), gy(g));
        else ctx.lineTo(gx(b), gy(g));
      }
      ctx.stroke();
    }
    // 当前点
    const gamma = 1 / Math.sqrt(1 - beta * beta);
    ctx.strokeStyle = "#dc2626";
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(gx(beta), boxY);
    ctx.lineTo(gx(beta), boxY + boxH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(gx(beta), gy(Math.min(gamma, gMax)), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 13px system-ui";
    ctx.fillText(`β=${beta.toFixed(2)} → γ=${gamma.toFixed(3)}`, gx(beta) + 8, gy(Math.min(gamma, gMax)) - 8);
    // 图例
    ctx.fillStyle = "#0e7c66";
    ctx.fillText("E=γmc²（相对论）", boxX + boxW - 170, boxY + 16);
    ctx.fillStyle = "#b45309";
    ctx.fillText("1+½β²（经典）", boxX + boxW - 170, boxY + 34);
    ctx.fillStyle = "#64748b";
    ctx.font = "12px system-ui";
    ctx.fillText(`E₀=${E0} MeV ｜ 经典动能低估 ${(100 * (1 - (0.5 * beta * beta) / (gamma - 1))).toFixed(1)}%`, 70, view.height - 30);
    return;
  }

  // 模式①：静止母核衰变 → 两碎片反向飞出（速度按质量反比、示意比例）
  const { dmu, A, A1 } = engine.params;
  const A2 = Math.max(1, A - A1);
  const dE_MeV = 931.5 * dmu;
  const cx = view.width / 2;
  const cy = 210;
  const t = st.t;
  const vAlphaDisp = 6; // 示意速度（m/s）
  const vDaughterDisp = (6 * A2) / A1; // 真实速度与质量成反比
  const xD = Math.max(70, cx - vDaughterDisp * t * 26);
  const xA = Math.min(view.width - 60, cx + vAlphaDisp * t * 26);

  if (t < 0.05) {
    ctx.fillStyle = "#7c3aed";
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px system-ui";
    ctx.fillText(`母核 A=${A}`, cx - 34, cy + 5);
    ctx.fillText("（静止）", cx - 26, cy + 24);
  } else {
    // 子核（重、慢）
    const rD = Math.max(20, 42 * Math.cbrt(A1 / A));
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.arc(xD, cy, rD, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px system-ui";
    ctx.fillText(`A₁=${A1}`, xD - 20, cy + 5);
    // 碎片（轻、快）
    const rA = Math.max(12, 42 * Math.cbrt(A2 / A));
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(xA, cy, rA, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(`A₂=${A2}`, xA - 16, cy + 4);
    // 等大反向动量箭头
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.moveTo(xD - rD, cy);
    ctx.lineTo(xD - rD - 46, cy);
    ctx.stroke();
    drawArrowHead(ctx, xD - rD - 46, cy, Math.PI, 9);
    ctx.strokeStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(xA + rA, cy);
    ctx.lineTo(xA + rA + 46, cy);
    ctx.stroke();
    drawArrowHead(ctx, xA + rA + 46, cy, 0, 9);
    ctx.fillStyle = "#475569";
    ctx.font = "bold 12px system-ui";
    ctx.fillText("p₁（等大反向）", xD - rD - 110, cy - 10);
    ctx.fillText("p₂", xA + rA + 52, cy - 10);
  }

  // 质能方程与能量分配条
  ctx.fillStyle = "#14201c";
  ctx.font = "bold 22px system-ui";
  ctx.fillText("ΔE = Δm · c²", 44, 60);
  ctx.fillStyle = "#dc2626";
  ctx.font = "bold 16px system-ui";
  ctx.fillText(`ΔE = ${dE_MeV.toFixed(3)} MeV = ${(dE_MeV * 1.602176634e-13).toExponential(3)} J`, 44, 88);
  ctx.fillStyle = "#64748b";
  ctx.font = "13px system-ui";
  ctx.fillText(
    `动能分配：A₁ 分得 ${(100 * A2 / A).toFixed(1)}%，A₂ 分得 ${(100 * A1 / A).toFixed(1)}%（与质量成反比）`,
    44,
    view.height - 46,
  );
  // 分配条（动能与质量成反比：子核 A₁ 份少、轻碎片 A₂ 份多）
  const barY = view.height - 36;
  const barW = view.width - 88;
  const daughterShare = A2 / A; // 子核（重）动能份额
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(44, barY, barW * daughterShare, 14);
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(44 + barW * daughterShare, barY, barW * (1 - daughterShare), 14);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px system-ui";
  ctx.fillText(`子核 ${(100 * daughterShare).toFixed(1)}%`, 48, barY + 11);
  ctx.fillText(`轻碎片 A₂=${A2} 分得 ${(100 * (1 - daughterShare)).toFixed(1)}%`, 44 + barW * daughterShare + 8, barY + 11);
}

// ================= NOBOOK 式画布直接操作（暂停态拖拽设初值） =================

export interface DragAnchor {
  id: string;
  hitX: number;
  hitY: number;
  hitR: number;
}

const dclamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 单摆：悬点横梁 + 摆线 + 摆球 + 平衡位置虚线 + 角度弧标注 */
function drawPendulum(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  view: View,
  show: { forces: boolean; resultant: boolean; decompose: boolean },
) {
  const st = engine.state as PendulumState;
  const { L, theta0, m, g } = engine.params;
  const ps = w2s(view, PENDULUM_PIVOT[0], PENDULUM_PIVOT[1]);
  const bx = PENDULUM_PIVOT[0] + L * Math.sin(st.theta);
  const by = PENDULUM_PIVOT[1] - L * Math.cos(st.theta);
  const bs = w2s(view, bx, by);
  const r = Math.max(9, Math.cbrt(m) * 9);

  // 天花板横梁（斜纹影线）
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ps[0] - 60, ps[1] - 8);
  ctx.lineTo(ps[0] + 60, ps[1] - 8);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let hx = -56; hx <= 56; hx += 10) {
    ctx.beginPath();
    ctx.moveTo(ps[0] + hx, ps[1] - 8);
    ctx.lineTo(ps[0] + hx - 7, ps[1] - 16);
    ctx.stroke();
  }

  // 平衡位置竖直虚线
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(ps[0], ps[1]);
  ctx.lineTo(ps[0], view.oy);
  ctx.stroke();
  ctx.setLineDash([]);

  // 摆线 + 悬点铆钉
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ps[0], ps[1]);
  ctx.lineTo(bs[0], bs[1]);
  ctx.stroke();
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(ps[0], ps[1], 4, 0, Math.PI * 2);
  ctx.fill();

  // 摆球（木色/材料色 + 高光）
  const mat = bodyMaterial(engine.params.material ?? 1);
  ctx.fillStyle = mat.color;
  ctx.beginPath();
  ctx.arc(bs[0], bs[1], r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(bs[0] - r * 0.3, bs[1] - r * 0.35, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // 角度弧 + 标注
  ctx.strokeStyle = "#0e7c66";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ps[0], ps[1], 42, Math.PI / 2, Math.PI / 2 - st.theta, st.theta > 0);
  ctx.stroke();
  ctx.fillStyle = "#475569";
  ctx.font = "12px system-ui";
  ctx.fillText(
    `θ=${((st.theta * 180) / Math.PI).toFixed(1)}°  θ₀=${theta0}°  L=${L}m`,
    ps[0] + 50,
    ps[1] + 26,
  );
  ctx.fillText(`v=${(Math.abs(st.omega) * L).toFixed(2)} m/s`, bs[0] + r + 6, bs[1] + 4);

  if (show.forces) {
    const forces = engine.forces("A");
    const maxMag = Math.max(...forces.map((f) => Math.hypot(f.vec[0], f.vec[1])), 1);
    const pxPerN = 70 / maxMag;
    for (const f of forces) {
      drawForceVector(ctx, bs, f.vec, FORCE_COLORS[f.id], pxPerN, f.label);
    }
    if (show.resultant) {
      const sum: [number, number] = [
        forces.reduce((s, f) => s + f.vec[0], 0),
        forces.reduce((s, f) => s + f.vec[1], 0),
      ];
      drawForceVector(ctx, bs, sum, FORCE_COLORS.resultant, pxPerN, "F合");
    }
  }
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px system-ui";
  ctx.fillText(`g=${g} m/s²`, 12, view.height - 28);
}

/** 卫星轨道：俯视地心系——地球 + 参考圆 + 轨迹尾迹 + 卫星 */
function drawOrbit(ctx: CanvasRenderingContext2D, engine: Engine, view: View, _show: unknown) {
  const st = engine.state as OrbitState;
  const cx = view.width / 2;
  const cy = view.height / 2;
  const ppm = view.ppm;
  const re = EARTH_R * ppm;
  const mu = engine.params.g * EARTH_R * EARTH_R;
  const v1 = Math.sqrt(mu / EARTH_R) / 1000;

  // 参考圆：发射轨道 r0
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, st.r0 * ppm, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 轨迹尾迹
  if (st.trail.length > 1) {
    ctx.strokeStyle = "#0e7c66";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + st.trail[0][0] * ppm, cy - st.trail[0][1] * ppm);
    for (let i = 1; i < st.trail.length; i++)
      ctx.lineTo(cx + st.trail[i][0] * ppm, cy - st.trail[i][1] * ppm);
    ctx.stroke();
  }

  // 地球（墨玉青 + 经纬弧）
  ctx.fillStyle = "#0e7c66";
  ctx.beginPath();
  ctx.arc(cx, cy, re, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0b6554";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, re, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, re * 0.45, re, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - re, cy);
  ctx.lineTo(cx + re, cy);
  ctx.stroke();

  // 卫星
  const sx = cx + st.x * ppm;
  const sy = cy - st.y * ppm;
  ctx.fillStyle = st.phase === "crashed" ? "#dc2626" : st.phase === "escaped" ? "#7c3aed" : "#f59e0b";
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.stroke();

  // 标注
  ctx.fillStyle = "#334155";
  ctx.font = "12px system-ui";
  const h = (Math.hypot(st.x, st.y) - EARTH_R) / 1000;
  const v = Math.hypot(st.vx, st.vy) / 1000;
  ctx.fillText(
    `h=${h.toFixed(0)}km  v=${v.toFixed(2)}km/s  ${st.phase === "crashed" ? "💥已坠毁" : st.phase === "escaped" ? "🚀已逃逸" : ""}`,
    sx + 12,
    sy - 10,
  );
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px system-ui";
  ctx.fillText(`地球 R=6371km  地表 g=${engine.params.g}  v₁=${v1.toFixed(2)}km/s  俯视地心系（240× 时基）`, 12, view.height - 28);
}

const DRAGGABLE_KINDS = new Set(["freeFall", "projectile", "spring", "collision", "pendulum"]);

/** 当前可拖拽的画布对象锚点（仅在初始态 t=0 且暂停时有意义） */
export function dragAnchors(engine: Engine, view: View): DragAnchor[] {
  const st = engine.state as { t: number };
  if (engine.running || st.t > 1e-9 || !DRAGGABLE_KINDS.has(engine.scenario.kind)) return [];
  const out: DragAnchor[] = [];
  const kind = engine.scenario.kind;
  if (kind === "freeFall") {
    const s = engine.state as FreeFallState;
    const ax = w2s(view, 2.4, 0)[0];
    out.push({ id: "freefall.h0", hitX: ax, hitY: w2s(view, 0, s.yA)[1], hitR: 28 });
  } else if (kind === "projectile") {
    const s = engine.state as ProjectileState;
    const [px, py] = w2s(view, 0, s.y);
    out.push({ id: "projectile.h0", hitX: px, hitY: py, hitR: 28 });
    out.push({ id: "projectile.v0", hitX: px + 24, hitY: py - 16, hitR: 34 });
  } else if (kind === "spring") {
    const s = engine.state as SpringState;
    out.push({
      id: "spring.x0",
      hitX: w2s(view, s.x + 1.0, 0)[0],
      hitY: view.oy - 70,
      hitR: 32,
    });
  } else if (kind === "pendulum") {
    const s = engine.state as PendulumState;
    const { L, m } = engine.params;
    const bx = PENDULUM_PIVOT[0] + L * Math.sin(s.theta);
    const by = PENDULUM_PIVOT[1] - L * Math.cos(s.theta);
    const bs = w2s(view, bx, by);
    out.push({ id: "pendulum.theta0", hitX: bs[0], hitY: bs[1], hitR: Math.max(24, Math.cbrt(m) * 9 + 10) });
  } else if (kind === "collision") {
    const s = engine.state as CollisionState;
    const { m1, m2 } = engine.params;
    const c1 = w2s(view, s.x1, ballRadius(m1));
    const c2 = w2s(view, s.x2, ballRadius(m2));
    out.push({ id: "collision.x1", hitX: c1[0], hitY: c1[1], hitR: Math.max(22, ballRadius(m1) * view.ppm + 8) });
    out.push({ id: "collision.x2", hitX: c2[0], hitY: c2[1], hitR: Math.max(22, ballRadius(m2) * view.ppm + 8) });
  }
  return out;
}

/** 命中检测：返回被按住的对象 */
export function hitDrag(engine: Engine, view: View, sx: number, sy: number): DragAnchor | null {
  let best: DragAnchor | null = null;
  let bestD = Infinity;
  for (const a of dragAnchors(engine, view)) {
    const d = Math.hypot(sx - a.hitX, sy - a.hitY);
    if (d <= a.hitR && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

/** 拖拽应用：指针画布坐标 → 参数新值（钳制在滑杆量程），返回 null 表示不适用 */
export function applyDrag(
  engine: Engine,
  view: View,
  anchorId: string,
  sx: number,
  sy: number,
): { key: string; value: number } | null {
  const def = (key: string) => engine.scenario.params.find((p) => p.key === key);
  const wy = (view.oy - sy) / view.ppm;
  const wx = (sx - view.ox) / view.ppm;
  switch (anchorId) {
    case "freefall.h0": {
      const d = def("h0");
      return d ? { key: "h0", value: dclamp(wy, d.min, d.max) } : null;
    }
    case "projectile.h0": {
      const d = def("h0");
      return d ? { key: "h0", value: dclamp(wy, d.min, d.max) } : null;
    }
    case "projectile.v0": {
      const d = def("v0");
      const px = w2s(view, 0, (engine.state as ProjectileState).y)[0];
      return d ? { key: "v0", value: dclamp((sx - px) / 12, d.min, d.max) } : null;
    }
    case "spring.x0": {
      const d = def("x0");
      return d ? { key: "x0", value: dclamp(wx, d.min, d.max) } : null;
    }
    case "pendulum.theta0": {
      const d = def("theta0");
      if (!d) return null;
      // 指针相对悬点的方位角 → 初始摆角（°）
      const dx = wx - PENDULUM_PIVOT[0];
      const dy = PENDULUM_PIVOT[1] - wy;
      const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
      return { key: "theta0", value: dclamp(deg, d.min, d.max) };
    }
    case "collision.x1": {
      const d = def("x01");
      const x2 = (engine.state as CollisionState).x2;
      return d ? { key: "x01", value: dclamp(wx, d.min, Math.min(d.max, x2 - 0.5)) } : null;
    }
    case "collision.x2": {
      const d = def("x02");
      const x1 = (engine.state as CollisionState).x1;
      return d ? { key: "x02", value: dclamp(wx, Math.max(d.min, x1 + 0.5), d.max) } : null;
    }
    default:
      return null;
  }
}

/** 初态拖拽提示层：绿色速度箭头 + 操作提示（drawScene 末尾调用） */
export function drawDragLayer(ctx: CanvasRenderingContext2D, engine: Engine, view: View) {
  const st = engine.state as { t: number };
  if (engine.running || st.t > 1e-9 || !DRAGGABLE_KINDS.has(engine.scenario.kind)) return;
  const kind = engine.scenario.kind;

  // NOBOOK 式绿色初速度箭头（平抛 / 碰撞）
  if (kind === "projectile" || kind === "collision") {
    const drawV = (bx: number, by: number, v: number, label: string) => {
      if (Math.abs(v) < 0.05) return;
      const len = v * 12;
      ctx.strokeStyle = "#059669";
      ctx.fillStyle = "#059669";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + len, by);
      ctx.stroke();
      drawArrowHead(ctx, bx + len, by, 0);
      ctx.font = "bold 12px system-ui";
      ctx.fillText(label, bx + (len >= 0 ? len + 6 : len - 6 - ctx.measureText(label).width), by - 8);
    };
    if (kind === "projectile") {
      const s = engine.state as ProjectileState;
      const [px, py] = w2s(view, 0, s.y);
      drawV(px + 10, py - 16, engine.params.v0 as number, `v₀=${(engine.params.v0 as number).toFixed(1)} m/s`);
    } else {
      const s = engine.state as CollisionState;
      const { m1, m2, v1, v2 } = engine.params;
      const c1 = w2s(view, s.x1, ballRadius(m1));
      const c2 = w2s(view, s.x2, ballRadius(m2));
      drawV(c1[0] + ballRadius(m1) * view.ppm + 4, c1[1] - 18, v1 as number, `v₁=${(v1 as number).toFixed(1)}`);
      drawV(c2[0] + ballRadius(m2) * view.ppm + 4, c2[1] - 18, v2 as number, `v₂=${(v2 as number).toFixed(1)}`);
    }
  }

  const hints: Record<string, string> = {
    freeFall: "🖐 暂停中：上下拖动小球改变下落高度",
    projectile: "🖐 暂停中：拖小球改高度 · 拖绿箭头改初速度",
    spring: "🖐 暂停中：左右拖动振子改变初始位移",
    collision: "🖐 暂停中：拖小球改位置 · 拖绿箭头改初速度",
  };
  ctx.fillStyle = "#059669";
  ctx.font = "12px system-ui";
  ctx.fillText(hints[kind] ?? "", view.width - 300, view.height - 8);
}
