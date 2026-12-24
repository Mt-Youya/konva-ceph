# @ceph/algorithms

纯无头（Headless）口腔头影测量分析引擎，采用 **四层领域本体 + 编译型增量计算图（DAG）+ 深模块门面** 架构。零 DOM / 零 Konva / 零浏览器 API 依赖，可直接运行于浏览器主线程、Web Worker 与 Node.js 服务端。

---

## 架构分层

```mermaid
flowchart TB
  L0["@ceph/canvas-kit\n纯 2D 计算几何内核（Point2D / 向量 / 直线 / 旋转参考系）"]
  L1["Layer 1 · 解剖本体与物理标定\nlandmarks/catalog.json（58 标志点）· calibration/（单一 mmPerPx）"]
  L2["Layer 2 · 构造几何 AST 与编译型 DAG\ngeometry/planes.ts · geometry/primitives.ts（8 个正交原语）\ncatalog/（125 项去重规范测量）· graph/（拓扑排序 / 反向索引 / 增量求值）"]
  L3["Layer 3 · 临床协议与人群常模\nprotocols/built-in/（13 个内置分析法）· protocols/registry.ts（可插拔协议与常模）"]
  F["深模块门面（engine.ts）\ncreateAnalysisEngine / defaultCephEngine"]

  L0 --> L1 --> L2 --> L3 --> F
```

## 目录结构

```txt
packages/algorithms/src/
├── index.ts                     # 精简统一对外导出
├── engine.ts                    # createAnalysisEngine / defaultCephEngine 深模块门面
├── engine.test.ts               # 13 学派黄金基线回归、标尺防双重缩放、朝向镜像与扩展性测试
├── types/                       # primitives / calibration / geometry-ast / measurement / protocol
├── landmarks/
│   ├── catalog.json             # 58 个标志点静态元数据（唯一数据源）
│   ├── catalog.ts               # 自动派生 LandmarkId 联合类型 + 加载期分组与坐标校验
│   └── catalog.test.ts
├── calibration/
│   ├── index.ts                 # calibrationFromRuler / calibrationFromBaseline / calibrationDirect / measureDistanceMm
│   └── index.test.ts
├── geometry/
│   ├── planes.ts                # 构造点（mid / intersect / proj / rot）、解剖平面、参考系与 AST 构造器
│   ├── primitives.ts            # 8 个正交测量原语、左右朝向镜像归一化与 Overlay 几何输出
│   └── primitives.test.ts
├── catalog/
│   ├── skeletal.ts              # 72 项骨性规范测量
│   ├── dental.ts                # 23 项牙性规范测量
│   ├── soft-tissue.ts           # 30 项软组织规范测量
│   └── index.ts                 # 125 项去重规范测量汇总（CanonicalMetricId）
├── graph/
│   ├── compiler.ts              # Kahn 拓扑排序、环检测、引用校验与标志点反向邻接索引
│   ├── evaluator.ts             # 全量求值、O(|affected|) 增量拖拽求值、O(N) 标尺重缩放
│   └── evaluator.test.ts
├── protocols/
│   ├── built-in/                # 13 个自包含临床分析协议（华西/北大/Downs/McNamara/Steiner/Ricketts/Wylie/Holdaway/Burstone/Jarabak/Tweed/九院/李博）
│   ├── registry.ts              # 协议注册表、启动期防重复键/防悬空引用校验、多人群常模覆盖
│   └── registry.test.ts
└── __fixtures__/                # 包内自持样例标志点与黄金基线数据
```

---

## 核心设计原则

1. **单一物理标定源（`ResolvedCalibration.mmPerPx`）**
   - 支持 `"ruler"`（按 `ruler1`–`ruler2` 欧氏像素距实时换算）、`"fallback"`（初始后端 10mm 基准按 `referenceMm / 10` 线性缩放）和 `"direct"`（测试或无头调用直传 `mmPerPx`）。
   - 拖拽标尺点时自动切换为 `"ruler"` 模式并触发 `O(N)` 重标定，避免标尺刻度与拖拽双重缩放。
   - 引擎内部保存全精度像素原始值（`rawPixelValue`），仅在生成临床报告时按指定精度单次舍入。
2. **结构化观测结果（`MetricOutcome`）**
   - 区分五类状态：`ok`、`missing-landmarks`（携带缺失标志点列表）、`uncalibrated`、`degenerate`、`unimplemented`，避免将所有不可用原因混为单一的 `"-"`。
   - 无量纲比值（`unit: "rate"`）基于原始像素长度计算，天然缩放不变，在未校准标尺时仍可正常产出结果。
3. **跨学派共享去重与增量 DAG**
   - 13 个学派共 200 条指标行归并到 125 项唯一 `CanonicalMetricId`，共享指标（如 `SNA`、`SNB`、`ANB`、`U1-L1`）在图内只求值一次。
   - 学派存在解剖口径差异的同名指标显式区分 ID（如 `skeletal.fh_mp.go1_me` 与 `skeletal.fh_mp.go_me`、`skeletal.po_nb.signed` 与 `skeletal.po_nb.unsigned`）。
   - 拖拽单个标志点沿预编译反向索引只重算受影响子图，并自动级联更新多层派生指标（如 `ANB = SNA - SNB`、Jarabak 三角和、Tweed `PFH/AFH`）。
