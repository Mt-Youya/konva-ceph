export interface Point2D {
  readonly x: number
  readonly y: number
}

export type IPoint = Point2D

/**
 * Global floating-point tolerance for 2D computational geometry comparisons.
 */
export const EPSILON = 1e-9

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI
}

/**
 * Round a numeric value to the specified decimal places and normalize -0 to 0.
 */
export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals
  const rounded = Math.round(value * factor) / factor
  return Object.is(rounded, -0) ? 0 : rounded
}
