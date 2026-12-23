---
name: testing-and-gates
description: 提交前必跑门禁清单（oxfmt / oxlint / typecheck / vitest / vite build）。
---

# 提交前门禁

在仓库根目录依次执行并保证全部通过：

1. `pnpm pre-commit`（`oxfmt --write . && oxlint --fix`）
2. `pnpm typecheck`（全 workspace 包 `tsc --noEmit`）
3. `pnpm test`（Vitest 全量单测，优先覆盖 `canvas-kit` 与 `algorithms`）
4. `pnpm build`（验证 `apps/web` 生产产物构建）
5. 修改 `package.json` 或 `pnpm-workspace.yaml` 时同步提交 `pnpm-lock.yaml`。
