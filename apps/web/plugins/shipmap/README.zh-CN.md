<p align="right"><a href="./README.md">English</a> · <strong>简体中文</strong></p>

<a href="index.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg"><img src="assets/hero-light.svg" width="100%" alt="shipmap — 跨构建工具的 CDN Import Map 外置插件 — 锁文件精确版本 / 6 大 CDN 预设 / 8 种构建工具 / 零运行时依赖"></picture></a>

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/overview-dark.svg"><img src="assets/overview-light.svg" width="100%" alt="shipmap 能力概览 — 8 种构建工具、6 大 CDN 预设、0 运行时依赖、100% Import Map 规范"></picture>

<!-- adapters:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/section-adapters-dark.svg"><img src="assets/section-adapters-light.svg" width="100%" alt="构建工具适配器 — 8 个打包器 · 1 套核心"></picture>
<a href="adapters/vite.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-vite-dark.svg"><img src="assets/tile-vite-light.svg" width="50%" alt="Vite — 兼容 Vite 4–7 与 Vite 8+，内置 SSR 防护"></picture></a><a href="adapters/rollup.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-rollup-dark.svg"><img src="assets/tile-rollup-light.svg" width="50%" alt="Rollup &amp; Rolldown — 外置裸模块与子路径，自动注入 HTML 产物"></picture></a><a href="adapters/esbuild.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-esbuild-bun-dark.svg"><img src="assets/tile-esbuild-bun-light.svg" width="50%" alt="esbuild &amp; Bun — 拦截模块解析并支持构建完成后注入 HTML"></picture></a><a href="adapters/rspack.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-rspack-farm-dark.svg"><img src="assets/tile-rspack-farm-light.svg" width="50%" alt="Rspack · Webpack · Farm — 原生 ESM externals 与产物资源改写注入"></picture></a>
<!-- adapters:end -->

## 快速开始

开发阶段继续走本地 `node_modules`，生产构建时自动从已安装依赖读取精确版本号，外置打包并向 HTML 注入 `<script type="importmap">`、`preconnect` 与 `modulepreload`。

```ts
import { shipmap } from "./plugins/shipmap/index.ts"

const options = {
  cdn: "esm.sh" as const,
  autoExternal: "peers" as const,
  packages: [
    { name: "react", subpaths: ["jsx-runtime", "jsx-dev-runtime"] },
    { name: "react-dom", subpaths: ["client"] },
    "zustand",
    { name: "konva", mapSubpathPrefix: true },
    { name: "axios", cdn: "cdnjs" as const, file: "esm/axios.min.js" },
  ],
}

// 按构建工具选用对应适配器
shipmap.vite(options)
shipmap.rollup(options)
shipmap.rolldown(options)
shipmap.esbuild({ ...options, htmlFile: "public/index.html", htmlOutFile: "dist/index.html" })
shipmap.rspack(options)
shipmap.webpack(options)
shipmap.farm(options)
shipmap.bun({ ...options, htmlFile: "dist/index.html" })
```

独立 HTML 管线也可直接调用核心函数：

```ts
const resolved = shipmap.resolve(options)
const snippet = shipmap.renderHtml(resolved, { pretty: true })
const html = shipmap.injectHtml("<html><head></head><body></body></html>", resolved)
```

## CDN 预设优先级

预设按 `CDN_PRESET_PRIORITY` 排序，支持全局指定、单包覆盖、私有镜像 `cdnBase` 以及自定义 URL 构建函数：

| 优先级 | 预设 | 默认地址 | 示例输出（`axios@1.7.7`） |
| --- | --- | --- | --- |
| 1 | `"esm.sh"`（默认） | `https://esm.sh` | `https://esm.sh/axios@1.7.7` |
| 2 | `"cdnjs"` | `https://cdnjs.cloudflare.com/ajax/libs` | `https://cdnjs.cloudflare.com/ajax/libs/axios/1.7.7/axios.min.js`（可用 `file` 指定入口） |
| 3 | `"unpkg"` | `https://unpkg.com` | `https://unpkg.com/axios@1.7.7?module` |
| 4 | `"jsdelivr"` | `https://cdn.jsdelivr.net/npm` | `https://cdn.jsdelivr.net/npm/axios@1.7.7/+esm` |
| 5 | `"skypack"` | `https://cdn.skypack.dev` | `https://cdn.skypack.dev/axios@1.7.7` |
| 6 | `"jspm"` | `https://ga.jspm.io/npm` | `https://ga.jspm.io/npm:axios@1.7.7` |

## 核心配置

| 配置项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `packages` | `(string \| CdnPackageEntry)[]` | *必填* | 需要外置并写入 importmap 的依赖列表 |
| `cdn` / `cdnBase` | `CdnOption` / `string` | `"esm.sh"` | CDN 预设、自定义提供方或镜像域名 |
| `resolveFrom` | `string \| string[]` | — | 额外依赖解析目录（适配严格隔离的 pnpm Monorepo） |
| `autoExternal` | `boolean \| "peers" \| "all"` | `false` | 自动将共享映射依赖拼入 `esm.sh` 的 `?external=...` |
| `preload` | `boolean \| "entries" \| "all"` | `true` | 控制 `<link rel="modulepreload">` 注入粒度 |
| `preconnect` | `boolean` | `true` | 为去重后的 CDN 域名注入 `<link rel="preconnect" crossorigin>` |
| `scopes` / `integrity` | `Record<...>` | — | 遵循 HTML Import Map 规范的 `scopes` 与 SRI `integrity` |
| `injectTo` / `pretty` | `"head-prepend" \| "head"` / `boolean` | `"head-prepend"` / `false` | HTML 注入位置与 JSON 格式化开关 |
| `onResolved` | `(result, htmlSnippet) => void` | — | 解析完成回调，便于自定义日志或 HTML 管线集成 |

单包配置 `CdnPackageEntry` 支持 `version`、`subpaths`、`mapSubpathPrefix`、`entry`（设为 `false` 仅映射子路径）、`cdn` / `cdnBase`、`file`、`external`、`query`、`preload`、`integrity`、`url`、`prefixUrl`。

## 模块结构

- [`index.ts`](index.ts) — 统一导出 `shipmap` 命名空间与各适配器工厂函数
- [`types.ts`](types.ts) — 核心选项、CDN 与 Import Map 类型定义
- [`presets.ts`](presets.ts) — 6 大 CDN 预设与查询参数合并
- [`package-resolver.ts`](package-resolver.ts) — Monorepo 向上查找、`createRequire` 兜底与 `autoExternal` 解析
- [`import-map.ts`](import-map.ts) — 打包器无关的核心 `resolveImportMap` 与外置匹配器
- [`html.ts`](html.ts) — `<script type="importmap">` / `preconnect` / `modulepreload` 渲染与注入
- [`adapters/`](adapters/vite.ts) — Vite、Rollup / Rolldown、esbuild、Rspack / Webpack、Farm、Bun 适配器
- [`shipmap.test.ts`](shipmap.test.ts) — 核心逻辑与全适配器单元测试

<a href="index.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/footer-dark.svg"><img src="assets/footer-light.svg" width="100%" alt="shipmap — 跨构建工具的 CDN Import Map 外置插件 — Zero-Dep · ESM Import Map"></picture></a>
