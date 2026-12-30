// 课程补全包冒烟：磁场圆周 / 电磁感应 / 理想气体 / 折射全反射 / 光电效应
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

const targets = [
  ["有界磁场中的圆周运动", "qa_magnet.png", 4000],
  ["导体棒切割磁感线", "qa_emind.png", 4000],
  ["理想气体状态方程", "qa_gas.png", 4000],
  ["光的折射与全反射", "qa_optics.png", 3000],
  ["光电效应与光的粒子性", "qa_photo.png", 3000],
];

for (const [title, shot, runMs] of targets) {
  await page.getByText(title).first().click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /运行/ }).click();
  await page.waitForTimeout(runMs);
  await page.screenshot({ path: shot });
  console.log("shot:", shot);
}

console.log("errors:", errors.length ? errors : "none");
await browser.close();
