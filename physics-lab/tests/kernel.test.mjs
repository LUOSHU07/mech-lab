// 物理内核黄金数字单测（零依赖）：先由 npm run test:kernel 用 tsc 编译 src/core → .kc，再跑本文件
// 断言全部来自《开发进度》手算 QA 黄金数字；新增内核特性请在此追加用例
import { Engine } from "../.kc/core/physics.js";
import { SCENARIOS } from "../.kc/scenarios.js";

let pass = 0;
let fail = 0;

function approx(name, actual, expected, tol) {
  const ok = Math.abs(actual - expected) <= tol;
  if (ok) { pass++; console.log(`  ✓ ${name}: ${actual.toFixed(4)} ≈ ${expected}${tol ? ` ±${tol}` : ""}`); }
  else { fail++; console.error(`  ✗ ${name}: ${actual.toFixed(4)} ≠ ${expected}（±${tol}）`); }
}

function isTrue(name, cond, detail = "") {
  if (cond) { pass++; console.log(`  ✓ ${name}${detail ? ` (${detail})` : ""}`); }
  else { fail++; console.error(`  ✗ ${name}${detail ? ` (${detail})` : ""}`); }
}

/** 静默跑满 simSeconds 仿真秒 */
function run(engine, simSeconds) {
  engine.running = true;
  const n = Math.ceil(simSeconds / (1 / 120));
  for (let i = 0; i < n; i++) engine.stepOnce();
  return engine.state;
}

const S = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

// ---------- 1. ramp-01 斜面-平抛衔接（黄金数字：a=4.05 / v底=4.93 / R≈2.71） ----------
console.log("① ramp-01 斜面-平抛");
{
  const e = new Engine(S["ramp-01"]);
  // 理论：a=g(sin30−μcos30)=4.05；v=√(2as)=√(2×4.05×3)=4.93
  const th = (30 * Math.PI) / 180;
  approx("理论 a", 9.8 * (Math.sin(th) - 0.1 * Math.cos(th)), 4.05, 0.01);
  const st = run(e, 1.0); // 下滑 3m 需 √(2s/a)=1.217s → 1s 时仍在斜面
  approx("v底（1.2s 后实测）", run(e, 0.25).v, 4.93, 0.03);
  const st2 = run(e, 6); // 飞+反弹+滑行到停
  approx("首次落点射程 R", st2.range, 2.71, 0.06);
  approx("理论 R=v·√(2H/g)", 4.93 * Math.sqrt(2 * 1.5 / 9.8), 2.73, 0.01);
  isTrue("反弹后转入地面滑行并停止", st2.phase === "landed" && st2.slideDist > 5, `slideDist=${st2.slideDist.toFixed(2)}m`);
}
// ---------- 2. projectile-01 平抛（k=0：射程守恒 + 地面滑行） ----------
console.log("② projectile-01 平抛");
{
  const e = new Engine(S["projectile-01"]);
  e.setParam("e", 0); // 不反弹
  const st = run(e, 10);
  const tFall = Math.sqrt(2 * 15 / 9.8);
  approx("落地时间", st.firstLandX / 8, tFall, 0.01);
  approx("射程 v₀·√(2h/g)", st.firstLandX, 14.0, 0.05);
  approx("地面滑行 v²/(2μg)", st.slideDist, 64 / (2 * 0.35 * 9.8), 0.15);
  isTrue("滑行后停止", st.stopped);
}
// ---------- 3. 空气阻力收尾速度（k=2, m=1, g=9.8 → vt=√(mg/k)=2.21） ----------
console.log("③ 空气阻力收尾速度");
{
  const e = new Engine(S["projectile-01"]);
  e.setParam("k", 2);
  e.setParam("h0", 40);
  e.setParam("mug", 0); // 落地即停，专注飞行段
  e.reset(); // setParam 后必须 reset，初值才用新参数
  const st = run(e, 12);
  approx("收尾速度 √(mg/k)", Math.abs(st.vy), Math.sqrt(9.8 / 2), 0.05);
}
// ---------- 4. collision-01 动量守恒（默认 m1v1+m2v2 = 1×3+2×(−1) = 1） ----------
console.log("④ collision-01 动量守恒");
{
  const e = new Engine(S["collision-01"]);
  const st = run(e, 5);
  approx("碰后动量", st.pAfter, 1, 1e-6);
  approx("碰前动量", st.pBefore, 1, 1e-6);
  const ekLoss = st.ekBefore - st.ekAfter;
  isTrue("e=1 时动能不损失", Math.abs(ekLoss) < 1e-6, `Δ=${ekLoss.toExponential(2)}`);
}
// ---------- 5. inclined-plane-01 自锁（μ=0.6, θ=30°：tan30°<0.6 不滑） ----------
console.log("⑤ inclined-plane-01 自锁与下滑");
{
  const th = (30 * Math.PI) / 180;
  const e = new Engine(S["inclined-plane-01"]);
  e.setParam("mu", 0.6);
  e.setParam("mus", 0.6);
  const st = run(e, 2);
  isTrue("μs=0.6 > tan30° → 静止", !st.sliding && st.v === 0);
  const e2 = new Engine(S["inclined-plane-01"]);
  e2.setParam("mu", 0.2);
  e2.setParam("mus", 0.2);
  const st2 = run(e2, 1.0);
  approx("滑动 a=g(sinθ−μcosθ)", st2.a, 9.8 * (0.5 - 0.2 * Math.cos(th)), 0.01);
  // 静动分离：μs=0.6 粘住、μ=0.2 滑动
  const e3 = new Engine(S["inclined-plane-01"]);
  e3.setParam("mu", 0.2);
  e3.setParam("mus", 0.6);
  const st3 = run(e3, 1.5);
  isTrue("μs=0.6 粘住（哪怕 μ=0.2）", !st3.sliding, "stiction 起效");
}
// ---------- 6. spring-01 周期与阻尼比 ----------
console.log("⑥ spring-01 振子");
{
  const e = new Engine(S["spring-01"]); // k=100,m=1,x0=0.3,c=0
  const st = run(e, Math.PI / (2 * Math.sqrt(100))); // T/4 = π/20 ≈ 0.157s → x≈0
  approx("T/4 后位移≈0（T=2π√(m/k)=0.628s）", st.x, 0, 0.02); // 1/120 步数量化+欧拉容差
  approx("理论 T", 2 * Math.PI * Math.sqrt(1 / 100), 0.6283, 1e-3);
  // 临界阻尼 c=2√(km)=20
  const zeta = 20 / (2 * Math.sqrt(100 * 1));
  approx("临界阻尼 ζ", zeta, 1, 1e-9);
}
// ---------- 7. ramp 滚动模式（a=(5/7)g·sin30=3.5，v底=√(10gh/7)=4.59） ----------
console.log("⑦ ramp-01 纯滚动");
{
  const e = new Engine(S["ramp-01"]);
  e.setParam("mode", 1);
  run(e, 1.2);
  const st = run(e, 0.25);
  approx("滚动 v底=√(10gh/7)", st.v, Math.sqrt((10 * 9.8 * 1.5) / 7), 0.03);
}

