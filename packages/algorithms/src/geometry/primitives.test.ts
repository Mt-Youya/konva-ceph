import { describe, expect, it } from "vitest"

import { calibrationDirect, resolveCalibration } from "../calibration"
import type { LandmarkId } from "../landmarks/catalog"
import type { EvaluatedMetric, LandmarkCoordinateMap, MeasurementExpr, ResolvedCalibration } from "../types"
import {
  angleAnteriorProjection,
  angleBetweenLines,
  derived,
  distancePoints,
  distanceToLine,
  frame,
  frameDelta,
  intersect,
  line,
  metricRef,
  mid,
  proj,
  projectedSpan,
  pt,
  ratio,
  rot,
  unimplemented,
} from "./planes"
import {
  canonicalizeCoordinates,
  collectExprLandmarks,
  collectExprMetricDeps,
  evaluateMeasurementExpr,
  toCoordinateMap,
  unmirrorOverlay,
} from "./primitives"

const CALIBRATED: ResolvedCalibration = resolveCalibration({}, calibrationDirect(0.5))
const UNCALIBRATED: ResolvedCalibration = { referenceMm: 10, mmPerPx: null, mode: "ruler", rulerPixelLength: null }

function evalExpr(
  expr: MeasurementExpr,
  coordinates: LandmarkCoordinateMap,
  options?: {
    metricId?: string
    orientation?: "right" | "left"
    calibration?: ResolvedCalibration
    includeOverlays?: boolean
    resolvedMetrics?: Readonly<Record<string, EvaluatedMetric>>
  },
): EvaluatedMetric {
  const orientation = options?.orientation ?? "right"
  return evaluateMeasurementExpr(expr, {
    metricId: options?.metricId ?? "TEST",
    coordinates: canonicalizeCoordinates(coordinates, orientation),
    orientation,
    calibration: options?.calibration ?? CALIBRATED,
    includeOverlays: options?.includeOverlays ?? false,
    resolvedMetrics: options?.resolvedMetrics ?? {},
  })
}

describe("collectExprLandmarks and collectExprMetricDeps", () => {
  it("recursively collects deduplicated sorted landmarks across nested PointExpr and FrameExpr", () => {
    const complexPt = proj(
      mid(pt("U6"), pt("L6")),
      line(intersect(line("Ar", "Go2"), line("Go1", "Me")), rot("S", "N", 7)),
    )
    const expr = angleBetweenLines(line(complexPt, "A"), line("Po", "Or"), {
      kind: "by-frame-x",
      frame: frame(line("Po", "Or")),
      a: pt("Sn"),
      b: pt("G"),
    })
    expect(collectExprLandmarks(expr)).toEqual([
      "A",
      "Ar",
      "G",
      "Go1",
      "Go2",
      "L6",
      "Me",
      "N",
      "Or",
      "Po",
      "S",
      "Sn",
      "U6",
    ])
  })

  it("collects landmarks for anterior projection, inline ratio operands, and returns empty for derived/unimplemented", () => {
    const zExpr = angleAnteriorProjection("Ls", "Li", "Pogprime", line("Po", "Or"))
    expect(collectExprLandmarks(zExpr)).toEqual(["Li", "Ls", "Or", "Po", "Pogprime"])

    const inlineRatio = ratio(distancePoints("S", "Go"), metricRef("AFH"))
    expect(collectExprLandmarks(inlineRatio)).toEqual(["Go", "S"])
    expect(collectExprMetricDeps(inlineRatio)).toEqual(["AFH"])

    const derivedExpr = derived("deg", ["SNA", "SNB", "SNA"], (v) => v.SNA - v.SNB)
    expect(collectExprLandmarks(derivedExpr)).toEqual([])
    expect(collectExprMetricDeps(derivedExpr)).toEqual(["SNA", "SNB"])

    expect(collectExprLandmarks(unimplemented("deg", "pending"))).toEqual([])
    expect(collectExprMetricDeps(unimplemented("deg", "pending"))).toEqual([])
  })
})

