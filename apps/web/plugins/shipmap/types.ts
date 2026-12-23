export type CdnPresetName = "esm.sh" | "cdnjs" | "unpkg" | "jsdelivr" | "skypack" | "jspm"

export type QueryValue = string | number | boolean | undefined
export type QueryInput = string | Record<string, QueryValue>

export interface CdnUrlContext {
  /** Package name (e.g. "react", "@tanstack/react-router") */
  name: string
  /** Resolved package version (e.g. "19.3.1") */
  version: string
  /** Normalized subpath without leading slash or package name (e.g. "client", "jsx-runtime") */
  subpath?: string
  /** Optional entry filename for file-based CDNs such as `cdnjs` (e.g. "esm/axios.min.js") */
  file?: string
  /** Merged query string (either "" or starting with "?") */
  query: string
  /** External package names resolved for this entry */
  external: string[]
  /** Effective CDN base URL without trailing slash */
  base: string
}

export interface CdnPrefixUrlContext {
  /** Package name */
  name: string
  /** Resolved package version */
  version: string
  /** Effective CDN base URL without trailing slash */
  base: string
}

export interface CdnProvider {
  /** Default base URL for this CDN provider (can be overridden by `cdnBase`) */
  base?: string
  /** Build the CDN URL for an entry or subpath specifier */
  buildUrl: (ctx: CdnUrlContext) => string
  /** Build the trailing-slash prefix URL when `mapSubpathPrefix: true` */
  buildPrefixUrl?: (ctx: CdnPrefixUrlContext) => string
}

export type CdnOption = CdnPresetName | CdnProvider | ((ctx: CdnUrlContext) => string)

export interface CdnPackageEntry {
  /** Package name in package.json (e.g. "react", "konva", "@base-ui/react") */
  name: string
  /** Optional subpath imports to map (e.g. ["jsx-runtime"] or ["react/jsx-runtime"]) */
  subpaths?: string[]
  /** Override version instead of reading from installed node_modules */
  version?: string
  /** Override CDN provider for this package (defaults to plugin-level `cdn`) */
  cdn?: CdnOption
  /** Override CDN base URL for this package */
  cdnBase?: string
  /** Entry filename for file-based CDNs such as `cdnjs` (e.g. "esm/axios.min.js") */
  file?: string
  /**
   * Whether to map and externalize the bare package entry itself (e.g. `"react"`).
   * Set to `false` for subpath-only packages where the root entry is never imported.
   * @default true
   */
  entry?: boolean
  /** Optional directory or directories used to resolve `node_modules/<name>/package.json` */
  resolveFrom?: string | string[]
  /**
   * Packages to pass as external dependencies to the CDN (e.g. `["react", "react-dom"]`
   * generates `?external=react,react-dom` on `esm.sh`).
   * Set to `false` to opt out of global `autoExternal` for this package.
   */
  external?: string[] | false
  /** Extra query string or key-value params appended to the CDN URL */
  query?: QueryInput
  /**
   * Emit a trailing-slash prefix mapping (e.g. `"konva/": "https://esm.sh/konva@10.14.0/"`)
   * and externalize all `<name>/*` imports during bundling.
   */
  mapSubpathPrefix?: boolean
  /** Override global `preload` behavior for this package */
  preload?: boolean
  /**
   * Optional SRI integrity hash(es) emitted in the import map's `"integrity"` field.
   * Pass a string for the root entry, or a record keyed by specifier or URL.
   */
  integrity?: string | Record<string, string>
  /** Custom CDN URL builder for this package */
  url?: (name: string, version: string, subpath?: string) => string
  /** Custom trailing-slash prefix URL builder when `mapSubpathPrefix: true` */
  prefixUrl?: (name: string, version: string) => string
}

export type CdnPackageInput = string | CdnPackageEntry

export interface ImportMapDocument {
  imports: Record<string, string>
  scopes?: Record<string, Record<string, string>>
  integrity?: Record<string, string>
}

export type InjectPosition = "head-prepend" | "head"

export interface ShipmapCoreOptions {
  /** Packages to externalize and resolve via `<script type="importmap">` */
  packages: CdnPackageInput[]
  /**
   * CDN provider preset, custom provider object, or URL builder function.
   * Built-in priority order: `esm.sh` -> `cdnjs` -> `unpkg` -> `jsdelivr` -> `skypack` -> `jspm`.
   * @default "esm.sh"
   */
  cdn?: CdnOption
  /** Override the base URL of the selected CDN provider */
  cdnBase?: string
  /** Project root directory for resolving `node_modules` (defaults to bundler root or `process.cwd()`) */
  root?: string
  /** Global directory or directories used as fallback when resolving installed package versions */
  resolveFrom?: string | string[]
  /**
   * Automatically pass shared mapped packages as `?external=...` (used by `esm.sh` and custom providers):
   * - `false`: disabled (default)
   * - `true` | `"peers"`: externalize any `peerDependencies` / `dependencies` of a package that are also in `packages`
   * - `"all"`: externalize all other packages in `packages`
   * @default false
   */
  autoExternal?: boolean | "peers" | "all"
  /** Global hook to compute extra query parameters for a package */
  resolveQuery?: (pkg: CdnPackageEntry) => QueryInput
  /**
   * Emit `<link rel="modulepreload">` hints:
   * - `true` | `"entries"`: preload root package entries (default)
   * - `"all"`: preload root entries and explicit subpaths
   * - `false`: disable modulepreload hints
   * @default true
   */
  preload?: boolean | "entries" | "all"
  /**
   * Emit `<link rel="preconnect" crossorigin>` hints for unique CDN origins.
   * @default true
   */
  preconnect?: boolean
  /** Additional static entries merged into `importMap.imports` */
  extraImports?: Record<string, string>
  /** Optional `scopes` map per the HTML Import Map specification */
  scopes?: Record<string, Record<string, string>>
  /** Optional `integrity` map (URL -> SRI hash) per the HTML Import Map specification */
  integrity?: Record<string, string>
  /**
   * Where to inject tags in HTML documents.
   * Note: `<script type="importmap">` must appear before any `<script type="module">`.
   * @default "head-prepend"
   */
  injectTo?: InjectPosition
  /**
   * Pretty-print the injected import map JSON.
   * @default false
   */
  pretty?: boolean
  /**
   * Callback invoked once the import map is resolved, receiving both the structured
   * result and the ready-to-inject HTML snippet.
   */
  onResolved?: (result: ResolvedImportMapResult, htmlSnippet: string) => void
}

export interface ShipmapHtmlTag {
  tag: "script" | "link"
  attrs: Record<string, string>
  children?: string
  injectTo: InjectPosition
}

export interface ResolvedImportMapResult {
  importMap: ImportMapDocument
  externalIds: Set<string>
  externalPrefixes: Set<string>
  preloadUrls: string[]
  preconnectOrigins: string[]
}

export interface InstalledPackageMetadata {
  version: string
  dependencies: Record<string, string>
  peerDependencies: Record<string, string>
}

export type BundlerExternalOption =
  | string
  | RegExp
  | Array<string | RegExp>
  | ((source: string, importer: string | undefined, isResolved: boolean) => boolean | null | void)
