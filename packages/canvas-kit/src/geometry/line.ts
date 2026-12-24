import { EPSILON } from "./constants"
import type { Point2D } from "./constants"

const { abs, sqrt } = Math

export interface LineEquation {
  A: number
  B: number
  C: number
}

/**
 * Standard form line equation Ax + By + C = 0 passing through Pa and Pb.
 */
export function toLineEquation(pa: Point2D, pb: Point2D): LineEquation {
  const A = pb.y - pa.y
  const B = pa.x - pb.x
  const C = pb.x * pa.y - pa.x * pb.y
  return { A, B, C }
}

/**
 * Perpendicular distance from point P to line (Pa, Pb).
 * Falls back to Euclidean distance to Pa if Pa and Pb coincide.
 */
export function distancePointToLine(p: Point2D, pa: Point2D, pb: Point2D): number {
  const dx = pb.x - pa.x
  const dy = pb.y - pa.y
  const denom = sqrt(dy * dy + dx * dx)
  if (denom < EPSILON) {
    const px = pa.x - p.x
    const py = pa.y - p.y
    return sqrt(px * px + py * py)
  }

  const numerator = abs(dy * p.x - dx * p.y + pb.x * pa.y - pb.y * pa.x)
  return numerator / denom
}

/**
 * Orthogonal projection (foot of the perpendicular) of point P onto line (Pa, Pb).
 * Returns Pa if Pa and Pb coincide.
 */
export function projectPointOntoLine(p: Point2D, pa: Point2D, pb: Point2D): Point2D {
  const { A, B, C } = toLineEquation(pa, pb)
  const denom = A * A + B * B
  if (denom < EPSILON) {
    return { x: pa.x, y: pa.y }
  }

  return {
    x: (B * B * p.x - A * B * p.y - A * C) / denom,
    y: (-A * B * p.x + A * A * p.y - B * C) / denom,
  }
}

/**
 * Slope of line (Pa, Pb). Returns `null` for vertical lines (|dx| < EPSILON), 0 for horizontal lines.
 */
export function lineSlope(pa: Point2D, pb: Point2D): number | null {
  const dx = pb.x - pa.x
  if (abs(dx) < EPSILON) return null

  const dy = pb.y - pa.y
  if (abs(dy) < EPSILON) return 0

  return dy / dx
}

/**
 * Exception-free intersection of lines (p1, p2) and (p3, p4) using Cramer's rule.
 * Returns `null` when lines are parallel or degenerate (|det| < EPSILON).
 */
export function lineIntersection(p1: Point2D, p2: Point2D, p3: Point2D, p4: Point2D): Point2D | null {
  const l1 = toLineEquation(p1, p2)
  const l2 = toLineEquation(p3, p4)
  const det = l1.A * l2.B - l2.A * l1.B

  if (abs(det) < EPSILON) {
    return null
  }

  return {
    x: (l2.C * l1.B - l1.C * l2.B) / det,
    y: (l2.A * l1.C - l1.A * l2.C) / det,
  }
}
