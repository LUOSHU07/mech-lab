// 新实验冒烟：单摆 + 卫星轨道
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});

await page.goto("http://localhost:5173");
await page.waitForTimeout(1200);

// 切到单摆，运行 3 秒
await page.getByText("单摆与重力加速度测量").first().click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: /运行/ }).click();
await page.waitForTimeout(3000);
await page.keyboard.press("Space");
await page.waitForTimeout(500);
await page.screenshot({ path: "qa_pendulum.png" });

// 切到卫星轨道，运行 5 秒（240× 时基 ≈ 1200 仿真秒 ≈ 1/5 圈 LEO）
await page.getByText("万有引力与卫星轨道").first().click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: /运行/ }).click();
await page.waitForTimeout(5000);
await page.screenshot({ path: "qa_orbit.png" });

console.log("errors:", errors.length ? errors : "none");
await browser.close();
