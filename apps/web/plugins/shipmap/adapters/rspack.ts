import { injectImportMapIntoHtml, renderImportMapHtml } from "../html.ts"
import { createExternalMatcher, resolveImportMap } from "../import-map.ts"
import type { ShipmapCoreOptions } from "../types.ts"

export interface RspackAssetSourceLike {
  source(): string | Buffer
  size(): number
}

export interface RspackCompilationLike {
  assets?: Record<string, RspackAssetSourceLike>
  updateAsset?: (name: string, source: RspackAssetSourceLike) => void
  hooks: {
    processAssets?: {
      tap(
        options: { name: string; stage?: number },
        callback: (assets: Record<string, RspackAssetSourceLike>) => void,
      ): void
    }
  }
}

export interface RspackCompilerLike {
  context?: string
  options: {
    externals?: unknown
    [key: string]: unknown
  }
  webpack?: {
    sources?: { RawSource?: new (value: string) => RspackAssetSourceLike }
    Compilation?: { PROCESS_ASSETS_STAGE_OPTIMIZE_INLINE?: number }
  }
  hooks: {
    thisCompilation?: {
      tap(name: string, callback: (compilation: RspackCompilationLike) => void): void
    }
    emit?: {
      tap(name: string, callback: (compilation: RspackCompilationLike) => void): void
    }
  }
}

export interface RspackShipmapOptions extends ShipmapCoreOptions {
  /**
   * External module format prefix used in Webpack/Rspack `externals`.
   * @default "module"
   */
  externalType?: string
  /**
   * Automatically inject `<script type="importmap">` into emitted `.html` assets.
   * @default true
   */
  injectHtml?: boolean
  /** Disable plugin */
  enabled?: boolean
}

export interface RspackShipmapPlugin {
  name: string
  apply(compiler: RspackCompilerLike): void
}

function createRawSource(compiler: RspackCompilerLike, content: string): RspackAssetSourceLike {
  const RawSource = compiler.webpack?.sources?.RawSource
  if (RawSource) return new RawSource(content)
  return {
    source: () => content,
    size: () => Buffer.byteLength(content, "utf8"),
  }
}

export function createRspackLikePlugin(name: string, options: RspackShipmapOptions): RspackShipmapPlugin {
  const {
    injectTo = "head-prepend",
    pretty = false,
    externalType = "module",
    injectHtml = true,
    enabled = true,
  } = options

  return {
    name,
    apply(compiler) {
      if (!enabled) return

      const rootDir = options.root ?? compiler.context ?? process.cwd()
      const resolved = resolveImportMap(options, rootDir)
      options.onResolved?.(resolved, renderImportMapHtml(resolved, { injectTo, pretty }))

      const shouldExternalize = createExternalMatcher(resolved.externalIds, resolved.externalPrefixes)

      function externalHandler(
        data: { request?: string; context?: string },
        callback: (err?: Error | null, result?: string) => void,
      ): void {
        const req = data.request
        if (req && shouldExternalize(req, data.context, false)) {
          callback(null, `${externalType} ${req}`)
          return
        }
        callback()
      }

      const existing = compiler.options.externals
      if (!existing) {
        compiler.options.externals = [externalHandler]
      } else if (Array.isArray(existing)) {
        existing.push(externalHandler)
      } else {
        compiler.options.externals = [existing, externalHandler]
      }

      if (!injectHtml) return

      function transformHtmlAssets(
        compilation: RspackCompilationLike,
        assets: Record<string, RspackAssetSourceLike>,
      ): void {
        for (const [fileName, asset] of Object.entries(assets)) {
          if (!fileName.endsWith(".html")) continue
          const raw = asset.source()
          const html = typeof raw === "string" ? raw : raw.toString("utf8")
          const nextHtml = injectImportMapIntoHtml(html, resolved, { injectTo, pretty })
          const nextSource = createRawSource(compiler, nextHtml)
          if (compilation.updateAsset) {
            compilation.updateAsset(fileName, nextSource)
          } else {
            assets[fileName] = nextSource
          }
        }
      }

      if (compiler.hooks.thisCompilation) {
        compiler.hooks.thisCompilation.tap(name, (compilation) => {
          if (compilation.hooks.processAssets) {
            const stage = compiler.webpack?.Compilation?.PROCESS_ASSETS_STAGE_OPTIMIZE_INLINE
            compilation.hooks.processAssets.tap(stage !== undefined ? { name, stage } : { name }, (assets) => {
              transformHtmlAssets(compilation, assets)
            })
          }
        })
      } else if (compiler.hooks.emit) {
        compiler.hooks.emit.tap(name, (compilation) => {
          if (compilation.assets) {
            transformHtmlAssets(compilation, compilation.assets)
          }
        })
      }
    },
  }
}

/**
 * Rspack plugin adapter: externalizes mapped packages as native ESM (`module <id>`)
 * and injects `<script type="importmap">` into emitted `.html` assets.
 */
export function rspackShipmap(options: RspackShipmapOptions): RspackShipmapPlugin {
  return createRspackLikePlugin("shipmap:rspack", options)
}
