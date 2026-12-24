# konva-ceph — 口腔头影测量分析系统

基于 **React 19 + Konva + Zustand v5 + TanStack Router + Tailwind CSS v4 + shadcn/ui (Base UI)** 的口腔头影测量（Cephalometric Analysis）Web 工作台，采用 **pnpm Workspace Monorepo** 分层架构，内置 **13 种临床分析法**、实时拖拽重算、标尺比例动态换算、多格式导出与自研 **Vite ESM Import Map CDN 插件**。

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
11. [自研 Vite ESM Import Map CDN 插件](#11-自研-vite-esm-import-map-cdn-插件)
12. [已知实现细节与注意事项](#12-已知实现细节与注意事项)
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

---

## 2. Monorepo 架构与依赖边界

```txt
├── pnpm-workspace.yaml              # workspace 声明 + catalog: 统一依赖版本
├── package.json                     # 根脚本 (dev / build / typecheck / test / lint / fmt)
├── vitest.config.ts                 # Vitest 全仓测试配置
├── tsconfig.json                    # 根 TypeScript 配置
├── .oxlintrc.json / .oxfmtrc.json   # Lint 与格式化规范
├── .agents/rules/                   # 架构、模块化、UI 与门禁规范沉淀
├── packages/
│   ├── shared/                      # @ceph/shared —— 零内部依赖基础层
│   │   └── src/
│   │       ├── types/               # IPoint、FileType、konvaEvents、KonvaElement、is
│   │       └── utils/               # randomUUID、base64ToBlob、image2File、url2File、array2Csv
│   ├── canvas-kit/                  # @ceph/canvas-kit —— 零内部依赖纯 2D 计算几何内核（无 DOM / 无 Konva）
│   │   └── src/geometry/
│   │       ├── constants.ts         # Point2D、EPSILON、degToRad、radToDeg、roundTo
│   │       ├── vector.ts            # midpoint、distanceBetweenPoints、vectorAngleDeg、叉积与射线位置分类
│   │       ├── line.ts              # 直线方程、无异常 lineIntersection、垂足、垂距、斜率
│   │       ├── transform.ts         # 2D 旋转、createFrameRotator 参考系预计算
│   │       ├── utils.ts             # 统一导出入口
│   │       └── utils.test.ts        # 17 条几何单测
│   ├── ui/                          # @ceph/ui —— shadcn Base UI + Tailwind CSS v4
│   │   ├── components.json
│   │   └── src/
│   │       ├── base/                # 12 个 @base-ui/react 无头原语封装
│   │       ├── lib/utils.ts         # cn()
│   │       └── styles/globals.css   # @theme inline 语义色 Token
│   └── algorithms/                  # @ceph/algorithms —— 仅依赖 @ceph/canvas-kit（纯无头 ESM，四层编译型 DAG）
│       └── src/
│           ├── types/               # primitives、calibration、geometry-ast、measurement、protocol
│           ├── landmarks/           # catalog.json（58 标志点字典）+ catalog.ts（LandmarkId 强类型派生与校验）
│           ├── calibration/         # index.ts（单一物理标定源 mmPerPx + measureDistanceMm）
│           ├── geometry/            # planes.ts（构造点/解剖平面/参考系 AST）+ primitives.ts（8 个正交测量原语 + Overlay）
│           ├── catalog/             # skeletal / dental / soft-tissue（125 项去重规范测量目录）
│           ├── graph/               # compiler.ts（拓扑排序/环检测/反向索引）+ evaluator.ts（增量求值 + O(N) 重标定）
│           ├── protocols/           # built-in/（13 个自包含临床协议）+ registry.ts（启动完整性校验 + 可插拔常模）
│           ├── engine.ts            # createAnalysisEngine / defaultCephEngine 深模块门面
│           ├── index.ts             # 精简统一导出入口
│           └── __fixtures__/        # 包内自持样例夹具与黄金基线
└── apps/
    └── web/                         # @ceph/web —— 应用装配壳层
        ├── vite.config.ts           # Tailwind v4 + React Compiler + CDN Import Map 插件
        ├── plugins/
        │   └── vite-plugin-cdn-importmap.ts
        └── src/
            ├── main.tsx             # 应用入口（按需动态加载 dev mock adapter）
            ├── App.tsx              # TooltipProvider + RouterProvider + Toaster
            ├── router.tsx           # TanStack Router 路由树 (/, /home, notFound)
            ├── apis/getList.ts      # POST /ceph/measure
            ├── mock/index.ts        # dev/qa 专用 Axios Mock Adapter
            ├── stores/              # Zustand v5 状态层 (canvas-view / ceph-data / selection)
            ├── hooks/               # useCanvasMeasure / useCephUpload / useCephDebugHooks / useDrawGrid / useDrawShape
            ├── services/            # exportCephZip (离屏标注图 + CSV + ZIP 打包)
            ├── components/          # SingleCircle / SingleLine / SingleAngle / SingleText
            ├── layout/
            │   ├── Header/          # ImageActions / BezierLineActions / InteractiveActions / styles.ts
            │   ├── Aside/           # 分析法下拉切换 / AsideTable / AiPicture
            │   └── UserInfo/
            └── pages/
                ├── home/
                │   ├── page.tsx     # 主工作台装配
                │   ├── data/        # temp.json (dev mock 数据)
                │   └── components/  # Stage / BezierLine / RulerOverlay / MeasureAngle / MeasureDistance
                └── result/404/
                    └── page.tsx
```

**单向依赖规则（严格禁止反向依赖或循环依赖）：**

```mermaid
flowchart LR
  shared["@ceph/shared"]
  canvasKit["@ceph/canvas-kit"]
  ui["@ceph/ui"]
  algorithms["@ceph/algorithms"]
  web["@ceph/web"]

  canvasKit --> algorithms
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

# 全仓类型检查（5 个 workspace 包）
pnpm typecheck

# 运行 Vitest 单元测试
pnpm test

# 生产构建（启用自研 Vite ESM Import Map CDN 插件）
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
  participant Header as Header/InteractiveActions
  participant API as axios /dev Mock (/ceph/measure)
  participant Store as Zustand Stores
  participant Stage as Stage & BezierLine (Konva)
  participant Algo as "@ceph/algorithms"
  participant Aside as AsideTable & AiPicture

  User->>Header: 点击上传 X 光片 (image/*)
  Header->>Store: setImgUrl(blobUrl), setLateral(true)
  Header->>API: POST /ceph/measure (multipart/form-data)
  API-->>Header: { point, measure-items, ruler-scaling }
  Header->>Store: setPointList(floorPoints), setTableData(dataList), setRulerScaling(|scaling|), setAlgorithmWay(WestChina)
  Header->>Algo: 500ms 后 calcAllAlgorithms(points, |scaling|)
  Algo-->>Header: cacheMap { "SNA&deg": 82.1, "S-N&mm": 210.5, ... }
  Header->>Store: setCalcAlgorithmsMap(cacheMap), setCache*(快照)
  Store-->>Aside: 原子选择器触发重渲染（按当前 wayKey + unitLength + rulerScaling 派生显示）
  Store-->>Stage: 渲染 X 光底片、标志点圆环、标签与标尺线段

  User->>Stage: 拖拽某个标志点 (onDragMove / onDragEnd)
  Stage->>Store: onDragMove 实时更新 pointList
  Stage->>Algo: onDrop(name) -> getRelativePointsGroup 定位受影响指标并局部重算
  Algo-->>Stage: { "SNA&deg": 83.4, ... }
  Stage->>Store: 合并写入 calcAlgorithmsMap / tableData（若拖拽 ruler1/ruler2 同步更新 rulerScaling）
  Store-->>Aside: AsideTable 自动更新测量值、升降箭头与提示文案
```

### 4.1 初始上传与 Mock 接口

- **入口**：`apps/web/src/main.tsx` 中的 `bootstrap()` 在 `import.meta.env.DEV || VITE_MODE === "development" || VITE_MODE === "qa"` 时动态 `import("./mock")` 并调用 `installDevMockAdapter()`。
- **Mock 实现**（`apps/web/src/mock/index.ts`）：直接替换 Axios 实例 `service.defaults.adapter`，对 `config.url === "/ceph/measure"` 延迟 3000ms 返回 `temp.json` 中的 `mock_table`、`mock_points` 与随机 `ruler-scaling`（`0.2 ~ 0.3`）。生产构建中完全不包含 Mock 代码。
- **响应拦截器**（`apps/web/src/utils/request.ts`）：校验 `res.code === 0`，否则 reject；成功时直接解包返回 `IAxiosResponse<TTableRes>`。
- **上传与写入**（`apps/web/src/layout/Header/components/InteractiveActions.tsx`）：
  1. `handleAnalysisUpload()` 创建隐藏 `<input type="file" accept="image/*">`，校验 `file.type` 属于 `ImageFileTypes`。
  2. `URL.createObjectURL(file)` 同时保存至组件局部 `imgUrl`（供导出 ZIP 使用）与 `useCanvasViewStore.setImgUrl(url)`（供 `Stage` 渲染）。
  3. `fetchFileData(file)` 发起 `POST /ceph/measure`（`timeout: 120000`），同时以定时器推进进度条（dev 40ms/步，prod/qa 120ms/步）。
  4. 收到响应后：
     - 将 `flag: -1 | 0 | 1` 映射为 `tips: { down: "", normal: "", up: "", [keyFlag[flag]]: result_desc }`。
     - 将标志点坐标向下取整写入 `pointList`（保留未取整版本在 `cachePoints`）。
     - 写入 `tableData`、`rulerScaling = Math.abs(rulerScaling)`、默认分析法 `DEFAULT_ALGORITHM_WAY`（`WestChina` / `华西分析法`）。
     - `500ms` 后执行 `calcAllAlgorithms(points, Math.abs(rulerScaling))` 计算全部 13 个分析法的所有指标，写入 `calcAlgorithmsMap` 与 `cacheAlgorithmsMap`。

---

## 5. 几何计算引擎 (`@ceph/canvas-kit`)

位于 `packages/canvas-kit/src/geometry/utils.ts`，全局浮点容差常量 `const EPS = 1e-9`。所有函数均为纯函数，零 UI 依赖。

| 函数 / 符号 | 签名 | 数学原理 | 边界防护 |
| --- | --- | --- | --- |
| `measureAngle` | `(p1, p2, p3, p4) => number` | 向量 $\vec{a} = p_2 - p_1$，$\vec{b} = p_4 - p_3$，返回 $\arccos(\operatorname{clamp}(\frac{\vec{a}\cdot\vec{b}}{|\vec{a}||\vec{b}|}, -1, 1)) \cdot \frac{180}{\pi} \in [0, 180]$ | 任一向量长度 $< \text{EPS}$ 返回 `0`；clamp 防浮点越界 `NaN` |
| `point2PointDistance` | `(Pa, Pb) => number` | 欧氏距离 $\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}$ | — |
| `point2LineDistance` | `(P, Pa, Pb) => number` | 点到直线垂距 $\frac{|(y_2-y_1)x_0 - (x_2-x_1)y_0 + x_2y_1 - y_2x_1|}{\sqrt{(y_2-y_1)^2+(x_2-x_1)^2}}$ | `Pa`/`Pb` 重合（$< \text{EPS}$）退化为 `point2PointDistance(P, Pa)` |
| `point2LineIntersection` | `(P, Pa, Pb) => IPoint` | 直线方程 $Ax+By+C=0$ 的垂足 $(D_x, D_y)$ | $A^2+B^2 < \text{EPS}$ 返回 `{ x: Pa.x, y: Pa.y }` |
| `calculateLineEquation` | `(Pa, Pb) => { A, B, C }` | $A=y_2-y_1,\; B=x_1-x_2,\; C=x_2y_1-x_1y_2$ | — |
| `getLine2LineIntersection` | `(p1, p2, p3, p4) => IPoint` | 克拉默法则求解两直线交点，行列式 $\det = A_1B_2 - A_2B_1$ | $|\det| < \text{EPS}$ 抛出 `"Two Lines Parallel!"` |
| `getSlope` | `(Pa, Pb) => number \| null` | $(y_2 - y_1) / (x_2 - x_1)$ | $|\Delta x| < \text{EPS}$ 返回 `null`（垂直线）；$|\Delta y| < \text{EPS}$ 返回 `0` |
| `getRotatedPoint` | `(x, y, theta) => IPoint` | 标准 2D 逆时针旋转矩阵（`theta` 单位为度） | 无象限分支，全象限与坐标轴一致 |
| `getRotatedPointByPoint` | `(P, Po, theta) => IPoint` | 围绕基准点 `Po` 旋转 `P` 点 `theta` 度 | 内部调用 `getRotatedPoint` |
| `createFrameRotator` | `(Pa, Pb) => (P) => IPoint` | 预计算参考线 `Pa→Pb` 与 `(-1, 0)` 夹角的 `cos`/`sin`，返回可复用旋转闭包 | 避免对多点重复计算三角函数 |
| `getRotatedPointByAngle` | `(P, Pa, Pb) => IPoint` | 委托给 `createFrameRotator(Pa, Pb)(P)` | 同上 |
| `getOriginPointIncludeAngle` | `(Pa, Pb) => number` | `measureAngle((1,0), (0,0), Pa, Pb)` | 继承 `measureAngle` 防护 |
| `getPoint2VectorPosition` | `(P, Pa, Pb) => "left" \| "right" \| Symbol` | 2D 叉积判定点在向量左侧、右侧或共线 (`pointInVectorSymbol`) | 容差带 $[-\text{EPS}, \text{EPS}]$ |
| `getIntersection2VectorPosition` | `(P, Pa, Pb) => "front" \| "back" \| Symbol` | 判定共线交点在有向线段 `Pa→Pb` 的前方、后方或线段内 (`parallelSymbol`) | 两点重合抛出 `"Two Points Coincide!"` |
| `judgeMinusAngle` | `(Pa, Pb) => 1 \| -1` | 依据交点位置判定有向夹角正负号 | — |
| `getRotatedEquationByTheta` | `(Pa, Pb, theta, Po) => { A, B, C }` | 将 `Pb` 绕 `Po` 旋转 `theta`（**弧度**）后生成直线方程 | 与 `calculateLineEquation` 符号一致 |

---

## 6. 头影测量算法引擎 (`@ceph/algorithms`)

### 6.1 四层领域本体 + 编译型 DAG 深模块架构

`@ceph/algorithms` 为零 DOM / 零 Konva 依赖的纯无头 ESM 计算引擎，采用 **四层领域建模 + 预编译有向无环图（DAG）+ 深模块门面**：

- **Layer 1 · 解剖本体与物理标定（`landmarks/` + `calibration/`）**：
  - `landmarks/catalog.json` + `catalog.ts`：58 个解剖与标尺标志点的单一数据源，自动派生 `LandmarkId` 联合类型并在加载期校验分组与示意图坐标。
  - `calibration/index.ts`：以单一 `ResolvedCalibration.mmPerPx` 作为全局物理换算源（支持 `"ruler"` / `"fallback"` / `"direct"` 三种模式），彻底消除标尺刻度与拖拽双重缩放漂移。
- **Layer 2 · 构造几何 AST 与编译型 DAG（`geometry/` + `catalog/` + `graph/`）**：
  - `geometry/planes.ts`：将构造点（`midpoint` / `intersection` / `projection` / `rotated`）、标准解剖平面（显式区分 `MP_GO1_ME` / `MP_GO_ME` / `MP_GO_GN`、`OP`、`HP`）和参考坐标系建模为一等表达式，支持左右朝向侧位片自动镜像归一化及画布 `MetricOverlay` 几何输出。
  - `geometry/primitives.ts`：将原 25 个重叠公式收敛为 8 个正交测量原语 + 结构化 `MetricOutcome`（区分 `ok` / `missing-landmarks` / `uncalibrated` / `degenerate` / `unimplemented`）。
  - `catalog/`：跨 13 个学派去重后的 **125 项规范测量目录**（骨性 72 / 牙性 23 / 软组织 30）。
  - `graph/compiler.ts` + `evaluator.ts`：启动期执行环检测、引用校验与拓扑排序，预编译标志点反向邻接索引，实现 `O(|affected|)` 增量拖拽求值与 `O(N)` 标尺重缩放。
- **Layer 3 · 自包含临床协议与可插拔常模（`protocols/`）**：
  - `protocols/built-in/`：13 个临床学派各自独立声明指标映射、分组、标准均值 ± SD 与临床解读，彻底消除跨学派隐式继承覆盖。
  - `protocols/registry.ts`：注册期强校验无重复键、无未知 `metricId`、无非法标准差，并支持运行时扩展自定义分析协议与多人群常模（`NormativeSetSpec`）。
- **深模块门面（`engine.ts`）**：
  - `createAnalysisEngine()` / `defaultCephEngine` 统一对外暴露 `evaluate`、`updateLandmark`、`updateCalibration`、`getMethodReport`、`getAllMethodReports`、`measureDistanceMm`、`registerProtocol`、`registerNormSet`、`listMethods`、`getLandmarkCatalog`。

### 6.3 全部公式计算规则详解

#### `CommonAlgo` 基础公式

| 类别 | 公式 Key | 输入点元组 | 计算逻辑 |
| --- | --- | --- | --- |
| 角度 | `angleNormal` | `[p1, p2, p3, p4]` | `measureAngle(p1, p2, p3, p4)`（无符号夹角 $[0, 180°]$） |
| 角度 | `center` | `[p1, p2, p3, p4, p5, p6]` | 取 `c1 = mid(p1,p2)`、`c2 = mid(p3,p4)`，算夹角后用交点位置 `judgeMinusAngle` 判正负 |
| 角度 | `reverse` | `[p1, p2, p3, p4]` | 计算夹角后用交点位置判正负；两线平行时返回 `0` |
| 角度 | `rightThan` | `[p1, p2, p3, p4, p5]` | 将 `p1`/`p3` 投影到 `(p4,p5)`，取更靠前（`x` 更大）的点与 `p2` 构成的连线算夹角（如 `Z-Angle&deg`） |
| 角度 | `opAngle` | `[U6, L6, U1, L1, Po, Or]` | 取颌平面 `mid(U6,L6)→mid(U1,L1)` 与眼耳平面 `FH (Po→Or)` 的无符号夹角 |
| 距离 | `distanceLeftSideMinus` | `[dync1, f1, f2]` | 点到直线垂距；按 `getPoint2VectorPosition` 判正负（左侧为负、右侧为正、共线为 `0`） |
| 距离 | `rotatedIntersections4` | `[dync1, dync2, f1, f2]` | 两点投影到 `(f1,f2)` 后算垂足间距，结合 `dync2` 相对 `dync1→foot1` 的左右位置判正负 |
| 距离 | `normal3` | `[dync, f1, f2]` | 无符号点到直线垂距 `point2LineDistance` |
| 距离 | `normal4` | `[dync1, dync2, f1, f2]` | 两点投影到 `(f1,f2)` 后的无符号垂足间距 |
| 距离 | `rotatedVerticalNormal` | `[dync1, dync2, f1, f2]` | 旋转至 `(f1,f2)` 坐标系后取 `|rP2.y - rP1.y|` |
| 比例 | `baseNormalVertical` | `[dync1..4, f1, f2]` | 旋转至 `(f1,f2)` 坐标系，计算 `100 * |rP2.y - rP1.y| / |rP4.y - rP3.y|`（分母 $< 10^{-9}$ 返回 `0`） |

#### 子类扩展公式

| 所属类 | 公式 Key | 输入点元组 | 计算逻辑 |
| --- | --- | --- | --- |
| `PerkingUniversityAlgo` | `angleLeftSideMinus` | `[p1, p2, p3, p4]` | 比较两线斜率：双垂直线返回 `0`；单垂直线返回 `+angle`；`slop1 < slop2` 返回 `-angle`，否则 `+angle` |
| `DownsAlgo` | `normalCenter` | `[p1, p2, p3, p4, p5, p6]` | 取 `c1 = mid(p3,p4)`、`c2 = mid(p5,p6)` 与 `p1→p2` 的无符号夹角 |
| `McNamaraAlgo` | `normal2` | `[p1, p2]` | 两点欧氏距离 |
| `McNamaraAlgo` | `rotatedVerticalLeftMinus` | `[p1, p2, f1, f2]` | 旋转至 `(f1,f2)` 坐标系后取有符号 `rP1.x - rP2.x` |
| `SteinerAlgo` | `handleRotatedHorizontalNormal` | `[dync1, dync2, S, N]` | 旋转至 `S→N` 坐标系后取 `|rP2.x - rP1.x|` |
| `BurstoneAlgo` | `rightSidePoint2Point` | `[G, Sn, _, Pog', Po, Or]` | `G`、`Sn` 旋转至 FH 坐标系，以 `rSn.x - rG.x > 0` 决定夹角正负 |
| `BurstoneAlgo` | `hpNormalVerticalLeftMinus` | `[Pa, Pb, S, N]` | 将 `S` 绕 `N` 旋转 `+7°` 构建 HP 平面，求 `Pa` 到 HP 的投影 `Pi`，返回 `Pb` 到 `(Pi, Pa)` 的垂距 |
| `BurstoneAlgo` | `Wits` | `[A, B, U6, L6, U1, L1]` | 将 `A`、`B` 旋转至颌平面 `mid(U6,L6)→mid(U1,L1)` 坐标系，返回有符号 `rB.x - rA.x` |
| `BurstoneAlgo` | `rateNormal` | `[p1, p2, p3, p4]` | `100 * dist(p1,p2) / dist(p3,p4)`（分母 $< 10^{-9}$ 返回 `0`） |
| `JarabakAlgo` | `ringSummation` | `[p1..p6]` | 三角之和（鞍角 + 关节角 + 下颌角） |
| `TweedAlgo` | `PFH` | `[Ar, Go2, Go1, Me]` | 求 `Ar→Go2` 与 `Go1→Me` 交点 `Pi`，返回 `dist(Ar, Pi)` |
| `TweedAlgo` | `PFH/AFH&Rate` | `[dync, f1, f2, Ar, Go2, Go1, Me]` | `100 * PFH / AFH`（分母 $< 10^{-9}$ 返回 `0`） |
| `WylieAlgo` | `rotatedHorizontalNormal` | `[dync1, dync2, f1, f2]` | 旋转至 `(f1,f2)` 坐标系后取 `|rP2.x - rP1.x|` |
| `WylieAlgo` | `rotatedHorizontalNormalByFH` | `[N, ANS, _, Me, Po, Or]` | 旋转至 FH 坐标系，返回 `100 * |rANS.y - rN.y| / |rMe.y - rN.y|`（分母 $< 10^{-9}$ 返回 `0`） |
| `Shanghai9HospitalAlgo` | `Overjet` | `[U6, L6, U1, L1]` | 旋转至颌平面坐标系后取 `|rU1.x - rL1.x|`（覆盖） |
| `Shanghai9HospitalAlgo` | `Overbite` | `[U6, L6, U1, L1]` | 旋转至颌平面坐标系后取 `|rU1.y - rL1.y|`（覆合） |
| `Shanghai9HospitalAlgo` | `ULL` | `[Stms, Sn, Pog']` | 将 `Stms` 投影到 `(Sn, Pog')` 得 `Pi`，返回 `dist(Pi, Sn)` |

---

## 7. 13 种临床分析法总览

| `Algo` 键名 | 类名 | 中文名 | 指标数 | 特殊 `distanceRate` |
| --- | --- | --- | ---: | --- |
| `WestChina` | `WestChinaAlgo` | 华西分析法 | 36 | — |
| `PerkingUniversity` | `PerkingUniversityAlgo` | 北大分析法 | 16 | — |
| `Downs` | `DownsAlgo` | Downs分析法 | 10 | — |
| `McNamara` | `McNamaraAlgo` | McNamara分析法 | 7 | — |
| `Steiner` | `SteinerAlgo` | Steiner分析法 | 14 | — |
| `Ricketts` | `RickettsAlgo` | Ricketts分析法 | 9 | — |
| `Wylie` | `WylieAlgo` | Wylie分析法 | 10 | `N-ANS/N-Me&rate` |
| `Holdaway` | `HoldawayAlgo` | Holdaway分析法 | 10 | — |
| `Burstone` | `BurstoneAlgo` | Burstone分析法 | 13 | `Sn-Stms/Stmi-Me'&rate`、`Sn-Gn'/C-Gn'&rate`、`G-Sn/Sn-Me'&rate` |
| `Jarabak` | `JarabakAlgo` | Jarabak分析法 | 14 | `S-Ar/Ar-Go'&rate`、`S-N/Go'-Me&rate`、`S-Go'/N-Me&rate` |
| `Tweed` | `TweedAlgo` | Tweed分析法 | 12 | — |
| `SH9Hospital` | `Shanghai9HospitalAlgo` | 九院分析法 | 41 | `S-Go/N-Me&rate`、`SN/GoMe&rate`、`ANS-Me/N-Me&rate`、`ALFH/PLFH&rate` |
| `DoctorLee` | `DoctorLeeAlgo` | 李博分析法 | 8 | — |

> `packages/algorithms/src/index.ts` 同时具名导出全部 13 个 `*Algo`（含 `DoctorLeeAlgo`）及去重后的 `distanceRates: string[]`。

---

## 8. 计算结果如何回写到页面

### 8.1 统一键名格式

所有测量结果以 **`<指标名>&<单位>`** 存储在 `useCephDataStore.calcAlgorithmsMap` 中：
- `&deg`：角度（如 `"SNA&deg"`、`"SNB&deg"`、`"ANB&deg"`、`"FMA&deg"`）
- `&mm`：长度（**内部存未乘比例尺的原始像素距离**；若 `rulerScaling === 0` 则存 `"-"`）
- `&rate`：百分比比例（如 `"PFH/AFH&rate"`、`"S-Go/N-Me&rate"`）

> 特殊派生规则：`ANB&deg` 始终强制计算为 `+(+cacheMap["SNA&deg"] - +cacheMap["SNB&deg"]).toFixed(2)`。

### 8.2 四种触发场景

1. **首次上传完成**：`InteractiveActions.calcAllAlgorithms()` 遍历全部 13 个学派 JSON → 借助 `getAllPointMethodMap(algorithm, instance)` 查找公式名 → 调用 `instance.handleAngle/Distance/Rate` → 写入 `calcAlgorithmsMap` 与快照 `cacheAlgorithmsMap`。
2. **拖拽标志点**（`BezierLine.tsx`）：
   - `onDragMove` 实时更新 `pointList`。
   - `onDrop(name)` 仅调用 `getRelativePointsGroup(pointNames, algorithm)` 计算**受当前标志点影响的指标子集**（增量局部重算，避免每次拖拽重算 13 套全量指标）。
   - 若拖动的是 `ruler1` 或 `ruler2`，同步调用 `useRulerScale(pointList, unitLength)` 更新 `rulerScaling`。
   - 将增量结果合并进 `calcAlgorithmsMap`，同步写 `tableData` 并缓存到 `sessionStorage.getItem("tempTableData")`。
3. **切换分析法**（`Aside/index.tsx`）：仅修改 `algorithmWay`；`AsideTable.tsx` 的 `useEffect` 直接从已算好的 `calcAlgorithmsMap` 中取出当前学派的条目并刷新表格，**无需重跑算法**。
4. **调整标尺刻度**（`BezierLine.tsx` 下拉 `5mm / 10mm / 15mm / 20mm`）：更新 `unitLength`（`0.5 / 1 / 1.5 / 2`）；`AsideTable.tsx` 自动按 `value * unitLength * rulerScaling` 重算 `&mm` 行显示值。

### 8.3 `AsideTable.tsx` 正常范围与异常提示判定

- 标准值列展示：`{item.standard_value} ± {item.standard_deviation}`
- 测量值列判定：
  - `value > standard_value + standard_deviation`：红色向上箭头 (`ArrowUp`) + Tooltip 展示 `tips.up`
  - `value < standard_value - standard_deviation`：绿色向下箭头 (`ArrowDown`) + Tooltip 展示 `tips.down`
  - 处于正常区间内：直接展示保留 2 位小数的数值

---

## 9. 组件间通信与状态管理 (Zustand v5)

已彻底移除 Redux（`@reduxjs/toolkit`、`react-redux`、`<Provider>`），收敛为 3 个强类型 Zustand store，全部通过原子选择器 `useStore((s) => s.field)` 订阅：

| Store | 文件 | 核心状态 | 主要写入方 | 主要读取方 |
| --- | --- | --- | --- | --- |
| `useCanvasViewStore` | `apps/web/src/stores/canvas-view.ts` | `contrast`、`brightness`、`scaleX`、`rotate`、`named`、`major`、`support`、`outline`、`lateral`、`distance`、`angle`、`imgUrl`、`isReset`、`loadCount` | `ImageActions`、`BezierLineActions`、`InteractiveActions`、`Stage`、`Measure*` | `Stage`、`BezierLine`、`MeasureAngle`、`MeasureDistance` |
| `useCephDataStore` | `apps/web/src/stores/ceph-data.ts` | `pointList`、`lineList`、`rulerScaling`、`unitLength`、`tableData`、`algorithmWay`、`calcAlgorithmsMap`、`cache*` | `InteractiveActions`、`BezierLine`、`Aside`、`AsideTable` | `BezierLine`、`Aside`、`AsideTable`、`InteractiveActions`、`SingleLine` |
| `useSelectionStore` | `apps/web/src/stores/selection.ts` | `selectPointKey`（默认 `"A"`） | `BezierLine` (`onMouseOver`) | `AiPicture`（右侧标志点图解） |

**非 Store 通信通道：**
- **Konva 缩放同步**：`Stage.tsx` 持有 `BezierLineRef`，在滚轮缩放 / 自适应缩放时通过 `useImperativeHandle` 暴露的 `setTemp` 触发 `BezierLine` 反向缩放标签与圆点。
- **测量模式拖拽锁**：`MeasureAngle` / `MeasureDistance` 通过 `setLayerDraggable(boolean)` prop 临时锁定画布拖动。
- **开发调试钩子**（仅 `development`/`qa`）：`BezierLine.tsx` 在卸载前挂载 `window.__ceph_getAllPoint()` 与 `window.__ceph_setPoint(name, x, y)`。

---

## 10. 坐标变换、标尺换算与导出链路

- **画布变换**：`Stage.tsx` 将底片 `<Image>` 与 `<BezierLine />` 放入同一个 `<Group scaleX={scaleX} rotation={rotate} offset={...}>`，因此镜像翻转与 90° 旋转会同步作用在标志点上；`BezierLine` 对标签、圆点半径（`4 / scale`）、字号（`20 / scale`）和标尺 `<Html>` 下拉框做反向缩放，保证 UI 永远正向清晰。
- **标尺比例**（`apps/web/src/hooks/useRulerScale.ts`）：以 `ruler1`、`ruler2` 的垂直像素差 `|r2.y - r1.y|` 计算 `(unitLength * 10) / rulerScale`。
- **导出压缩包**（`InteractiveActions.tsx` → `downloadZip()`）：
  1. 离屏 `<canvas>` 绘制带标志点圆点与红色名称标签的标注图。
  2. 为 13 个分析法及「坐标版」（以 `N` 点为原点平移 `translate2NOriginPoint`）生成带 UTF-8 BOM 的 RFC 4180 CSV（`packages/shared/src/utils/array2Csv.ts`）。
  3. 使用 `JSZip` 打包为 `头影测量_<uuid>.zip`，包含：
     - `分析法/<分析法名>.csv`
     - `xray_头颅侧位定位片.<ext>`（原图）
     - `xray_头颅侧位定位片_Landmark.<ext>`（标注图）

---

## 11. 自研 Vite ESM Import Map CDN 插件

位于 `apps/web/plugins/vite-plugin-cdn-importmap.ts`：

- **`vite dev`**：插件不生效（`apply: "build"`），所有依赖直接读取本地 `node_modules`，无外部网络依赖。
- **`vite build`**：
  1. 动态读取 `node_modules/<pkg>/package.json` 的精确版本号（确保 CDN 版本永不与 lockfile 漂移）。
  2. 通过 `rolldownOptions.external` 将公共库剔出主包。
  3. 自动在 `dist/index.html` 的 `<head>` 顶部注入 `<script type="importmap">` 与 `<link rel="modulepreload">`。
  4. 对依赖 React 的库（`zustand`、`@tanstack/react-router`）自动附加 `?external=react,react-dom`，确保浏览器端共享唯一 React 实例。

当前外置的 12 个公共库（默认 `https://esm.sh`，仅 `vite build` 生效，`vite dev` 使用本地 `node_modules`）：
- `react`（含 `jsx-runtime`、`jsx-dev-runtime`、`compiler-runtime`）
- `react-dom`（含 `client`）
- `zustand`（`?external=react,react-dom`）
- `konva`
- `react-konva`（`?external=react,react-dom,konva`）
- `react-konva-utils`（`?external=react,react-dom,konva,react-konva`）
- `use-image`（`?external=react`）
- `axios`
- `jszip`
- `@tanstack/react-router`（`?external=react,react-dom`）
- `@base-ui/react`（含 11 个实际使用的子路径，`?external=react,react-dom`）
- `lucide-react`（`?external=react`）

> 将 `react-konva`、`react-konva-utils`、`use-image`、`react/compiler-runtime`、`@base-ui/react`、`lucide-react`、`@tanstack/react-router` 与 `zustand` 一并外置并声明 `?external=...`，彻底避免了 CJS `require("react")` 报错与 `Konva` 多实例冲突。

---

## 12. 已知实现细节与注意事项

为便于后续维护与排查，记录当前保留的边界特性：

1. **`SH9Hospital` 中的 `"ALFH/PLFH&rate"`**：在 `Shanghai9hospital.json` 中存在标准值定义，但原实现未提供明确公式定义，当前保持未映射（显示 `"-"`），待临床口径确认后再补充。
2. **命名拼写保留**：`PerkingUniversity`（MethodId / JSON 文件名）为历史命名，保留以维持向后兼容。

> 历史已知问题（`useRulerScale` 仅取垂直 `y` 差值、`BezierLine.onDrop` 旧闭包读取、`InteractiveActions.downloadZip()` 非 `&mm` 误缩放及初始描述陈旧、`let count = 0` 渲染重置、跨学派同名指标覆盖、条件调用 `useEffect`）均已在本次重构中彻底修复。

---

## 13. 规范与质量门禁

仓库根目录 `.agents/rules/` 沉淀了 4 份工程规范：

- [file-size-and-modularity.md](./.agents/rules/file-size-and-modularity.md) —— 单文件 ≤ 500 行、moduleful `A/B` 命名与伴生测试
- [architecture.md](./.agents/rules/architecture.md) —— 单向依赖边界、Zustand 原子选择器、React 19 / React Compiler 约定
- [ui-components.md](./.agents/rules/ui-components.md) —— `@ceph/ui` Base UI 原语、`cva` 变体与 Tailwind CSS v4 语义 Token
- [testing-and-gates.md](./.agents/rules/testing-and-gates.md) —— 提交前必跑门禁（`pre-commit` / `typecheck` / `test` / `build`）

当前基线门禁状态：
- `tsc --noEmit`（5 个包）：**0 errors**
- `oxlint --quiet`（96 文件 / 199 规则）：**0 errors**
- `vitest run`：**29/29 通过**
- `vite build`：**0 warnings，主包 634.88 kB（gzip: 199.33 kB）**
