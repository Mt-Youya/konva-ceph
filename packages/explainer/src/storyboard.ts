export type ChapterId =
  | "opening"
  | "calibration"
  | "planes"
  | "primitives"
  | "dag-engine"
  | "orientation"
  | "protocols"
  | "finale"

export interface SubtitleCue {
  readonly id: string
  readonly chapterId: ChapterId
  /** Start time in seconds relative to the full 690s timeline. */
  readonly startSec: number
  /** End time in seconds relative to the full 690s timeline. */
  readonly endSec: number
  /** Plain-language Chinese narration designed for non-medical audiences. */
  readonly text: string
  /** Optional short on-screen headline synced to this beat. */
  readonly headline?: string
}

export interface ChapterMeta {
  readonly id: ChapterId
  readonly index: number
  readonly title: string
  readonly shortTitle: string
  readonly subtitle: string
  readonly moduleTag: string
  readonly accent: string
  readonly startSec: number
  readonly durationSec: number
  readonly endSec: number
}

export const TOTAL_DURATION_SEC = 690
export const VIDEO_FPS = 30
export const TOTAL_FRAMES = TOTAL_DURATION_SEC * VIDEO_FPS

export const CHAPTERS: readonly ChapterMeta[] = [
  {
    id: "opening",
    index: 1,
    title: "为什么医生需要“几何尺子”？",
    shortTitle: "几何直觉",
    subtitle: "从一张侧脸 X 光片到 58 个标志点星座图",
    moduleTag: "landmarks/catalog.json",
    accent: "#38BDF8",
    startSec: 0,
    durationSec: 75,
    endSec: 75,
  },
  {
    id: "calibration",
    index: 2,
    title: "一把尺定乾坤：像素如何变成毫米",
    shortTitle: "标尺校准",
    subtitle: "勾股定理测斜尺，单一 mmPerPx 根治双重缩放 Bug",
    moduleTag: "calibration/index.ts",
    accent: "#34D399",
    startSec: 75,
    durationSec: 80,
    endSec: 155,
  },
  {
    id: "planes",
    index: 3,
    title: "骨架变蓝图：构造点、参考平面与坐标系",
    shortTitle: "参考平面",
    subtitle: "把零散标志点连成可复用的 SN、FH、OP、HP 与下颌平面",
    moduleTag: "geometry/planes.ts",
    accent: "#60A5FA",
    startSec: 155,
    durationSec: 90,
    endSec: 245,
  },
  {
    id: "primitives",
    index: 4,
    title: "8 把几何尺统一 25 个医学公式",
    shortTitle: "八大原语",
    subtitle: "量角、垂距、投影、坐标差与无量纲比例一网打尽",
    moduleTag: "geometry/primitives.ts",
    accent: "#F59E0B",
    startSec: 245,
    durationSec: 110,
    endSec: 355,
  },
  {
    id: "dag-engine",
    index: 5,
    title: "核心引擎：125 节点编译型 DAG 与增量多米诺",
    shortTitle: "增量 DAG",
    subtitle: "200 行表格去重压缩为 125 节点，拖拽单点精准局部重算",
    moduleTag: "graph/{compiler,evaluator}.ts",
    accent: "#FB7185",
    startSec: 355,
    durationSec: 90,
    endSec: 445,
  },
  {
    id: "orientation",
    index: 6,
    title: "翻面魔法：面朝左的 X 光片怎么算？",
    shortTitle: "镜像归一",
    subtitle: "坐标镜像归一与辅助线逆镜像，一套公式通吃左右侧位片",
    moduleTag: "canonicalizeCoordinates",
    accent: "#A78BFA",
    startSec: 445,
    durationSec: 85,
    endSec: 530,
  },
  {
    id: "protocols",
    index: 7,
    title: "13 个临床流派同台 + 可切换人群常模",
    shortTitle: "学派常模",
    subtitle: "华西、北大、九院、李博等 13 套评分表隔离共存，支持成人与儿童常模切换",
    moduleTag: "protocols/registry.ts",
    accent: "#2DD4BF",
    startSec: 530,
    durationSec: 85,
    endSec: 615,
  },
  {
    id: "finale",
    index: 8,
    title: "深模块门面：4 行代码与交互沙盒收官",
    shortTitle: "架构总览",
    subtitle: "零 DOM 零 Konva 纯引擎，亲手拖动骨骼点体验实时临床诊断",
    moduleTag: "engine.ts",
    accent: "#38BDF8",
    startSec: 615,
    durationSec: 75,
    endSec: 690,
  },
] as const

