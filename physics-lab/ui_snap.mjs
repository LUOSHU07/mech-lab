// UI 设计会话快照工具：node ui_snap.mjs [输出文件名]
import { chromium } from "playwright";

const out = process.argv[2] || "ui_current.png";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://localhost:5173");
await page.waitForTimeout(1200);
await page.screenshot({ path: out, fullPage: true });
console.log("saved:", out);
await browser.close();
