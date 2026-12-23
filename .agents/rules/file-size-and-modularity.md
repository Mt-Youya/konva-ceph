---
name: file-size-and-modularity
description: 全仓任意手写源文件或测试文件严禁超过 500 行；多文件子系统采用高内聚、对称的 moduleful 目录结构，禁止 A/A-B 路径重复。
---

# 单文件 ≤ 500 行与 Moduleful 模块化规范

1. **单文件严格上限 ≤ 500 行**：适用于所有手写 `.ts/.tsx/.js/.mjs` 源码与测试文件（仅静态 JSON 数据包、锁文件与生成产物豁免）。
2. **禁止 `A/A-B` 路径前缀重复**：目录名已构成命名空间，内部文件只写职责名（如 `pages/home/page.tsx`、`algorithms/src/methods/*.ts`）。
3. **测试伴生就近放置**：单元测试与实现文件同级（`<name>.ts` + `<name>.test.ts`）。
