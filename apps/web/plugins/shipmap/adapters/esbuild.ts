import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

import { injectImportMapIntoHtml, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { ShipmapCoreOptions } from "../types.ts"

export interface EsbuildOnResolveArgsLike {
  path: string
  importer?: string
}

export interface EsbuildOnResolveResultLike {
  path?: string
  external?: boolean
}

export interface EsbuildPluginBuildLike {
  initialOptions: {
    absWorkingDir?: string
    [key: string]: unknown
  }
  onResolve(
    options: { filter: RegExp; namespace?: string },
    callback: (args: EsbuildOnResolveArgsLike) => EsbuildOnResolveResultLike | null | undefined,
  ): void
  onEnd(callback: (result: { errors?: unknown[] }) => void): void
}

export interface EsbuildShipmapOptions extends ShipmapCoreOptions {
  /**
   * Optional HTML file path to inject the generated `<script type="importmap">` into
   * after esbuild finishes cleanly (reads from `htmlFile` and writes to `htmlOutFile ?? htmlFile`).
   */
  htmlFile?: string
  /** Optional output path when transforming `htmlFile` */
  htmlOutFile?: string
  /** Disable plugin */
  enabled?: boolean
}

export interface EsbuildShipmapPlugin {
  name: string
  setup(build: EsbuildPluginBuildLike): void
}

/**
 * esbuild plugin adapter: marks mapped bare specifiers and subpath prefixes as external,
 * optionally injects the import map into an HTML file on build completion, and exposes
 * the resolved snippet via `onResolved`.
 */
export function esbuildShipmap(options: EsbuildShipmapOptions): EsbuildShipmapPlugin {
  const { injectTo = "head-prepend", pretty = false, htmlFile, htmlOutFile, enabled = true } = options

  return {
    name: "shipmap:esbuild",
    setup(build) {
      if (!enabled) return

      const rootDir = options.root ?? build.initialOptions.absWorkingDir ?? process.cwd()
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

      if (htmlFile) {
        build.onEnd((result) => {
          if (result.errors && result.errors.length > 0) return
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
