---
name: architecture
description: Monorepo 单向依赖边界、Zustand 原子选择器、React 19 / React Compiler 与明确导入规范。
---

# 架构与编码规范

## 1. 单向依赖边界

- `@ceph/shared`：零内部 `@ceph/*` 依赖。
- `@ceph/canvas-kit`：零内部依赖、零 DOM / Konva 依赖（纯 2D 计算几何内核，严禁混入 UI 样式或 `randomUUID`）。
- `@ceph/ui`：基于 `@base-ui/react` + Tailwind CSS v4，不依赖业务包。
- `@ceph/algorithms`：仅依赖 `@ceph/canvas-kit`（纯无头 ESM 头影测量引擎，零 DOM / Konva 依赖，内置四层领域本体与编译型 DAG）。
- `@ceph/web`：应用壳层，可依赖上述所有 workspace 包。

## 2. 状态分层（Zustand）

- 跨组件共享状态统一使用 `apps/web/src/stores/` 中的 Zustand store（`useCanvasViewStore`、`useCephDataStore`、`useSelectionStore`）。
- 订阅时使用原子选择器：`useStore((s) => s.field)`；禁止整块解构 store 造成多余重渲染。
- 纯局部临时交互使用 `useState` / `useRef`。

## 3. React 19 & React Compiler

- 所有文件显式 `import`，不使用 `unplugin-auto-import`。
- 新代码默认交由 React Compiler 优化，仅在与外部命令式实例（Konva Stage 等）绑定时保留手动 `useMemo`/`useCallback`。
- 页面入口统一命名为 `page.tsx`。
