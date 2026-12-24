import { distanceBetweenPoints, EPSILON } from "@ceph/canvas-kit"
import type { Point2D } from "@ceph/canvas-kit"

import type { CalibrationSpec, LandmarkCoordinateMap, ResolvedCalibration } from "../types"

export const DEFAULT_REFERENCE_MM = 10

export function calibrationFromRuler(referenceMm = DEFAULT_REFERENCE_MM): CalibrationSpec {
  return { mode: "ruler", referenceMm }
}

export function calibrationFromBaseline(baselineMmPerPx: number, referenceMm = DEFAULT_REFERENCE_MM): CalibrationSpec {
  return {
    mode: "fallback",
    referenceMm,
    baselineMmPerPx: Math.abs(baselineMmPerPx),
  }
}

export function calibrationDirect(mmPerPx: number, referenceMm = DEFAULT_REFERENCE_MM): CalibrationSpec {
  return {
    mode: "direct",
    referenceMm,
    directMmPerPx: mmPerPx,
  }
}

/**
 * Resolves a single authoritative mm-per-pixel scalar from the calibration spec and landmarks.
 * Eliminates dual-scaling drift between ruler reference length and ruler landmark coordinates.
 */
export function resolveCalibration(
  coordinates: LandmarkCoordinateMap,
  spec: CalibrationSpec = calibrationFromRuler(),
): ResolvedCalibration {
  const referenceMm = Number.isFinite(spec.referenceMm) && spec.referenceMm > 0 ? spec.referenceMm : 0
  const r1 = coordinates.ruler1
  const r2 = coordinates.ruler2
  const rulerPixelLength = r1 && r2 ? distanceBetweenPoints(r1, r2) : null

  if (spec.mode === "direct") {
    const direct = spec.directMmPerPx
    const mmPerPx = direct !== undefined && Number.isFinite(direct) && direct > 0 ? direct : null
    return { referenceMm, mmPerPx, mode: "direct", rulerPixelLength }
  }

  if (spec.mode === "fallback") {
    const baseline = spec.baselineMmPerPx
    if (baseline !== undefined && Number.isFinite(baseline) && baseline > 0 && referenceMm > 0) {
      return {
        referenceMm,
        mmPerPx: baseline * (referenceMm / DEFAULT_REFERENCE_MM),
        mode: "fallback",
        rulerPixelLength,
      }
    }
    return { referenceMm, mmPerPx: null, mode: "fallback", rulerPixelLength }
  }

  // mode === "ruler": true Euclidean distance between ruler1 and ruler2
  if (rulerPixelLength === null || rulerPixelLength < EPSILON || referenceMm <= 0) {
    return { referenceMm, mmPerPx: null, mode: "ruler", rulerPixelLength }
  }

  return {
    referenceMm,
    mmPerPx: referenceMm / rulerPixelLength,
    mode: "ruler",
    rulerPixelLength,
  }
}

/**
 * Measures physical distance in millimeters between two canvas points under a resolved calibration.
 * Returns null if calibration is unavailable.
 */
export function measureDistanceMm(a: Point2D, b: Point2D, calibration: ResolvedCalibration): number | null {
  if (calibration.mmPerPx === null) return null
  return distanceBetweenPoints(a, b) * calibration.mmPerPx
}