describe("coordinate conversion and orientation mirroring", () => {
  it("converts LandmarkPoint array filtering unknown IDs and passes coordinate maps through", () => {
    const fromArray = toCoordinateMap([
      { name: "S", gps: [10, 20] },
      { name: "UNKNOWN_POINT", gps: [99, 99] },
      { name: "N", gps: [30, 40] },
    ])
    expect(fromArray).toEqual({ S: { x: 10, y: 20 }, N: { x: 30, y: 40 } })

    const existing: LandmarkCoordinateMap = { A: { x: 1, y: 2 } }
    expect(toCoordinateMap(existing)).toBe(existing)
  })

  it("mirrors coordinates for left orientation without -0 and unmirrors overlays back", () => {
    const coords: LandmarkCoordinateMap = { S: { x: 0, y: 10 }, N: { x: 100, y: 20 } }
    expect(canonicalizeCoordinates(coords, "right")).toBe(coords)
    const mirrored = canonicalizeCoordinates(coords, "left")
    expect(mirrored).toEqual({ S: { x: 0, y: 10 }, N: { x: -100, y: 20 } })
    expect(Object.is(mirrored.S?.x, -0)).toBe(false)

    const overlay = {
      segments: [{ from: { x: -100, y: 20 }, to: { x: 0, y: 10 }, role: "measured" as const }],
      points: [{ point: { x: -100, y: 20 }, label: "N", role: "landmark" as const }],
    }
    expect(unmirrorOverlay(overlay, "right")).toBe(overlay)
    expect(unmirrorOverlay(overlay, "left")).toEqual({
      segments: [{ from: { x: 100, y: 20 }, to: { x: 0, y: 10 }, role: "measured" }],
      points: [{ point: { x: 100, y: 20 }, label: "N", role: "landmark" }],
    })
  })
})

describe("PointExpr resolution and missing landmark collection", () => {
  it("collects ALL missing landmarks across an expression instead of failing on the first", () => {
    const expr = angleBetweenLines(line("S", "N"), line("A", "B"))
    const res = evalExpr(expr, { N: { x: 10, y: 10 } })
    expect(res.outcome).toEqual({ kind: "missing-landmarks", missing: ["A", "B", "S"], unit: "deg" })
    expect(res.rawPixelValue).toBeNull()
  })

  it("resolves midpoint, projection, rotated, and intersection points (including parallel-lines degenerate)", () => {
    const coords: LandmarkCoordinateMap = {
      S: { x: 0, y: 0 },
      N: { x: 10, y: 0 },
      A: { x: 0, y: 10 },
      B: { x: 10, y: 10 },
      Go: { x: 5, y: 5 },
    }
    // mid(S, N) = (5, 0), rotated(N around S by 90 deg) = (0, 10)
    const distMidRot = evalExpr(distancePoints(mid("S", "N"), rot("N", "S", 90)), coords, {
      calibration: resolveCalibration({}, calibrationDirect(1)),
    })
    expect(distMidRot.outcome.kind).toBe("ok")
    if (distMidRot.outcome.kind === "ok") {
      expect(distMidRot.outcome.value).toBeCloseTo(Math.hypot(5, 10))
    }

    // Parallel lines S->N (y=0) and A->B (y=10) -> degenerate parallel-lines
    const parallelRes = evalExpr(distancePoints(intersect(line("S", "N"), line("A", "B")), "Go"), coords)
    expect(parallelRes.outcome).toEqual({ kind: "degenerate", reason: "parallel-lines", unit: "mm" })
  })
})

