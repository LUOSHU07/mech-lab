// 临时：预览截图批量重拍（拍完即删）。01/03/06 由 case_0x 复制，不在此列。
import { chromium } from "playwright";

const OUT = "D:/hermeswork/力学教学平台/预览截图";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://localhost:5173");
await page.waitForTimeout(1800);

// 05 NOBOOK 拖拽：暂停态拖小球改高度
try {
  await page.mouse.move(730, 220);
  await page.mouse.down();
  await page.mouse.move(730, 350, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/05-NOBOOK拖拽-自由落体.png`, fullPage: true });
  console.log("shot: 05-NOBOOK拖拽");
} catch (e) { console.log("FAIL 05:", e.message); }

// 拓展组默认折叠，先展开
await page.getByText("拓展 · 专题与强基", { exact: false }).first().click();
await page.waitForTimeout(400);

const scenes = [
  ["斜面滑块", "02-斜面平抛-反弹滑行.png", 5000],
  ["一维碰撞", "04-碰撞-自动慢放.png", 3000],
  ["探究 a 与 F", "07-教材实验-探究牛顿第二定律.png", 3000],
  ["验证机械能守恒", "08-教材实验-机械能守恒.png", 3000],
  ["验证动量守恒", "09-教材实验-动量守恒.png", 3000],
  ["电梯", "10-课堂演示-电梯超失重.png", 3000],
  ["机车", "11-课堂演示-机车恒功率.png", 4000],
  ["横波", "12-课堂演示-机械波.png", 3000],
];

for (const [text, file, runMs] of scenes) {
  try {
    await page.getByText(text, { exact: false }).first().click();
    await page.waitForTimeout(700);
    await page.locator('button:has-text("运行")').first().click();
    await page.waitForTimeout(runMs);
    await page.screenshot({ path: `${OUT}/${file}`, fullPage: true });
    console.log("shot:", file);
  } catch (e) {
    console.log("FAIL", file, ":", e.message.split("\n")[0]);
  }
}

await browser.close();
console.log("done");
