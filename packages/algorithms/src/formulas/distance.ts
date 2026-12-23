import {
  createFrameRotator,
  distanceBetweenPoints,
  distancePointToLine,
  lineIntersection,
  midpoint,
  pointSideOfVector,
  projectPointOntoLine,
  rotatePointAroundDeg,
} from "@ceph/canvas-kit"

import type { DistanceFormulaId, FormulaFn } from "../types"

export const DISTANCE_FORMULAS: Readonly<Record<DistanceFormulaId, FormulaFn>> = {
  /** Direct Euclidean distance between two landmarks. */
  distanceEuclidean([p1, p2]) {
    return distanceBetweenPoints(p1, p2)
  },

  /** Unsigned perpendicular distance from landmark p to line (f1, f2). */
  distancePointToLine([p, f1, f2]) {
    return distancePointToLine(p, f1, f2)
  },

  /** Signed perpendicular distance from landmark p to directed line (f1 -> f2); left is negative. */
  distancePointToLineSigned([p, f1, f2]) {
    const distance = f1.y < f2.y ? distancePointToLine(p, f1, f2) : distancePointToLine(p, f2, f1)
    const side = pointSideOfVector(p, f1, f2)
    if (side === "collinear") return 0
    return side === "left" ? -distance : distance
  },

  /** Unsigned distance between projections of p1 and p2 onto line (f1, f2). */
  distanceProjectedSpan([p1, p2, f1, f2]) {
    const foot1 = projectPointOntoLine(p1, f1, f2)
    const foot2 = projectPointOntoLine(p2, f1, f2)
    return distanceBetweenPoints(foot1, foot2)
  },

  /** Signed distance between projections of p1 and p2 onto line (f1, f2). */
  distanceProjectedSpanSigned([p1, p2, f1, f2]) {
    const foot1 = projectPointOntoLine(p1, f1, f2)
    const foot2 = projectPointOntoLine(p2, f1, f2)
    const distance = distanceBetweenPoints(foot1, foot2)
    const side = pointSideOfVector(p2, p1, foot1)
    if (side === "collinear") return 0
    return side === "left" ? -distance : distance
  },

  /** Unsigned vertical span |rP2.y - rP1.y| in reference frame (f1 -> f2). */
  distanceFrameVertical([p1, p2, f1, f2]) {
    const rotate = createFrameRotator(f1, f2)
    const r1 = rotate(p1)
    const r2 = rotate(p2)
    return Math.abs(r2.y - r1.y)
  },

  /** Unsigned horizontal span |rP2.x - rP1.x| in reference frame (f1 -> f2). */
  distanceFrameHorizontal([p1, p2, f1, f2]) {
    const rotate = createFrameRotator(f1, f2)
    const r1 = rotate(p1)
    const r2 = rotate(p2)
    return Math.abs(r2.x - r1.x)
  },

  /** Signed horizontal span (rP1.x - rP2.x) in reference frame (f1 -> f2). */
  distanceFrameHorizontalSigned([p1, p2, f1, f2]) {
    const rotate = createFrameRotator(f1, f2)
    const r1 = rotate(p1)
    const r2 = rotate(p2)
    return r1.x - r2.x
  },

  /** Burstone HP (SN rotated +7° around N) vertical projection distance. */
  distanceHpVertical([pa, pb, s, n]) {
    const rotatedS = rotatePointAroundDeg(s, n, 7)
    const pi = projectPointOntoLine(pa, rotatedS, n)
    return distancePointToLine(pb, pi, pa)
  },

  /** Wits appraisal: signed horizontal distance (rB.x - rA.x) along the occlusal plane. */
  distanceWits([a, b, u6, l6, u1, l1]) {
    const c1 = midpoint(u6, l6)
    const c2 = midpoint(u1, l1)
    const rotate = createFrameRotator(c1, c2)
    const rA = rotate(a)
    const rB = rotate(b)
    return rB.x - rA.x
  },

  /** Tweed Posterior Facial Height (PFH): distance from Ar to intersection of (Ar->Go2) and (Go1->Me). */
  distancePfh([ar, go2, go1, me]) {
    const pi = lineIntersection(ar, go2, go1, me)
    if (!pi) return 0
    return distanceBetweenPoints(ar, pi)
  },

  /** Overjet (覆盖): horizontal distance between U1 and L1 in occlusal plane frame. */
  distanceOverjet([u6, l6, u1, l1]) {
    const rotate = createFrameRotator(midpoint(u6, l6), midpoint(u1, l1))
    const rU1 = rotate(u1)
    const rL1 = rotate(l1)
    return Math.abs(rU1.x - rL1.x)
  },

  /** Overbite (覆合): vertical distance between U1 and L1 in occlusal plane frame. */
  distanceOverbite([u6, l6, u1, l1]) {
    const rotate = createFrameRotator(midpoint(u6, l6), midpoint(u1, l1))
    const rU1 = rotate(u1)
    const rL1 = rotate(l1)
    return Math.abs(rU1.y - rL1.y)
  },

  /** Upper Lip Length (ULL): distance from Sn to projection of Stms on (Sn, Pog'). */
  distanceUpperLipLength([stms, sn, pogPrime]) {
    const pi = projectPointOntoLine(stms, sn, pogPrime)
    return distanceBetweenPoints(pi, sn)
  },
}