describe("angle primitives", () => {
  it("evaluates angle-between-lines unsigned and zero-length vector edge case", () => {
    const coords: LandmarkCoordinateMap = {
      S: { x: 0, y: 0 },
      N: { x: 10, y: 0 },
      A: { x: 0, y: 0 },
      B: { x: 0, y: 10 },
    }
    const rightAngle = evalExpr(angleBetweenLines(line("S", "N"), line("A", "B")), coords)
    expect(rightAngle.outcome).toEqual({ kind: "ok", value: 90, unit: "deg" })

    const zeroLen = evalExpr(angleBetweenLines(line("S", "A"), line("S", "N")), coords)
    expect(zeroLen.outcome).toEqual({ kind: "ok", value: 0, unit: "deg" })
  })

  it("evaluates angle-between-lines by-intersection for positive, negative, and parallel lines", () => {
    // Intersection at (5, 0): after S->N (0,0)->(2,0), on A->B (5,-5)->(5,5) => posA="after", posB="on" => sign -1
    const negCoords: LandmarkCoordinateMap = {
      S: { x: 0, y: 0 },
      N: { x: 2, y: 0 },
      A: { x: 5, y: -5 },
      B: { x: 5, y: 5 },
    }
    const neg = evalExpr(angleBetweenLines(line("S", "N"), line("A", "B"), { kind: "by-intersection" }), negCoords)
    expect(neg.outcome).toEqual({ kind: "ok", value: -90, unit: "deg" })

    // Intersection at (5, 0): before S->N (10,0)->(12,0), on A->B => posA="before" => sign +1
    const posCoords: LandmarkCoordinateMap = { ...negCoords, S: { x: 10, y: 0 }, N: { x: 12, y: 0 } }
    const pos = evalExpr(angleBetweenLines(line("S", "N"), line("A", "B"), { kind: "by-intersection" }), posCoords)
    expect(pos.outcome).toEqual({ kind: "ok", value: 90, unit: "deg" })

    // Parallel lines -> 0
    const parCoords: LandmarkCoordinateMap = {
      S: { x: 0, y: 0 },
      N: { x: 10, y: 0 },
      A: { x: 0, y: 5 },
      B: { x: 10, y: 5 },
    }
    const par = evalExpr(angleBetweenLines(line("S", "N"), line("A", "B"), { kind: "by-intersection" }), parCoords)
    expect(par.outcome).toEqual({ kind: "ok", value: 0, unit: "deg" })
  })

  it("evaluates angle-between-lines by-slope including vertical lines", () => {
    const expr = angleBetweenLines(line("S", "N"), line("A", "B"), { kind: "by-slope" })
    // s1 = 0 < s2 = 1 => -45
    const neg = evalExpr(expr, { S: { x: 0, y: 0 }, N: { x: 1, y: 0 }, A: { x: 0, y: 0 }, B: { x: 1, y: 1 } })
    expect(neg.outcome.kind === "ok" && neg.outcome.value).toBeCloseTo(-45)

    // s1 = 1 > s2 = 0 => +45
    const pos = evalExpr(expr, { S: { x: 0, y: 0 }, N: { x: 1, y: 1 }, A: { x: 0, y: 0 }, B: { x: 1, y: 0 } })
    expect(pos.outcome.kind === "ok" && pos.outcome.value).toBeCloseTo(45)

    // Both vertical => 0
    const bothVert = evalExpr(expr, { S: { x: 0, y: 0 }, N: { x: 0, y: 5 }, A: { x: 2, y: 0 }, B: { x: 2, y: 5 } })
    expect(bothVert.outcome).toEqual({ kind: "ok", value: 0, unit: "deg" })

    // One vertical => positive angle
    const oneVert = evalExpr(expr, { S: { x: 0, y: 0 }, N: { x: 0, y: 5 }, A: { x: 0, y: 0 }, B: { x: 5, y: 0 } })
    expect(oneVert.outcome).toEqual({ kind: "ok", value: 90, unit: "deg" })
  })

  it("evaluates angle-between-lines by-frame-x and angle-anterior-projection", () => {
    // Frame along Po(10,0)->Or(0,0): angleFromNegativeXAxisDeg = 0, so frame matches world x/y
    const frameCoords: LandmarkCoordinateMap = {
      Po: { x: 10, y: 0 },
      Or: { x: 0, y: 0 },
      G: { x: 5, y: 0 },
      Sn: { x: 8, y: 10 },
      Pogprime: { x: 5, y: 20 },
    }
    const byFrame = angleBetweenLines(line("Sn", "Pogprime"), line("G", "Sn"), {
      kind: "by-frame-x",
      frame: frame(line("Po", "Or")),
      a: pt("Sn"),
      b: pt("G"),
    })
    // rSn.x (8) - rG.x (5) > 0 => negative
    const resNeg = evalExpr(byFrame, frameCoords)
    expect(resNeg.outcome.kind === "ok" && resNeg.outcome.value < 0).toBe(true)

    // Swap a and b => rG.x - rSn.x < 0 => positive
    const byFramePos = angleBetweenLines(line("Sn", "Pogprime"), line("G", "Sn"), {
      kind: "by-frame-x",
      frame: frame(line("Po", "Or")),
      a: pt("G"),
      b: pt("Sn"),
    })
    const resPos = evalExpr(byFramePos, frameCoords)
    expect(resPos.outcome.kind === "ok" && resPos.outcome.value > 0).toBe(true)

    // angle-anterior-projection selects candidate with larger projected x on refLine
    const zExpr = angleAnteriorProjection("Ls", "Li", "Pogprime", line("Po", "Or"))
    const zRes = evalExpr(zExpr, {
      Po: { x: 0, y: 0 },
      Or: { x: 10, y: 0 },
      Ls: { x: 10, y: 10 }, // projA.x = 10 (more anterior)
      Li: { x: 6, y: 10 }, // projB.x = 6
      Pogprime: { x: 10, y: 20 }, // vertical from Ls -> Pogprime => 90 deg with Po->Or
    })
    expect(zRes.outcome).toEqual({ kind: "ok", value: 90, unit: "deg" })
  })
})

