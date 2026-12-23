import { resolve } from "node:path"

import { injectImportMapIntoHtml, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { ResolvedImportMapResult, ShipmapCoreOptions } from "../types.ts"

export interface FarmUserConfigLike {
  root?: string
  compilation?: {
    external?: Array<string | Record<string, string>>
    [key: string]: unknown
  }
  [key: string]: unknown
}

export interface FarmResolveParamLike {
  source: string
  importer?: string | null
}

export interface FarmResolveResultLike {
  resolvedPath: string
  external?: boolean
  sideEffects?: boolean
}

export interface FarmResourceLike {
  name: string
  bytes: number[]
  resourceType?: string
}

export interface FarmFinalizeResourcesParamLike {
  resourcesMap: Record<string, FarmResourceLike>
}

export interface FarmShipmapOptions extends ShipmapCoreOptions {
  /**
   * Automatically inject `<script type="importmap">` into emitted `.html` resources
   * during `finalizeResources`.
   * @default true
   */
  injectHtml?: boolean
  /** Disable plugin */
  enabled?: boolean
}

export interface FarmShipmapPlugin {
  name: string
  priority: number
  config(config: FarmUserConfigLike): FarmUserConfigLike
  resolve: {
    filters: { sources: string[]; importers: string[] }
    executor(param: FarmResolveParamLike): FarmResolveResultLike | null
  }
  finalizeResources: {
    executor(param: FarmFinalizeResourcesParamLike): Record<string, FarmResourceLike>
  }
}

/**
 * Farm (`@farmfe/core`) JS plugin adapter: externalizes mapped packages via the
 * `resolve` hook and injects `<script type="importmap">` into HTML resources
 * during `finalizeResources`.
 */
export function farmShipmap(options: FarmShipmapOptions): FarmShipmapPlugin {
  const { injectTo = "head-prepend", pretty = false, injectHtml = true, enabled = true } = options

  let resolved: ResolvedImportMapResult | null = null
  let shouldExternalize: ((id: string, importer?: string, isResolved?: boolean) => boolean) | null = null

  function ensureResolved(rootDir?: string): void {
    if (resolved) return
    const targetRoot = options.root ? resolve(options.root) : rootDir ? resolve(rootDir) : process.cwd()
    resolved = resolveImportMap(options, targetRoot)
    shouldExternalize = createExternalMatcher(resolved.externalIds, resolved.externalPrefixes)
    options.onResolved?.(resolved, renderImportMapHtml(resolved, { injectTo, pretty }))
  }

  return {
    name: "shipmap:farm",
    priority: 100,
    config(config) {
      if (!enabled) {
        resolved = null
        shouldExternalize = null
        return config
      }
      ensureResolved(config.root)
      return config
    },
    resolve: {
      filters: { sources: [".*"], importers: [".*"] },
      executor(param) {
        if (!enabled) return null
        ensureResolved()
        if (shouldExternalize?.(param.source, param.importer ?? undefined, false)) {
          return {
            resolvedPath: param.source,
            external: true,
            sideEffects: false,
          }
        }
        return null
      },
    },
    finalizeResources: {
      executor({ resourcesMap }) {
        if (!enabled || !injectHtml) return resourcesMap
        ensureResolved()
        if (!resolved) return resourcesMap

        for (const [name, resource] of Object.entries(resourcesMap)) {
          const isHtml = resource.resourceType === "html" || name.endsWith(".html")
          if (!isHtml) continue
          const html = Buffer.from(resource.bytes).toString("utf8")
          const nextHtml = injectImportMapIntoHtml(html, resolved, { injectTo, pretty })
          resource.bytes = Array.from(Buffer.from(nextHtml, "utf8"))
        }

        return resourcesMap
      },
    },
  }
}
