---
name: ui-components
description: "@ceph/ui 组件封装规范：shadcn/ui Base UI 无头原语、cva 变体与 Tailwind CSS v4 语义色 Token。"
---

# `@ceph/ui` 组件规范（shadcn Base UI + Tailwind CSS v4）

- 使用 `@base-ui/react` 原语与 `class-variance-authority` (`cva`) + `VariantProps` 管理变体。
- 统一使用 `cn()` 合并 `className`，禁止手写 `styled-components` 或硬编码颜色。
- 间距使用 `flex` + `gap-*`（不用 `space-x-*`/`space-y-*`）；等宽高使用 `size-*`。
- `SelectItem` 必须放在 `SelectGroup` 内；`DropdownMenuItem` 必须放在 `DropdownMenuGroup` 内。
- `Dialog` / `AlertDialog` 必须包含 `Title`（视觉隐藏时加 `sr-only`）。
- 按钮内图标使用 `data-icon="inline-start"` 或 `data-icon="inline-end"`，不手动写死图标尺寸类。
- 提示反馈统一使用 Base UI Toast。