describe("distance primitives and calibration handling", () => {
  it("evaluates distance-points calibrated and uncalibrated while preserving rawPixelValue", () => {
    const coords: LandmarkCoordinateMap = { S: { x: 0, y: 0 }, N: { x: 30, y: 40 } }
    const cal = evalExpr(distancePoints("S", "N"), coords, { calibration: CALIBRATED })
    expect(cal.rawPixelValue).toBeCloseTo(50)
    expect(cal.outcome).toEqual({ kind: "ok", value: 25, unit: "mm" })

    const uncal = evalExpr(distancePoints("S", "N"), coords, { calibration: UNCALIBRATED })
    expect(uncal.rawPixelValue).toBeCloseTo(50)
    expect(uncal.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
  })

  it("evaluates distance-point-to-line unsigned, signed, and collinear edge cases", () => {
    const unitCal = resolveCalibration({}, calibrationDirect(1))
    const base: LandmarkCoordinateMap = { N: { x: 0, y: 0 }, A: { x: 0, y: 10 } }

    const unsigned = evalExpr(
      distanceToLine("B", line("N", "A"), false),
      { ...base, B: { x: -4, y: 5 } },
      { calibration: unitCal },
    )
    expect(unsigned.outcome).toEqual({ kind: "ok", value: 4, unit: "mm" })

    const left = evalExpr(
      distanceToLine("B", line("N", "A"), true),
      { ...base, B: { x: 4, y: 5 } },
      { calibration: unitCal },
    )
    const right = evalExpr(
      distanceToLine("B", line("N", "A"), true),
      { ...base, B: { x: -4, y: 5 } },
      { calibration: unitCal },
    )
    const col = evalExpr(
      distanceToLine("B", line("N", "A"), true),
      { ...base, B: { x: 0, y: 5 } },
      { calibration: unitCal },
    )
    expect(left.outcome).toEqual({ kind: "ok", value: -4, unit: "mm" })
    expect(right.outcome).toEqual({ kind: "ok", value: 4, unit: "mm" })
    expect(col.outcome).toEqual({ kind: "ok", value: 0, unit: "mm" })
  })

  it("evaluates distance-projected-span and distance-frame-delta (signed/unsigned, x/y)", () => {
    const unitCal = resolveCalibration({}, calibrationDirect(1))
    const coords: LandmarkCoordinateMap = {
      Po: { x: 10, y: 0 },
      Or: { x: 0, y: 0 },
      A: { x: 2, y: 5 },
      B: { x: 8, y: 9 },
    }
    const spanUnsigned = evalExpr(projectedSpan("A", "B", line("Po", "Or"), false), coords, { calibration: unitCal })
    expect(spanUnsigned.outcome).toEqual({ kind: "ok", value: 6, unit: "mm" })

    const spanSigned = evalExpr(projectedSpan("A", "B", line("Po", "Or"), true), coords, { calibration: unitCal })
    expect(spanSigned.outcome.kind === "ok" && Math.abs(spanSigned.outcome.value)).toBeCloseTo(6)

    // Collinear projected span (B lies on line A -> foot1)
    const spanCol = evalExpr(
      projectedSpan("A", "B", line("Po", "Or"), true),
      { ...coords, B: { x: 2, y: 9 } },
      { calibration: unitCal },
    )
    expect(spanCol.outcome).toEqual({ kind: "ok", value: 0, unit: "mm" })

    const dxSigned = evalExpr(frameDelta("A", "B", frame(line("Po", "Or")), "x", true), coords, {
      calibration: unitCal,
    })
    const dxUnsigned = evalExpr(frameDelta("A", "B", frame(line("Po", "Or")), "x", false), coords, {
      calibration: unitCal,
    })
    const dySigned = evalExpr(frameDelta("A", "B", frame(line("Po", "Or")), "y", true), coords, {
      calibration: unitCal,
    })
    const dyUnsigned = evalExpr(frameDelta("A", "B", frame(line("Po", "Or")), "y", false), coords, {
      calibration: unitCal,
    })
    expect(dxSigned.outcome).toEqual({ kind: "ok", value: -6, unit: "mm" })
    expect(dxUnsigned.outcome).toEqual({ kind: "ok", value: 6, unit: "mm" })
    expect(dySigned.outcome).toEqual({ kind: "ok", value: -4, unit: "mm" })
    expect(dyUnsigned.outcome).toEqual({ kind: "ok", value: 4, unit: "mm" })
  })
})

describe("ratio, derived, and unimplemented primitives", () => {
  it("evaluates scale-invariant ratio even when uncalibrated, and handles zero denominator & combined missing landmarks", () => {
    const coords: LandmarkCoordinateMap = {
      S: { x: 0, y: 0 },
      Go: { x: 0, y: 60 },
      N: { x: 0, y: 0 },
      Me: { x: 0, y: 100 },
    }
    const numMetric = evalExpr(distancePoints("S", "Go"), coords, { metricId: "PFH", calibration: UNCALIBRATED })
    const denMetric = evalExpr(distancePoints("N", "Me"), coords, { metricId: "AFH", calibration: UNCALIBRATED })
    expect(numMetric.outcome.kind).toBe("uncalibrated")

    const ratioRes = evalExpr(ratio(metricRef("PFH"), metricRef("AFH")), coords, {
      calibration: UNCALIBRATED,
      resolvedMetrics: { PFH: numMetric, AFH: denMetric },
    })
    expect(ratioRes.outcome).toEqual({ kind: "ok", value: 60, unit: "rate" })

    const zeroDen = evalExpr(ratio(distancePoints("S", "Go"), distancePoints("N", "N")), coords)
    expect(zeroDen.outcome).toEqual({ kind: "degenerate", reason: "zero-denominator", unit: "rate" })

    const bothMissing = evalExpr(ratio(distancePoints("S", "Go"), distancePoints("N", "Me")), {})
    expect(bothMissing.outcome).toEqual({ kind: "missing-landmarks", missing: ["Go", "Me", "N", "S"], unit: "rate" })

    const degRef = evalExpr(ratio(metricRef("BAD"), distancePoints("N", "Me")), coords, {
      resolvedMetrics: {
        BAD: {
          metricId: "BAD",
          outcome: { kind: "degenerate", reason: "parallel-lines", unit: "mm" },
          rawPixelValue: null,
        },
      },
    })
    expect(degRef.outcome).toEqual({ kind: "degenerate", reason: "parallel-lines", unit: "rate" })

    const unimplRef = evalExpr(ratio(distancePoints("S", "Go"), metricRef("TODO")), coords, {
      resolvedMetrics: {
        TODO: { metricId: "TODO", outcome: { kind: "unimplemented", reason: "wip", unit: "mm" }, rawPixelValue: null },
      },
    })
    expect(unimplRef.outcome).toEqual({ kind: "unimplemented", reason: "wip", unit: "rate" })
  })

  it("evaluates derived expressions with roundInputs, propagates statuses, and handles non-finite results", () => {
    const resolved: Record<string, EvaluatedMetric> = {
      SNA: { metricId: "SNA", outcome: { kind: "ok", value: 82.004, unit: "deg" }, rawPixelValue: null },
      SNB: { metricId: "SNB", outcome: { kind: "ok", value: 80.006, unit: "deg" }, rawPixelValue: null },
    }
    const roundedAnb = evalExpr(
      derived("deg", ["SNA", "SNB"], (v) => v.SNA - v.SNB, { roundInputs: 2 }),
      {},
      { resolvedMetrics: resolved },
    )
    expect(roundedAnb.outcome.kind === "ok" && roundedAnb.outcome.value).toBeCloseTo(1.99, 6)

    const nonFinite = evalExpr(
      derived("deg", ["SNA"], () => Number.NaN),
      {},
      { resolvedMetrics: resolved },
    )
    expect(nonFinite.outcome).toEqual({ kind: "degenerate", reason: "non-finite", unit: "deg" })

    const combinedMissing = evalExpr(
      derived("deg", ["M1", "M2"], (v) => v.M1 + v.M2),
      {},
      {
        resolvedMetrics: {
          M1: {
            metricId: "M1",
            outcome: { kind: "missing-landmarks", missing: ["S", "N"], unit: "deg" },
            rawPixelValue: null,
          },
          M2: {
            metricId: "M2",
            outcome: { kind: "missing-landmarks", missing: ["A", "N"], unit: "deg" },
            rawPixelValue: null,
          },
        },
      },
    )
    expect(combinedMissing.outcome).toEqual({ kind: "missing-landmarks", missing: ["A", "N", "S"], unit: "deg" })

    const uncalDep = evalExpr(
      derived("mm", ["L1"], (v) => v.L1 * 2),
      {},
      { resolvedMetrics: { L1: { metricId: "L1", outcome: { kind: "uncalibrated", unit: "mm" }, rawPixelValue: 50 } } },
    )
    expect(uncalDep.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })

    const unimpl = evalExpr(unimplemented("mm", "Not clinically defined"), {})
    expect(unimpl.outcome).toEqual({ kind: "unimplemented", reason: "Not clinically defined", unit: "mm" })
  })
})

