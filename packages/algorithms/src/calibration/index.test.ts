import { describe, expect, it } from "vitest"

import {
  calibrationDirect,
  calibrationFromBaseline,
  calibrationFromRuler,
  DEFAULT_REFERENCE_MM,
  measureDistanceMm,
  resolveCalibration,
} from "."

describe("calibrationFromRuler", () => {
  it("computes true Euclidean mmPerPx including tilted 3-4-5 triangle rulers", () => {
    const coords = {
      ruler1: { x: 10, y: 20 },
      ruler2: { x: 40, y: 60 }, // dx = 30, dy = 40 -> pixel distance = 50
    }
    const cal10 = resolveCalibration(coords, calibrationFromRuler())
    expect(cal10.mode).toBe("ruler")
    expect(cal10.referenceMm).toBe(DEFAULT_REFERENCE_MM)
    expect(cal10.rulerPixelLength).toBeCloseTo(50)
    expect(cal10.mmPerPx).toBeCloseTo(0.2)

    const cal20 = resolveCalibration(coords, calibrationFromRuler(20))
    expect(cal20.mmPerPx).toBeCloseTo(0.4)
  })

  it("returns mmPerPx: null when ruler landmarks are missing, coincident, or referenceMm <= 0", () => {
    expect(resolveCalibration({}, calibrationFromRuler()).mmPerPx).toBeNull()
    expect(resolveCalibration({ ruler1: { x: 0, y: 0 } }, calibrationFromRuler()).mmPerPx).toBeNull()
    expect(
      resolveCalibration({ ruler1: { x: 5, y: 5 }, ruler2: { x: 5, y: 5 } }, calibrationFromRuler()).mmPerPx,
    ).toBeNull()
    expect(
      resolveCalibration({ ruler1: { x: 0, y: 0 }, ruler2: { x: 50, y: 0 } }, calibrationFromRuler(0)).mmPerPx,
    ).toBeNull()
    expect(
      resolveCalibration({ ruler1: { x: 0, y: 0 }, ruler2: { x: 50, y: 0 } }, calibrationFromRuler(-10)).mmPerPx,
    ).toBeNull()
  })
})

describe("calibrationFromBaseline", () => {
  it("scales linearly with referenceMm and NEVER squares the scale factor", () => {
    const baseline = 0.25
    const cal10 = resolveCalibration({}, calibrationFromBaseline(baseline, 10))
    const cal20 = resolveCalibration({}, calibrationFromBaseline(baseline, 20))
    const cal5 = resolveCalibration({}, calibrationFromBaseline(baseline, 5))

    expect(cal10.mode).toBe("fallback")
    expect(cal10.mmPerPx).toBeCloseTo(0.25)
    expect(cal20.mmPerPx).toBeCloseTo(0.5)
    expect(cal5.mmPerPx).toBeCloseTo(0.125)
  })

  it("normalizes negative baseline values via Math.abs and rejects zero or non-finite inputs", () => {
    expect(resolveCalibration({}, calibrationFromBaseline(-0.3, 10)).mmPerPx).toBeCloseTo(0.3)
    expect(resolveCalibration({}, calibrationFromBaseline(0, 10)).mmPerPx).toBeNull()
    expect(resolveCalibration({}, calibrationFromBaseline(Number.NaN, 10)).mmPerPx).toBeNull()
    expect(resolveCalibration({}, calibrationFromBaseline(0.25, 0)).mmPerPx).toBeNull()
  })
})

describe("calibrationDirect", () => {
  it("uses explicit directMmPerPx verbatim and returns null for non-positive or non-finite values", () => {
    const coords = { ruler1: { x: 0, y: 0 }, ruler2: { x: 100, y: 0 } }
    const direct = resolveCalibration(coords, calibrationDirect(0.33, 20))
    expect(direct.mode).toBe("direct")
    expect(direct.mmPerPx).toBeCloseTo(0.33)
    expect(direct.rulerPixelLength).toBeCloseTo(100)

    expect(resolveCalibration(coords, calibrationDirect(0)).mmPerPx).toBeNull()
    expect(resolveCalibration(coords, calibrationDirect(-0.2)).mmPerPx).toBeNull()
    expect(resolveCalibration(coords, calibrationDirect(Number.POSITIVE_INFINITY)).mmPerPx).toBeNull()
  })
})

describe("measureDistanceMm", () => {
  it("measures calibrated physical distance and returns null when uncalibrated", () => {
    const cal = resolveCalibration({}, calibrationDirect(0.2))
    expect(measureDistanceMm({ x: 0, y: 0 }, { x: 30, y: 40 }, cal)).toBeCloseTo(10)

    const uncal = resolveCalibration({}, calibrationFromRuler())
    expect(measureDistanceMm({ x: 0, y: 0 }, { x: 30, y: 40 }, uncal)).toBeNull()
  })
})
