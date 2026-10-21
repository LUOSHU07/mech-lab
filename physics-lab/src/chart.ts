import type { ChartSeries } from "./core/physics";

/** 自绘滚动折线图：x 轴固定窗口，y 轴自动缩放 */
export function drawChart(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  series: ChartSeries[],
  windowSec = 8,
) {
  const padL = 46;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // 零分配统计：不 flatMap 临时数组，直接遍历求总点数与窗口内 y 极值
  let totalPoints = 0;
  for (const s of series) totalPoints += s.points.length;
  if (totalPoints < 2) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "13px system-ui";
    ctx.fillText("运行后这里显示实时曲线", padL + 8, height / 2);
    return;
  }
  let tEnd = 0;
  for (const s of series) {
    const pts = s.points;
    if (pts.length > 0 && pts[pts.length - 1].t > tEnd) tEnd = pts[pts.length - 1].t;
  }
  tEnd = Math.max(tEnd, 1e-6);
  const tStart = Math.max(0, tEnd - windowSec);
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const s of series)
    for (const p of s.points)
      if (p.t >= tStart) {
        yMin = Math.min(yMin, p.y);
        yMax = Math.max(yMax, p.y);
      }
  if (!isFinite(yMin)) return;
  if (yMax - yMin < 1e-6) {
    yMin -= 1;
    yMax += 1;
  } else {
    const pad = (yMax - yMin) * 0.1;
    yMin -= pad;
    yMax += pad;
  }

  const padX = (val: number) => val.toFixed(val >= 100 ? 0 : 1);
  const mapX = (t: number) =>
    padL + ((t - tStart) / Math.max(tEnd - tStart, 1e-6)) * (width - padL - padR);
  const mapY = (y: number) =>
    height - padB - ((y - yMin) / (yMax - yMin)) * (height - padT - padB);

  // 网格与坐标轴
  ctx.strokeStyle = "#e5e9ef";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#64748b";
  ctx.font = "11px system-ui";
  for (let i = 0; i <= 4; i++) {
    const y = yMin + ((yMax - yMin) * i) / 4;
    const py = mapY(y);
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(width - padR, py);
    ctx.stroke();
    ctx.fillText(padX(y), 6, py + 4);
  }
  for (let t = Math.ceil(tStart); t <= tEnd; t++) {
    const px = mapX(t);
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, height - padB);
    ctx.stroke();
    ctx.fillText(`${t}s`, px - 8, height - 8);
  }

  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (const p of s.points) {
      if (p.t < tStart) continue;
      const px = mapX(p.t);
      const py = mapY(p.y);
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 图例
  let lx = width - padR - 10;
  ctx.font = "12px system-ui";
  for (let i = series.length - 1; i >= 0; i--) {
    const s = series[i];
    const w = ctx.measureText(s.label).width + 26;
    lx -= w;
    ctx.fillStyle = s.color;
    ctx.fillRect(lx, padT + 2, 16, 3);
    ctx.fillStyle = "#334155";
    ctx.fillText(s.label, lx + 20, padT + 8);
    lx -= 8;
  }
}
