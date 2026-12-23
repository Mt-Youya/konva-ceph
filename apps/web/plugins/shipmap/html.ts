import type { InjectPosition, ResolvedImportMapResult, ShipmapHtmlTag } from "./types.ts"

export interface RenderHtmlOptions {
  injectTo?: InjectPosition
  pretty?: boolean
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")
}

function renderAttrs(attrs: Record<string, string>): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(attrs)) {
    parts.push(value === "" ? key : `${key}="${escapeAttr(value)}"`)
  }
  return parts.length > 0 ? ` ${parts.join(" ")}` : ""
}

export function buildImportMapTags(
  resolved: ResolvedImportMapResult,
  options: RenderHtmlOptions = {},
): ShipmapHtmlTag[] {
  if (Object.keys(resolved.importMap.imports).length === 0) return []

  const { injectTo = "head-prepend", pretty = false } = options
  const tags: ShipmapHtmlTag[] = [
    {
      tag: "script",
      attrs: { type: "importmap" },
      children: pretty ? JSON.stringify(resolved.importMap, null, 2) : JSON.stringify(resolved.importMap),
      injectTo,
    },
  ]

  for (const origin of resolved.preconnectOrigins) {
    tags.push({
      tag: "link",
      attrs: { rel: "preconnect", href: origin, crossorigin: "" },
      injectTo,
    })
  }

  for (const href of resolved.preloadUrls) {
    tags.push({
      tag: "link",
      attrs: { rel: "modulepreload", href, crossorigin: "" },
      injectTo,
    })
  }

  return tags
}

export function renderImportMapHtml(resolved: ResolvedImportMapResult, options: RenderHtmlOptions = {}): string {
  const tags = buildImportMapTags(resolved, options)
  return tags
    .map((item) => {
      const attrs = renderAttrs(item.attrs)
      return item.tag === "script" ? `<script${attrs}>${item.children ?? ""}</script>` : `<link${attrs} />`
    })
    .join("\n")
}

export function injectImportMapIntoHtml(
  html: string,
  resolved: ResolvedImportMapResult,
  options: RenderHtmlOptions = {},
): string {
  const snippet = renderImportMapHtml(resolved, options)
  if (!snippet) return html

  const { injectTo = "head-prepend" } = options
  if (injectTo === "head") {
    if (/<\/head>/i.test(html)) {
      return html.replace(/<\/head>/i, `${snippet}\n</head>`)
    }
    return `${snippet}\n${html}`
  }

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}\n${snippet}`)
  }

  return `${snippet}\n${html}`
}
