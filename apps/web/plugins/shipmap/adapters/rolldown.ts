import { createRollupLikePlugin } from "./rollup.ts"
import type { RollupShipmapOptions, RollupShipmapPlugin } from "./rollup.ts"

export type RolldownShipmapOptions = RollupShipmapOptions
export type RolldownShipmapPlugin = RollupShipmapPlugin

/**
 * Rolldown plugin adapter: shares the Rollup plugin contract for native Rolldown builds.
 */
export function rolldownShipmap(options: RolldownShipmapOptions): RolldownShipmapPlugin {
  return createRollupLikePlugin("shipmap:rolldown", options)
}
