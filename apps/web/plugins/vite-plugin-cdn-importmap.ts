import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import type { Plugin } from "vite"

export interface CdnPackageEntry {
  /** Package name in package.json (e.g. "react", "konva", "zustand") */
  name: string
  /** Optional subpath imports to map (e.g. ["react/jsx-runtime", "react-dom/client"]) */
  subpaths?: string[]
  /** Override version instead of reading from installed node_modules */
  version?: string
  /** Custom CDN URL builder; defaults to esm.sh with pinned version */
  url?: (name: string, version: string, subpath?: string) => string
}

export interface ViteCdnImportMapOptions {
  /** Packages to externalize in production build and resolve via importmap */
  packages: CdnPackageEntry[]
  /** Base URL for default esm.sh CDN provider */
  cdnBase?: string
  /** Extra query string appended to esm.sh URLs (e.g. "?external=react,react-dom") */
  resolveQuery?: (pkg: CdnPackageEntry) => string
  /** Emit <link rel="modulepreload"> hints for entry packages */
  preload?: boolean
  /** Disable plugin even during build */
  enabled?: boolean
}

function readPackageVersion(rootDir: string, pkgName: string): string {
  const pkgJsonPath = resolve(rootDir, "node_modules", pkgName, "package.json")
  const raw = readFileSync(pkgJsonPath, "utf8")
  const parsed = JSON.parse(raw) as { version?: string }
  if (!parsed.version) {
    throw new Error(`[vite-plugin-cdn-importmap] Missing version field in ${pkgJsonPath}`)
  }
  return parsed.version
}

function defaultUrlBuilder(cdnBase: string, pkg: CdnPackageEntry, version: string, subpath?: string, query = "") {
  const target = subpath ? `${pkg.name}@${version}/${subpath}` : `${pkg.name}@${version}`
  return `${cdnBase.replace(/\/$/, "")}/${target}${query}`
}

/**
 * Vite plugin that uses local node_modules during `vite dev` and externalizes
 * specified packages to an ES Module `<script type="importmap">` pointing at a
 * pinned CDN during `vite build`.
 *
 * Versions are read dynamically from installed `node_modules/<pkg>/package.json`
 * so production CDN versions never drift from the lockfile.
 */
export function cdnImportMap(options: ViteCdnImportMapOptions): Plugin {
  const { packages, cdnBase = "https://esm.sh", resolveQuery = () => "", preload = true, enabled = true } = options

  let isBuild = false
  let rootDir = process.cwd()
  let importsMap: Record<string, string> = {}
  let externalIds: Set<string> = new Set()

  return {
    name: "vite-plugin-cdn-importmap",
    apply: "build",
    config(config, env) {
      if (!enabled || env.command !== "build") return
      isBuild = true
      rootDir = config.root ? resolve(config.root) : process.cwd()

      const nextMap: Record<string, string> = {}
      const nextExternals = new Set<string>()

      for (const pkg of packages) {
        const version = pkg.version ?? readPackageVersion(rootDir, pkg.name)
        const query = resolveQuery(pkg)
        const buildUrl = pkg.url ?? ((name, ver, sub) => defaultUrlBuilder(cdnBase, { ...pkg, name }, ver, sub, query))

        nextMap[pkg.name] = buildUrl(pkg.name, version)
        nextExternals.add(pkg.name)

        for (const sub of pkg.subpaths ?? []) {
          const fullSpecifier = `${pkg.name}/${sub}`
          nextMap[fullSpecifier] = buildUrl(pkg.name, version, sub)
          nextExternals.add(fullSpecifier)
        }
      }

      importsMap = nextMap
      externalIds = nextExternals

      const existingExternal = config.build?.rolldownOptions?.external
      function shouldExternalize(id: string) {
        if (externalIds.has(id)) return true
        if (typeof existingExternal === "function") return Boolean(existingExternal(id, undefined, false))
        if (Array.isArray(existingExternal)) {
          return existingExternal.some((pattern) => (pattern instanceof RegExp ? pattern.test(id) : pattern === id))
        }
        return false
      }

      return {
        build: {
          rolldownOptions: {
            external: shouldExternalize,
          },
        },
      }
    },
    transformIndexHtml(html) {
      if (!enabled || !isBuild || Object.keys(importsMap).length === 0) return html

      const importMapTag = {
        tag: "script",
        attrs: { type: "importmap" },
        children: JSON.stringify({ imports: importsMap }, null, 2),
        injectTo: "head-prepend" as const,
      }

      const preloadTags = preload
        ? packages
            .map((pkg) => importsMap[pkg.name])
            .filter(Boolean)
            .map((href) => ({
              tag: "link",
              attrs: { rel: "modulepreload", href, crossorigin: "" },
              injectTo: "head-prepend" as const,
            }))
        : []

      return {
        html,
        tags: [importMapTag, ...preloadTags],
      }
    },
  }
}
