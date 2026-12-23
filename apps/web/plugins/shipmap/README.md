<p align="right"><strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a></p>

<a href="index.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg"><img src="assets/hero-light.svg" width="100%" alt="shipmap — Universal CDN Import Map Plugin for JS Bundlers — Lockfile-Pinned Versions / 6 CDN Presets / 8 Bundlers / Zero Runtime Deps"></picture></a>

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/overview-dark.svg"><img src="assets/overview-light.svg" width="100%" alt="shipmap overview — 8 Bundlers, 6 CDN Presets, 0 Runtime Deps, 100% Import Map Spec"></picture>

<!-- adapters:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/section-adapters-dark.svg"><img src="assets/section-adapters-light.svg" width="100%" alt="Bundler Adapters — 8 Bundlers · 1 Core Engine"></picture>
<a href="adapters/vite.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-vite-dark.svg"><img src="assets/tile-vite-light.svg" width="50%" alt="Vite — Vite 4–7 &amp; Vite 8+ support with built-in SSR guard"></picture></a><a href="adapters/rollup.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-rollup-dark.svg"><img src="assets/tile-rollup-light.svg" width="50%" alt="Rollup &amp; Rolldown — Externalize bare &amp; prefix imports, inject HTML assets"></picture></a><a href="adapters/esbuild.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-esbuild-bun-dark.svg"><img src="assets/tile-esbuild-bun-light.svg" width="50%" alt="esbuild &amp; Bun — Intercept module resolution &amp; inject HTML on build end"></picture></a><a href="adapters/rspack.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/tile-rspack-farm-dark.svg"><img src="assets/tile-rspack-farm-light.svg" width="50%" alt="Rspack · Webpack · Farm — Native ESM externals &amp; emitted HTML asset injection"></picture></a>
<!-- adapters:end -->

## Quick Start

Keep local `node_modules` during development, and ship with lockfile-pinned CDN ES Modules in production. `shipmap` reads exact installed versions, externalizes configured packages, and injects `<script type="importmap">`, `preconnect`, and `modulepreload` tags into your HTML.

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

// Pick the adapter for your bundler
shipmap.vite(options)
shipmap.rollup(options)
shipmap.rolldown(options)
shipmap.esbuild({ ...options, htmlFile: "public/index.html", htmlOutFile: "dist/index.html" })
shipmap.rspack(options)
shipmap.webpack(options)
shipmap.farm(options)
shipmap.bun({ ...options, htmlFile: "dist/index.html" })
```

Or use the bundler-agnostic core directly in custom HTML/SSR pipelines:

```ts
const resolved = shipmap.resolve(options)
const snippet = shipmap.renderHtml(resolved, { pretty: true })
const html = shipmap.injectHtml("<html><head></head><body></body></html>", resolved)
```

## CDN Preset Priority

Built-in presets follow `CDN_PRESET_PRIORITY`, with support for per-package overrides, private mirror `cdnBase`, and custom URL builders:

| Priority | Preset | Default Base URL | Example Output (`axios@1.7.7`) |
| --- | --- | --- | --- |
| 1 | `"esm.sh"` *(default)* | `https://esm.sh` | `https://esm.sh/axios@1.7.7` |
| 2 | `"cdnjs"` | `https://cdnjs.cloudflare.com/ajax/libs` | `https://cdnjs.cloudflare.com/ajax/libs/axios/1.7.7/axios.min.js` *(customize via `file`)* |
| 3 | `"unpkg"` | `https://unpkg.com` | `https://unpkg.com/axios@1.7.7?module` |
| 4 | `"jsdelivr"` | `https://cdn.jsdelivr.net/npm` | `https://cdn.jsdelivr.net/npm/axios@1.7.7/+esm` |
| 5 | `"skypack"` | `https://cdn.skypack.dev` | `https://cdn.skypack.dev/axios@1.7.7` |
| 6 | `"jspm"` | `https://ga.jspm.io/npm` | `https://ga.jspm.io/npm:axios@1.7.7` |

## Core Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `packages` | `(string \| CdnPackageEntry)[]` | *required* | Packages to externalize and map into the import map |
| `cdn` / `cdnBase` | `CdnOption` / `string` | `"esm.sh"` | Built-in preset, custom provider, or mirror base URL |
| `resolveFrom` | `string \| string[]` | — | Extra search directories (helpful for strict pnpm monorepos) |
| `autoExternal` | `boolean \| "peers" \| "all"` | `false` | Automatically append shared mapped deps to `esm.sh` `?external=...` |
| `preload` | `boolean \| "entries" \| "all"` | `true` | Control `<link rel="modulepreload">` injection granularity |
| `preconnect` | `boolean` | `true` | Emit deduplicated `<link rel="preconnect" crossorigin>` hints |
| `scopes` / `integrity` | `Record<...>` | — | Spec-compliant Import Map `scopes` and SRI `integrity` maps |
| `injectTo` / `pretty` | `"head-prepend" \| "head"` / `boolean` | `"head-prepend"` / `false` | HTML injection position and JSON pretty-printing |
| `onResolved` | `(result, htmlSnippet) => void` | — | Callback fired once the import map is resolved |

Per-package `CdnPackageEntry` also supports `version`, `subpaths`, `mapSubpathPrefix`, `entry` (`false` for subpath-only packages), `cdn` / `cdnBase`, `file`, `external`, `query`, `preload`, `integrity`, `url`, and `prefixUrl`.

## Architecture

- [`index.ts`](index.ts) — Unified `shipmap` namespace and adapter factory exports
- [`types.ts`](types.ts) — Core options, CDN, and Import Map type definitions
- [`presets.ts`](presets.ts) — 6 built-in CDN presets and query parameter merging
- [`package-resolver.ts`](package-resolver.ts) — Monorepo walk-up, `createRequire` fallback, and `autoExternal` resolution
- [`import-map.ts`](import-map.ts) — Bundler-agnostic `resolveImportMap` and external matcher
- [`html.ts`](html.ts) — `<script type="importmap">`, `preconnect`, and `modulepreload` rendering & injection
- [`adapters/`](adapters/vite.ts) — Vite, Rollup / Rolldown, esbuild, Rspack / Webpack, Farm, and Bun adapters
- [`shipmap.test.ts`](shipmap.test.ts) — Unit tests covering core logic and all 8 bundler adapters

<a href="index.ts"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/footer-dark.svg"><img src="assets/footer-light.svg" width="100%" alt="shipmap — Universal CDN Import Map Plugin for JS Bundlers — Zero-Dep · ESM Import Map"></picture></a>
