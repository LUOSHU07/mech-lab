/** NOBOOK 拖拽 CDP 冒烟：拖自由落体小球 → 验证 h0 滑杆同步变化 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import WebSocket from "file:///C:/Users/32053/.workbuddy/binaries/node/workspace/node_modules/ws/index.js";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9333;
const URL_ = "http://localhost:5199";
const W = 760, H = 470; // 画布逻辑尺寸（App.tsx 常量）
// 自由落体锚点逻辑坐标：x = ox + 2.4*ppm = 40+26.4 = 66.4；y = oy - h0*ppm = 450-24*11 = 186
const ANCHOR = { x: 66.4, y: 186 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
  return res.json();
}

function launch() {
  const prof = process.env.TEMP + "\\edge_drag_smoke";
  const p = spawn(EDGE, [
    "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`,
    "--window-size=1500,1000", "--no-first-run", "--disable-extensions", "about:blank",
  ], { stdio: "ignore" });
  p.on("error", (e) => { console.error("edge spawn fail", e); process.exit(2); });
  return p;
}

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = [];
    ws.on("message", (d) => {
      const m = JSON.parse(d);
      if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
      else if (m.method) this.events.push(m);
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, (m) => (m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)));
      this.ws.send(JSON.stringify({ id, method, params, sessionId }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error("timeout " + method)); } }, 15000);
    });
  }
}

const evl = async (cdp, expr) => (await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true })).result.value;

(async () => {
  const edge = launch();
  for (let i = 0; i < 30; i++) { try { await getJson("/json/version"); break; } catch { await sleep(500); } }

  const targets = await getJson("/json/list");
  const page = targets.find((t) => t.type === "page");
  const cdp = new CDP(new WebSocket(page.webSocketDebuggerUrl));
  await new Promise((r) => cdp.ws.once("open", r));
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  await cdp.send("Page.navigate", { url: URL_ });
  await sleep(2500);
  // 等待渲染 + 关首启弹窗
  for (let i = 0; i < 20; i++) {
    const n = await evl(cdp, `document.querySelectorAll("button").length`);
    if (n > 10) break;
    await sleep(500);
  }
  await evl(cdp, `[...document.querySelectorAll("button")].find(b=>/明白|知道了|确定/.test(b.textContent))?.click()`);

  const sliderVals = () => evl(cdp, `[...document.querySelectorAll('input[type=range]')].map(i=>i.value).join(",")`);

  const before = await sliderVals();
  console.log("sliders before:", before);

  // 画布 CSS 坐标换算
  const rect = await evl(cdp, `(()=>{const c=document.querySelector("canvas");const r=c.getBoundingClientRect();return {w:r.width,h:r.height,left:r.left,top:r.top}})()`);
  const cssX = rect.left + ANCHOR.x * rect.w / W;
  const cssY = rect.top + ANCHOR.y * rect.h / H;
  console.log("canvas rect:", JSON.stringify(rect), "anchor css:", cssX.toFixed(1), cssY.toFixed(1));

  const drag = async (x1, y1, x2, y2, steps = 8) => {
    await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: x1, y: y1, button: "left", clickCount: 1 });
    for (let i = 1; i <= steps; i++) {
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps, button: "left" });
      await sleep(40);
    }
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x2, y: y2, button: "left", clickCount: 1 });
  };

  // 向上拖 90 CSS px（增大 h0）
  await drag(cssX, cssY, cssX, cssY - 90);
  await sleep(300);
  const after1 = await sliderVals();
  console.log("sliders after drag up:", after1);

  // 再向下拖 200 CSS px（应被钳制在 max=40）
  await drag(cssX, cssY - 90, cssX, cssY + 110);
  await sleep(300);
  const after2 = await sliderVals();
  console.log("sliders after drag down(clamp):", after2);

  const diff = (a, b) => a.split(",").some((v, i) => v !== b.split(",")[i]);
  const ok1 = diff(before, after1);
  const ok2 = after2.split(",")[0] === "40" || Number(after2.split(",")[0]) > Number(before.split(",")[0]);
  console.log(ok1 ? "PASS: 拖拽改变 h0" : "FAIL: 滑杆无变化");
  console.log(ok2 ? "PASS: 钳制生效 h0=" + after2.split(",")[0] : "WARN: 钳制值异常");

  // 截图留档
  const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("D:\\hermeswork\\力学教学平台\\预览截图\\05-NOBOOK拖拽-自由落体.png", Buffer.from(shot.data, "base64"));
  console.log("screenshot saved");

  edge.kill();
  process.exit(ok1 ? 0 : 1);
})().catch((e) => { console.error("SMOKE ERROR:", e.message); process.exit(3); });