describe("left-facing orientation parity and overlay un-mirroring", () => {
  it("produces identical values for mirrored left-facing landmarks and unmirrors overlays back to original coords", () => {
    const rightCoords: LandmarkCoordinateMap = {
      Po: { x: 200, y: 230 },
      Or: { x: 450, y: 215 },
      Ls: { x: 560, y: 360 },
      Li: { x: 540, y: 410 },
      Pogprime: { x: 515, y: 490 },
      N: { x: 475, y: 120 },
      A: { x: 500, y: 310 },
      B: { x: 478, y: 445 },
    }
    const leftCoords: Partial<Record<LandmarkId, { x: number; y: number }>> = {}
    for (const [k, v] of Object.entries(rightCoords) as Array<[LandmarkId, { x: number; y: number }]>) {
      leftCoords[k] = { x: -v.x, y: v.y }
    }

    const zExpr = angleAnteriorProjection("Ls", "Li", "Pogprime", line("Po", "Or"))
    const rightZ = evalExpr(zExpr, rightCoords, { orientation: "right", includeOverlays: true })
    const leftZ = evalExpr(zExpr, leftCoords, { orientation: "left", includeOverlays: true })
    expect(leftZ.outcome).toEqual(rightZ.outcome)

    // Left overlay points must align with original negative-x leftCoords
    expect(leftZ.overlay).toBeDefined()
    const lsOverlay = leftZ.overlay?.points.find((p) => p.label === "Ls")
    expect(lsOverlay?.point).toEqual(leftCoords.Ls)

    const signedDistExpr = distanceToLine("B", line("N", "A"), true)
    const rightDist = evalExpr(signedDistExpr, rightCoords, { orientation: "right", includeOverlays: true })
    const leftDist = evalExpr(signedDistExpr, leftCoords, { orientation: "left", includeOverlays: true })
    expect(leftDist.outcome).toEqual(rightDist.outcome)
    const bOverlay = leftDist.overlay?.points.find((p) => p.label === "B")
    expect(bOverlay?.point).toEqual(leftCoords.B)
  })
})
