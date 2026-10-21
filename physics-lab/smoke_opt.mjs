// 优化后冒烟测试：初始渲染 → 运行 → 暂停 → 重置，收集控制台报错
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});

await page.goto("http://localhost:5173");
await page.waitForTimeout(1500);
await page.screenshot({ path: "qa_opt_initial.png" });

// 运行 2 秒
await page.getByRole("button", { name: /运行/ }).click();
await page.waitForTimeout(2000);
await page.screenshot({ path: "qa_opt_running.png" });

// 空格暂停（脏检查：暂停后画面应冻结在当前状态而非空白）
await page.keyboard.press("Space");
await page.waitForTimeout(800);
await page.screenshot({ path: "qa_opt_paused.png" });

// 重置（走 dirtyRef 路径，画面应回到 t=0）
await page.getByRole("button", { name: "重置" }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: "qa_opt_reset.png" });

console.log("console/page errors:", errors.length ? errors : "none");
await browser.close();
