import { degToRad } from "./constants"
import type { Point2D } from "./constants"
import type { LineEquation } from "./line"
import { vectorAngleDeg } from "./vector"

const { cos, sin } = Math

/**
 * Counter-clockwise 2D rotation of (x, y) around the origin by `thetaDegrees`.
 */
export function rotatePointDeg(x: number, y: number, thetaDegrees: number): Point2D {
  const rad = degToRad(thetaDegrees)
  const c = cos(rad)
  const s = sin(rad)
  return {
    x: c * x - s * y,
    y: s * x + c * y,
  }
}

/**
 * Counter-clockwise 2D rotation of point P around pivot Po by `thetaDegrees`.
 */
export function rotatePointAroundDeg(p: Point2D, po: Point2D, thetaDegrees: number): Point2D {
  const { x: rx, y: ry } = rotatePointDeg(p.x - po.x, p.y - po.y, thetaDegrees)
  return { x: rx + po.x, y: ry + po.y }
}

/**
 * Angle in degrees between the negative X-axis (-1, 0) and directed vector Pa -> Pb.
 */
export function angleFromNegativeXAxisDeg(pa: Point2D, pb: Point2D): number {
  return vectorAngleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, pa, pb)
}

/**
 * Precomputes cos/sin for rotating points into the reference frame defined by (Pa -> Pb).
 * Reuse the returned function across multiple points to avoid redundant trig calls.
 */
export function createFrameRotator(pa: Point2D, pb: Point2D): (p: Point2D) => Point2D {
  const rad = degToRad(angleFromNegativeXAxisDeg(pa, pb))
  const c = cos(rad)
  const s = sin(rad)
  return function rotatePoint(p: Point2D): Point2D {
    return {
      x: c * p.x - s * p.y,
      y: s * p.x + c * p.y,
    }
  }
}

/**
 * Convenience helper rotating a single point P into the reference frame defined by (Pa -> Pb).
 */
export function rotatePointToFrame(p: Point2D, pa: Point2D, pb: Point2D): Point2D {
  return createFrameRotator(pa, pb)(p)
}

/**
 * Line equation passing through Pa and the point obtained by rotating Pb around Po by `thetaRadians`.
 */
export function rotatedLineEquationRad(pa: Point2D, pb: Point2D, thetaRadians: number, po: Point2D): LineEquation {
  const deltaX = pb.x - po.x
  const deltaY = pb.y - po.y

  const rotatedX = po.x + deltaX * cos(thetaRadians) - deltaY * sin(thetaRadians)
  const rotatedY = po.y + deltaX * sin(thetaRadians) + deltaY * cos(thetaRadians)

  const A = rotatedY - pa.y
  const B = pa.x - rotatedX
  const C = rotatedX * pa.y - pa.x * rotatedY

  return { A, B, C }
}
