import { bunShipmap } from "./adapters/bun.ts"
import { esbuildShipmap } from "./adapters/esbuild.ts"
import { farmShipmap } from "./adapters/farm.ts"
import { rolldownShipmap } from "./adapters/rolldown.ts"
import { rollupShipmap } from "./adapters/rollup.ts"
import { rspackShipmap } from "./adapters/rspack.ts"
import { viteShipmap } from "./adapters/vite.ts"
import { webpackShipmap } from "./adapters/webpack.ts"
import { buildImportMapTags, injectImportMapIntoHtml, renderImportMapHtml } from "./html.ts"
import { createExternalMatcher, resolveImportMap } from "./import-map.ts"

export { bunShipmap } from "./adapters/bun.ts"
export type { BunShipmapOptions, BunShipmapPlugin } from "./adapters/bun.ts"
export { esbuildShipmap } from "./adapters/esbuild.ts"
export type { EsbuildShipmapOptions, EsbuildShipmapPlugin } from "./adapters/esbuild.ts"
export { farmShipmap } from "./adapters/farm.ts"
export type { FarmShipmapOptions, FarmShipmapPlugin } from "./adapters/farm.ts"
export { rolldownShipmap } from "./adapters/rolldown.ts"
export type { RolldownShipmapOptions, RolldownShipmapPlugin } from "./adapters/rolldown.ts"
export { rollupShipmap } from "./adapters/rollup.ts"
export type { RollupShipmapOptions, RollupShipmapPlugin } from "./adapters/rollup.ts"
export { rspackShipmap } from "./adapters/rspack.ts"
export type { RspackShipmapOptions, RspackShipmapPlugin } from "./adapters/rspack.ts"
export { viteShipmap } from "./adapters/vite.ts"
export type { ViteShipmapOptions, ViteShipmapPlugin } from "./adapters/vite.ts"
export { webpackShipmap } from "./adapters/webpack.ts"
export type { WebpackShipmapOptions, WebpackShipmapPlugin } from "./adapters/webpack.ts"
export { buildImportMapTags, injectImportMapIntoHtml, renderImportMapHtml } from "./html.ts"
export type { RenderHtmlOptions } from "./html.ts"
export { createExternalMatcher, matchesExistingExternal, resolveImportMap } from "./import-map.ts"
export { CDN_PRESET_PRIORITY, CDN_PRESETS } from "./presets.ts"
export type {
  BundlerExternalOption,
  CdnOption,
  CdnPackageEntry,
  CdnPackageInput,
  CdnPrefixUrlContext,
  CdnPresetName,
  CdnProvider,
  CdnUrlContext,
  ImportMapDocument,
  InjectPosition,
  ShipmapCoreOptions,
  ShipmapHtmlTag,
  QueryInput,
  QueryValue,
  ResolvedImportMapResult,
} from "./types.ts"

/**
 * **shipmap** — Pin installed `node_modules` dependencies to a browser `<script type="importmap">`
 * backed by a CDN across every major JS bundler (Vite, Rollup, Rolldown, esbuild, Rspack, Webpack, Farm, Bun).
 */
export const shipmap = {
  vite: viteShipmap,
  rollup: rollupShipmap,
  rolldown: rolldownShipmap,
  esbuild: esbuildShipmap,
  rspack: rspackShipmap,
  webpack: webpackShipmap,
  farm: farmShipmap,
  bun: bunShipmap,
  resolve: resolveImportMap,
  createExternalMatcher,
  buildTags: buildImportMapTags,
  renderHtml: renderImportMapHtml,
  injectHtml: injectImportMapIntoHtml,
}

export default shipmap
