import { describe, expect, it } from "vitest"

import { calibrationDirect, resolveCalibration } from "../calibration"
import { angleBetweenLines, derived, distancePoints, line, metricRef, ratio, unimplemented } from "../geometry/planes"
import type { LandmarkCoordinateMap, MeasurementExpr, ResolvedCalibration } from "../types"
import { compileMeasurementGraph, GraphCompilationError } from "./compiler"
import { evaluateGraph, evaluateGraphIncremental, recalibrateGraph } from "./evaluator"

function buildTestCatalog(): Readonly<Record<string, MeasurementExpr>> {
  return {
    SNA: angleBetweenLines(line("S", "N"), line("N", "A")),
    SNB: angleBetweenLines(line("S", "N"), line("N", "B")),
    ANB: derived("deg", ["SNA", "SNB"], (v) => v.SNA - v.SNB, { roundInputs: 2 }),
    ANB_DOUBLE: derived("deg", ["ANB"], (v) => v.ANB * 2),
    PFH: distancePoints("S", "Go"),
    AFH: distancePoints("N", "Me"),
    PFH_AFH_RATIO: ratio(metricRef("PFH"), metricRef("AFH")),
    TOTAL_HEIGHT: derived("mm", ["PFH", "AFH"], (v) => v.PFH + v.AFH),
    HALF_TOTAL: derived("mm", ["TOTAL_HEIGHT"], (v) => v.TOTAL_HEIGHT / 2),
    MISSING_MM: distancePoints("Co", "Gn"),
    UNIMPL: unimplemented("deg", "placeholder"),
  }
}

const SAMPLE_COORDS: LandmarkCoordinateMap = {
  S: { x: 280, y: 175 },
  N: { x: 475, y: 120 },
  A: { x: 500, y: 315 },
  B: { x: 478, y: 445 },
  Go: { x: 255, y: 405 },
  Me: { x: 460, y: 520 },
}

const CAL_HALF: ResolvedCalibration = resolveCalibration({}, calibrationDirect(0.5))
const CAL_QUARTER: ResolvedCalibration = resolveCalibration({}, calibrationDirect(0.25))
const UNCAL: ResolvedCalibration = { referenceMm: 10, mmPerPx: null, mode: "ruler", rulerPixelLength: null }

describe("compileMeasurementGraph", () => {
  it("compiles multi-level DAG with deterministic topological order and transitive dependency maps", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const order = graph.topologicalOrder

    expect(order.indexOf("SNA")).toBeLessThan(order.indexOf("ANB"))
    expect(order.indexOf("SNB")).toBeLessThan(order.indexOf("ANB"))
    expect(order.indexOf("ANB")).toBeLessThan(order.indexOf("ANB_DOUBLE"))
    expect(order.indexOf("PFH")).toBeLessThan(order.indexOf("PFH_AFH_RATIO"))
    expect(order.indexOf("AFH")).toBeLessThan(order.indexOf("PFH_AFH_RATIO"))
    expect(order.indexOf("PFH")).toBeLessThan(order.indexOf("TOTAL_HEIGHT"))
    expect(order.indexOf("TOTAL_HEIGHT")).toBeLessThan(order.indexOf("HALF_TOTAL"))

    expect(graph.directLandmarksByMetric.get("ANB_DOUBLE")).toEqual([])
    expect(graph.transitiveLandmarksByMetric.get("ANB_DOUBLE")).toEqual(["A", "B", "N", "S"])
    expect(graph.transitiveLandmarksByMetric.get("HALF_TOTAL")).toEqual(["Go", "Me", "N", "S"])

    // Moving A affects SNA -> ANB -> ANB_DOUBLE in strict topological order
    expect(graph.landmarkDependents.get("A")).toEqual(["SNA", "ANB", "ANB_DOUBLE"])
    expect(graph.metricDependents.get("PFH")).toEqual(["PFH_AFH_RATIO", "TOTAL_HEIGHT", "HALF_TOTAL"])
    expect(graph.metricDependents.get("HALF_TOTAL")).toEqual([])
  })

  it("throws GraphCompilationError on cycles and names cyclic metric IDs", () => {
    const cyclicCatalog: Record<string, MeasurementExpr> = {
      A: derived("deg", ["C"], (v) => v.C + 1),
      B: derived("deg", ["A"], (v) => v.A + 1),
      C: derived("deg", ["B"], (v) => v.B + 1),
      OK: distancePoints("S", "N"),
    }
    expect(() => compileMeasurementGraph(cyclicCatalog)).toThrowError(GraphCompilationError)
    expect(() => compileMeasurementGraph(cyclicCatalog)).toThrowError(/A.*B.*C/)

    const selfCycle: Record<string, MeasurementExpr> = {
      SELF: derived("deg", ["SELF"], (v) => v.SELF),
    }
    expect(() => compileMeasurementGraph(selfCycle)).toThrowError(GraphCompilationError)
  })

  it("throws GraphCompilationError on unknown dependency in derived or ratio metric-ref", () => {
    expect(() =>
      compileMeasurementGraph({
        BAD: derived("deg", ["DOES_NOT_EXIST"], (v) => v.DOES_NOT_EXIST),
      }),
    ).toThrowError(GraphCompilationError)

    expect(() =>
      compileMeasurementGraph({
        PFH: distancePoints("S", "Go"),
        BAD_RATIO: ratio(metricRef("PFH"), metricRef("MISSING_DEN")),
      }),
    ).toThrowError(GraphCompilationError)
  })
})

