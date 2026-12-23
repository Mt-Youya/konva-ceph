import { createRspackLikePlugin } from "./rspack.ts"
import type { RspackShipmapOptions, RspackShipmapPlugin } from "./rspack.ts"

export type WebpackShipmapOptions = RspackShipmapOptions
export type WebpackShipmapPlugin = RspackShipmapPlugin

/**
 * Webpack 5 plugin adapter: shares the Tapable compiler contract with Rspack.
 */
export function webpackShipmap(options: WebpackShipmapOptions): WebpackShipmapPlugin {
  return createRspackLikePlugin("shipmap:webpack", options)
}