4. **解剖朝向归一化与可视化 Overlay**
   - 传入 `orientation: "left"` 时在计算前统一镜像到标准右朝向解剖坐标系，输出 `overlay` 时自动逆镜像回原图像素坐标，确保左右朝向侧位片的有符号测量结果与辅助线完全一致。

---

## 快速上手

### 1. 基础分析、拖拽增量更新与标尺重标定

```ts
import {
  calibrationFromBaseline,
  defaultCephEngine,
} from "@ceph/algorithms"

// 1. 初始化全量求值（返回不可变快照）
let snapshot = defaultCephEngine.evaluate({
  points: landmarks, // LandmarkPoint[] 或 LandmarkCoordinateMap
  calibration: calibrationFromBaseline(0.25, 10),
  orientation: "right",
  includeOverlays: false,
})

// 2. 获取可直接渲染表格或导出 CSV 的临床报告
const westChina = defaultCephEngine.getMethodReport(snapshot, "WestChina")
for (const row of westChina.rows) {
  console.log(row.label, row.standardText, row.value, row.status, row.interpretation)
}

// 3. 拖拽单个标志点（O(|affected|) 增量重算，自动级联 ANB 等派生指标）
snapshot = defaultCephEngine.updateLandmark(snapshot, "A", { x: 625, y: 430 })

// 4. 切换标尺物理长度（5 / 10 / 15 / 20 mm，O(N) 仅重缩放线性指标）
snapshot = defaultCephEngine.updateCalibration(snapshot, {
  ...snapshot.calibrationSpec,
  referenceMm: 20,
})

// 5. 自由测距复用同一标定口径
const distanceMm = defaultCephEngine.measureDistanceMm(p1, p2, snapshot.calibration)
```

### 2. 扩展自定义指标、医院分析协议与多人群常模

```ts
import {
  calibrationDirect,
  createAnalysisEngine,
  distancePoints,
} from "@ceph/algorithms"

const engine = createAnalysisEngine({
  customMetrics: {
    "custom.n_pog": distancePoints("N", "Pog"),
  },
  customProtocols: [
    {
      id: "CustomClinic",
      label: "自定义临床分析法",
      exportLabel: "自定义临床分析法",
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: {
            mean: 82,
            sd: 3,
            tips: { down: "上颌后缩", normal: "正常", up: "上颌前突" },
          },
        },
        {
          key: "N-Pog&mm",
          metricId: "custom.n_pog",
          label: "N-Pog(mm)",
          category: "skeletal",
        },
      ],
    },
  ],
  normSets: [
    {
      id: "mixed-dentition",
      label: "替牙期常模",
      overrides: {
        CustomClinic: {
          "SNA&deg": {
            mean: 80,
            sd: 2.5,
            tips: { down: "替牙期上颌后缩", normal: "正常", up: "替牙期上颌前突" },
          },
        },
      },
    },
  ],
})

const snapshot = engine.evaluate({ points: landmarks, calibration: calibrationDirect(0.25) })
const childReport = engine.getMethodReport(snapshot, "CustomClinic", {
  normSetId: "mixed-dentition",
})
```

---

## 内置 13 种临床分析法

| MethodId | 展示名称 | 导出名称 | 指标数 |
| --- | --- | --- | ---: |
| `WestChina` | 华西分析法 | 华西分析法 | 36 |
| `PerkingUniversity` | 北大分析法 | 北大分析法 | 16 |
| `Downs` | Downs分析法 | Downs分析法 | 10 |
| `McNamara` | McNamara分析法 | McNamara分析法 | 7 |
| `Steiner` | Steiner分析法 | Steiner分析法 | 14 |
| `Ricketts` | Ricketts分析法 | Ricketts分析法 | 9 |
| `Wylie` | Wylie分析法 | Wylie分析法 | 10 |
| `Holdaway` | Holdaway分析法 | Holdaway分析法 | 10 |
| `Burstone` | Burstone分析法 | Burstone分析法 | 13 |
| `Jarabak` | Jarabak分析法 | Jarabak分析法 | 14 |
| `Tweed` | Tweed分析法 | Tweed分析法 | 12 |
| `SH9Hospital` | 九院分析法 | 上海九院分析法 | 41 |
| `DoctorLee` | 李博分析法 | 李博分析法 | 8 |

> `SH9Hospital` 中的 `ALFH/PLFH&rate` 已在目录中显式声明为 `unimplemented`，返回 `value: "-"` 及原因说明，待临床口径确认后补充公式即可生效。

---

## 开发与验证

```bash
# 类型检查
pnpm --filter @ceph/algorithms typecheck

# 运行本包全部单元测试
pnpm exec vitest run packages/algorithms

# 代码规范检查
pnpm exec oxlint packages/algorithms
```
