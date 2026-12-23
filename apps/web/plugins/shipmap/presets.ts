import type { CdnOption, CdnPresetName, CdnProvider, QueryInput } from "./types.ts"

interface ParsedQueryEntry {
  key: string
  value: string | null
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "")
}

function appendQuery(baseUrl: string, query: string): string {
  if (!query) return baseUrl
  const clean = query.startsWith("?") ? query.slice(1) : query
  if (!clean) return baseUrl
  return baseUrl.includes("?") ? `${baseUrl}&${clean}` : `${baseUrl}?${clean}`
}

function parseQueryInput(input?: QueryInput): ParsedQueryEntry[] {
  if (!input) return []

  if (typeof input === "string") {
    const trimmed = input.trim().replace(/^\?/, "")
    if (!trimmed) return []
    const entries: ParsedQueryEntry[] = []
    for (const part of trimmed.split("&")) {
      if (!part) continue
      const eqIdx = part.indexOf("=")
      if (eqIdx === -1) {
        entries.push({ key: part, value: null })
      } else {
        entries.push({ key: part.slice(0, eqIdx), value: part.slice(eqIdx + 1) })
      }
    }
    return entries
  }

  const entries: ParsedQueryEntry[] = []
  for (const [key, val] of Object.entries(input)) {
    if (val === undefined || val === false) continue
    entries.push({ key, value: val === true ? null : String(val) })
  }
  return entries
}

export function mergeQueryParams(baseQuery?: QueryInput, extraQuery?: QueryInput, externals: string[] = []): string {
  const entries = [...parseQueryInput(baseQuery), ...parseQueryInput(extraQuery)]
  const mergedMap = new Map<string, string | null>()
  const externalSet = new Set<string>(externals)

  for (const entry of entries) {
    if (entry.key === "external" && entry.value) {
      for (const item of entry.value.split(",")) {
        const trimmed = item.trim()
        if (trimmed) externalSet.add(trimmed)
      }
      continue
    }
    mergedMap.set(entry.key, entry.value)
  }

  const parts: string[] = []
  if (externalSet.size > 0) {
    parts.push(`external=${Array.from(externalSet).join(",")}`)
  }
  mergedMap.forEach((value, key) => {
    parts.push(value === null ? key : `${key}=${value}`)
  })

  return parts.length > 0 ? `?${parts.join("&")}` : ""
}

export const CDN_PRESET_PRIORITY: readonly CdnPresetName[] = ["esm.sh", "cdnjs", "unpkg", "jsdelivr", "skypack", "jspm"]

export const CDN_PRESETS: Record<CdnPresetName, CdnProvider> = {
  "esm.sh": {
    base: "https://esm.sh",
    buildUrl({ base, name, version, subpath, query }) {
      const target = subpath ? `${name}@${version}/${subpath}` : `${name}@${version}`
      return appendQuery(`${base}/${target}`, query)
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}/${name}@${version}/`
    },
  },
  cdnjs: {
    base: "https://cdnjs.cloudflare.com/ajax/libs",
    buildUrl({ base, name, version, subpath, file, query }) {
      const entryFile = subpath ?? file ?? `${name}.min.js`
      return appendQuery(`${base}/${name}/${version}/${entryFile}`, query)
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}/${name}/${version}/`
    },
  },
  unpkg: {
    base: "https://unpkg.com",
    buildUrl({ base, name, version, subpath, query }) {
      const target = subpath ? `${name}@${version}/${subpath}` : `${name}@${version}`
      return appendQuery(`${base}/${target}`, mergeQueryParams("module", query))
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}/${name}@${version}/`
    },
  },
  jsdelivr: {
    base: "https://cdn.jsdelivr.net/npm",
    buildUrl({ base, name, version, subpath, query }) {
      const target = subpath ? `${name}@${version}/${subpath}/+esm` : `${name}@${version}/+esm`
      return appendQuery(`${base}/${target}`, query)
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}/${name}@${version}/`
    },
  },
  skypack: {
    base: "https://cdn.skypack.dev",
    buildUrl({ base, name, version, subpath, query }) {
      const target = subpath ? `${name}@${version}/${subpath}` : `${name}@${version}`
      return appendQuery(`${base}/${target}`, query)
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}/${name}@${version}/`
    },
  },
  jspm: {
    base: "https://ga.jspm.io/npm",
    buildUrl({ base, name, version, subpath, query }) {
      const target = subpath ? `${name}@${version}/${subpath}` : `${name}@${version}`
      return appendQuery(`${base}:${target}`, query)
    },
    buildPrefixUrl({ base, name, version }) {
      return `${base}:${name}@${version}/`
    },
  },
}

export function resolveCdnProvider(
  cdn: CdnOption = "esm.sh",
  cdnBase?: string,
): { provider: CdnProvider; isEsmSh: boolean } {
  if (typeof cdn === "string") {
    const preset = CDN_PRESETS[cdn]
    if (!preset) {
      throw new Error(`[shipmap] Unknown CDN preset "${cdn}". Supported presets: ${CDN_PRESET_PRIORITY.join(", ")}.`)
    }
    return {
      provider: { ...preset, base: stripTrailingSlash(cdnBase ?? preset.base ?? "") },
      isEsmSh: cdn === "esm.sh",
    }
  }

  if (typeof cdn === "function") {
    return {
      provider: { base: stripTrailingSlash(cdnBase ?? ""), buildUrl: cdn },
      isEsmSh: false,
    }
  }

  return {
    provider: { ...cdn, base: stripTrailingSlash(cdnBase ?? cdn.base ?? "") },
    isEsmSh: false,
  }
}
