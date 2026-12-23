import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

import { injectImportMapIntoHtml, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { ShipmapCoreOptions } from "../types.ts"

export interface BunOnResolveArgsLike {
  path: string
  importer?: string
}

export interface BunOnResolveResultLike {
  path: string
  external?: boolean
}

export interface BunPluginBuilderLike {
  config?: {
    root?: string
    [key: string]: unknown
  }
  onResolve(
    options: { filter: RegExp; namespace?: string },
    callback: (args: BunOnResolveArgsLike) => BunOnResolveResultLike | null | undefined,
  ): void
  onEnd?: (callback: (result: { logs?: unknown[]; success?: boolean }) => void) => void
}

export interface BunShipmapOptions extends ShipmapCoreOptions {
  /**
   * Optional HTML file path to inject the generated `<script type="importmap">` into
   * when `build.onEnd` is available (reads `htmlFile`, writes `htmlOutFile ?? htmlFile`).
   */
  htmlFile?: string
  /** Optional output path when transforming `htmlFile` */
  htmlOutFile?: string
  /** Disable plugin */
  enabled?: boolean
}

export interface BunShipmapPlugin {
  name: string
  setup(build: BunPluginBuilderLike): void
}

/**
 * Bun (`Bun.build`) plugin adapter: marks mapped bare specifiers and subpath prefixes
 * as external via `onResolve`, optionally injects HTML on build completion, and exposes
 * the resolved snippet via `onResolved`.
 */
export function bunShipmap(options: BunShipmapOptions): BunShipmapPlugin {
  const { injectTo = "head-prepend", pretty = false, htmlFile, htmlOutFile, enabled = true } = options

  return {
    name: "shipmap:bun",
    setup(build) {
      if (!enabled) return

      const rootDir = options.root ?? build.config?.root ?? process.cwd()
      const resolved = resolveImportMap(options, rootDir)
      const snippet = renderImportMapHtml(resolved, { injectTo, pretty })
      options.onResolved?.(resolved, snippet)

      const shouldExternalize = createExternalMatcher(resolved.externalIds, resolved.externalPrefixes)

      build.onResolve({ filter: /^[^./]/ }, (args) => {
        if (shouldExternalize(args.path, args.importer, false)) {
          return { path: args.path, external: true }
        }
        return undefined
      })

      if (htmlFile && typeof build.onEnd === "function") {
        build.onEnd((result) => {
          if (result.success === false) return
          const srcPath = resolve(rootDir, htmlFile)
          if (!existsSync(srcPath)) return
          const outPath = resolve(rootDir, htmlOutFile ?? htmlFile)
          const rawHtml = readFileSync(srcPath, "utf8")
          writeFileSync(outPath, injectImportMapIntoHtml(rawHtml, resolved, { injectTo, pretty }), "utf8")
        })
      }
    },
  }
}