export const SUBTITLE_CUES: readonly SubtitleCue[] = [
  // ── Chapter 1: 0 - 75s (9 cues) ──────────────────────────────────────────────
  {
    id: "c1-1",
    chapterId: "opening",
    startSec: 0,
    endSec: 9,
    headline: "用初中几何读懂一张侧脸 X 光片",
    text: "去看牙医做牙齿矫正时，医生常会拍一张侧面头颅 X 光片。哪怕完全没学过医学，接下来十一分钟，你也能彻底看懂背后的算法原理。",
  },
  {
    id: "c1-2",
    chapterId: "opening",
    startSec: 9,
    endSec: 18,
    headline: "肉眼看侧貌，为什么还不够？",
    text: "我们照镜子只能凭感觉说“嘴有点凸”或“下巴偏后缩”，但正畸医生需要精确到零点一毫米和零点一度的数据来制定移动方案。",
  },
  {
    id: "c1-3",
    chapterId: "opening",
    startSec: 18,
    endSec: 27,
    headline: "把骨骼变成一张平面几何图",
    text: "头影测量算法做的第一件事，就是在 X 光片上标记 58 个关键坐标点，就像夜空里连成星座一样，把复杂的颅颌面抽象为精准的二维点阵。",
  },
  {
    id: "c1-4",
    chapterId: "opening",
    startSec: 27,
    endSec: 36,
    headline: "四大类 58 个解剖标志点",
    text: "在 landmarks/catalog.json 里，这 58 个点被清晰分成四类：米色代表骨骼点，蓝色代表牙齿点，珊瑚红代表嘴唇与下巴等软组织，绿色则是标尺端点。",
  },
  {
    id: "c1-5",
    chapterId: "opening",
    startSec: 36,
    endSec: 46,
    headline: "认识最核心的“黄金五点”",
    text: "不需要背诵医学词典，只需记住五个主角：颅底中心 S、鼻根 N、上颌前缘 A、下颌前缘 B，以及下巴最前点 Pog，它们几乎决定了侧脸轮廓。",
  },
  {
    id: "c1-6",
    chapterId: "opening",
    startSec: 46,
    endSec: 56,
    headline: "直觉看懂骨性 I / II / III 类",
    text: "如果上颌 A 点相对 B 点明显靠前，侧面看起来像小下巴或龅牙趋势，医学叫骨性 II 类；反过来下巴 B 点超前，则是俗称的地包天趋势，叫骨性 III 类。",
  },
  {
    id: "c1-7",
    chapterId: "opening",
    startSec: 56,
    endSec: 65,
    headline: "单一数据源与强类型护城河",
    text: "过去标志点说明散落在前端页面里，甚至出现过下巴点误写成上唇描述的贴错事故。现在 catalog.json 成为唯一数据源，自动推导出 58 个强类型 LandmarkId。",
  },
  {
    id: "c1-8",
    chapterId: "opening",
    startSec: 65,
    endSec: 75,
    headline: "接下来，看数据如何走过四层引擎",
    text: "有了这 58 个坐标点，@ceph/algorithms 只需要四层纯数学流水线，就能在几毫秒内算出全球 13 个正畸流派的 200 项临床指标。先从第一关——比例尺说起。",
  },

  // ── Chapter 2: 75 - 155s (9 cues) ────────────────────────────────────────────
  {
    id: "c2-1",
    chapterId: "calibration",
    startSec: 75,
    endSec: 84,
    headline: "照片上的距离是像素，不是毫米",
    text: "电脑屏幕上两点之间相距 126 个像素，但不同 X 光机拍出的放大率不同，像素不能直接当真实毫米用。这就像看地图必须先找右下角的比例尺。",
  },
  {
    id: "c2-2",
    chapterId: "calibration",
    startSec: 84,
    endSec: 94,
    headline: "X 光片旁的金属标尺",
    text: "拍片时仪器旁放着一根已知真实长度的金属尺，对应点阵里的 ruler1 和 ruler2。医生可以在 5、10、15、20 毫米四个刻度档位里确认它的真实长度。",
  },
  {
    id: "c2-3",
    chapterId: "calibration",
    startSec: 94,
    endSec: 104,
    headline: "为什么不能只算竖直高度差？",
    text: "早期代码只拿两点的纵坐标差 y2 减 y1 算像素长度。一旦拍片时标尺歪了 30 度，竖直投影会比真实长度短一截，所有毫米测量都会系统性偏大。",
  },
  {
    id: "c2-4",
    chapterId: "calibration",
    startSec: 104,
    endSec: 114,
    headline: "初中勾股定理解决斜置标尺",
    text: "calibration 模块改用真正的二维欧氏距离：用横差平方加纵差平方再开根号。无论标尺竖着放还是歪着放，只要两点距离不为零，换算出的每像素毫米数都精准无误。",
  },
  {
    id: "c2-5",
    chapterId: "calibration",
    startSec: 114,
    endSec: 124,
    headline: "旧架构里的隐藏陷阱：双重缩放 Bug",
    text: "重构前还藏着一个隐蔽缺陷：拖动标尺点时先把刻度倍数乘进了 rulerScaling，表格展示时又再乘了一次 unitLength。结果切换到 20 毫米再拖一下标尺，长度竟被放大成 4 倍！",
  },
  {
    id: "c2-6",
    chapterId: "calibration",
    startSec: 124,
    endSec: 135,
    headline: "单一权威换算因子 mmPerPx",
    text: "新架构把换算彻底收口成一个不可变对象 ResolvedCalibration：支持后端兜底 fallback、实测标尺 ruler 和测试直传 direct 三种模式，对外永远只暴露唯一的 mmPerPx。",
  },
  {
    id: "c2-7",
    chapterId: "calibration",
    startSec: 135,
    endSec: 145,
    headline: "切档位线性缩放，O(N) 极速刷新",
    text: "看右侧实时读数：从 5 毫米切到 10、15、20 毫米时，上颌长 Ptm-A 严格按比例线性变化，而角度 SNA 和面高比丝毫不受影响，且无需重跑任何几何公式。",
  },
  {
    id: "c2-8",
    chapterId: "calibration",
    startSec: 145,
    endSec: 155,
    headline: "表格、导出与画布自由测距同源",
    text: "引擎还把原始浮点像素值保留到展示前最后一刻才做一次四舍五入，避免了二次舍入误差；画布上的自由测距工具也直接复用 measureDistanceMm，全局口径百分百一致。",
  },

  // ── Chapter 3: 155 - 245s (10 cues) ──────────────────────────────────────────
  {
    id: "c3-1",
    chapterId: "planes",
    startSec: 155,
    endSec: 164,
    headline: "为什么不能直接把点塞进数组？",
    text: "如果把 58 个点看成建筑工地上的桩位，旧版代码每次算指标都要临时传一长串无名字符串数组，谁是起点、谁是参考线全靠死记硬背，拼错字母编译期根本发现不了。",
  },
  {
    id: "c3-2",
    chapterId: "planes",
    startSec: 164,
    endSec: 173,
    headline: "引入构造几何抽象语法树 AST",
    text: "在 geometry/planes.ts 中，我们引入了五种构造点表达式：原始标志点、两点中点、两线交点、点到线垂足，以及绕支点旋转点，像搭乐高一样拼出解剖蓝图。",
  },
  {
    id: "c3-3",
    chapterId: "planes",
    startSec: 173,
    endSec: 183,
    headline: "第一根地平线：前颅底平面 SN",
    text: "连接蝶鞍点 S 和鼻根点 N，就得到头部最稳定的参考基准线 SN。因为颅底在成长过程中变化最小，几乎所有分析法都拿它当衡量上下颌前突的零刻度线。",
  },
  {
    id: "c3-4",
    chapterId: "planes",
    startSec: 183,
    endSec: 192,
    headline: "第二根地平线：眼耳平面 FH",
    text: "连接外耳道上缘 Po 和眼眶下缘 Or，叫眶耳平面 FH。当你自然平视前方时，这条线几乎和地面平行，因此常被当作头部的天然水平 X 轴。",
  },
  {
    id: "c3-5",
    chapterId: "planes",
    startSec: 192,
    endSec: 202,
    headline: "中点构造线：咬合平面 OP",
    text: "上下牙齿咬合在一起的交界线怎么画？只需分别取上下大牙 U6/L6 的中点，以及上下门牙 U1/L1 的中点，再把两个中点连成线，就自动得到了等分咬合平面 OP。",
  },
  {
    id: "c3-6",
    chapterId: "planes",
    startSec: 202,
    endSec: 212,
    headline: "旋转构造线：Burstone 水平面 HP",
    text: "Burstone 软组织分析法觉得有些患者耳点不清，于是规定把 SN 线以鼻根 N 为圆心顺时针旋转 7 度得到 HP 水平面。用 rot(S, N, 7) 一行表达式即可精确定义。",
  },
  {
    id: "c3-7",
    chapterId: "planes",
    startSec: 212,
    endSec: 222,
    headline: "交点构造点：虚拟下颌角 Constructed Go",
    text: "Tweed 后面高测量需要找下颌升支切线 Ar-Go2 与下颌底缘切线 Go1-Me 的延长交点。现在它是一等节点 CONSTRUCTED_GO，两线平行时还会优雅返回退化状态。",
  },
  {
    id: "c3-8",
    chapterId: "planes",
    startSec: 222,
    endSec: 233,
    headline: "终结学派混淆：显式区分三种下颌平面",
    text: "不同医院对“下颌平面 MP”的定义其实不一样：华西和 Downs 用切点 Go1 到 Me，上海九院用解剖点 Go 到 Me，Steiner 则用 Go 到颏顶点 Gn。",
  },
  {
    id: "c3-9",
    chapterId: "planes",
    startSec: 233,
    endSec: 245,
    headline: "看清差异，再也不会张冠李戴",
    text: "把它们显式命名为 MP_GO1_ME、MP_GO_ME 和 MP_GO_GN 后，同一位患者的下颌平面角在华西是 22.54 度，在九院是 23.97 度，代码读起来就像教科书一样透明。",
  },

  // ── Chapter 4: 245 - 355s (11 cues) ──────────────────────────────────────────
  {
    id: "c4-1",
    chapterId: "primitives",
    startSec: 245,
    endSec: 254,
    headline: "25 个零散公式的背后，只有 8 个几何动作",
    text: "过去代码库里堆了 25 个命名晦涩的专用公式。当我们剥去医学外衣，用纯几何眼光审视它们时，发现全部 200 项测量其实只需要 8 个正交原语。",
  },
  {
    id: "c4-2",
    chapterId: "primitives",
    startSec: 254,
    endSec: 265,
    headline: "原语 1：两线夹角 angle-between-lines",
    text: "用向量点积就能算出任意两条平面的夹角。例如 SN 与 NA 夹角就是著名的 SNA，当前患者 80.43 度；SN 与 NB 夹角 SNB 是 80.25 度。配合交点或斜率规则，还能判断正负方向。",
  },
  {
    id: "c4-3",
    chapterId: "primitives",
    startSec: 265,
    endSec: 276,
    headline: "原语 2：最前突点夹角（Z-Angle）",
    text: "美貌线 Z 角要找上唇和下唇里“更靠前”的那一个来连下巴。原语 2 把双唇同时投影到眼耳平面 FH，自动挑出更靠前的唇点，与下巴 Pog' 连线量出 76.02 度。",
  },
  {
    id: "c4-4",
    chapterId: "primitives",
    startSec: 276,
    endSec: 286,
    headline: "原语 3：两点直线距离 distance-points",
    text: "最朴素的尺子：直接量任意两个原始点或构造点之间的欧氏距离。像前颅底长 S-N、下颌总长 Co-Gn，以及 Ar 到构造交点 CONSTRUCTED_GO 的后面高 PFH，全部归入这一条。",
  },
  {
    id: "c4-5",
    chapterId: "primitives",
    startSec: 286,
    endSec: 296,
    headline: "原语 4：点到直线有符号垂距",
    text: "想看嘴唇有没有凸出审美线 E-Plane（鼻尖连软组织下巴），只需从唇点向审美线作垂线。利用二维叉积判定点在线的左侧还是右侧，就能分出正值前突和负值内收。",
  },
  {
    id: "c4-6",
    chapterId: "primitives",
    startSec: 296,
    endSec: 306,
    headline: "原语 5：垂足投影跨度 projected-span",
    text: "测量上颌骨有效长度 Ptm-A 时，并不是量两点斜距，而是把翼上颌裂 Ptm 和 A 点垂直投影到水平面 FH 上，再量两个垂足之间的距离，专治高低错位干扰。",
  },
  {
    id: "c4-7",
    chapterId: "primitives",
    startSec: 306,
    endSec: 317,
    headline: "原语 6：参考系横纵坐标差 frame-delta",
    text: "最巧妙的一把尺：把整张头骨旋转到指定参考平面摆平。摆平咬合平面 OP 后，A 与 B 的水平差就是 Wits 值，上下门牙的水平差就是覆盖 Overjet，竖直差就是覆合 Overbite！",
  },
  {
    id: "c4-8",
    chapterId: "primitives",
    startSec: 317,
    endSec: 328,
    headline: "一个原语吃掉六条旧公式",
    text: "原来散落各处的 Wits、覆盖、覆合、水平距、竖直距和旋转投影差，本质上全都是“在某个参考系下取 X 或 Y 坐标差”。抽象统一后，代码量锐减，测试覆盖一步到位。",
  },
  {
    id: "c4-9",
    chapterId: "primitives",
    startSec: 328,
    endSec: 340,
    headline: "原语 7：天然缩放不变的百分比 ratio",
    text: "后前面高比 S-Go 除以 N-Me 等于 68.08%。因为分子分母都乘了同一个 mmPerPx，比例尺在除法中自然约掉！所以我们用原始像素求比，即使没放标尺也能算出精准百分比。",
  },
  {
    id: "c4-10",
    chapterId: "primitives",
    startSec: 340,
    endSec: 355,
    headline: "原语 8：代数一致的派生指标 derived",
    text: "最后一把尺专门处理指标之间的二次运算，比如 ANB 等于 SNA 减 SNB，Jarabak 三角总和等于三个内角相加。它支持输入先舍入，确保屏幕上显示的加减等式永远严丝合缝。",
  },

  // ── Chapter 5: 355 - 445s (10 cues) ──────────────────────────────────────────
  {
    id: "c5-1",
    chapterId: "dag-engine",
    startSec: 355,
    endSec: 364,
    headline: "200 条表格行，为什么要算 200 遍？",
    text: "13 套临床分析法加起来一共 200 行数据，但像 SNA、SNB、ANB、U1-L1 这些明星指标被 5 个学派反复引用。旧引擎按学派循环，同一道几何题被傻算了五到八遍。",
  },
  {
    id: "c5-2",
    chapterId: "dag-engine",
    startSec: 364,
    endSec: 374,
    headline: "跨学派去重：200 行收敛为 125 节点",
    text: "我们把全部测量按几何语义去重，沉淀为 catalog 目录里的 125 项规范指标：72 项骨性、23 项牙性、30 项软组织。公共指标在引擎内部只存在一份，全量计算直降近四成。",
  },
  {
    id: "c5-3",
    chapterId: "dag-engine",
    startSec: 374,
    endSec: 384,
    headline: "启动期编译成有向无环图 DAG",
    text: "engine 启动时，compiler.ts 会扫描这 125 个节点的依赖关系，执行 Kahn 拓扑排序。这意味着任何多层派生——比如标志点到 AFH/PFH 再到 PFH/AFH——都会严格按先后顺序求值。",
  },
  {
    id: "c5-4",
    chapterId: "dag-engine",
    startSec: 384,
    endSec: 394,
    headline: "编译期防火墙：环依赖与悬空引用零容忍",
    text: "如果有人不小心写出 A 依赖 B、B 又依赖 A 的死循环，或者引用了不存在的指标名，编译器会在启动瞬间抛出 GraphCompilationError，绝不把错误留给线上医生。",
  },
  {
    id: "c5-5",
    chapterId: "dag-engine",
    startSec: 394,
    endSec: 405,
    headline: "反向邻接索引：像多米诺骨牌一样局部重算",
    text: "编译器同时为 58 个标志点预建了反向索引表。看画面里正在拖动 A 点：脉冲波只沿着 A → SNA → ANB、Ptm-A 和 Wits 这条支路传播，S-N 和 U1-L1 等无关节点纹丝不动！",
  },
  {
    id: "c5-6",
    chapterId: "dag-engine",
    startSec: 405,
    endSec: 415,
    headline: "引用不变性带来的前端性能红利",
    text: "不仅算得更快，未受影响的指标在内存里直接复用上一次的对象引用。React 渲染层结合不可变快照，即使医生 60 帧丝滑拖动标志点，表格更新也轻如鸿毛。",
  },
  {
    id: "c5-7",
    chapterId: "dag-engine",
    startSec: 415,
    endSec: 425,
    headline: "告别信息黑洞：不再把一切异常都变成 “-”",
    text: "以前只要某个指标算不出来，系统就冷冰冰地吐出一个横杠 “-”。医生根本不知道是忘了标哪个点、没放标尺，还是两条线恰好平行。",
  },
  {
    id: "c5-8",
    chapterId: "dag-engine",
    startSec: 425,
    endSec: 435,
    headline: "五种结构化观测结果 MetricOutcome",
    text: "参考医学影像 DICOM SR 报告思想，每个指标都返回结构化结果：正常 ok、缺少具体哪几个标志点 missing-landmarks、未标定 uncalibrated、几何退化 degenerate 或待确认 unimplemented。",
  },
  {
    id: "c5-9",
    chapterId: "dag-engine",
    startSec: 435,
    endSec: 445,
    headline: "看例子：移走 A 点和 B 点会发生什么？",
    text: "当患者缺少 A 点和 B 点时，ANB 不会只显示横杠，而是精准聚合整条依赖链，直接告知界面：“缺少标志点: A, B”。清晰、可解释，才是可信赖的医疗软件。",
  },

  // ── Chapter 6: 445 - 530s (9 cues) ───────────────────────────────────────────
  {
    id: "c6-1",
    chapterId: "orientation",
    startSec: 445,
    endSec: 455,
    headline: "现实世界的意外：有些 X 光片人头朝左",
    text: "国内医院大多习惯让患者面朝右拍侧位片，但欧洲、日本和部分品牌的 X 光机拍出来的片子患者面朝左边。如果算法写死了“X 越大越靠前”，朝左的片子会立刻全盘出错。",
  },
  {
    id: "c6-2",
    chapterId: "orientation",
    startSec: 455,
    endSec: 465,
    headline: "哪些指标会因为面朝左而翻车？",
    text: "无符号的距离和角度不受翻面影响，但所有带正负号的指标——比如 Wits 颌骨差、上下唇相对审美线的突度、面突角符号和 Z-Angle 的选唇逻辑——全都会正负颠倒！",
  },
  {
    id: "c6-3",
    chapterId: "orientation",
    startSec: 465,
    endSec: 475,
    headline: "笨办法 vs 数学优雅解法",
    text: "笨办法是在 8 个几何原语里到处写 if orientation === left，既臃肿又极易漏改。真正优雅的解法利用了刚体几何的对称性：在入口边界做一次水平镜像归一。",
  },
  {
    id: "c6-4",
    chapterId: "orientation",
    startSec: 475,
    endSec: 486,
    headline: "第一步：镜像进入标准右朝向空间",
    text: "当检测到 orientation 为 left 时，canonicalizeCoordinates 把所有标志点的横坐标做一次 x → -x 镜像变换。因为全部头影公式都平移不变，左朝向头骨瞬间变成了标准右朝向！",
  },
  {
    id: "c6-5",
    chapterId: "orientation",
    startSec: 486,
    endSec: 497,
    headline: "第二步：零分支运行同一套 125 节点 DAG",
    text: "进入标准空间后，所有 125 个有符号和无符号公式原封不动运行。看两侧实时对比表：面朝右和面朝左的 SNA、Wits、UL-EP、Z-Angle 精确到小数点后两位完全一致！",
  },
  {
    id: "c6-6",
    chapterId: "orientation",
    startSec: 497,
    endSec: 508,
    headline: "第三步：辅助线 Overlay 精确逆镜像贴回原图",
    text: "别忘了画布还要在原始左朝向 X 光片上高亮参考线和垂足。unmirrorOverlay 会把计算产生的每条线段和交点再次按 x → -x 翻回原图像素坐标系，分毫不差地贴合骨骼。",
  },
  {
    id: "c6-7",
    chapterId: "orientation",
    startSec: 508,
    endSec: 519,
    headline: "用单测锁死 13 学派全量左右对称性",
    text: "在 engine.test.ts 里，我们把样例患者整套坐标水平翻转 1000 - x，逐一比对 13 个学派全部 200 行输出，确保只要测试全绿，左右朝向 X 光片就永远等价。",
  },
  {
    id: "c6-8",
    chapterId: "orientation",
    startSec: 519,
    endSec: 530,
    headline: "纯数学计算完成，接下来进入临床诊断层",
    text: "算出了精准的毫米和角度还只是半程。同一份数值，在不同国家、不同医院的医生眼里意味着什么？接下来看 Layer 3 如何让 13 个正畸流派和谐共处。",
  },

  // ── Chapter 7: 530 - 615s (9 cues) ───────────────────────────────────────────
  {
    id: "c7-1",
    chapterId: "protocols",
    startSec: 530,
    endSec: 540,
    headline: "13 套世界与本土正畸流派齐聚一堂",
    text: "口腔正畸学百花齐放：既有华西、北大、上海九院、李博等中国本土分析法，也有 Downs、Steiner、Tweed、Ricketts、McNamara、Jarabak、Burstone 等国际经典流派。",
  },
  {
    id: "c7-2",
    chapterId: "protocols",
    startSec: 540,
    endSec: 550,
    headline: "每个流派自成一体，彻底告别隐式继承",
    text: "在 protocols/built-in/ 目录下，每个学派拥有独立强类型文件：自己决定包含哪些指标、展示顺序、骨性牙性软组织分类，以及该流派自己的标准均值和临床提示。",
  },
  {
    id: "c7-3",
    chapterId: "protocols",
    startSec: 550,
    endSec: 560,
    headline: "同名为何不同值？流派隔离看一眼就懂",
    text: "看华西分析法和上海九院分析法的并排对比：同样叫 FH-MP，华西指向 Go1-Me 得出 22.54 度，九院指向 Go-Me 得出 23.97 度；后前面高比一个用竖直投影，一个用欧氏距离，互不覆盖。",
  },
  {
    id: "c7-4",
    chapterId: "protocols",
    startSec: 560,
    endSec: 571,
    headline: "启动期守门员拦下了哪些真实历史 Bug？",
    text: "新的 ProtocolRegistry 在加载瞬间校验防重复键、防悬空 metricId。正是这套校验帮我们当场抓出了李博分析法里重复命名导致 ANS-FH 消失的 Bug，以及九院错贴的提示文案。",
  },
  {
    id: "c7-5",
    chapterId: "protocols",
    startSec: 571,
    endSec: 582,
    headline: "医学严谨性：宁可显式待确认，绝不瞎猜公式",
    text: "对于九院表中临床口径尚待确认的 ALFH/PLFH，我们没有凭空编造公式，而是显式声明为 unimplemented。前端清晰展示横杠与待确认说明，测试也不再需要特例跳过。",
  },
  {
    id: "c7-6",
    chapterId: "protocols",
    startSec: 582,
    endSec: 593,
    headline: "常模解耦：一把算子配多套人群标准",
    text: "成年人、正在换牙的儿童、不同性别和人种，正常的面型均值并不相同。NormativeSetSpec 允许把“怎么算数值”和“按哪套人群均值打分”彻底解耦，随时热切换。",
  },
  {
    id: "c7-7",
    chapterId: "protocols",
    startSec: 593,
    endSec: 604,
    headline: "实时演示：成人常模 vs 替牙期儿童常模",
    text: "注意看同一位患者的 SNA 等于 80.43 度：在成人常模 83 ± 4 下显示绿色正常；一键切到替牙期儿童常模 78 ± 1.5 后，不需要重算任何几何公式，立刻翻转为红色偏大预警！",
  },
  {
    id: "c7-8",
    chapterId: "protocols",
    startSec: 604,
    endSec: 615,
    headline: "医院自定义分析法也可运行时扩展",
    text: "如果某家口腔医院想组合自己的专属诊断表，甚至加入全新测量项，只需调用 createAnalysisEngine 注入 customMetrics 和 customProtocols，零修改源码即可上线。",
  },

  // ── Chapter 8: 615 - 690s (9 cues) ───────────────────────────────────────────
  {
    id: "c8-1",
    chapterId: "finale",
    startSec: 615,
    endSec: 625,
    headline: "好架构的标准：内部深邃，外部极简",
    text: "软件设计讲究“深模块”：把 58 个标志点、物理标定、8 个几何原语、125 节点 DAG 和 13 个临床学派全部藏在内部，只给调用方露出 4 个直观入口。",
  },
  {
    id: "c8-2",
    chapterId: "finale",
    startSec: 625,
    endSec: 635,
    headline: "4 行代码完成全套临床分析闭环",
    text: "evaluate 首次算快照，updateLandmark 拖拽增量更新，updateCalibration 秒切标尺，getMethodReport 一键拿到可直接渲染表格和导出 CSV 的完整临床报告。",
  },
  {
    id: "c8-3",
    chapterId: "finale",
    startSec: 635,
    endSec: 645,
    headline: "纯无头 ESM：走出浏览器，处处可运行",
    text: "彻底剥离了 DOM 和 Konva 依赖后，@ceph/algorithms 成为纯 TypeScript 数学内核。它不仅驱动当前网页，也能放进 Web Worker、Node 服务端报告引擎或 AI 批处理流水线。",
  },
  {
    id: "c8-4",
    chapterId: "finale",
    startSec: 645,
    endSec: 656,
    headline: "动态演示：移动 A 点与下巴 Pog 看骨面型演变",
    text: "现在看看引擎如何实时响应骨骼变化：把上颌 A 点往前推，SNA 和 ANB 迅速升高，提示骨性 II 类趋势；把下巴 Pog 往前拉，ANB 跌破下限，立刻转为骨性 III 类预警。",
  },
  {
    id: "c8-5",
    chapterId: "finale",
    startSec: 656,
    endSec: 668,
    headline: "几何可视化 Overlay 与数值同频共振",
    text: "你看到的每一根青色参考线、琥珀色量角弧、绿色毫米标尺和红色异常箭头，全部来自同一套 @ceph/algorithms 实时求值引擎，没有任何写死的演示假数据。",
  },
  {
    id: "c8-6",
    chapterId: "finale",
    startSec: 668,
    endSec: 679,
    headline: "欢迎随时暂停，亲手进入互动沙盒",
    text: "如果你正在网页剧场观看，现在就可以打开右侧的互动实验面板，亲手拖动 A 点、下巴和标尺，或者切换 13 个流派与左右朝向，直观感受几何算法的力量。",
  },
  {
    id: "c8-7",
    chapterId: "finale",
    startSec: 679,
    endSec: 690,
    headline: "从 58 个点到精准医疗决策，感谢观看",
    text: "这就是 @ceph/algorithms：用清晰严谨的几何与图计算架构，让复杂晦涩的头影测量变得透明、可靠、可扩展。感谢观看这 11 分半钟的原理之旅！",
  },
] as const

export function getChapterAtTime(timeSec: number): ChapterMeta {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC - 0.001, timeSec))
  for (const chapter of CHAPTERS) {
    if (clamped >= chapter.startSec && clamped < chapter.endSec) {
      return chapter
    }
  }
  return CHAPTERS[CHAPTERS.length - 1]
}

export function getCueAtTime(timeSec: number): SubtitleCue {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC - 0.001, timeSec))
  for (const cue of SUBTITLE_CUES) {
    if (clamped >= cue.startSec && clamped < cue.endSec) {
      return cue
    }
  }
  return SUBTITLE_CUES[SUBTITLE_CUES.length - 1]
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}
