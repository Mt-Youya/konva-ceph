import { EPSILON, radToDeg } from "./constants"
import type { Point2D } from "./constants"

const { abs, acos, max, min, sqrt } = Math

export type PointSide = "left" | "right" | "collinear"
export type SegmentPosition = "before" | "on" | "after"

/**
 * Midpoint of two 2D points.
 */
export function midpoint(a: Point2D, b: Point2D): Point2D {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  }
}

/**
 * Euclidean distance between two 2D points.
 */
export function distanceBetweenPoints(pa: Point2D, pb: Point2D): number {
  const dx = pb.x - pa.x
  const dy = pb.y - pa.y
  return sqrt(dx * dx + dy * dy)
}

/**
 * Unsigned angle in degrees [0, 180] between directed vectors (p1 -> p2) and (p3 -> p4).
 * Returns 0 if either vector is degenerate (length < EPSILON).
 */
export function vectorAngleDeg(p1: Point2D, p2: Point2D, p3: Point2D, p4: Point2D): number {
  const vax = p2.x - p1.x
  const vay = p2.y - p1.y
  const vbx = p4.x - p3.x
  const vby = p4.y - p3.y

  const magA = sqrt(vax * vax + vay * vay)
  const magB = sqrt(vbx * vbx + vby * vby)
  if (magA < EPSILON || magB < EPSILON) {
    return 0
  }

  const dot = vax * vbx + vay * vby
  const cosAngle = max(-1, min(1, dot / (magA * magB)))
  return radToDeg(acos(cosAngle))
}

/**
 * Classifies point P relative to directed vector Pa -> Pb using the 2D cross product.
 * Returns "left", "right", or "collinear" (within EPSILON).
 */
export function pointSideOfVector(p: Point2D, pa: Point2D, pb: Point2D): PointSide {
  const crossProduct = (pb.x - p.x) * (pa.y - p.y) - (pb.y - p.y) * (pa.x - p.x)
  if (crossProduct > EPSILON) return "left"
  if (crossProduct < -EPSILON) return "right"
  return "collinear"
}

/**
 * Classifies a collinear point P relative to directed segment Pa -> Pb:
 * - "before": before Pa
 * - "on": on segment [Pa, Pb] (within EPSILON)
 * - "after": beyond Pb
 *
 * Returns `null` if Pa and Pb coincide.
 */
export function pointPositionOnSegment(p: Point2D, pa: Point2D, pb: Point2D): SegmentPosition | null {
  if (abs(pa.x - pb.x) < EPSILON && abs(pa.y - pb.y) < EPSILON) {
    return null
  }
  if (abs(pa.x - pb.x) < EPSILON) {
    if (pb.y > pa.y) {
      if (p.y > pb.y + EPSILON) return "after"
      if (p.y < pa.y - EPSILON) return "before"
      return "on"
    }
    if (p.y < pb.y - EPSILON) return "after"
    if (p.y > pa.y + EPSILON) return "before"
    return "on"
  }
  if (pb.x > pa.x) {
    if (p.x < pa.x - EPSILON) return "before"
    if (p.x > pb.x + EPSILON) return "after"
    return "on"
  }
  if (p.x > pa.x + EPSILON) return "before"
  if (p.x < pb.x - EPSILON) return "after"
  return "on"
}

/**
 * Determines the sign (+1 or -1) of a directed angle from intersection positions on both segments.
 */
export function signedAngleSign(posA: SegmentPosition, posB: SegmentPosition): 1 | -1 {
  if (posA === "after" && posB !== "before") {
    return -1
  }
  if (posA === "on" && posB === "after") {
    return -1
  }
  return 1
}