describe("evaluateGraph and evaluateGraphIncremental", () => {
  it("matches full evaluation exactly and preserves referential identity of unaffected metrics", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const options = { orientation: "right" as const, includeOverlays: true }
    const initial = evaluateGraph(graph, SAMPLE_COORDS, CAL_HALF, options)

    const movedCoords: LandmarkCoordinateMap = {
      ...SAMPLE_COORDS,
      A: { x: 525, y: 310 },
    }
    const incremental = evaluateGraphIncremental(graph, initial, movedCoords, "A", CAL_HALF, options)
    const full = evaluateGraph(graph, movedCoords, CAL_HALF, options)

    // Value parity across every metric in the graph
    expect(incremental).toEqual(full)

    // Affected metrics (SNA, ANB, ANB_DOUBLE) were recomputed
    expect(incremental.SNA).not.toBe(initial.SNA)
    expect(incremental.ANB).not.toBe(initial.ANB)
    expect(incremental.ANB_DOUBLE).not.toBe(initial.ANB_DOUBLE)

    // Unaffected metrics keep EXACT object identity
    expect(incremental.SNB).toBe(initial.SNB)
    expect(incremental.PFH).toBe(initial.PFH)
    expect(incremental.AFH).toBe(initial.AFH)
    expect(incremental.PFH_AFH_RATIO).toBe(initial.PFH_AFH_RATIO)
    expect(incremental.TOTAL_HEIGHT).toBe(initial.TOTAL_HEIGHT)
    expect(incremental.HALF_TOTAL).toBe(initial.HALF_TOTAL)
    expect(incremental.MISSING_MM).toBe(initial.MISSING_MM)
    expect(incremental.UNIMPL).toBe(initial.UNIMPL)
  })

  it("returns prevMetrics unchanged when an unreferenced landmark moves", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const options = { orientation: "right" as const, includeOverlays: false }
    const initial = evaluateGraph(graph, SAMPLE_COORDS, CAL_HALF, options)
    const next = evaluateGraphIncremental(
      graph,
      initial,
      { ...SAMPLE_COORDS, Bri: { x: 1, y: 2 } },
      "Bri",
      CAL_HALF,
      options,
    )
    expect(next).toBe(initial)
  })

  it("propagates multi-level ratio and derived updates incrementally when Go moves", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const options = { orientation: "left" as const, includeOverlays: true }
    const initial = evaluateGraph(graph, SAMPLE_COORDS, CAL_HALF, options)
    const movedCoords: LandmarkCoordinateMap = { ...SAMPLE_COORDS, Go: { x: 240, y: 430 } }

    const incremental = evaluateGraphIncremental(graph, initial, movedCoords, "Go", CAL_HALF, options)
    const full = evaluateGraph(graph, movedCoords, CAL_HALF, options)

    expect(incremental).toEqual(full)
    expect(incremental.PFH).not.toBe(initial.PFH)
    expect(incremental.PFH_AFH_RATIO).not.toBe(initial.PFH_AFH_RATIO)
    expect(incremental.TOTAL_HEIGHT).not.toBe(initial.TOTAL_HEIGHT)
    expect(incremental.HALF_TOTAL).not.toBe(initial.HALF_TOTAL)
    expect(incremental.SNA).toBe(initial.SNA)
    expect(incremental.AFH).toBe(initial.AFH)
  })
})

