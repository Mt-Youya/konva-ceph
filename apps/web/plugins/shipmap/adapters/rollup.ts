import { injectImportMapIntoHtml, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { BundlerExternalOption, ResolvedImportMapResult, ShipmapCoreOptions } from "../types.ts"

export interface RollupInputOptionsLike {
  external?: BundlerExternalOption
  [key: string]: unknown
}

export interface RollupAssetLike {
  type: string
  fileName?: string
  source?: string | Uint8Array
}

export interface RollupShipmapOptions extends ShipmapCoreOptions {
  /**
   * Automatically inject `<script type="importmap">` into emitted `.html` assets
   * during `generateBundle`.
   * @default true
   */
  injectHtml?: boolean
  /** Disable plugin */
  enabled?: boolean
}

export interface RollupShipmapPlugin {
  name: string
  options(inputOptions: RollupInputOptionsLike): RollupInputOptionsLike
  generateBundle(_outputOptions: unknown, bundle: Record<string, RollupAssetLike>): void
}

export function createRollupLikePlugin(name: string, options: RollupShipmapOptions): RollupShipmapPlugin {
  const { injectTo = "head-prepend", pretty = false, injectHtml = true, enabled = true } = options
  let resolved: ResolvedImportMapResult | null = null

  return {
    name,
    options(inputOptions) {
      if (!enabled) {
        resolved = null
        return inputOptions
      }

      resolved = resolveImportMap(options)
      options.onResolved?.(resolved, renderImportMapHtml(resolved, { injectTo, pretty }))

      const shouldExternalize = createExternalMatcher(
        resolved.externalIds,
        resolved.externalPrefixes,
        inputOptions.external,
      )

      return {
        ...inputOptions,
        external: shouldExternalize,
      }
    },
    generateBundle(_outputOptions, bundle) {
      if (!enabled || !injectHtml || !resolved) return

      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type !== "asset" || !fileName.endsWith(".html") || typeof asset.source !== "string") {
          continue
        }
        asset.source = injectImportMapIntoHtml(asset.source, resolved, { injectTo, pretty })
      }
    },
  }
}

/**
 * Rollup plugin adapter: externalizes mapped packages and injects the import map
 * into emitted `.html` assets.
 */
export function rollupShipmap(options: RollupShipmapOptions): RollupShipmapPlugin {
  return createRollupLikePlugin("shipmap:rollup", options)
}
