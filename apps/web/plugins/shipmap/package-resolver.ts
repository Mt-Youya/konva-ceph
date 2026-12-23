import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join, resolve } from "node:path"

import type { CdnPackageEntry, InstalledPackageMetadata } from "./types.ts"

interface RawPackageJson {
  name?: string
  version?: string
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

function readPackageJsonAt(filePath: string): InstalledPackageMetadata | null {
  if (!existsSync(filePath)) return null
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as RawPackageJson
  if (!parsed.version) return null
  return {
    version: parsed.version,
    dependencies: parsed.dependencies ?? {},
    peerDependencies: parsed.peerDependencies ?? {},
  }
}

function findPackageWalkingUpNodeModules(startDir: string, pkgName: string): InstalledPackageMetadata | null {
  let currentDir = resolve(startDir)
  while (true) {
    const metadata = readPackageJsonAt(join(currentDir, "node_modules", pkgName, "package.json"))
    if (metadata) return metadata

    const parentDir = dirname(currentDir)
    if (parentDir === currentDir) break
    currentDir = parentDir
  }
  return null
}

function findPackageViaRequire(startDir: string, pkgName: string): InstalledPackageMetadata | null {
  const req = createRequire(join(resolve(startDir), "package.json"))

  try {
    const metadata = readPackageJsonAt(req.resolve(`${pkgName}/package.json`))
    if (metadata) return metadata
  } catch {
    // Package may restrict `./package.json` via its `exports` map
  }

  try {
    let currentDir = dirname(req.resolve(pkgName))
    while (true) {
      const candidate = join(currentDir, "package.json")
      if (existsSync(candidate)) {
        const parsed = JSON.parse(readFileSync(candidate, "utf8")) as RawPackageJson
        if (parsed.name === pkgName && parsed.version) {
          return {
            version: parsed.version,
            dependencies: parsed.dependencies ?? {},
            peerDependencies: parsed.peerDependencies ?? {},
          }
        }
      }
      const parentDir = dirname(currentDir)
      if (parentDir === currentDir) break
      currentDir = parentDir
    }
  } catch {
    // Package cannot be resolved from this directory
  }

  return null
}

export function resolveInstalledPackage(searchDirs: string[], pkgName: string): InstalledPackageMetadata | null {
  for (const dir of searchDirs) {
    const found = findPackageWalkingUpNodeModules(dir, pkgName)
    if (found) return found
  }
  for (const dir of searchDirs) {
    const found = findPackageViaRequire(dir, pkgName)
    if (found) return found
  }
  return null
}

export function normalizeSubpath(pkgName: string, rawSubpath: string): string {
  let sub = rawSubpath.trim()
  if (sub.startsWith(`${pkgName}/`)) {
    sub = sub.slice(pkgName.length + 1)
  }
  return sub.replace(/^\.\//, "").replace(/^\/+/, "")
}

export function resolveAutoExternals(
  pkg: CdnPackageEntry,
  allPackageNames: string[],
  metadata: InstalledPackageMetadata | null,
  autoExternal: boolean | "peers" | "all",
): string[] {
  if (pkg.external === false) return []

  const result = new Set<string>()
  const mode = autoExternal === true ? "peers" : autoExternal

  if (mode === "all") {
    for (const candidate of allPackageNames) {
      if (candidate !== pkg.name) result.add(candidate)
    }
  } else if (mode === "peers" && metadata) {
    const declaredDeps = new Set([...Object.keys(metadata.peerDependencies), ...Object.keys(metadata.dependencies)])
    for (const candidate of allPackageNames) {
      if (candidate !== pkg.name && declaredDeps.has(candidate)) {
        result.add(candidate)
      }
    }
  }

  if (Array.isArray(pkg.external)) {
    for (const ext of pkg.external) {
      if (ext && ext !== pkg.name) result.add(ext)
    }
  }

  return Array.from(result)
}
