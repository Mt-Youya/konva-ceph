import { resolve } from "node:path"

import { normalizeSubpath, resolveAutoExternals, resolveInstalledPackage } from "./package-resolver.ts"
import { mergeQueryParams, resolveCdnProvider } from "./presets.ts"
import type {
  BundlerExternalOption,
  CdnPackageEntry,
  CdnPackageInput,
  CdnProvider,
  ImportMapDocument,
  ResolvedImportMapResult,
  ShipmapCoreOptions,
} from "./types.ts"

function normalizePackageEntry(input: CdnPackageInput): CdnPackageEntry {
  return typeof input === "string" ? { name: input } : input
}

function toStringArray(value?: string | string[]): string[] {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

function extractOrigin(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.origin : null
  } catch {
    return null
  }
}

function buildPackageUrl(
  pkg: CdnPackageEntry,
  version: string,
  provider: CdnProvider,
  base: string,
  query: string,
  externals: string[],
  subpath?: string,
): string {
  if (pkg.url) return pkg.url(pkg.name, version, subpath)
  return provider.buildUrl({
    name: pkg.name,
    version,
    subpath,
    file: pkg.file,
    query,
    external: externals,
    base,
  })
}

export function matchesExistingExternal(
  existing: BundlerExternalOption | undefined,
  id: string,
  importer: string | undefined,
  isResolved: boolean,
): boolean {
  if (!existing) return false
  if (typeof existing === "function") return Boolean(existing(id, importer, isResolved))
  if (typeof existing === "string") return existing === id
  if (existing instanceof RegExp) return existing.test(id)
  if (Array.isArray(existing)) {
    return existing.some((pattern) => (pattern instanceof RegExp ? pattern.test(id) : pattern === id))
  }
  return false
}

export function createExternalMatcher(
  externalIds: Set<string>,
  externalPrefixes: Set<string>,
  existingExternal?: BundlerExternalOption,
): (id: string, importer?: string, isResolved?: boolean) => boolean {
  const prefixList = Array.from(externalPrefixes)
  return function shouldExternalize(id: string, importer?: string, isResolved = false): boolean {
    if (externalIds.has(id)) return true
    for (const prefix of prefixList) {
      if (id.startsWith(prefix)) return true
    }
    return matchesExistingExternal(existingExternal, id, importer, isResolved)
  }
}

/**
 * Bundler-agnostic core resolver: resolves installed package versions, builds the
 * Import Map document, external specifier sets, and preload/preconnect hint lists.
 */
export function resolveImportMap(
  options: ShipmapCoreOptions,
  rootDir: string = options.root ?? process.cwd(),
): ResolvedImportMapResult {
  const {
    packages: rawPackages,
    cdn = "esm.sh",
    cdnBase,
    resolveFrom: globalResolveFrom,
    autoExternal = false,
    resolveQuery,
    preload = true,
    preconnect = true,
    extraImports,
    scopes,
    integrity: globalIntegrity,
  } = options

  const packages = rawPackages.map(normalizePackageEntry)
  const allPackageNames = packages.map((pkg) => pkg.name)
  const defaultCdn = resolveCdnProvider(cdn, cdnBase)

  const imports: Record<string, string> = {}
  const integrityMap: Record<string, string> = { ...globalIntegrity }
  const externalIds = new Set<string>()
  const externalPrefixes = new Set<string>()
  const preloadUrlSet = new Set<string>()

  const globalSearchDirs = toStringArray(globalResolveFrom).map((dir) => resolve(rootDir, dir))
  const resolvedRoot = resolve(rootDir)

  for (const pkg of packages) {
    const pkgSearchDirs = [
      ...toStringArray(pkg.resolveFrom).map((dir) => resolve(rootDir, dir)),
      ...globalSearchDirs,
      resolvedRoot,
    ]

    const needsMetadata = !pkg.version || (autoExternal !== false && pkg.external !== false)
    const metadata = needsMetadata ? resolveInstalledPackage(pkgSearchDirs, pkg.name) : null
    const version = pkg.version ?? metadata?.version

    if (!version) {
      throw new Error(
        `[shipmap] Could not resolve installed version for "${pkg.name}". ` +
          `Searched from: ${pkgSearchDirs.join(", ")}. ` +
          `Install the package, set "resolveFrom", or specify an explicit "version".`,
      )
    }

    const { provider, isEsmSh } =
      pkg.cdn || pkg.cdnBase ? resolveCdnProvider(pkg.cdn ?? cdn, pkg.cdnBase ?? cdnBase) : defaultCdn
    const base = provider.base ?? ""

    const externals = resolveAutoExternals(pkg, allPackageNames, metadata, autoExternal)
    const packageQuery = pkg.query !== undefined ? pkg.query : resolveQuery?.(pkg)
    const query = mergeQueryParams(undefined, packageQuery, isEsmSh ? externals : [])

    const includeEntry = pkg.entry !== false
    const pkgPreloadMode = pkg.preload !== undefined ? pkg.preload : preload
    const preloadEntry = pkgPreloadMode === true || pkgPreloadMode === "entries" || pkgPreloadMode === "all"
    const preloadSubpaths = pkgPreloadMode === "all" || (pkg.preload === true && !includeEntry)

    if (includeEntry) {
      const entryUrl = buildPackageUrl(pkg, version, provider, base, query, externals)
      imports[pkg.name] = entryUrl
      externalIds.add(pkg.name)

      if (preloadEntry) preloadUrlSet.add(entryUrl)
      if (typeof pkg.integrity === "string") integrityMap[entryUrl] = pkg.integrity
    }

    if (pkg.mapSubpathPrefix) {
      const prefixSpecifier = `${pkg.name}/`
      const prefixUrl = pkg.prefixUrl
        ? pkg.prefixUrl(pkg.name, version)
        : provider.buildPrefixUrl
          ? provider.buildPrefixUrl({ name: pkg.name, version, base })
          : `${base}/${pkg.name}@${version}/`

      imports[prefixSpecifier] = prefixUrl.endsWith("/") ? prefixUrl : `${prefixUrl}/`
      externalPrefixes.add(prefixSpecifier)
    }

    for (const rawSub of pkg.subpaths ?? []) {
      const sub = normalizeSubpath(pkg.name, rawSub)
      if (!sub) continue
      const fullSpecifier = `${pkg.name}/${sub}`
      const subUrl = buildPackageUrl(pkg, version, provider, base, query, externals, sub)
      imports[fullSpecifier] = subUrl
      externalIds.add(fullSpecifier)

      if (preloadSubpaths) preloadUrlSet.add(subUrl)
    }

    if (pkg.integrity && typeof pkg.integrity === "object") {
      for (const [key, hash] of Object.entries(pkg.integrity)) {
        integrityMap[imports[key] ?? key] = hash
      }
    }
  }

  if (extraImports) Object.assign(imports, extraImports)

  const importMap: ImportMapDocument = { imports }
  if (scopes && Object.keys(scopes).length > 0) importMap.scopes = scopes
  if (Object.keys(integrityMap).length > 0) importMap.integrity = integrityMap

  const preconnectOriginSet = new Set<string>()
  if (preconnect) {
    for (const url of Object.values(imports)) {
      const origin = extractOrigin(url)
      if (origin) preconnectOriginSet.add(origin)
    }
  }

  return {
    importMap,
    externalIds,
    externalPrefixes,
    preloadUrls: Array.from(preloadUrlSet),
    preconnectOrigins: Array.from(preconnectOriginSet),
  }
}