describe("recalibrateGraph", () => {
  it("updates mm metrics and downstream derived mm metrics in O(N) without touching angles/ratios or double-scaling", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const options = { orientation: "right" as const, includeOverlays: true }
    const atHalf = evaluateGraph(graph, SAMPLE_COORDS, CAL_HALF, options)

    // Recalibrate 0.5 -> 0.25 -> 0.5
    const atQuarter = recalibrateGraph(graph, atHalf, CAL_QUARTER)
    const fullQuarter = evaluateGraph(graph, SAMPLE_COORDS, CAL_QUARTER, options)
    expect(atQuarter).toEqual(fullQuarter)

    // Angles, angle-derived, scale-invariant ratio, missing mm, unimplemented keep object identity
    expect(atQuarter.SNA).toBe(atHalf.SNA)
    expect(atQuarter.SNB).toBe(atHalf.SNB)
    expect(atQuarter.ANB).toBe(atHalf.ANB)
    expect(atQuarter.ANB_DOUBLE).toBe(atHalf.ANB_DOUBLE)
    expect(atQuarter.PFH_AFH_RATIO).toBe(atHalf.PFH_AFH_RATIO)
    expect(atQuarter.MISSING_MM).toBe(atHalf.MISSING_MM)
    expect(atQuarter.UNIMPL).toBe(atHalf.UNIMPL)

    // Linear mm metrics preserve rawPixelValue and overlay while scaling accurately
    expect(atQuarter.PFH.rawPixelValue).toBe(atHalf.PFH.rawPixelValue)
    expect(atQuarter.PFH.overlay).toBe(atHalf.PFH.overlay)
    expect(
      atQuarter.PFH.outcome.kind === "ok" && atHalf.PFH.outcome.kind === "ok" && atQuarter.PFH.outcome.value,
    ).toBeCloseTo(atHalf.PFH.outcome.kind === "ok" ? atHalf.PFH.outcome.value / 2 : 0)

    // Recalibrating back to 0.5 returns exact original values (zero double-scaling)
    const backToHalf = recalibrateGraph(graph, atQuarter, CAL_HALF)
    expect(backToHalf).toEqual(atHalf)
  })

  it("transitions cleanly between uncalibrated and calibrated states without re-running geometry", () => {
    const graph = compileMeasurementGraph(buildTestCatalog())
    const options = { orientation: "right" as const, includeOverlays: false }

    const uncalMetrics = evaluateGraph(graph, SAMPLE_COORDS, UNCAL, options)
    expect(uncalMetrics.PFH.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
    expect(uncalMetrics.PFH.rawPixelValue).toBeGreaterThan(0)
    expect(uncalMetrics.TOTAL_HEIGHT.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
    expect(uncalMetrics.HALF_TOTAL.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
    expect(uncalMetrics.PFH_AFH_RATIO.outcome.kind).toBe("ok")

    const nowCalibrated = recalibrateGraph(graph, uncalMetrics, CAL_HALF)
    const fullCalibrated = evaluateGraph(graph, SAMPLE_COORDS, CAL_HALF, options)
    expect(nowCalibrated).toEqual(fullCalibrated)
    expect(nowCalibrated.PFH_AFH_RATIO).toBe(uncalMetrics.PFH_AFH_RATIO)

    const backToUncal = recalibrateGraph(graph, nowCalibrated, UNCAL)
    expect(backToUncal.PFH.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
    expect(backToUncal.PFH.rawPixelValue).toBe(uncalMetrics.PFH.rawPixelValue)
    expect(backToUncal.TOTAL_HEIGHT.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
    expect(backToUncal.HALF_TOTAL.outcome).toEqual({ kind: "uncalibrated", unit: "mm" })
  })
})
