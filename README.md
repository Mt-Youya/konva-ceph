# konva-ceph — 口腔头影测量分析系统

基于 **React 19 + Konva + Zustand v5 + TanStack Router + Tailwind CSS v4 + shadcn/ui (Base UI)** 的口腔头影测量（Cephalometric Analysis）Web 工作台，采用 **pnpm Workspace Monorepo** 分层架构，内置 **13 种临床分析法**、**编译型增量 DAG 算法引擎**、实时拖拽重算、标尺比例动态换算、多格式导出与自研 **shipmap CDN Import Map 插件**。

---

## 目录

1. [项目定位与技术栈](#1-项目定位与技术栈)
2. [Monorepo 架构与依赖边界](#2-monorepo-架构与依赖边界)
3. [快速开始与常用命令](#3-快速开始与常用命令)
4. [核心数据流与端到端通信全景](#4-核心数据流与端到端通信全景)
5. [几何计算引擎 (`@ceph/canvas-kit`)](#5-几何计算引擎-cephcanvas-kit)
6. [头影测量算法引擎 (`@ceph/algorithms`)](#6-头影测量算法引擎-cephalgorithms)
7. [13 种临床分析法总览](#7-13-种临床分析法总览)
8. [计算结果如何回写到页面](#8-计算结果如何回写到页面)
9. [组件间通信与状态管理 (Zustand v5)](#9-组件间通信与状态管理-zustand-v5)
10. [坐标变换、标尺换算与导出链路](#10-坐标变换标尺换算与导出链路)
11. [自研 shipmap CDN Import Map 插件](#11-自研-shipmap-cdn-import-map-插件)
12. [已知实现细节与部署说明](#12-已知实现细节与部署说明)
13. [规范与质量门禁](#13-规范与质量门禁)

---

## 1. 项目定位与技术栈

| 领域 | 选型 | 说明 |
| --- | --- | --- |
| 包管理 / 构建 | **pnpm 12** (`catalog:`) + **Vite 8** (Rolldown) | 统一依赖版本管理，全量 ESM 打包 |
| UI 与渲染 | **React 19.3** + **React Compiler 1.0** + **Konva 10** (`react-konva`) | 画布交互 + 标注 + 自由测量 |
| 样式与组件库 | **Tailwind CSS v4** + **shadcn/ui (`@base-ui/react`)** + **lucide-react** | 封装于 `@ceph/ui`，无 `styled-components` / `antd` |
| 状态管理 | **Zustand v5** | 3 个领域 store，原子选择器订阅 |
| 路由 | **TanStack Router** | 代码式类型安全路由 (`apps/web/src/router.tsx`) |
| HTTP / Mock | **Axios** + 纯 TS dev-only adapter stub | 无 `mockjs` / `eval`，仅 `dev`/`qa` 动态加载 |
| 导出 | **JSZip** + 零依赖 UTF-8 BOM CSV (`array2Csv.ts`) | 已移除存在历史 CVE 的 `xlsx@0.18.5` |
| 测试与质量 | **Vitest 5** + **TypeScript 7** + **oxlint** + **oxfmt** | 提交前全仓门禁 |
| 部署 | **Cloudflare Workers Static Assets** | 根目录 [wrangler.jsonc](./wrangler.jsonc) 指向 `apps/web/dist` |

---

## 2. Monorepo 架构与依赖边界

```txt
├── pnpm-workspace.yaml              # workspace 声明 + catalog: 统一依赖版本
├── package.json                     # 根脚本 (dev / build / typecheck / test / lint / fmt)
├── wrangler.jsonc                   # Cloudflare Workers Static Assets 部署配置
├── vitest.config.ts                 # Vitest 全仓测试配置
├── tsconfig.json                    # 根 TypeScript 配置
├── .oxlintrc.json / .oxfmtrc.json   # Lint 与格式化规范
├── .node-version                    # Node 26
├── .agents/rules/                   # 架构、模块化、UI 与门禁规范沉淀
├── packages/
│   ├── shared/                      # @ceph/shared —— 零内部依赖基础层
│   │   └── src/
│   │       ├── types/               # FileType、KonvaElement、canvasCtx、is、konvaEvents
│   │       └── utils/               # randomUUID、base64ToBlob、image2File、url2File、array2Csv、konvaEvents
│   ├── canvas-kit/                  # @ceph/canvas-kit —— 零内部依赖纯 2D 计算几何内核（无 DOM / 无 Konva）
│   │   └── src/geometry/
│   │       ├── constants.ts         # Point2D、IPoint、EPSILON、degToRad、radToDeg、roundTo
│   │       ├── vector.ts            # midpoint、distanceBetweenPoints、vectorAngleDeg、叉积与线段位置分类
│   │       ├── line.ts              # toLineEquation、lineIntersection、projectPointOntoLine、distancePointToLine、lineSlope
│   │       ├── transform.ts         # rotatePointDeg、rotatePointAroundDeg、createFrameRotator 等
│   │       ├── utils.ts             # 统一导出入口
│   │       └── utils.test.ts        # 几何单元测试
│   ├── ui/                          # @ceph/ui —— shadcn Base UI + Tailwind CSS v4
│   │   ├── components.json
│   │   └── src/
│   │       ├── base/                # 12 个 @base-ui/react 无头原语封装
│   │       ├── lib/utils.ts         # cn()
│   │       └── styles/globals.css   # @theme inline 语义色 Token
│   ├── algorithms/                  # @ceph/algorithms —— 仅依赖 @ceph/canvas-kit（纯无头 ESM，四层编译型 DAG）
│   │   ├── README.md                # 算法引擎详细设计文档
│   │   └── src/
│   │       ├── types/               # primitives、calibration、geometry-ast、measurement、protocol
│   │       ├── landmarks/           # catalog.json（58 标志点字典）+ catalog.ts（LandmarkId 派生与校验）
│   │       ├── calibration/         # 单一物理标定源 mmPerPx + measureDistanceMm
│   │       ├── geometry/            # planes.ts（构造点/解剖平面/参考系 AST）+ primitives.ts（8 个正交测量原语 + Overlay）
│   │       ├── catalog/             # skeletal / dental / soft-tissue（125 项去重规范测量目录）
│   │       ├── graph/               # compiler.ts（拓扑排序/环检测/反向索引）+ evaluator.ts（增量求值 + O(N) 重标定）
│   │       ├── protocols/           # built-in/（13 个自包含临床协议）+ registry.ts（校验 + 可插拔常模）
│   │       ├── engine.ts            # createAnalysisEngine / defaultCephEngine 深模块门面
│   │       ├── index.ts             # 统一导出入口
│   │       └── __fixtures__/        # 样例夹具与黄金基线
│   └── explainer/                   # @ceph/explainer —— 算法原理可视化讲解场景包
│       └── src/
│           ├── ExplainerStage.tsx
│           ├── scenes/              # Chapter1–Chapter8 讲解场景 + SkullStage
│           ├── simulation.ts
│           └── storyboard.ts
└── apps/
    ├── web/                         # @ceph/web —— 主工作台应用装配壳层
    │   ├── vite.config.ts           # Tailwind v4 + React Compiler + shipmap 插件
    │   ├── plugins/shipmap/         # 自研跨构建工具 CDN Import Map 插件
    │   └── src/
    │       ├── main.tsx             # 应用入口（按需动态加载 dev mock adapter）
    │       ├── App.tsx              # TooltipProvider + RouterProvider + Toaster
    │       ├── router.tsx           # TanStack Router 路由树
    │       ├── apis/getList.ts      # POST /ceph/measure
    │       ├── mock/index.ts        # dev/qa 专用 Axios Mock Adapter
    │       ├── stores/              # Zustand v5 状态层 (canvas-view / ceph-data / selection)
    │       ├── hooks/               # useCanvasMeasure / useCephUpload / useCephDebugHooks / useDrawGrid / useDrawShape
    │       ├── services/            # exportCephZip.ts（离屏标注图 + CSV + ZIP 打包）
    │       ├── components/          # SingleCircle / SingleLine / SingleAngle
    │       ├── layout/
    │       │   ├── Header/          # ImageActions / BezierLineActions / InteractiveActions / styles.ts
    │       │   ├── Aside/           # 分析法下拉切换 / AsideTable / AiPicture
    │       │   └── UserInfo/
    │       └── pages/
    │           ├── home/            # Stage / BezierLine / RulerOverlay / MeasureAngle / MeasureDistance
    │           ├── demo/            # 算法演示页
    │           └── result/404/      # 404 页面
    ├── hyperframes/                 # 讲解动画 HTML 合成工程
    └── video/                       # Remotion 视频渲染工程
```

**核心单向依赖规则（禁止反向依赖或循环依赖）：**

```mermaid
flowchart LR
  shared["@ceph/shared"]
  canvasKit["@ceph/canvas-kit"]
  ui["@ceph/ui"]
  algorithms["@ceph/algorithms"]
  explainer["@ceph/explainer"]
  web["@ceph/web"]

  canvasKit --> algorithms
  algorithms --> explainer
  shared --> web
  canvasKit --> web
  algorithms --> web
  ui --> web
```

---

## 3. 快速开始与常用命令

> 环境要求：Node.js `>= 26`，pnpm `>= 12`

```bash
# 安装依赖
pnpm install

# 启动开发服务器（本地 node_modules + dev mock adapter，端口 8080）
pnpm dev

# 全仓类型检查
pnpm typecheck

# 运行 Vitest 单元测试
pnpm test

# 生产构建（启用 shipmap CDN Import Map 插件）
pnpm build

# 格式化 + Lint 自动修复
pnpm pre-commit

# 仅检查 oxlint / oxfmt
pnpm exec oxlint --quiet
pnpm fmt:check
```

---

## 4. 核心数据流与端到端通信全景

```mermaid
sequenceDiagram
  autonumber
  actor User as 用户
  participant Upload as useCephUpload / InteractiveActions
  participant API as axios /dev Mock (/ceph/measure)
  participant Store as useCephDataStore
  participant Engine as defaultCephEngine (@ceph/algorithms)
  participant Stage as Stage & BezierLine (Konva)
  participant Aside as AsideTable & AiPicture

  User->>Upload: 点击上传 X 光片 (image/*)
  Upload->>API: POST /ceph/measure (multipart/form-data)
  API-->>Upload: { point, measure-items, ruler-scaling }
  Upload->>Store: initializeAnalysis(points, rulerScaling)
  Store->>Engine: evaluate({ points, calibrationFromBaseline(|scaling|, 10) })
  Engine-->>Store: 不可变 AnalysisSnapshot
  Store-->>Stage: 渲染 X 光底片、标志点圆环、标签与标尺线段
  Store-->>Aside: getMethodReport(snapshot, algorithmWay.key) 派生表格

  User->>Stage: 拖拽某个标志点 (onDragMove / onDragEnd)
  Stage->>Store: updateLandmark(index, x, y) 实时更新 pointList
  Stage->>Store: commitLandmarkDrag(name)
  Store->>Engine: updateLandmark(snapshot, name, { x, y })（O(|affected|) 增量重算）
  Engine-->>Store: 新的 AnalysisSnapshot（拖拽 ruler1/ruler2 时自动切换 ruler 模式重标定）
  Store-->>Aside: 自动更新测量值、升降箭头与临床解读文案
```

### 4.1 初始上传与 Mock 接口

- **入口**：`apps/web/src/main.tsx` 在 `import.meta.env.DEV || VITE_MODE === "development" || VITE_MODE === "qa"` 时动态 `import("./mock")` 并调用 `installDevMockAdapter()`。
- **Mock 实现**（`apps/web/src/mock/index.ts`）：直接替换 Axios 实例 `service.defaults.adapter`，对 `/ceph/measure` 延迟返回模拟的 `point`、`measure-items` 与 `ruler-scaling`。生产构建不包含 Mock 代码。
- **上传逻辑**（`apps/web/src/hooks/useCephUpload.ts`）：
  1. 校验 `file.type` 属于 `ImageFileTypes`，通过 `URL.createObjectURL(file)` 生成本地预览 URL 并写入 `useCanvasViewStore`。
  2. 发起 `POST /ceph/measure`，按环境步长推进进度条。
  3. 成功后调用 `useCephDataStore.initializeAnalysis(data.point, data["ruler-scaling"])`，将坐标向下取整并调用 `defaultCephEngine.evaluate(...)` 生成不可变 `snapshot`（同时缓存 `cachePoints` 与 `cacheSnapshot` 供一键还原）。

---

## 5. 几何计算引擎 (`@ceph/canvas-kit`)

位于 `packages/canvas-kit/src/geometry/`（统一由 `utils.ts` 导出），全局浮点容差常量 `EPSILON = 1e-9`。所有函数均为纯函数，零 DOM / Konva 依赖。

| 文件 | 函数 / 符号 | 签名 | 说明 |
| --- | --- | --- | --- |
| `constants.ts` | `EPSILON` | `1e-9` | 全局浮点容差常量 |
| `constants.ts` | `degToRad` / `radToDeg` | `(number) => number` | 角度 / 弧度互转 |
| `constants.ts` | `roundTo` | `(value, decimals = 2) => number` | 四舍五入并规范化 `-0` 为 `0` |
| `vector.ts` | `midpoint` | `(a, b) => Point2D` | 两点中点 |
| `vector.ts` | `distanceBetweenPoints` | `(pa, pb) => number` | 欧氏距离 |
| `vector.ts` | `vectorAngleDeg` | `(p1, p2, p3, p4) => number` | 向量夹角 $[0, 180°]$；退化向量返回 `0`，clamp 防 `NaN` |
| `vector.ts` | `pointSideOfVector` | `(p, pa, pb) => "left" \| "right" \| "collinear"` | 2D 叉积判定点相对有向线段的方位 |
| `vector.ts` | `pointPositionOnSegment` | `(p, pa, pb) => "before" \| "on" \| "after" \| null` | 共线点在线段前/中/后的位置；重合返回 `null` |
| `vector.ts` | `signedAngleSign` | `(posA, posB) => 1 \| -1` | 依据交点在线段上的位置判定有向夹角符号 |
| `line.ts` | `toLineEquation` | `(pa, pb) => { A, B, C }` | 一般式直线方程 $Ax + By + C = 0$ |
| `line.ts` | `distancePointToLine` | `(p, pa, pb) => number` | 点到直线垂距；`pa`/`pb` 重合时退化为到 `pa` 的距离 |
| `line.ts` | `projectPointOntoLine` | `(p, pa, pb) => Point2D` | 点在直线上的正交垂足；重合时返回 `pa` |
| `line.ts` | `lineSlope` | `(pa, pb) => number \| null` | 直线斜率；垂直线（$|\Delta x| < \text{EPSILON}$）返回 `null`，水平线返回 `0` |
| `line.ts` | `lineIntersection` | `(p1, p2, p3, p4) => Point2D \| null` | 克拉默法则求两直线交点；平行或退化返回 `null`（无异常） |
| `transform.ts` | `rotatePointDeg` | `(x, y, thetaDegrees) => Point2D` | 绕原点逆时针旋转（度） |
| `transform.ts` | `rotatePointAroundDeg` | `(p, po, thetaDegrees) => Point2D` | 绕基准点 `po` 逆时针旋转（度） |
| `transform.ts` | `angleFromNegativeXAxisDeg` | `(pa, pb) => number` | 参考线与负 X 轴 $(-1, 0)$ 的夹角（度） |
| `transform.ts` | `createFrameRotator` | `(pa, pb) => (p) => Point2D` | 预计算参考系旋转 `cos`/`sin`，返回可复用闭包 |
| `transform.ts` | `rotatePointToFrame` | `(p, pa, pb) => Point2D` | 单点旋转至 `(pa → pb)` 参考系（委托给 `createFrameRotator`） |
| `transform.ts` | `rotatedLineEquationRad` | `(pa, pb, thetaRadians, po) => LineEquation` | 将 `pb` 绕 `po` 旋转 `thetaRadians`（弧度）后构建直线方程 |

---

## 6. 头影测量算法引擎 (`@ceph/algorithms`)

详细设计与扩展指南见 [packages/algorithms/README.md](./packages/algorithms/README.md)。

### 四层领域本体 + 编译型 DAG 深模块架构

- **Layer 1 · 解剖本体与物理标定（`landmarks/` + `calibration/`）**
  - `landmarks/catalog.json` + `catalog.ts`：58 个解剖与标尺标志点的单一数据源，自动派生 `LandmarkId` 联合类型并在加载期校验。
  - `calibration/index.ts`：单一物理换算源 `ResolvedCalibration.mmPerPx`（支持 `"ruler"` / `"fallback"` / `"direct"` 三种模式），避免标尺刻度与拖拽双重缩放漂移。
- **Layer 2 · 构造几何 AST 与编译型 DAG（`geometry/` + `catalog/` + `graph/`）**
  - `geometry/planes.ts`：将构造点（`mid` / `intersect` / `proj` / `rot`）、解剖平面和参考坐标系建模为一等表达式。
  - `geometry/primitives.ts`：8 个正交测量原语 + 结构化 `MetricOutcome`（`ok` / `missing-landmarks` / `uncalibrated` / `degenerate` / `unimplemented`），支持左右朝向侧位片镜像归一化与 `MetricOverlay` 辅助线输出。
  - `catalog/`：跨 13 个学派去重后的 **125 项规范测量目录**（骨性 72 / 牙性 23 / 软组织 30）。
  - `graph/compiler.ts` + `evaluator.ts`：Kahn 拓扑排序、环检测、引用校验与标志点反向邻接索引，支持 `O(|affected|)` 增量拖拽求值与 `O(N)` 标尺重缩放。
- **Layer 3 · 自包含临床协议与可插拔常模（`protocols/`）**
  - `protocols/built-in/`：13 个独立声明的临床分析协议，消除跨学派隐式覆盖。
  - `protocols/registry.ts`：注册期校验无重复键、无悬空 `metricId`，支持运行时注册自定义协议与多人群常模（`NormativeSetSpec`）。
- **深模块门面（`engine.ts`）**
  - `createAnalysisEngine()` / `defaultCephEngine` 暴露：`evaluate`、`updateLandmark`、`updateCalibration`、`getMethodReport`、`getAllMethodReports`、`measureDistanceMm`、`getAffectedMetrics`、`registerProtocol`、`registerNormSet`、`listMethods`、`listNormSets`、`getLandmarkCatalog`。

---

## 7. 13 种临床分析法总览

| `MethodId` | 展示名称 | 导出名称 | 协议文件 | 指标数 |
| --- | --- | --- | --- | ---: |
| `WestChina` | 华西分析法 | 华西分析法 | `west-china.ts` | 36 |
| `PerkingUniversity` | 北大分析法 | 北大分析法 | `peking-university.ts` | 16 |
| `Downs` | Downs分析法 | Downs分析法 | `downs.ts` | 10 |
| `McNamara` | McNamara分析法 | McNamara分析法 | `mcnamara.ts` | 7 |
| `Steiner` | Steiner分析法 | Steiner分析法 | `steiner.ts` | 14 |
| `Ricketts` | Ricketts分析法 | Ricketts分析法 | `ricketts.ts` | 9 |
| `Wylie` | Wylie分析法 | Wylie分析法 | `wylie.ts` | 10 |
| `Holdaway` | Holdaway分析法 | Holdaway分析法 | `holdaway.ts` | 10 |
| `Burstone` | Burstone分析法 | Burstone分析法 | `burstone.ts` | 13 |
| `Jarabak` | Jarabak分析法 | Jarabak分析法 | `jarabak.ts` | 14 |
| `Tweed` | Tweed分析法 | Tweed分析法 | `tweed.ts` | 12 |
| `SH9Hospital` | 九院分析法 | 上海九院分析法 | `sh9-hospital.ts` | 41 |
| `DoctorLee` | 李博分析法 | 李博分析法 | `doctor-lee.ts` | 8 |

> `SH9Hospital` 中的 `ALFH/PLFH&rate` 在目录中显式声明为 `unimplemented`，返回 `value: "-"` 及原因说明，待临床口径确认后补充公式即可生效。

---

## 8. 计算结果如何回写到页面

所有临床报表都由 `useCephDataStore.snapshot` 通过 `defaultCephEngine.getMethodReport(snapshot, methodId)` **即时派生**，不再在 Store 中冗余维护平铺的 `calcAlgorithmsMap` 与 `tableData`。

1. **首次上传完成**：`useCephUpload` 调用 `initializeAnalysis(data.point, data["ruler-scaling"])`，内部以 `calibrationFromBaseline` 构造标定并执行 `defaultCephEngine.evaluate(...)` 生成不可变 `snapshot`。
2. **拖拽标志点**（`BezierLine.tsx`）：
   - `onDragMove` 调用 `updateLandmark(index, x, y)` 实时更新 `pointList`。
   - `onDragEnd` 调用 `commitLandmarkDrag(name)`，内部调用 `defaultCephEngine.updateLandmark(...)` 沿 DAG 反向索引做 `O(|affected|)` 局部重算。
   - 若拖动的是 `ruler1` 或 `ruler2`，引擎自动切换为 `"ruler"` 模式并触发 `O(N)` 线性指标重标定。
3. **切换分析法**（`Aside/index.tsx`）：仅修改 `algorithmWay`，`AsideTable.tsx` 重新调用 `getMethodReport(snapshot, algorithmWay.key)` 渲染对应协议行，无需重跑算法。
4. **调整标尺刻度**（`RulerOverlay.tsx`）：调用 `setReferenceMm(referenceMm)`，内部通过 `defaultCephEngine.updateCalibration(...)` 执行 `O(N)` 重标定。
5. **异常判定与提示**：`MethodReportRow` 直接提供 `value`、`standardText`（`mean ± sd`）、`status`（`"up" | "normal" | "down"`）和 `interpretation`，`AsideTable.tsx` 根据 `status` 展示红色向上箭头 (`ArrowUp`)、绿色向下箭头 (`ArrowDown`) 或正常数值及 Tooltip 文案。

---

## 9. 组件间通信与状态管理 (Zustand v5)

收敛为 3 个强类型 Zustand store，全部通过原子选择器 `useStore((s) => s.field)` 订阅：

| Store | 文件 | 核心状态 | 主要 Action |
| --- | --- | --- | --- |
| `useCanvasViewStore` | `apps/web/src/stores/canvas-view.ts` | `contrast`、`brightness`、`scaleX`、`rotate`、`named`、`major`、`support`、`outline`、`lateral`、`distance`、`angle`、`imgUrl`、`isReset`、`loadCount` | 视图开关与画布变换 setter |
| `useCephDataStore` | `apps/web/src/stores/ceph-data.ts` | `pointList`、`lineList`、`referenceMm`、`algorithmWay`、`snapshot`、`cachePoints`、`cacheSnapshot` | `initializeAnalysis`、`updateLandmark`、`commitLandmarkDrag`、`setLandmarkByName`、`setReferenceMm`、`restoreSnapshot`、`resetData` |
| `useSelectionStore` | `apps/web/src/stores/selection.ts` | `selectPointKey`（默认 `"A"`） | 更新悬停/选中的标志点以联动右侧 `AiPicture` 图解 |

**非 Store 通信通道：**
- **Konva 缩放同步**：`Stage.tsx` 持有 `BezierLineRef`，在滚轮缩放 / 自适应缩放时通过 `useImperativeHandle` 触发 `BezierLine` 反向缩放标签与圆点。
- **测量模式拖拽锁**：`MeasureAngle` / `MeasureDistance` 通过 `setLayerDraggable(boolean)` prop 临时锁定画布拖动。
- **开发调试钩子**（仅 `development`/`qa`）：`useCephDebugHooks.ts` 挂载 `window.__ceph_getAllPoint()` 与 `window.__ceph_setPoint(name, x, y)`。

---

## 10. 坐标变换、标尺换算与导出链路

- **画布变换**：`Stage.tsx` 将底片 `<Image>` 与 `<BezierLine />` 放入同一个 `<Group scaleX={scaleX} rotation={rotate} offset={...}>`，镜像翻转与旋转会同步作用在标志点上；`BezierLine` 对标签、圆点半径与字号做反向缩放，保证 UI 永远正向清晰。
- **自由测距与标尺**：`useCanvasMeasure.ts` 与 `RulerOverlay.tsx` 均复用 `snapshot.calibration` 的同一 `mmPerPx` 口径（`defaultCephEngine.measureDistanceMm`）。
- **导出压缩包**（`apps/web/src/services/exportCephZip.ts`）：
  1. 离屏 `<canvas>` 绘制带标志点圆点与红色名称标签的标注图。
  2. 调用 `defaultCephEngine.getAllMethodReports(snapshot)` 生成 13 个分析法表，并额外生成以 `N` 点为原点的「坐标版」表。
  3. 使用 `arrayToCsvSheets` 生成带 UTF-8 BOM 的 CSV，`JSZip` 打包为 `头影测量_<uuid>.zip`：
     - `分析法/<exportLabel>.csv`
     - `分析法/坐标版.csv`
     - `xray_头颅侧位定位片.<ext>`（原图）
     - `xray_头颅侧位定位片_Landmark.<ext>`（标注图）

---

## 11. 自研 shipmap CDN Import Map 插件

位于 `apps/web/plugins/shipmap/`，详细说明见 [README.zh-CN.md](./apps/web/plugins/shipmap/README.zh-CN.md)。

- **`vite dev`**：直接读取本地 `node_modules`，无外部网络依赖。
- **`vite build`**：通过 `shipmap.vite(...)` 读取已安装依赖的精确版本号，外置公共库并向 `dist/index.html` 自动注入 `<script type="importmap">` 与 `<link rel="modulepreload">`（默认 `cdnBase: "https://esm.sh"`）。

当前外置的 12 个公共库（配置见 [apps/web/vite.config.ts](./apps/web/vite.config.ts)）：
- `react`（含 `jsx-runtime`、`jsx-dev-runtime`、`compiler-runtime`）
- `react-dom`（含 `client`）
- `zustand`（`?external=react,react-dom`）
- `konva`（`mapSubpathPrefix: true`）
- `react-konva`（`?external=react,react-dom,konva`）
- `react-konva-utils`（`?external=react,react-dom,konva,react-konva`）
- `use-image`（`?external=react`）
- `axios`
- `jszip`
- `@tanstack/react-router`（`?external=react,react-dom`）
- `@base-ui/react`（11 个实际使用的子路径，`?external=react,react-dom`）
- `lucide-react`（`?external=react`）

---

## 12. 已知实现细节与部署说明

1. **`SH9Hospital` 中的 `ALFH/PLFH&rate`**：目前显式声明为 `unimplemented`，返回 `value: "-"` 及原因说明，待临床口径确认后再补充。
2. **命名拼写保留**：`PerkingUniversity`（`MethodId` 键名）为历史命名，保留以维持向后兼容（协议文件已为 `peking-university.ts`）。
3. **Cloudflare 部署**：根目录已提供 [wrangler.jsonc](./wrangler.jsonc)，将 `apps/web/dist` 作为静态资源 Worker（SPA 模式）部署。由于仓库是 pnpm monorepo（含 `workspace:*` 与 `catalog:`），请在 Cloudflare Build 配置中保持 **Root directory 为 `/`**，使用 `pnpm build` 构建、`npx wrangler deploy` 部署。

---

## 13. 规范与质量门禁

仓库根目录 `.agents/rules/` 沉淀了 4 份工程规范：

- [file-size-and-modularity.md](./.agents/rules/file-size-and-modularity.md) —— 单文件 ≤ 500 行、moduleful `A/B` 命名与伴生测试
- [architecture.md](./.agents/rules/architecture.md) —— 单向依赖边界、Zustand 原子选择器、React 19 / React Compiler 约定
- [ui-components.md](./.agents/rules/ui-components.md) —— `@ceph/ui` Base UI 原语、`cva` 变体与 Tailwind CSS v4 语义 Token
- [testing-and-gates.md](./.agents/rules/testing-and-gates.md) —— 提交前必跑门禁（`pre-commit` / `typecheck` / `test` / `build`）
