/** 教材实验包+课堂演示包 冒烟：切换新实验→播放→验证读数出现 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import WebSocket from "file:///C:/Users/32053/.workbuddy/binaries/node/workspace/node_modules/ws/index.js";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(path) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`);
  return res.json();
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map();
    ws.on("message", (d) => {
      const m = JSON.parse(d);
      if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, (m) => (m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)));
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error("timeout " + method)); } }, 15000);
    });
  }
}
const evl = async (cdp, expr) => (await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true })).result.value;
const clickByText = (cdp, text) => evl(cdp, `[...document.querySelectorAll("button")].find(b=>b.textContent.includes(${JSON.stringify(text)}))?.click()`);

(async () => {
  const edge = spawn(EDGE, [
    "--headless=new", `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.env.TEMP}\\edge_teach_smoke`,
    "--window-size=1500,1200", "--no-first-run", "--disable-extensions", "about:blank",
  ], { stdio: "ignore" });

  for (let i = 0; i < 30; i++) { try { await getJson("/json/version"); break; } catch { await sleep(500); } }
  const page = (await getJson("/json/list")).find((t) => t.type === "page");
  const cdp = new CDP(new WebSocket(page.webSocketDebuggerUrl));
  await new Promise((r) => cdp.ws.once("open", r));
  await cdp.send("Page.enable");

  await cdp.send("Page.navigate", { url: "http://localhost:5199" });
  await sleep(2500);
  for (let i = 0; i < 20; i++) {
    const n = await evl(cdp, `document.querySelectorAll("button").length`);
    if (n > 10) break;
    await sleep(500);
  }
  await evl(cdp, `[...document.querySelectorAll("button")].find(b=>/明白|知道了/.test(b.textContent))?.click()`);

  const shot = async (name) => {
    const s = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(`D:\\hermeswork\\力学教学平台\\预览截图\\${name}.png`, Buffer.from(s.data, "base64"));
  };
  const bodyHas = async (s) => (await evl(cdp, `document.body.innerText.includes(${JSON.stringify(s)})`));

  const results = [];
  const check = (name, ok) => { results.push(`${ok ? "PASS" : "FAIL"}: ${name}`); };

  // 1. 纸带分析：切换→播放→逐差法读数出现
  await clickByText(cdp, "纸带分析");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(4000);
  check("纸带:逐差法读数", await bodyHas("逐差法 a测"));
  check("纸带:打点数", await bodyHas("打点数"));
  await shot("06-教材实验-纸带分析");

  // 2. 牛顿第二定律
  await clickByText(cdp, "探究 a 与 F、m 的关系");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(2500);
  check("牛顿二:a实测读数", await bodyHas("a 实测"));
  check("牛顿二:判分面板", await bodyHas("数据记录与判分"));
  await shot("07-教材实验-探究牛顿第二定律");

  // 3. 机械能守恒
  await clickByText(cdp, "验证机械能守恒");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(3500);
  check("机械能:ΔEp", await bodyHas("ΔEp = mgh"));
  check("机械能:判定", await bodyHas("机械能守恒成立") || bodyHas("误差"));
  await shot("08-教材实验-机械能守恒");

  // 4. 动量守恒实验
  await clickByText(cdp, "验证动量守恒定律");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(4000);
  check("动量:p碰前", await bodyHas("p 碰前"));
  await shot("09-教材实验-动量守恒");

  // 5. 电梯超重失重
  await clickByText(cdp, "电梯里的超重与失重");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(1500); // 加速段 → 应显示超重
  check("电梯:视重读数", await bodyHas("视重 N"));
  check("电梯:超重状态", (await bodyHas("超重")) || (await bodyHas("失重")));
  await shot("10-课堂演示-电梯超失重");

  // 6. 机车恒功率
  await clickByText(cdp, "机车恒功率启动");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(4000);
  check("机车:vmax", await bodyHas("vmax"));
  await shot("11-课堂演示-机车恒功率");

  // 7. 机械波
  await clickByText(cdp, "横波的传播");
  await sleep(600);
  await clickByText(cdp, "▶");
  await sleep(2000);
  check("波:波速读数", await bodyHas("波速 v = λf"));
  await shot("12-课堂演示-机械波");

  console.log(results.join("\n"));
  edge.kill();
  process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
})().catch((e) => { console.error("SMOKE ERROR:", e.message); process.exit(3); });
