import type { Scenario } from "./core/types";

/** 重力星球预设：一键切换 g，全实验生效（木星 24.79 已在滑杆量程内） */
export const G_PRESETS: { label: string; value: number; note: string }[] = [
  { label: "🌍 地球", value: 9.8, note: "g=9.8" },
  { label: "🌕 月球", value: 1.62, note: "g=1.62，落得慢" },
  { label: "🔴 火星", value: 3.71, note: "g=3.71，约为地球 38%" },
  { label: "🟠 木星", value: 24.79, note: "g=24.79，约为地球 2.5 倍" },
];

/** 第一批实验（MVP 前 2 个）：数据驱动，加实验 = 加一个 JSON/对象 */
export const SCENARIOS: Scenario[] = [
  {
    id: "free-fall-01",
    title: "自由落体与空气阻力对比",
    grade: "高一",
    textbook: "人教版必修一 第二章 匀变速直线运动",
    kind: "freeFall",
    world: { g: 9.8, pixelsPerMeter: 11 },
    params: [
      { key: "h0", label: "下落高度 h₀", min: 5, max: 40, step: 1, default: 24, unit: "m" },
      { key: "m", label: "质量 m", min: 0.1, max: 5, step: 0.1, default: 1, unit: "kg" },
      { key: "b", label: "阻力系数 b", min: 0, max: 2, step: 0.1, default: 0.6, unit: "kg/s" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "把阻力系数 b 调到 0，两球落地时间差会怎样？先写下预测再运行。",
        answer: "b=0 时两球完全相同，同时落地（Δt=0）；b 越大，阻力球落地越晚，且接近匀速。",
      },
      {
        prompt: "阻力球最后会匀速吗？为什么？",
        answer: "会。当 bv = mg 时合力为零，加速度为零，收尾速度 v = mg/b。",
      },
    ],
  },
  {
    id: "inclined-plane-01",
    title: "斜面上物块的受力分析",
    grade: "高一",
    textbook: "人教版必修一 第三章 相互作用——力",
    kind: "inclinedPlane",
    world: { g: 9.8, pixelsPerMeter: 100 },
    params: [
      { key: "theta", label: "斜面倾角 θ", min: 0, max: 60, step: 1, default: 30, unit: "°" },
      { key: "mu", label: "动摩擦因数 μ", min: 0, max: 0.8, step: 0.05, default: 0.2 },
      { key: "mus", label: "静摩擦因数 μs", min: 0, max: 0.9, step: 0.05, default: 0.2 },
      { key: "m", label: "质量 m", min: 0.5, max: 5, step: 0.5, default: 2, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "θ=30°、μ=0.4 时物块会下滑吗？（tan30°≈0.577）先预测。",
        answer: "会下滑。判据是比较 μs 与 tanθ：0.4 < 0.577，最大静摩擦小于重力沿斜面的分量。",
      },
      {
        prompt: "把 μ 调到 0.6，读数里的加速度变成多少？",
        answer: "物块静止，a=0，静摩擦力恰好等于 mg·sinθ，方向沿斜面向上。",
      },
      {
        prompt: "μs>μ 时会有什么真实现象？试试 μs=0.35、μ=0.2。",
        answer: "最大静摩擦大于滑动摩擦：物块先被'粘住'（tanθ 介于 μ 与 μs 之间也静止），一旦滑起来摩擦降为 μ，加速度比'只有一个 μ'的简化模型更贴近真实——这就是推箱子最费劲、动起来反而省劲的原因。",
      },
    ],
  },
  {
    id: "projectile-01",
    title: "平抛运动",
    grade: "高一",
    textbook: "人教版必修二 第五章 抛体运动",
    kind: "projectile",
    world: { g: 9.8, pixelsPerMeter: 15 },
    params: [
      { key: "v0", label: "初速度 v₀", min: 2, max: 15, step: 1, default: 8, unit: "m/s" },
      { key: "m", label: "小球质量 m", min: 0.1, max: 5, step: 0.1, default: 1, unit: "kg" },
      { key: "h0", label: "抛出高度 h", min: 5, max: 25, step: 1, default: 15, unit: "m" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
      {
        key: "e",
        label: "恢复系数 e（落地反弹）",
        min: 0,
        max: 0.9,
        step: 0.05,
        default: 0.4,
      },
      { key: "k", label: "空气阻力系数 k", min: 0, max: 2, step: 0.1, default: 0, unit: "kg/m" },
      { key: "mug", label: "地面动摩擦因数 μ地", min: 0, max: 0.8, step: 0.05, default: 0.35 },
    ],
    questions: [
      {
        prompt: "把 v₀ 从 8 调到 16 m/s，落地时间会变吗？先预测再运行。",
        answer: "不变。竖直方向是自由落体，t=√(2h/g) 只由高度决定；v₀ 只改变水平射程。",
      },
      {
        prompt: "图中 vx、vy 两条曲线分别是什么形状？为什么？",
        answer: "vx 是水平直线（匀速），vy 是过原点的倾斜直线（匀加速 g）——运动独立性的直接证据。",
      },
      {
        prompt: "空气阻力 k 调到 0.5 后，vx 还是直线吗？小球落地后呢？",
        answer: "不是了。阻力 F=kv² 与速度反向，vx 会被持续削减（曲线向下弯），下落越快阻力越大、vy 也偏离匀加速；落地反弹结束后小球还带着水平速度，会在地面摩擦（μ地）下继续减速滑行一段才停下——真实世界没有'落地即停'。",
      },
    ],
  },

  {
    id: "spring-01",
    title: "弹簧振子与振动图像",
    grade: "高二",
    textbook: "人教版选择性必修一 第二章 机械振动",
    kind: "spring",
    world: { g: 9.8, pixelsPerMeter: 300 },
    params: [
      { key: "k", label: "劲度系数 k", min: 10, max: 400, step: 10, default: 100, unit: "N/m" },
      { key: "m", label: "振子质量 m", min: 0.2, max: 3, step: 0.1, default: 1, unit: "kg" },
      { key: "x0", label: "初始位移 x₀", min: 0.05, max: 0.5, step: 0.05, default: 0.3, unit: "m" },
      { key: "c", label: "阻尼系数 c", min: 0, max: 2, step: 0.1, default: 0, unit: "kg/s" },
    ],
    questions: [
      {
        prompt: "把 k 从 100 加到 400 N/m，周期会变成原来的几分之几？先算再跑。",
        answer: "T=2π√(m/k)，k 变 4 倍周期变 1/2：从约 0.63s 变为 0.31s。",
      },
      {
        prompt: "c=0 时读数里的总能量 E 应该怎样变化？",
        answer: "保持不变。E=½kx²+½mv² 在动能与势能之间来回转换，总量守恒；c>0 时 E 才会衰减。",
      },
      {
        prompt: "阻尼系数 c 拉满到 2，振子还振荡吗？看阻尼比 ζ。",
        answer:
          "默认 k=100、m=1 时 ζ=c/20：c=2 → ζ=0.1 仍是欠阻尼，只是振幅快速衰减；c=20 才是临界阻尼（最快回零、不振荡）；再大就过阻尼、缓慢爬回。阻尼比比阻尼系数本身更能说明'振不振'。",
      },
    ],
  },

  {
    id: "collision-01",
    title: "一维碰撞与动量守恒",
    grade: "高一",
    textbook: "人教版必修二 第十六章 动量守恒定律",
    kind: "collision",
    world: { g: 9.8, pixelsPerMeter: 160 },
    params: [
      { key: "m1", label: "小球质量 m₁", min: 0.2, max: 4, step: 0.2, default: 1, unit: "kg" },
      { key: "m2", label: "小球质量 m₂", min: 0.2, max: 4, step: 0.2, default: 2, unit: "kg" },
      { key: "v1", label: "初速度 v₁", min: -2, max: 5, step: 0.5, default: 3, unit: "m/s" },
      { key: "v2", label: "初速度 v₂", min: -2, max: 5, step: 0.5, default: -1, unit: "m/s" },
      { key: "x01", label: "m₁ 初始位置", min: 0.2, max: 3.2, step: 0.1, default: 0.6, unit: "m" },
      { key: "x02", label: "m₂ 初始位置", min: 0.6, max: 4.3, step: 0.1, default: 2.8, unit: "m" },
      { key: "e", label: "恢复系数 e", min: 0, max: 1, step: 0.1, default: 1 },
    ],
    questions: [
      {
        prompt: "e=1 与 e=0 两种碰撞，碰后动能有什么区别？",
        answer: "e=1 完全弹性，动能不损失；e=0 完全非弹性，两球共速、动能损失最大——但两种情况总动量都守恒。",
      },
      {
        prompt: "把 m₂ 调到最大、m₁ 调到最小，碰后 v₁ 会怎样？",
        answer: "质量悬殊时轻球几乎原速反弹（m₂≫m₁ 时 v₁'≈-v₁），读数里的总动量仍保持碰前数值不变。",
      },
    ],
  },
  {
    id: "conveyor-01",
    title: "传送带模型（摩擦力方向判定）",
    grade: "高一",
    textbook: "人教版必修一 第八章 牛顿运动定律（专题）",
    kind: "conveyor",
    world: { g: 9.8, pixelsPerMeter: 90 },
    params: [
      { key: "vb", label: "传送带速度 v带", min: -4, max: 4, step: 0.5, default: 2, unit: "m/s" },
      { key: "v0", label: "物块初速度 v₀", min: -4, max: 4, step: 0.5, default: 0, unit: "m/s" },
      { key: "mu", label: "动摩擦因数 μ", min: 0.05, max: 0.8, step: 0.05, default: 0.4 },
      { key: "m", label: "物块质量 m", min: 0.5, max: 4, step: 0.5, default: 1, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "物块速度追平传送带后，摩擦力会变成什么？先预测再运行。",
        answer: "水平传送带上共速后无相对运动、也无相对运动趋势，摩擦力突变为 0，物块随带匀速——读数里 f 会瞬间归零。",
      },
      {
        prompt: "共速前摩擦力方向怎么判定？把 v₀ 调成 3、v带 调成 1 试试。",
        answer: "看相对运动方向：摩擦力总是阻碍相对滑动。v₀>v带 时物块相对带向前滑，摩擦力向后（与运动方向相反）——方向会随 v₀ 与 v带 的大小关系反转。",
      },
    ],
  },

  {
    id: "plank-01",
    title: "板块模型（多过程相对滑动）",
    grade: "高三",
    textbook: "专题：牛顿定律综合（板块模型）",
    kind: "plank",
    world: { g: 9.8, pixelsPerMeter: 120 },
    params: [
      { key: "m", label: "物块质量 m", min: 0.5, max: 3, step: 0.5, default: 1, unit: "kg" },
      { key: "M", label: "木板质量 M", min: 1, max: 8, step: 0.5, default: 3, unit: "kg" },
      { key: "v0", label: "物块初速度 v₀", min: 0, max: 6, step: 0.5, default: 4, unit: "m/s" },
      { key: "mu1", label: "μ₁（块-板）", min: 0.05, max: 0.8, step: 0.05, default: 0.4 },
      { key: "mu2", label: "μ₂（板-地）", min: 0, max: 0.6, step: 0.05, default: 0.2 },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "μ₂=0.2、m=1、M=3 时木板会动吗？（地面最大静摩擦≈μ₂(m+M)g）先算再跑。",
        answer:
          "不会。块给板的摩擦力 μ₁mg=3.92N，地面最大静摩擦 μ₂(m+M)g=7.84N 更大，木板被'钉住'；把 μ₂ 调到 0.05 才会动。",
      },
      {
        prompt: "共速之后两者还能保持相对静止吗？条件是什么？",
        answer:
          "能保持的条件是 μ₂≤μ₁：共速后一起减速 a=μ₂g，块需要的静摩擦 m·a=μ₂mg ≤ μ₁mg。μ₂>μ₁ 时会再次相对滑动（读数里相位会跳回'相对滑动'）。",
      },
    ],
  },

  {
    id: "vcircle-01",
    title: "竖直圆周运动（绳模型 vs 杆模型）",
    grade: "高一/高二",
    textbook: "人教版必修二 第六章 圆周运动（临界问题）",
    kind: "verticalCircle",
    world: { g: 9.8, pixelsPerMeter: 120 },
    params: [
      { key: "v0", label: "最低点初速度 v₀", min: 2, max: 12, step: 0.5, default: 8, unit: "m/s" },
      { key: "R", label: "圆半径 R", min: 0.3, max: 1.5, step: 0.1, default: 0.8, unit: "m" },
      { key: "m", label: "小球质量 m", min: 0.5, max: 3, step: 0.5, default: 1, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
      {
        key: "model",
        label: "约束模型",
        min: 0,
        max: 1,
        step: 1,
        default: 0,
        options: [
          { label: "绳模型（只能拉，v顶≥√(gR)）", value: 0 },
          { label: "杆模型（可拉可支，v顶>0）", value: 1 },
        ],
      },
    ],
    questions: [
      {
        prompt: "R=0.8m 时，绳模型的 v₀ 至少要多大才能过最高点？先算再运行。",
        answer: "临界 v₀=√(5gR)=√39.2≈6.26 m/s（杆模型只需 √(4gR)≈5.66）。低于临界值绳会在中途松弛、小球脱离圆轨道做斜抛。",
      },
      {
        prompt: "小球在最高点时，绳的拉力一定向下吗？杆的作用力呢？",
        answer: "绳只能提供拉力：v顶>√(gR) 时 T>0 向下；杆既能'拉'也能'支'：v顶<√(gR) 时读数里 T 变负值，表示杆在向上支撑小球。",
      },
    ],
  },
  {
    id: "altfield-01",
    title: "交变电场偏转（多解压轴）",
    grade: "高三",
    textbook: "压轴专题：带电粒子在交变电场中的运动（多解问题）",
    kind: "alternatingField",
    world: { g: 9.8, pixelsPerMeter: 250 },
    params: [
      { key: "v0", label: "射入速度 v₀", min: 2, max: 20, step: 1, default: 8, unit: "m/s" },
      { key: "E0", label: "场强幅值 E₀", min: 10, max: 120, step: 5, default: 40, unit: "V/m" },
      { key: "T", label: "交变周期 T", min: 0.05, max: 1.5, step: 0.05, default: 0.15, unit: "s" },
      { key: "phi0", label: "初相位 φ₀", min: 0, max: 360, step: 90, default: 0, unit: "°" },
      { key: "q", label: "电荷量 q", min: 0.5, max: 4, step: 0.5, default: 1, unit: "μC" },
      { key: "m", label: "质量 m", min: 0.5, max: 4, step: 0.5, default: 1, unit: "mg" },
      { key: "L", label: "极板长 L", min: 0.5, max: 2, step: 0.25, default: 1.5, unit: "m" },
      { key: "d", label: "板间距 d", min: 0.8, max: 1.6, step: 0.4, default: 1.6, unit: "m" },
    ],
    questions: [
      {
        prompt: "只把周期 T 从 0.15s 调到 0.6s，粒子还能飞出吗？侧移方向会怎么变？",
        answer:
          "穿越时间 t=L/v₀ 固定，改变 T 就改变了穿越期间经历的相位 Δφ=2π·t/T：Δφ 不同，侧移的大小甚至方向都不同——同一装置、不同周期、不同落点，这就是交变电场'多解'的来源。",
      },
      {
        prompt: "什么情况下粒子恰好沿中线飞出（侧移为零）？",
        answer:
          "穿越期间电场对时间的冲量为零：Δφ 恰为 2π 的整数倍（或正负半周对称），出口 v_y=0，粒子沿中线打在荧光屏中心。读数里的 v_y 可直接验证。",
      },
    ],
  },

  {
    id: "selector-01",
    title: "复合场综合（速度选择器 三种场组合）",
    grade: "高三",
    textbook: "压轴专题：重力场·电场·磁场的复合（场组合切换）",
    kind: "velocitySelector",
    world: { g: 9.8, pixelsPerMeter: 100 },
    params: [
      {
        key: "mode",
        label: "场组合",
        min: 0,
        max: 2,
        step: 1,
        default: 0,
        options: [
          { label: "① 电场+磁场（速度选择器）", value: 0 },
          { label: "② 重力+电场（等效重力）", value: 1 },
          { label: "③ 重力+电场+磁场（三场）", value: 2 },
        ],
      },
      { key: "v0", label: "入射速度 v₀", min: 0, max: 8, step: 0.5, default: 2, unit: "m/s" },
      { key: "E", label: "电场强度 E（向上）", min: 0, max: 4, step: 0.1, default: 1, unit: "V/m" },
      { key: "B", label: "磁感应强度 B（向外⊙）", min: 0.1, max: 1, step: 0.05, default: 0.5, unit: "T" },
      { key: "q", label: "电荷量 q（+）", min: 0.5, max: 4, step: 0.5, default: 2, unit: "μC" },
      { key: "m", label: "质量 m", min: 0.5, max: 4, step: 0.5, default: 1, unit: "mg" },
    ],
    questions: [
      {
        prompt: "模式①：v₀=E/B 时粒子做什么运动？v₀ 略大一点呢？",
        answer:
          "v₀=E/B=qE/(qB) 时电场力与洛伦兹力平衡，匀速直线穿过；略大则 qvB>qE 向下侧偏转、轨迹弯曲打在极板上——只有特定速度能通过，这就是速度选择器。",
      },
      {
        prompt: "模式②：qE>mg 与 qE<mg 时，粒子各做什么运动？",
        answer:
          "两种情况都可等效为'重力场'：a=(qE−mg)/m 方向向上或向下，类平抛（抛物线）；qE=mg 时合力为零，沿 v₀ 匀速直线。压轴题常用这招把重力和电场'合并'。",
      },
    ],
  },

  {
    id: "equiv-01",
    title: "等效重力场圆周（复合场临界压轴）",
    grade: "高三",
    textbook: "压轴专题：重力+电场等效场中的竖直圆周与绳松弛临界",
    kind: "equivGravity",
    world: { g: 9.8, pixelsPerMeter: 180 },
    params: [
      { key: "r", label: "电场力 qE（倍数 mg）", min: 0, max: 4, step: 0.1, default: 0.6 },
      { key: "v0", label: "最低点初速度 v₀", min: 0.5, max: 10, step: 0.5, default: 5, unit: "m/s" },
      { key: "R", label: "绳长 R", min: 0.2, max: 0.9, step: 0.05, default: 0.5, unit: "m" },
      { key: "m", label: "小球质量 m", min: 0.1, max: 2, step: 0.1, default: 0.5, unit: "kg" },
      {
        key: "model",
        label: "约束模型",
        min: 0,
        max: 1,
        step: 1,
        default: 0,
        options: [
          { label: "绳模型（只能拉）", value: 0 },
          { label: "杆模型（可拉可支）", value: 1 },
        ],
      },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "qE=mg（r=1）时临界速度是多少？小球做什么运动？",
        answer:
          "等效重力恰好为零：任意速度都能过最高点（临界为 0），小球做匀速圆周，绳拉力恒为 mv²/R——读数里 T 不再随位置变化。",
      },
      {
        prompt: "r=2 时最难通过的位置在哪？v₀ 至少多大？",
        answer:
          "等效重力向上、'等效最高点'变到物理最低点（出发处）：T=min 于 θ=0，需 v₀≥√(gR(r−1))=√(9.8×0.5×1)≈2.2 m/s。r<1 时最难点仍在物理最高点，需 v₀≥√(5gR(1−r))。",
      },
    ],
  },

  {
    id: "massenergy-01",
    title: "质能方程（核反应能量分配与相对论动能）",
    grade: "高三/高二",
    textbook: "压轴专题：ΔE=Δmc²、衰变中的动量能量分配、E=γmc²",
    kind: "massEnergy",
    world: { g: 9.8, pixelsPerMeter: 100 },
    params: [
      {
        key: "mode",
        label: "计算模式",
        min: 0,
        max: 1,
        step: 1,
        default: 0,
        options: [
          { label: "① 核衰变：ΔE 与动量能量分配", value: 0 },
          { label: "② 相对论动能：E=γmc²", value: 1 },
        ],
      },
      { key: "dmu", label: "质量亏损 Δm", min: 0.001, max: 0.05, step: 0.001, default: 0.0054, unit: "u" },
      { key: "A", label: "母核质量数 A", min: 10, max: 240, step: 1, default: 238 },
      { key: "A1", label: "子核质量数 A₁", min: 1, max: 237, step: 1, default: 234 },
      { key: "beta", label: "速度 β=v/c", min: 0, max: 0.99, step: 0.01, default: 0.9 },
      { key: "E0", label: "静能 E₀=mc²", min: 0.5, max: 2000, step: 0.5, default: 938.5, unit: "MeV" },
    ],
    questions: [
      {
        prompt: "静止的母核衰变，两碎片动能之比是多少？谁分得多？",
        answer:
          "动量守恒且初动量为零 → 两碎片动量等大反向；E_k=p²/2m，动能与质量成反比：E₁/E₂=A₂/A₁（如 4/234），轻的 α 粒子分走 98.3% 的能量。",
      },
      {
        prompt: "β=0.9 时，经典动能 ½mv² 比真实动能小多少？",
        answer:
          "γ=1/√(1−0.81)=2.29，E_k=(γ−1)E₀≈1214MeV；经典值只有 ½β²E₀≈380MeV，低估约 69%——高速问题必须用 E=γmc²，这就是质能方程的工程意义。",
      },
    ],
  },
  {
    id: "ramp-01",
    title: "斜面滑块→平抛衔接（会不会掉、掉在哪）",
    grade: "高三",
    textbook: "压轴专题：斜面动力学与平抛的多过程衔接",
    kind: "rampLaunch",
    world: { g: 9.8, pixelsPerMeter: 60 },
    params: [
      {
        key: "mode",
        label: "运动模式",
        min: 0,
        max: 1,
        step: 1,
        default: 0,
        options: [
          { label: "物块滑动（有摩擦损耗）", value: 0 },
          { label: "实心球纯滚动（静摩擦不做功）", value: 1 },
        ],
      },
      { key: "theta", label: "斜面倾角 θ", min: 10, max: 60, step: 1, default: 30, unit: "°" },
      { key: "mu", label: "动摩擦因数 μ", min: 0, max: 0.6, step: 0.05, default: 0.1 },
      { key: "h", label: "滑落高度 h（斜面段）", min: 0.5, max: 3, step: 0.1, default: 1.5, unit: "m" },
      { key: "H", label: "底端离地高度 H", min: 0.5, max: 3, step: 0.1, default: 1.5, unit: "m" },
      { key: "m", label: "物块质量 m", min: 0.5, max: 5, step: 0.5, default: 1, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
      {
        key: "e",
        label: "恢复系数 e（落地反弹）",
        min: 0,
        max: 0.9,
        step: 0.05,
        default: 0.3,
      },
      { key: "k", label: "空气阻力系数 k（飞行段）", min: 0, max: 2, step: 0.1, default: 0, unit: "kg/m" },
    ],
    questions: [
      {
        prompt: "μ 调到 0.6（θ=30°），物块还会滑下吗？它会'掉'下去吗？",
        answer:
          "tan30°≈0.577 < 0.6，最大静摩擦大于重力下滑分量 → 物块静止在斜面上，根本不会滑，也谈不上掉落；读数里'会不会滑'一行会直接给出判定。",
      },
      {
        prompt: "掉落的水平射程由什么决定？把 h 和 H 分别调大看看。",
        answer:
          "底端速度 v=√[2gh(1−μcotθ)] 只由斜面段 h 决定；飞行时间 t=√(2H/g) 只由离地高度 H 决定；射程 R=v·t——两段独立，是多过程题的经典拆分。",
      },
      {
        prompt: "切到'实心球纯滚动'，同样高度 v底 变大还是变小？",
        answer:
          "变小：部分重力势能转成了转动动能，平动只分到 5/7——v底=√(10gh/7)≈4.59m/s（滑动无摩擦时是 √(2gh)≈5.42m/s）。滚动到底后同样平抛、反弹、再在地面滑行到停。",
      },
    ],
  },
  {
    id: "bulletplank-01",
    title: "子弹打木块-板块（会不会从板上掉下）",
    grade: "高三",
    textbook: "压轴专题：动量守恒+摩擦多过程，判定物块是否滑出木板",
    kind: "bulletPlank",
    world: { g: 9.8, pixelsPerMeter: 120 },
    params: [
      { key: "mb", label: "子弹质量 m弹", min: 0.05, max: 0.5, step: 0.05, default: 0.1, unit: "kg" },
      { key: "vb", label: "子弹速度 v弹", min: 10, max: 400, step: 10, default: 200, unit: "m/s" },
      { key: "m", label: "木块质量 m", min: 0.5, max: 5, step: 0.5, default: 1, unit: "kg" },
      { key: "M", label: "木板质量 M", min: 1, max: 8, step: 0.5, default: 3, unit: "kg" },
      { key: "mu1", label: "μ₁（块-板）", min: 0.05, max: 0.8, step: 0.05, default: 0.3 },
      { key: "mu2", label: "μ₂（板-地）", min: 0, max: 0.6, step: 0.05, default: 0.1 },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "子弹射入木块的瞬间，动量守恒吗？共同速度是多少？",
        answer:
          "打击瞬间内力远大于外力（摩擦冲量可忽略），动量守恒：m弹v弹=(m弹+m)v共 → v共=m弹v弹/(m弹+m)。默认参数下 v共=0.1×200/1.1≈18.2 m/s。",
      },
      {
        prompt: "木块会不会从木板上掉下来？判据是什么？",
        answer:
          "看相对滑动的总路程是否超过板长 L：超过 → 物块滑出木板掉到地面（读数会给出掉落时的位置与时间）；没超过 → 最终一起停止。板越长、μ₁ 越大越不容易掉。",
      },
    ],
  },
  {
    id: "pendulum-01",
    title: "单摆与重力加速度测量",
    grade: "高二",
    textbook: "人教版选择性必修一 第二章 机械振动 / 必修二 实验：用单摆测重力加速度",
    kind: "pendulum",
    world: { g: 9.8, pixelsPerMeter: 110 },
    params: [
      { key: "L", label: "摆长 L（悬点到球心）", min: 0.5, max: 2.5, step: 0.05, default: 1.0, unit: "m" },
      { key: "theta0", label: "初始摆角 θ₀", min: 2, max: 45, step: 1, default: 12, unit: "°" },
      { key: "m", label: "摆球质量 m", min: 0.2, max: 3, step: 0.1, default: 1, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "把摆球质量 m 从 1kg 换成 3kg，周期会怎么变？先预测再看读数。",
        answer:
          "不变！T=2π√(L/g) 里根本没有 m——重力变大与惯性变大恰好抵消。这也是伽利略'轻重同落'在振动里的翻版。",
      },
      {
        prompt: "摆长 L 加倍，周期变成原来的几倍？",
        answer: "√2 倍（约 1.41 倍）：T∝√L。所以周期从 2.01s 变为约 2.84s，不是 2 倍。",
      },
      {
        prompt: "把 θ₀ 拉到 45°，实测周期还等于 2π√(L/g) 吗？",
        answer:
          "偏大！小角近似 sinθ≈θ 只在 θ₀≤15° 时准。45° 时二阶修正 T≈T₀(1+θ₀²/16)≈1.077T₀，摆得越大周期越长——这就是为什么测 g 实验要求小摆角。",
      },
    ],
  },
  {
    id: "orbit-01",
    title: "万有引力与卫星轨道",
    grade: "高一下",
    textbook: "人教版必修二 第七章 万有引力与宇宙航行",
    kind: "orbit",
    world: { g: 9.8, pixelsPerMeter: 5.1e-6 },
    params: [
      { key: "h", label: "轨道高度 h", min: 200, max: 36000, step: 100, default: 400, unit: "km" },
      {
        key: "k",
        label: "发射速度倍数 k（v=k·v圆）",
        min: 0.4,
        max: 1.5,
        step: 0.05,
        default: 1,
      },
      { key: "m", label: "卫星质量 m", min: 100, max: 5000, step: 100, default: 1000, unit: "kg" },
      { key: "g", label: "地表重力 g（换星球）", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "k=0.9（发射偏慢）会进入一个更小的圆轨道吗？",
        answer:
          "不会！速度不足 → 卫星往地球方向掉，发射点变成远地点，近地点 rp=2a−r0 可能钻进地球直接坠毁。读数会显示'已坠毁'。想让轨道变低要反向减速点火，而且必须变轨两次。",
      },
      {
        prompt: "k 调到多少卫星就再也不回来了？和什么速度对应？",
        answer:
          "k≥√2≈1.414 时机械能 ε≥0，轨道变成双曲线、永不返回——对应第二宇宙速度 v₂=√2·v₁=11.2km/s。k=1.45 跑一下看'已逃逸'。",
      },
      {
        prompt: "同一颗卫星在 400km 和 36000km（同步轨道）高度，哪里飞得快？",
        answer:
          "低轨道快！v=√(GM/r)：400km 处约 7.67km/s，同步轨道只有 3.07km/s。但周期 T=2π√(a³/μ) 随高度增大——低轨跑得快又圈圈短（90min vs 24h），这就是'轨道越低越难拦'的原因。",
      },
    ],
  },
  {
    id: "paper-tape-01",
    title: "纸带分析：逐差法求加速度",
    grade: "高一",
    textbook: "人教版必修一 第二章 实验：用打点计时器研究匀变速直线运动",
    kind: "paperTape",
    world: { g: 9.8, pixelsPerMeter: 520 },
    params: [
      { key: "a", label: "加速度 a", min: 0.2, max: 6, step: 0.1, default: 2, unit: "m/s²" },
      { key: "v0", label: "初速度 v₀", min: 0, max: 1, step: 0.05, default: 0, unit: "m/s" },
      {
        key: "f", label: "打点频率 f", min: 10, max: 50, step: 1, default: 50, unit: "Hz",
        options: [{ label: "10 Hz", value: 10 }, { label: "25 Hz", value: 25 }, { label: "50 Hz（常用）", value: 50 }],
      },
      { key: "m", label: "小车质量 m", min: 0.2, max: 1, step: 0.1, default: 0.5, unit: "kg" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "逐差法公式 a=[(Δx₄+Δx₅+Δx₆)−(Δx₁+Δx₂+Δx₃)]/(9T²)，为什么分母是 9T² 而不是 3T²？",
        answer:
          "因为 (Δx₄+Δx₅+Δx₆)−(Δx₁+Δx₂+Δx₃) = 3a·(3T)²/3 = 9aT²——后三段比前三段整体多 3 个 T 的时间跨度。直接用相邻差 (Δx₂−Δx₁)/T 只用两个数据、误差大；逐差法把 6 段全用上，等效于 T′=3T 的大跨度测量。",
      },
      {
        prompt: "为什么不直接用 Δx=aT² 逐段求 a 再平均？",
        answer:
          "平均后中间项抵消：ā=[(Δx₆−Δx₁)+…+(Δx₂−Δx₁)]/6T² 只剩 Δx₆−Δx₁ = 5aT²，中间 4 段数据全浪费了。逐差法避免抵消，让每段都参与计算。",
      },
    ],
  },
  {
    id: "newton2-01",
    title: "探究 a 与 F、m 的关系",
    grade: "高一",
    textbook: "人教版必修一 第四章 实验：探究加速度与力、质量的关系",
    kind: "newton2",
    world: { g: 9.8, pixelsPerMeter: 42 },
    params: [
      { key: "m", label: "小车质量 m", min: 0.2, max: 2, step: 0.1, default: 0.5, unit: "kg" },
      { key: "m0", label: "沙桶质量 m₀", min: 0.01, max: 0.3, step: 0.01, default: 0.05, unit: "kg" },
      { key: "mu", label: "未平衡摩擦 μ", min: 0, max: 0.08, step: 0.005, default: 0, unit: "" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "为什么要求沙桶质量 m₀ ≪ 小车质量 m？把 m₀ 调到 0.3 试试。",
        answer:
          "真实拉力 T = m₀(m+... )·g/(m+m₀) < m₀g——沙桶也在加速下落，绳张力比 m₀g 小。m₀≪m 时误差可忽略（<5%）。m₀/m 越大，a−F 图线越向下弯（如 0.3/0.5 时偏差明显），这就是图线末端弯曲的原因。",
      },
      {
        prompt: "μ>0（没平衡摩擦力）时图线会怎样？",
        answer:
          "图线不过原点，在 F 轴（横轴）上有截距：F = μmg 时 a 才开始大于 0——这段拉力全用来克服摩擦。所以实验第一步就是垫高轨道一端平衡摩擦力，直到轻推小车匀速下滑。",
      },
    ],
  },
  {
    id: "mech-energy-01",
    title: "验证机械能守恒定律",
    grade: "高一",
    textbook: "人教版必修二 第八章 实验：验证机械能守恒定律",
    kind: "mechEnergy",
    world: { g: 9.8, pixelsPerMeter: 400 },
    params: [
      { key: "m", label: "重物质量 m", min: 0.1, max: 1, step: 0.1, default: 0.3, unit: "kg" },
      { key: "f0", label: "恒定阻力 f₀", min: 0, max: 0.5, step: 0.01, default: 0.05, unit: "N" },
      {
        key: "f", label: "打点频率 f", min: 10, max: 50, step: 1, default: 50, unit: "Hz",
        options: [{ label: "25 Hz", value: 25 }, { label: "50 Hz（常用）", value: 50 }],
      },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "实验要选「质量较大、体积较小」的重物，为什么？",
        answer:
          "目的是让重力 ≫ 阻力：纸带限位孔摩擦 f₀ 基本不变，m 越大 a=g−f₀/m 越接近 g，ΔEp−ΔEk 的相对误差越小。体积小则空气阻力小。试着把 f₀ 调到 0.5、m 调到 0.1，看误差飙到多少。",
      },
      {
        prompt: "为什么 ΔEk 总是略小于 ΔEp？能反过来吗？",
        answer:
          "不能反过来。阻力始终做负功，一部分重力势能变成了内能，所以动能增量永远小于势能减少量。若某组数据 ΔEk>ΔEp，一定是先算 v 后量 h（用中间时刻速度代表落点速度）等操作错误。",
      },
    ],
  },
  {
    id: "momentum-exp-01",
    title: "验证动量守恒定律",
    grade: "高二",
    textbook: "人教版选择性必修一 第一章 实验：验证动量守恒定律",
    kind: "momentumExp",
    world: { g: 9.8, pixelsPerMeter: 190 },
    params: [
      { key: "m1", label: "滑块₁质量 m₁", min: 0.2, max: 2, step: 0.1, default: 0.4, unit: "kg" },
      { key: "m2", label: "滑块₂质量 m₂", min: 0.2, max: 2, step: 0.1, default: 0.6, unit: "kg" },
      { key: "v1", label: "滑块₁初速 v₁", min: -2, max: 3, step: 0.1, default: 1.5, unit: "m/s" },
      { key: "v2", label: "滑块₂初速 v₂", min: -3, max: 3, step: 0.1, default: 0, unit: "m/s" },
      {
        key: "e", label: "恢复系数 e", min: 0, max: 1, step: 0.05, default: 0.5, unit: "",
        options: [{ label: "0 完全非弹性", value: 0 }, { label: "0.5 一般", value: 0.5 }, { label: "1 弹性", value: 1 }],
      },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "e=0（完全非弹性）时动量守恒吗？动能呢？",
        answer:
          "动量仍然守恒（Δp≈0）——内力再大也是作用力与反作用力，系统动量不变。但动能损失最大：共速时 Ek 损失 = ½·m₁m₂/(m₁+m₂)·(v₁−v₂)²，损失比例 = m₂/(m₁+m₂)（m₂ 静止时）。切 m₁=0.4、m₂=0.6 看：损失 60%。",
      },
      {
        prompt: "教材用平抛法测速度（高度相同→时间相同→v∝x），本实验为什么用气垫导轨？",
        answer:
          "平抛法借助「等高飞出、飞行时间相同」把速度测量变成长度测量，避开计时误差；气垫导轨则直接消除摩擦、用光电门计时。两者共同点：都想办法把「难测的 v」变成「好测的 x 或 t」——这是实验设计的核心思想。",
      },
    ],
  },
  {
    id: "elevator-01",
    title: "电梯里的超重与失重",
    grade: "高一",
    textbook: "人教版必修一 第四章 牛顿运动定律的应用（超重和失重）",
    kind: "elevator",
    world: { g: 9.8, pixelsPerMeter: 6 },
    params: [
      { key: "m", label: "人+秤总质量 m", min: 0.5, max: 5, step: 0.1, default: 1.5, unit: "kg" },
      { key: "a1", label: "加速度幅值 a", min: 0.5, max: 5, step: 0.1, default: 2, unit: "m/s²" },
      { key: "t1", label: "每段时长 t₁", min: 1, max: 4, step: 0.5, default: 2, unit: "s" },
      { key: "g", label: "重力加速度 g", min: 1, max: 26, step: 0.1, default: 9.8, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "电梯匀速运动时体重秤读数是多少？加速上升呢？",
        answer:
          "匀速（a=0）时 N=mg，读数不变；加速上升 N=m(g+a)>mg —— 超重；减速上升（加速度向下）N=m(g−a)<mg —— 失重。注意超失重看的是**加速度方向**，与速度方向无关：加速下降同样是失重。",
      },
      {
        prompt: "什么情况下会「完全失重」？这时体重秤读数是多少？",
        answer:
          "a=g（加速度竖直向下且等于 g）时 N=m(g−g)=0，完全失重——自由落体、竖直上抛、卫星绕地球都是。读数为零：人和秤之间没有相互作用。",
      },
    ],
  },
  {
    id: "engine-power-01",
    title: "机车恒功率启动",
    grade: "高一",
    textbook: "人教版必修二 第八章 功和能、功率（机车启动问题）",
    kind: "enginePower",
    world: { g: 9.8, pixelsPerMeter: 8 },
    params: [
      {
        key: "mode", label: "启动方式", min: 0, max: 1, step: 1, default: 0, unit: "",
        options: [{ label: "恒功率启动", value: 0 }, { label: "恒加速度启动", value: 1 }],
      },
      { key: "P", label: "额定功率 P", min: 2, max: 10, step: 0.5, default: 6, unit: "×10⁴ W" },
      { key: "m", label: "机车质量 m", min: 500, max: 5000, step: 100, default: 2000, unit: "kg" },
      { key: "f", label: "恒定阻力 f", min: 1000, max: 6000, step: 100, default: 3000, unit: "N" },
      { key: "a0", label: "恒加速 a₀", min: 0.5, max: 3, step: 0.1, default: 1, unit: "m/s²" },
    ],
    questions: [
      {
        prompt: "恒功率启动为什么是「加速度越来越小的变加速运动」？最终速度多大？",
        answer:
          "P=Fv 恒定，v 增大 → F=P/v 减小 → a=(F−f)/m 减小；当 a=0（F=f）时速度最大 vmax=P/f。把 P=6×10⁴、f=3000 跑一下：vmax=20m/s=72km/h，v-t 图先陡后缓最后拉平。",
      },
      {
        prompt: "恒加速度启动和恒功率启动有什么不同？图线怎么接？",
        answer:
          "恒加速度阶段 F=m·a₀+f 不变，a 恒定，v-t 是直线；随 v 增大所需功率 P=Fv 增大，达到额定功率后必须切到恒功率段——v-t 图由直线平滑过渡到曲线，最后仍趋于同一个 vmax=P/f。切点在 v=P/(m·a₀+f)。",
      },
    ],
  },
  {
    id: "wave-01",
    title: "横波的传播（v=λf）",
    grade: "高二",
    textbook: "人教版选择性必修一 第三章 机械波",
    kind: "wave",
    world: { g: 9.8, pixelsPerMeter: 60 },
    params: [
      { key: "lambda", label: "波长 λ", min: 0.5, max: 4, step: 0.1, default: 2, unit: "m" },
      { key: "f", label: "频率 f", min: 0.2, max: 3, step: 0.1, default: 1, unit: "Hz" },
      { key: "A", label: "振幅 A", min: 0.1, max: 0.5, step: 0.05, default: 0.25, unit: "m" },
    ],
    questions: [
      {
        prompt: "盯着橙色探针质点看：它往右跑了吗？",
        answer:
          "没有！质点只在平衡位置附近上下振动（看探针的速度曲线，是简谐的），把振动状态传给相邻质点的是「波形」——这就是「波向前传，质点不随波迁」。",
      },
      {
        prompt: "频率加倍（f 1→2Hz）而波速不变时，波长怎么变？",
        answer:
          "λ=v/f 减半：同一种介质里波速由介质决定（绳上只看张力与线密度），f 由波源决定，λ 被动适配。所以「频率翻倍→波长减半→周期减半」，把 f 从 1 拉到 2 立刻能看到波形变密。",
      },
    ],
  },
  {
    id: "magnet-01",
    title: "有界磁场中的圆周运动",
    grade: "高二",
    textbook: "人教版选择性必修二 第一章 安培力与洛伦兹力",
    kind: "magnet",
    world: { g: 9.8, pixelsPerMeter: 90 },
    params: [
      { key: "v", label: "射入速度 v", min: 0.5, max: 5, step: 0.1, default: 3, unit: "m/s" },
      { key: "B", label: "磁感应强度 B", min: 0.5, max: 3, step: 0.1, default: 1, unit: "T" },
      { key: "qm", label: "比荷 q/m（演示标度）", min: 0.5, max: 3, step: 0.1, default: 1, unit: "C/kg" },
      { key: "theta", label: "入射角 θ（与边界夹角）", min: 15, max: 75, step: 1, default: 45, unit: "°" },
    ],
    questions: [
      {
        prompt: "半径和周期各由谁决定？把 v 拉大周期会变吗？",
        answer:
          "R=mv/(qB)：与 v 成正比、与 B 成反比；T=2πm/(qB)：**与 v、R 无关**！把 v 从 3 拉到 5：轨道变大变胖，但转一圈的时间纹丝不动——回旋加速器能越转越快却不用换射频频率，靠的就是这个性质。",
      },
      {
        prompt: "入射角 θ 越小，出射点离入射点越远还是越近？",
        answer:
          "越近！出射点距离 d=2R·sinθ：θ=90°（垂直边界射入）时走半圆，d=2R 最大；θ 越小越贴近边界「擦边」，弦越短，d→0。把 θ 从 75° 拉到 15° 看轨迹：从胖半圆压成一条贴边的小弧。",
      },
      {
        prompt: "盯住图表里的速率曲线：为什么是一条水平线？",
        answer:
          "洛伦兹力 F=qvB 永远垂直速度——只拐弯、不做功，速率恒定，动能不变。图表里 v 是水平线而 vy 在正弦摆动，说明「力只改变方向不改变快慢」。这也是复合场里「能否用动能定理」的分水岭：洛伦兹力永远不写进 W。",
      },
    ],
  },
  {
    id: "emind-01",
    title: "导体棒切割磁感线（电磁阻尼与驱动）",
    grade: "高二",
    textbook: "人教版选择性必修二 第二章 电磁感应",
    kind: "emind",
    world: { g: 9.8, pixelsPerMeter: 80 },
    params: [
      {
        key: "mode", label: "模式", min: 0, max: 1, step: 1, default: 0, unit: "",
        options: [{ label: "只给初速度（电磁阻尼）", value: 0 }, { label: "恒力拉动（趋向匀速）", value: 1 }],
      },
      { key: "v0", label: "初速度 v₀（阻尼模式）", min: 0, max: 5, step: 0.1, default: 2, unit: "m/s" },
      { key: "F", label: "外力 F（拉动模式）", min: 0, max: 4, step: 0.1, default: 1.5, unit: "N" },
      { key: "B", label: "磁感应强度 B", min: 0.5, max: 3, step: 0.1, default: 1, unit: "T" },
      { key: "L", label: "导轨间距 L", min: 0.5, max: 2, step: 0.05, default: 1, unit: "m" },
      { key: "R", label: "回路总电阻 R", min: 0.5, max: 5, step: 0.1, default: 2, unit: "Ω" },
      { key: "m", label: "导体棒质量 m", min: 0.1, max: 2, step: 0.05, default: 0.5, unit: "kg" },
    ],
    questions: [
      {
        prompt: "只给初速度，棒为什么会自己慢下来？最后能完全停住吗？",
        answer:
          "感应电流 I=BLv/R 受安培力 F安=B²L²v/R——与 v 成正比、方向相反（楞次定律「来拒去留」）。这是指数衰减：v(t)=v₀e^(−t/τ)，τ=mR/(B²L²)。理论上永远停不到 0（指数只趋近），但 5τ 后已不足 1%——实际上等于停了。",
      },
      {
        prompt: "恒力拉动时最终匀速速度多大？把 B 加强，这个速度变快还是变慢？",
        answer:
          "v∞=FR/(B²L²)：a=0 时 F=BIL。注意 **B 越大 v∞ 越小**——磁场越强「电磁刹车」越狠。F 加倍 v∞ 加倍；R 加大 v∞ 也加倍（阻尼变弱）。默认参数 v∞=1.5×2/1=3 m/s。",
      },
      {
        prompt: "通过回路的电荷量 q 跟快慢有关吗？",
        answer:
          "无关！q=∫I·dt=BL·Δx/R——只看位移，不看时间。慢慢推和猛推同样 1 m，通过的电荷一样多。这是电磁感应计算题的常考结论：q 用位移求（BLΔx/R），热量 Q 用能量守恒求（安培力做的功），两条路别混。",
      },
    ],
  },
  {
    id: "gas-01",
    title: "理想气体状态方程（等温·等压·等容）",
    grade: "高三",
    textbook: "人教版选择性必修三 第二章 气体、固体和液体",
    kind: "gas",
    world: { g: 9.8, pixelsPerMeter: 150 },
    params: [
      {
        key: "mode", label: "过程", min: 0, max: 2, step: 1, default: 0, unit: "",
        options: [{ label: "等温压缩（玻意耳）", value: 0 }, { label: "等压加热（盖-吕萨克）", value: 1 }, { label: "等容加热（查理）", value: 2 }],
      },
      { key: "n", label: "物质的量 n", min: 0.5, max: 3, step: 0.1, default: 1, unit: "mol" },
      { key: "T", label: "温度 T", min: 150, max: 600, step: 5, default: 300, unit: "K" },
      { key: "V", label: "体积 V", min: 5, max: 60, step: 0.2, default: 24.6, unit: "L" },
    ],
    questions: [
      {
        prompt: "等温下把体积从 24.6 L 压到一半，压强怎么变？",
        answer:
          "翻倍：玻意耳定律 pV=常数，V 减半则 p 加倍（101.4→202.8 kPa）。活塞越往下压，分子更密、撞壁更频繁——压强是「密集程度×撞击力度」的宏观表现。试试滑杆从 24.6 拉到 12.3，看压强读数。",
      },
      {
        prompt: "等压加热时活塞为什么自己会往上走？",
        answer:
          "活塞平衡要求气体压强恒等于（大气压+活塞重产生的压强），所以过程被「锁死」在等压线上。T 升高分子撞得更猛，体积必须膨胀来稀释撞击密度才能维持压强不变——这就是盖-吕萨克定律 V/T=常数的微观图像。T 300→600 K，V 恰好翻倍到 49.2 L。",
      },
      {
        prompt: "为什么三个实验的 PV/T 都是不变的 8.314？",
        answer:
          "PV/T=nR 是三个实验定律的共同内核（理想气体状态方程），无论走哪条路径都守恒。注意内能 U=3nRT/2 只由温度决定（单原子理想气体）：等温压缩内能不变，外界做的功全部变成放出的热量；等容加热做的功为零，吸热全部变成内能。",
      },
    ],
  },
  {
    id: "optics-01",
    title: "光的折射与全反射",
    grade: "高二",
    textbook: "人教版选择性必修一 第四章 光",
    kind: "optics",
    world: { g: 9.8, pixelsPerMeter: 150 },
    params: [
      { key: "n1", label: "上方介质折射率 n₁", min: 1, max: 2, step: 0.01, default: 1, unit: "" },
      { key: "n2", label: "下方介质折射率 n₂", min: 1.2, max: 2.42, step: 0.01, default: 1.5, unit: "" },
      { key: "theta1", label: "入射角 θ₁", min: 5, max: 85, step: 1, default: 40, unit: "°" },
    ],
    questions: [
      {
        prompt: "光从空气进入玻璃，折射角为什么变小？反过来呢？",
        answer:
          "n₁sinθ₁=n₂sinθ₂：光密介质 n 大，sinθ₂ 变小→折射角偏向法线。把 n₁/n₂ 对调（1.5→1.0）：光从光密进光疏，折射角反而变大，远离法线——并且出现了临界角 θc=arcsin(1/1.5)=41.8°。",
      },
      {
        prompt: "全反射要同时满足哪两个条件？",
        answer:
          "① 光从光密介质射向光疏介质（n₁>n₂）；② 入射角大于临界角 θc=arcsin(n₂/n₁)。缺一不可。默认 n₁=1 永远不可能全反射——先对调折射率，再把 θ₁ 拉过 41.8°，折射光瞬间消失、能量全部反射。",
      },
      {
        prompt: "钻石的折射率 2.42，为什么它特别「闪」？",
        answer:
          "n=2.42 → θc=arcsin(1/2.42)=24.4°，临界角极小——进入钻石的光绝大部分入射角超过 24.4°，在刻面间反复全反射才射出，把色散的光集中从顶部「泼」向观者。把 n₂ 拉到 2.42 看看临界角多小。光纤通信、海市蜃楼、水下看天是个圆锥，全是同一个临界角。",
      },
    ],
  },
  {
    id: "photo-01",
    title: "光电效应与光的粒子性",
    grade: "高三",
    textbook: "人教版选择性必修三 第四章 原子结构和波粒二象性",
    kind: "photo",
    world: { g: 9.8, pixelsPerMeter: 150 },
    params: [
      {
        key: "W0", label: "金属（逸出功）", min: 1.9, max: 4.3, step: 0.01, default: 2.25, unit: "eV",
        options: [{ label: "铯 1.90 eV", value: 1.9 }, { label: "钾 2.25 eV", value: 2.25 }, { label: "钠 2.30 eV", value: 2.3 }, { label: "锌 4.30 eV", value: 4.3 }],
      },
      { key: "nu", label: "光频率 ν", min: 1, max: 15, step: 0.1, default: 6, unit: "×10¹⁴ Hz" },
      { key: "I", label: "光强（光子数率）", min: 0.2, max: 2, step: 0.1, default: 1, unit: "" },
    ],
    questions: [
      {
        prompt: "把光强拉满但频率调低，电子出得来吗？",
        answer:
          "出不来！能否逸出只看 hν 与 W₀ 的大小——ν=3×10¹⁴ Hz 时 hν=1.24 eV，连铯（1.9 eV）都打不动，光强再大也只是「很多个不够能量的光子」。这就是经典波动理论解释不了的截止频率：波动说认为能量该积累，实际上一个电子只吸收一个光子，一次交付。",
      },
      {
        prompt: "EK–ν 图像长什么样？斜率和截距有什么物理意义？",
        answer:
          "一条直线：EK=hν−W₀。斜率是 h（普朗克常数，对任何金属都一样），横轴截距是截止频率 ν₀=W₀/h，纵轴截距 −W₀。密立根正是用这套直线测出了 h，与普朗克黑体辐射值完全一致——爱因斯坦 1921 年的诺奖就是给光电效应方程的。",
      },
      {
        prompt: "遏止电压 Uc 和光强有关吗？",
        answer:
          "无关。Uc=EK/e=hν/e−W₀/e，只由频率和金属决定；光强只决定光电子的**数目**（饱和电流大小）。一句话记牢：「频率管能不能出、出多快；光强管出多少」。",
      },
    ],
  },
];
