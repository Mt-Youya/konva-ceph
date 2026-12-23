import {
  createFrameRotator,
  lineIntersection,
  lineSlope,
  midpoint,
  pointPositionOnSegment,
  projectPointOntoLine,
  signedAngleSign,
  vectorAngleDeg,
} from "@ceph/canvas-kit"
import type { IPoint } from "@ceph/shared/types"

import type { AngleFormulaId, FormulaFn } from "../types"

function computeSignedAngleByIntersection(p1: IPoint, p2: IPoint, p3: IPoint, p4: IPoint, angle: number): number {
  const pi = lineIntersection(p1, p2, p3, p4)
  if (!pi) return 0
  const posA = pointPositionOnSegment(pi, p1, p2)
  const posB = pointPositionOnSegment(pi, p3, p4)
  if (posA === null || posB === null) return 0
  return angle * signedAngleSign(posA, posB)
}

export const ANGLE_FORMULAS: Readonly<Record<AngleFormulaId, FormulaFn>> = {
  /** Unsigned angle [0°, 180°] between vectors (p1->p2) and (p3->p4). */
  angleNormal([p1, p2, p3, p4]) {
    return vectorAngleDeg(p1, p2, p3, p4)
  },

  /** Signed angle between midpoint line mid(p1,p2)->mid(p3,p4) and line p5->p6. */
  angleMidpointSigned([p1, p2, p3, p4, p5, p6]) {
    const c1 = midpoint(p1, p2)
    const c2 = midpoint(p3, p4)
    const angle = vectorAngleDeg(c1, c2, p5, p6)
    return computeSignedAngleByIntersection(c1, c2, p5, p6, angle)
  },

  /** Unsigned angle between midpoint line mid(p1,p2)->mid(p3,p4) and line p5->p6 (e.g., OP-FH, L1-OP). */
  angleMidpointUnsigned([p1, p2, p3, p4, p5, p6]) {
    const c1 = midpoint(p1, p2)
    const c2 = midpoint(p3, p4)
    return vectorAngleDeg(c1, c2, p5, p6)
  },

  /** Signed angle between (p1->p2) and (p3->p4) using intersection segment classification; 0 if parallel. */
  angleSignedByIntersection([p1, p2, p3, p4]) {
    const angle = vectorAngleDeg(p1, p2, p3, p4)
    return computeSignedAngleByIntersection(p1, p2, p3, p4, angle)
  },

  /** Projects p1 and p3 onto (p4,p5), selects the more anterior (larger x) point to form angle with p2 (Z-Angle). */
  angleRightmostProjection([p1, p2, p3, p4, p5]) {
    const projA = projectPointOntoLine(p1, p4, p5)
    const projB = projectPointOntoLine(p3, p4, p5)
    return projA.x > projB.x ? vectorAngleDeg(p1, p2, p4, p5) : vectorAngleDeg(p3, p2, p4, p5)
  },

  /** Signed angle comparing slopes of (p1->p2) and (p3->p4); safely handles vertical lines. */
  angleSignedBySlope([p1, p2, p3, p4]) {
    const angle = vectorAngleDeg(p1, p2, p3, p4)
    const slope1 = lineSlope(p1, p2)
    const slope2 = lineSlope(p3, p4)
    if (slope1 === null && slope2 === null) return 0
    if (slope1 === null || slope2 === null) return angle
    return slope1 < slope2 ? -angle : angle
  },

  /** Burstone facial convexity (G-Sn-Pg') signed by horizontal ordering in FH frame. */
  angleSignedByFrameX([g, sn, _unused, pogPrime, po, or]) {
    const rotate = createFrameRotator(po, or)
    const rG = rotate(g)
    const rSn = rotate(sn)
    const angle = vectorAngleDeg(sn, pogPrime, g, sn)
    return rSn.x - rG.x > 0 ? -angle : angle
  },

  /** Jarabak posterior facial angle sum: Saddle (N-S-Ar) + Articular (S-Ar-Go) + Gonial (Ar-Go-Me). */
  angleRingSummation([p1, p2, p3, p4, p5, p6]) {
    const angle1 = vectorAngleDeg(p5, p6, p4, p3)
    const angle2 = vectorAngleDeg(p3, p4, p3, p2)
    const angle3 = vectorAngleDeg(p2, p3, p2, p1)
    return angle1 + angle2 + angle3
  },
}
