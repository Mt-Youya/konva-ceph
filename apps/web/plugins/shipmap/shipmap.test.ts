import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import type { BunPluginBuilderLike } from "./adapters/bun.ts"
import type { EsbuildPluginBuildLike } from "./adapters/esbuild.ts"
import type { RspackAssetSourceLike, RspackCompilationLike, RspackCompilerLike } from "./adapters/rspack.ts"
import { CDN_PRESET_PRIORITY, injectImportMapIntoHtml, resolveImportMap, shipmap } from "./index.ts"

const tempDirs: string[] = []

function createTempProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "shipmap-"))
  tempDirs.push(dir)
  return dir
}

function writeFakePkg(baseDir: string, name: string, version: string, extra: Record<string, unknown> = {}): void {
  const pkgDir = join(baseDir, "node_modules", name)
  mkdirSync(pkgDir, { recursive: true })
  writeFileSync(join(pkgDir, "package.json"), JSON.stringify({ name, version, ...extra }), "utf8")
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

describe("shipmap core", () => {
  it("resolves shorthand packages, hoisted monorepo node_modules, and normalized subpaths", () => {
    const root = createTempProject()
    const appDir = join(root, "apps", "web")
    mkdirSync(appDir, { recursive: true })

    writeFakePkg(root, "react", "19.3.1")
    writeFakePkg(root, "axios", "1.22.0")

    const result = resolveImportMap(
      {
        packages: [
          "axios",
          { name: "react", subpaths: ["jsx-runtime", "./jsx-dev-runtime", "react/compiler-runtime"] },
        ],
      },
      appDir,
    )

    expect(result.importMap).toEqual({
      imports: {
        axios: "https://esm.sh/axios@1.22.0",
        react: "https://esm.sh/react@19.3.1",
        "react/jsx-runtime": "https://esm.sh/react@19.3.1/jsx-runtime",
        "react/jsx-dev-runtime": "https://esm.sh/react@19.3.1/jsx-dev-runtime",
        "react/compiler-runtime": "https://esm.sh/react@19.3.1/compiler-runtime",
      },
    })
    expect(result.preconnectOrigins).toEqual(["https://esm.sh"])
    expect(result.preloadUrls).toEqual(["https://esm.sh/axios@1.22.0", "https://esm.sh/react@19.3.1"])
  })

  it("supports CDN presets in esm.sh -> cdnjs -> unpkg priority order and per-package overrides", () => {
    expect(CDN_PRESET_PRIORITY.slice(0, 3)).toEqual(["esm.sh", "cdnjs", "unpkg"])

    const cdnjs = resolveImportMap({
      cdn: "cdnjs",
      packages: [
        { name: "axios", version: "1.7.7", file: "esm/axios.min.js" },
        { name: "jszip", version: "3.10.1" },
        { name: "react", version: "19.0.0", cdn: "esm.sh" },
        { name: "lodash-es", version: "4.17.21", cdn: "unpkg", query: { meta: true } },
      ],
    })

    expect(cdnjs.importMap.imports).toEqual({
      axios: "https://cdnjs.cloudflare.com/ajax/libs/axios/1.7.7/esm/axios.min.js",
      jszip: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
      react: "https://esm.sh/react@19.0.0",
      "lodash-es": "https://unpkg.com/lodash-es@4.17.21?module&meta",
    })
    expect(cdnjs.preconnectOrigins).toEqual(["https://cdnjs.cloudflare.com", "https://esm.sh", "https://unpkg.com"])
  })

  it("supports autoExternal, mapSubpathPrefix, scopes, integrity, and HTML injection", () => {
    const root = createTempProject()
    writeFakePkg(root, "react", "19.3.1")
    writeFakePkg(root, "zustand", "5.1.1", { peerDependencies: { react: ">=18.0.0" } })

    const resolved = resolveImportMap(
      {
        autoExternal: "peers",
        packages: [
          "react",
          { name: "zustand", query: { target: "es2022" } },
          { name: "konva", version: "10.14.0", mapSubpathPrefix: true, preload: false, integrity: "sha384-konva" },
        ],
        scopes: { "/legacy/": { react: "https://esm.sh/react@18.3.1" } },
      },
      root,
    )

    expect(resolved.importMap.imports.zustand).toBe("https://esm.sh/zustand@5.1.1?external=react&target=es2022")
    expect(resolved.externalPrefixes).toEqual(new Set(["konva/"]))
    expect(resolved.importMap.integrity).toEqual({ "https://esm.sh/konva@10.14.0": "sha384-konva" })

    const html = injectImportMapIntoHtml("<html><head><title>App</title></head><body></body></html>", resolved)
    expect(html).toContain('<script type="importmap">')
    expect(html).toContain('<link rel="preconnect" href="https://esm.sh" crossorigin />')
    expect(html.indexOf('<script type="importmap">')).toBeLessThan(html.indexOf("<title>"))
  })
})

describe("shipmap bundler adapters", () => {
  it("shipmap.vite supports both Vite 4-7 (Rollup) and Vite 8+ (Rolldown) and guards SSR", () => {
    const plugin = shipmap.vite({
      packages: [
        { name: "react", version: "19.3.1" },
        { name: "konva", version: "10.14.0", mapSubpathPrefix: true },
      ],
    })
    const env = { command: "build" as const, mode: "production", isSsrBuild: false }

    expect(plugin.config({}, { ...env, isSsrBuild: true })).toBeUndefined()
    expect(plugin.transformIndexHtml("<html></html>")).toBe("<html></html>")

    const rollupCfg = plugin.config({ build: { rollupOptions: { external: [/^node:/] } } }, env)
    const rollupExt = rollupCfg?.build?.rollupOptions?.external as (id: string) => boolean
    expect(rollupExt("react")).toBe(true)
    expect(rollupExt("konva/lib/Core")).toBe(true)
    expect(rollupExt("node:fs")).toBe(true)
    expect(rollupExt("local-file")).toBe(false)

    const rolldownCfg = plugin.config.call(
      { meta: { rolldownVersion: "1.0.0" } },
      { build: { rolldownOptions: { external: "custom-ext" } } },
      env,
    )
    const rolldownExt = rolldownCfg?.build?.rolldownOptions?.external as (id: string) => boolean
    expect(rolldownExt("konva/lib/shapes/Rect")).toBe(true)
    expect(rolldownExt("custom-ext")).toBe(true)

    const htmlRes = plugin.transformIndexHtml("<html><head></head></html>")
    expect(typeof htmlRes).toBe("object")
    if (typeof htmlRes === "object") {
      expect(htmlRes.tags[0].tag).toBe("script")
      expect(htmlRes.tags[0].attrs.type).toBe("importmap")
    }
  })

  it("shipmap.rollup and shipmap.rolldown externalize imports and inject into emitted HTML assets", () => {
    for (const factory of [shipmap.rollup, shipmap.rolldown]) {
      const plugin = factory({
        packages: [{ name: "konva", version: "10.14.0", mapSubpathPrefix: true }],
      })

      const opts = plugin.options({ external: ["existing-pkg"] })
      const externalFn = opts.external as (id: string) => boolean
      expect(externalFn("konva")).toBe(true)
      expect(externalFn("konva/lib/Node")).toBe(true)
      expect(externalFn("existing-pkg")).toBe(true)
      expect(externalFn("other")).toBe(false)

      const bundle = {
        "index.html": { type: "asset", source: "<html><head></head><body></body></html>" },
        "main.js": { type: "chunk", source: "console.log(1)" },
      }
      plugin.generateBundle({}, bundle)
      expect(bundle["index.html"].source).toContain('<script type="importmap">')
      expect(bundle["main.js"].source).toBe("console.log(1)")
    }
  })

  it("shipmap.esbuild externalizes imports via onResolve and injects HTML on end", () => {
    const dir = createTempProject()
    const htmlPath = join(dir, "index.html")
    writeFileSync(htmlPath, "<html><head></head><body></body></html>", "utf8")

    let onResolveCb: ((args: { path: string }) => { path?: string; external?: boolean } | null | undefined) | undefined
    let onEndCb: ((result: { errors?: unknown[] }) => void) | undefined
    let capturedSnippet = ""

    const mockBuild: EsbuildPluginBuildLike = {
      initialOptions: { absWorkingDir: dir },
      onResolve(_opts, cb) {
        onResolveCb = cb
      },
      onEnd(cb) {
        onEndCb = cb
      },
    }

    const plugin = shipmap.esbuild({
      packages: [
        { name: "react", version: "19.3.1" },
        { name: "konva", version: "10.14.0", mapSubpathPrefix: true },
      ],
      htmlFile: "index.html",
      onResolved(_res, snippet) {
        capturedSnippet = snippet
      },
    })

    plugin.setup(mockBuild)

    expect(onResolveCb?.({ path: "react" })).toEqual({ path: "react", external: true })
    expect(onResolveCb?.({ path: "konva/lib/Core" })).toEqual({ path: "konva/lib/Core", external: true })
    expect(onResolveCb?.({ path: "not-mapped" })).toBeUndefined()
    expect(capturedSnippet).toContain("https://esm.sh/react@19.3.1")

    onEndCb?.({ errors: [] })
    expect(readFileSync(htmlPath, "utf8")).toContain('<script type="importmap">')
  })

  it("shipmap.rspack and shipmap.webpack register ESM externals and inject HTML via processAssets", () => {
    for (const factory of [shipmap.rspack, shipmap.webpack]) {
      const assets: Record<string, RspackAssetSourceLike> = {
        "index.html": {
          source: () => "<html><head></head><body></body></html>",
          size: () => 39,
        },
      }

      let thisCompilationCb: ((compilation: RspackCompilationLike) => void) | undefined
      const compiler: RspackCompilerLike = {
        options: {},
        hooks: {
          thisCompilation: {
            tap(_name, cb) {
              thisCompilationCb = cb
            },
          },
        },
      }

      const plugin = factory({
        packages: [
          { name: "react", version: "19.3.1" },
          { name: "konva", version: "10.14.0", mapSubpathPrefix: true },
        ],
      })
      plugin.apply(compiler)

      const externals = compiler.options.externals as Array<
        (data: { request?: string }, cb: (err?: Error | null, res?: string) => void) => void
      >
      expect(Array.isArray(externals)).toBe(true)

      let extResult: string | undefined
      externals[0]({ request: "konva/lib/Stage" }, (_err, res) => {
        extResult = res
      })
      expect(extResult).toBe("module konva/lib/Stage")

      let unmappedResult: string | undefined = "sentinel"
      externals[0]({ request: "unmapped" }, (_err, res) => {
        unmappedResult = res
      })
      expect(unmappedResult).toBeUndefined()

      let processAssetsCb: ((a: Record<string, RspackAssetSourceLike>) => void) | undefined
      thisCompilationCb?.({
        updateAsset(name, source) {
          assets[name] = source
        },
        hooks: {
          processAssets: {
            tap(_opts, cb) {
              processAssetsCb = cb
            },
          },
        },
      })
      processAssetsCb?.(assets)

      expect(assets["index.html"].source()).toContain('<script type="importmap">')
    }
  })

  it("shipmap.farm externalizes via resolve hook and injects HTML in finalizeResources", () => {
    const plugin = shipmap.farm({
      packages: [
        { name: "react", version: "19.3.1" },
        { name: "konva", version: "10.14.0", mapSubpathPrefix: true },
      ],
    })

    plugin.config({})
    expect(plugin.resolve.executor({ source: "react" })).toEqual({
      resolvedPath: "react",
      external: true,
      sideEffects: false,
    })
    expect(plugin.resolve.executor({ source: "konva/lib/Core" })).toEqual({
      resolvedPath: "konva/lib/Core",
      external: true,
      sideEffects: false,
    })
    expect(plugin.resolve.executor({ source: "./local.ts" })).toBeNull()

    const resourcesMap = {
      "index.html": {
        name: "index.html",
        resourceType: "html",
        bytes: Array.from(Buffer.from("<html><head></head><body></body></html>", "utf8")),
      },
      "index.js": {
        name: "index.js",
        resourceType: "js",
        bytes: Array.from(Buffer.from("console.log(1)", "utf8")),
      },
    }
    plugin.finalizeResources.executor({ resourcesMap })
    const outHtml = Buffer.from(resourcesMap["index.html"].bytes).toString("utf8")
    expect(outHtml).toContain('<script type="importmap">')
    expect(Buffer.from(resourcesMap["index.js"].bytes).toString("utf8")).toBe("console.log(1)")
  })

  it("shipmap.bun externalizes via onResolve and injects HTML on end when available", () => {
    const dir = createTempProject()
    const htmlPath = join(dir, "index.html")
    writeFileSync(htmlPath, "<html><head></head><body></body></html>", "utf8")

    let onResolveCb: ((args: { path: string }) => { path: string; external?: boolean } | null | undefined) | undefined
    let onEndCb: ((result: { success?: boolean }) => void) | undefined

    const mockBunBuild: BunPluginBuilderLike = {
      config: { root: dir },
      onResolve(_opts, cb) {
        onResolveCb = cb
      },
      onEnd(cb) {
        onEndCb = cb
      },
    }

    const plugin = shipmap.bun({
      packages: [
        { name: "react", version: "19.3.1" },
        { name: "konva", version: "10.14.0", mapSubpathPrefix: true },
      ],
      htmlFile: "index.html",
    })
    plugin.setup(mockBunBuild)

    expect(onResolveCb?.({ path: "react" })).toEqual({ path: "react", external: true })
    expect(onResolveCb?.({ path: "konva/lib/Stage" })).toEqual({ path: "konva/lib/Stage", external: true })
    expect(onResolveCb?.({ path: "unmapped" })).toBeUndefined()

    onEndCb?.({ success: true })
    expect(readFileSync(htmlPath, "utf8")).toContain('<script type="importmap">')
  })
})
