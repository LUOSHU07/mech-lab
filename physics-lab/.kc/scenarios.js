/** 重力星球预设：一键切换 g，全实验生效（木星 24.79 已在滑杆量程内） */
export const G_PRESETS = [
    { label: "🌍 地球", value: 9.8, note: "g=9.8" },
    { label: "🌕 月球", value: 1.62, note: "g=1.62，落得慢" },
    { label: "🔴 火星", value: 3.71, note: "g=3.71，约为地球 38%" },
    { label: "🟠 木星", value: 24.79, note: "g=24.79，约为地球 2.5 倍" },
];
/** 第一批实验（MVP 前 2 个）：数据驱动，加实验 = 加一个 JSON/对象 */
export const SCENARIOS = [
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
                answer: "默认 k=100、m=1 时 ζ=c/20：c=2 → ζ=0.1 仍是欠阻尼，只是振幅快速衰减；c=20 才是临界阻尼（最快回零、不振荡）；再大就过阻尼、缓慢爬回。阻尼比比阻尼系数本身更能说明'振不振'。",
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
                answer: "不会。块给板的摩擦力 μ₁mg=3.92N，地面最大静摩擦 μ₂(m+M)g=7.84N 更大，木板被'钉住'；把 μ₂ 调到 0.05 才会动。",
            },
            {
                prompt: "共速之后两者还能保持相对静止吗？条件是什么？",
                answer: "能保持的条件是 μ₂≤μ₁：共速后一起减速 a=μ₂g，块需要的静摩擦 m·a=μ₂mg ≤ μ₁mg。μ₂>μ₁ 时会再次相对滑动（读数里相位会跳回'相对滑动'）。",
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
                answer: "穿越时间 t=L/v₀ 固定，改变 T 就改变了穿越期间经历的相位 Δφ=2π·t/T：Δφ 不同，侧移的大小甚至方向都不同——同一装置、不同周期、不同落点，这就是交变电场'多解'的来源。",
            },
            {
                prompt: "什么情况下粒子恰好沿中线飞出（侧移为零）？",
                answer: "穿越期间电场对时间的冲量为零：Δφ 恰为 2π 的整数倍（或正负半周对称），出口 v_y=0，粒子沿中线打在荧光屏中心。读数里的 v_y 可直接验证。",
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
                answer: "v₀=E/B=qE/(qB) 时电场力与洛伦兹力平衡，匀速直线穿过；略大则 qvB>qE 向下侧偏转、轨迹弯曲打在极板上——只有特定速度能通过，这就是速度选择器。",
            },
            {
                prompt: "模式②：qE>mg 与 qE<mg 时，粒子各做什么运动？",
                answer: "两种情况都可等效为'重力场'：a=(qE−mg)/m 方向向上或向下，类平抛（抛物线）；qE=mg 时合力为零，沿 v₀ 匀速直线。压轴题常用这招把重力和电场'合并'。",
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
                answer: "等效重力恰好为零：任意速度都能过最高点（临界为 0），小球做匀速圆周，绳拉力恒为 mv²/R——读数里 T 不再随位置变化。",
            },
            {
                prompt: "r=2 时最难通过的位置在哪？v₀ 至少多大？",
                answer: "等效重力向上、'等效最高点'变到物理最低点（出发处）：T=min 于 θ=0，需 v₀≥√(gR(r−1))=√(9.8×0.5×1)≈2.2 m/s。r<1 时最难点仍在物理最高点，需 v₀≥√(5gR(1−r))。",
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
                answer: "动量守恒且初动量为零 → 两碎片动量等大反向；E_k=p²/2m，动能与质量成反比：E₁/E₂=A₂/A₁（如 4/234），轻的 α 粒子分走 98.3% 的能量。",
            },
            {
                prompt: "β=0.9 时，经典动能 ½mv² 比真实动能小多少？",
                answer: "γ=1/√(1−0.81)=2.29，E_k=(γ−1)E₀≈1214MeV；经典值只有 ½β²E₀≈380MeV，低估约 69%——高速问题必须用 E=γmc²，这就是质能方程的工程意义。",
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
                answer: "tan30°≈0.577 < 0.6，最大静摩擦大于重力下滑分量 → 物块静止在斜面上，根本不会滑，也谈不上掉落；读数里'会不会滑'一行会直接给出判定。",
            },
            {
                prompt: "掉落的水平射程由什么决定？把 h 和 H 分别调大看看。",
                answer: "底端速度 v=√[2gh(1−μcotθ)] 只由斜面段 h 决定；飞行时间 t=√(2H/g) 只由离地高度 H 决定；射程 R=v·t——两段独立，是多过程题的经典拆分。",
            },
            {
                prompt: "切到'实心球纯滚动'，同样高度 v底 变大还是变小？",
                answer: "变小：部分重力势能转成了转动动能，平动只分到 5/7——v底=√(10gh/7)≈4.59m/s（滑动无摩擦时是 √(2gh)≈5.42m/s）。滚动到底后同样平抛、反弹、再在地面滑行到停。",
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
                answer: "打击瞬间内力远大于外力（摩擦冲量可忽略），动量守恒：m弹v弹=(m弹+m)v共 → v共=m弹v弹/(m弹+m)。默认参数下 v共=0.1×200/1.1≈18.2 m/s。",
            },
            {
                prompt: "木块会不会从木板上掉下来？判据是什么？",
                answer: "看相对滑动的总路程是否超过板长 L：超过 → 物块滑出木板掉到地面（读数会给出掉落时的位置与时间）；没超过 → 最终一起停止。板越长、μ₁ 越大越不容易掉。",
            },
        ],
    },
];
