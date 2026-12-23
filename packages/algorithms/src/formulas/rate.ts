import { createFrameRotator, distanceBetweenPoints, distancePointToLine, EPSILON } from "@ceph/canvas-kit"

import type { FormulaFn, RateFormulaId } from "../types"
import { DISTANCE_FORMULAS } from "./distance"

export const RATE_FORMULAS: Readonly<Record<RateFormulaId, FormulaFn>> = {
  /** Percentage ratio of Euclidean distances: 100 * dist(p1,p2) / dist(p3,p4). */
  rateEuclidean([p1, p2, p3, p4]) {
    const denominator = distanceBetweenPoints(p3, p4)
    if (Math.abs(denominator) < EPSILON) return 0
    const numerator = distanceBetweenPoints(p1, p2)
    return (100 * numerator) / denominator
  },

  /** Percentage ratio of vertical spans in reference frame (f1 -> f2): 100 * |r2.y - r1.y| / |r4.y - r3.y|. */
  rateFrameVertical([p1, p2, p3, p4, f1, f2]) {
    const rotate = createFrameRotator(f1, f2)
    const r1 = rotate(p1)
    const r2 = rotate(p2)
    const r3 = rotate(p3)
    const r4 = rotate(p4)
    const denominator = Math.abs(r4.y - r3.y)
    if (denominator < EPSILON) return 0
    return (100 * Math.abs(r2.y - r1.y)) / denominator
  },

  /** Tweed PFH / AFH percentage ratio: 100 * PFH / AFH. */
  ratePfhAfh([dync, f1, f2, ...pfhPoints]) {
    const denominator = distancePointToLine(dync, f1, f2)
    if (Math.abs(denominator) < EPSILON) return 0
    const numerator = DISTANCE_FORMULAS.distancePfh(pfhPoints)
    return (100 * numerator) / denominator
  },
}