// ---------- 8. pendulum-01 单摆（小角 T₀=2.007s / 测 g / 大角偏慢） ----------
console.log("⑧ pendulum-01 单摆");
{
  const T0 = 2 * Math.PI * Math.sqrt(1 / 9.8);
  approx("小角理论 T₀=2π√(L/g)", T0, 2.0071, 1e-3);
  const e = new Engine(S["pendulum-01"]); // L=1, θ₀=12°, g=9.8
  run(e, 6); // 跑约 3 个周期，过零法实测周期已稳定
  approx("实测周期 ≈ 小角理论", e.state.period, T0, 0.02);
  const gMeas = (4 * Math.PI ** 2 * 1) / e.state.period ** 2;
  approx("测得 g=4π²L/T²", gMeas, 9.8, 0.12);
  // 大摆角：θ₀=45°（0.785rad）周期应偏大 ≈ T₀(1+θ₀²/16)=1.0385T₀（setParam 后必须 reset 重建初态）
  const e2 = new Engine(S["pendulum-01"]);
  e2.setParam("theta0", 45);
  e2.reset();
  run(e2, 8);
  isTrue("45° 大摆角周期偏大", e2.state.period > T0 * 1.02 && e2.state.period < T0 * 1.06,
    `实测=${e2.state.period.toFixed(3)} vs 理论修正 ${(T0 * 1.0385).toFixed(3)}`);
}
// ---------- 9. orbit-01 卫星轨道（开普勒周期 / 坠毁 / 逃逸） ----------
console.log("⑨ orbit-01 万有引力");
{
  const mu = 9.8 * 6.371e6 ** 2;
  const r0 = 6.371e6 + 400 * 1000;
  const T = 2 * Math.PI * Math.sqrt(r0 ** 3 / mu);
  approx("理论 LEO 周期", T, 5549, 5);
  const e = new Engine(S["orbit-01"]); // h=400km, k=1 圆轨道
  const st = run(e, T); // 恰好一圈：位置应回到出发点（多跑 60s 会多转 ω·60≈0.068rad）
  const back = Math.hypot(st.x - r0, st.y);
  isTrue("圆轨道一周后回到出发点", back < 0.01 * r0, `偏差=${((back / r0) * 100).toFixed(3)}%`);
  approx("一圈后高度保持", Math.hypot(st.x, st.y) - 6.371e6, 400000, 8000);
  // k=0.9：发射偏慢 → 近地点钻进地球 → 坠毁（setParam 后 reset 重建初态）
  const e2 = new Engine(S["orbit-01"]);
  e2.setParam("k", 0.9);
  e2.reset();
  let s2 = e2.state, guard = 0;
  e2.running = true;
  while (s2.phase === "orbit" && guard++ < 120 * 7000) e2.stepOnce();
  isTrue("k=0.9 坠毁", s2.phase === "crashed");
  // k=1.45 ≥ √2：逃逸（setParam 后 reset 重建初态）
  const e3 = new Engine(S["orbit-01"]);
  e3.setParam("k", 1.45);
  e3.reset();
  let s3 = e3.state; guard = 0;
  e3.running = true;
  while (s3.phase === "orbit" && guard++ < 120 * 150000) e3.stepOnce();
  isTrue("k=1.45 ≥√2 逃逸", s3.phase === "escaped");
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
