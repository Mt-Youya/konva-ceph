import { resolve } from "node:path"

import { buildImportMapTags, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { BundlerExternalOption, ResolvedImportMapResult, ShipmapCoreOptions, ShipmapHtmlTag } from "../types.ts"

export interface ViteConfigEnvLike {
  command: "build" | "serve"
  mode: string
  isSsrBuild?: boolean
  isPreview?: boolean
}

export interface ViteUserConfigLike {
  root?: string
  build?: {
    ssr?: boolean | string
    rolldownOptions?: { external?: BundlerExternalOption }
    rollupOptions?: { external?: BundlerExternalOption }
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface ViteShipmapOptions extends ShipmapCoreOptions {
  /**
   * Whether to run during SSR builds (`config.build.ssr` / `env.isSsrBuild`).
   * @default false
   */
  ssr?: boolean
  /**
   * Enable or disable the plugin, or compute dynamically from Vite's `ConfigEnv`.
   * @default true
   */
  enabled?: boolean | ((env: ViteConfigEnvLike) => boolean)
  /**
   * Vite plugin `apply` option.
   * @default "build"
   */
  apply?: "build" | "serve" | ((config: ViteUserConfigLike, env: ViteConfigEnvLike) => boolean)
}

export interface ViteShipmapPlugin {
  name: string
  apply?: ViteShipmapOptions["apply"]
  config(this: unknown, config: ViteUserConfigLike, env: ViteConfigEnvLike): ViteUserConfigLike | void
  transformIndexHtml(html: string): string | { html: string; tags: ShipmapHtmlTag[] }
}

/**
 * Vite plugin adapter (compatible with Vite 4–7 Rollup and Vite 8+ Rolldown).
 */
export function viteShipmap(options: ViteShipmapOptions): ViteShipmapPlugin {
  const { injectTo = "head-prepend", pretty = false, ssr = false, enabled = true, apply = "build" } = options

  let active = false
  let resolved: ResolvedImportMapResult | null = null

  return {
    name: "shipmap:vite",
    apply,
    config(config, env) {
      const isEnabled = typeof enabled === "function" ? enabled(env) : enabled
      const isSsr = Boolean(env.isSsrBuild || config.build?.ssr)
      if (!isEnabled || (isSsr && !ssr)) {
        active = false
        resolved = null
        return
      }

      const rootDir = options.root ? resolve(options.root) : config.root ? resolve(config.root) : process.cwd()
      resolved = resolveImportMap(options, rootDir)
      active = true

      options.onResolved?.(resolved, renderImportMapHtml(resolved, { injectTo, pretty }))

      const existingExternal = config.build?.rolldownOptions?.external ?? config.build?.rollupOptions?.external
      const shouldExternalize = createExternalMatcher(resolved.externalIds, resolved.externalPrefixes, existingExternal)

      const meta = (this as { meta?: { rolldownVersion?: string } } | undefined)?.meta
      const useRolldown =
        typeof meta?.rolldownVersion === "string" ||
        Boolean(config.build && "rolldownOptions" in config.build && config.build.rolldownOptions !== undefined)

      if (useRolldown) {
        return { build: { rolldownOptions: { external: shouldExternalize } } }
      }
      return { build: { rollupOptions: { external: shouldExternalize } } }
    },
    transformIndexHtml(html) {
      if (!active || !resolved) return html
      const tags = buildImportMapTags(resolved, { injectTo, pretty })
      if (tags.length === 0) return html
      return { html, tags }
    },
  }
}
