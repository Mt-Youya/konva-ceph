import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import type { IPoint } from "@ceph/shared/types"

import {
  algosTableData,
  ANALYSIS_METHOD_IDS,
  ANALYSIS_METHOD_REGISTRY,
  ANALYSIS_METHODS,
  computeRulerScaling,
  evaluateAllMethods,
  evaluateByLandmark,
  evaluateMethod,
  evaluateMetricStatus,
  formatMetricValue,
  FORMULAS,
  getAffectedMetrics,
} from "./index"
import type { LandmarkPoint, MethodId } from "./types"

const p = (x: number, y: number): IPoint => ({ x, y })

function loadMockPoints(): LandmarkPoint[] {
  const raw = readFileSync(resolve(__dirname, "../../../apps/web/src/pages/home/data/temp.json"), "utf8")
  return JSON.parse(raw).mock_points as LandmarkPoint[]
}

describe("@ceph/algorithms registry", () => {
  it("registers all 13 clinical analysis methods with metadata", () => {
    expect(ANALYSIS_METHODS).toHaveLength(13)
    expect(ANALYSIS_METHOD_IDS).toHaveLength(13)
    for (const id of ANALYSIS_METHOD_IDS) {
      expect(ANALYSIS_METHOD_REGISTRY[id].id).toBe(id)
      expect(algosTableData[id].length).toBeGreaterThan(0)
    }
  })

  it("isolates school-specific definitions without cross-method overwrites", () => {
    const points = loadMockPoints()
    const all = evaluateAllMethods(points, 0.25)

    // WestChina uses Go1-Me for FH-MP and FH-projected vertical ratio for S-Go/N-Me
    // SH9Hospital uses Go-Me for FH-MP and Euclidean ratio for S-Go/N-Me
    expect(all.WestChina["FH-MP&deg"]).toBe(22.54)
    expect(all.SH9Hospital["FH-MP&deg"]).toBe(23.97)
    expect(all.WestChina["S-Go/N-Me&rate"]).toBe(68.08)
    expect(all.SH9Hospital["S-Go/N-Me&rate"]).toBe(68.13)
  })

  it("computes ANB&deg consistently as SNA&deg - SNB&deg in every method that includes it", () => {
    const points = loadMockPoints()
    const all = evaluateAllMethods(points, 0.25)

    for (const id of ANALYSIS_METHOD_IDS) {
      const res = all[id]
      if ("ANB&deg" in res) {
        const expected = Number(((res["SNA&deg"] as number) - (res["SNB&deg"] as number)).toFixed(2))
        expect(res["ANB&deg"]).toBe(expected)
      }
    }
  })
})

describe("golden baseline parity on mock_points", () => {
  it("evaluates every registered metric across all 13 clinical methods to finite values", () => {
    const points = loadMockPoints()
    const all = evaluateAllMethods(points, 1)

    expect(all.WestChina["SNA&deg"]).toBe(80.43)
    expect(all.PerkingUniversity["NA-APo&deg"]).toBe(0.34)
    expect(all.PerkingUniversity["Po-NB&mm"]).toBe(1.91)
    expect(all.SH9Hospital["G-Sn-Pg'&deg"]).toBe(4.89)
    expect(all.SH9Hospital["G-Sn&mm"]).toBe(1.62)
    expect(all.SH9Hospital["G-Pg'&mm"]).toBe(10.46)

    for (const id of ANALYSIS_METHOD_IDS) {
      const table = algosTableData[id]
      for (const row of table) {
        if (id === "SH9Hospital" && row.name === "ALFH/PLFH&rate") continue
        expect(typeof all[id][row.name]).toBe("number")
        expect(Number.isFinite(all[id][row.name])).toBe(true)
      }
    }
  })
})

describe("formula edge cases & numerical stability", () => {
  it("preserves numeric 0 for parallel/collinear inputs", () => {
    const parallel = [p(0, 0), p(10, 0), p(0, 5), p(10, 5)]
    expect(FORMULAS.angleNormal(parallel)).toBe(0)
    expect(FORMULAS.angleSignedByIntersection(parallel)).toBe(0)

    const parallelCenter = [p(0, -1), p(0, 1), p(10, -1), p(10, 1), p(0, 5), p(10, 5)]
    expect(FORMULAS.angleMidpointSigned(parallelCenter)).toBe(0)

    const collinear3 = [p(5, 0), p(0, 0), p(10, 0)]
    expect(FORMULAS.distancePointToLine(collinear3)).toBe(0)
    expect(FORMULAS.distancePointToLineSigned(collinear3)).toBe(0)

    const sameFoot4 = [p(0, 0), p(0, 5), p(0, 0), p(10, 0)]
    expect(FORMULAS.distanceProjectedSpan(sameFoot4)).toBe(0)
  })

  it("guards against division by zero in all rate formulas", () => {
    const zeroVerticalDenom = [p(0, 0), p(0, 10), p(5, 3), p(8, 3), p(0, 0), p(10, 0)]
    expect(FORMULAS.rateFrameVertical(zeroVerticalDenom)).toBe(0)

    const zeroEuclideanDenom = [p(0, 0), p(0, 10), p(5, 5), p(5, 5)]
    expect(FORMULAS.rateEuclidean(zeroEuclideanDenom)).toBe(0)

    const zeroAfhDenom = [p(5, 0), p(0, 0), p(10, 0), p(0, 10), p(0, 0), p(0, 0), p(10, 0)]
    expect(FORMULAS.ratePfhAfh(zeroAfhDenom)).toBe(0)
  })

  it("handles vertical lines safely in angleSignedBySlope", () => {
    const bothVertical = [p(0, 0), p(0, 10), p(5, 0), p(5, 10)]
    expect(FORMULAS.angleSignedBySlope(bothVertical)).toBe(0)

    const verticalAndPosSlope = [p(0, 0), p(0, 10), p(0, 0), p(10, 10)]
    expect(FORMULAS.angleSignedBySlope(verticalAndPosSlope)).toBeCloseTo(45, 5)

    const verticalAndNegSlope = [p(0, 0), p(0, 10), p(0, 10), p(10, 0)]
    expect(FORMULAS.angleSignedBySlope(verticalAndNegSlope)).toBeCloseTo(135, 5)
  })
})

describe("incremental evaluation, ruler calibration & formatting", () => {
  it("evaluateByLandmark matches full evaluateAllMethods after moving landmark A", () => {
    const points = loadMockPoints()
    const initial = evaluateAllMethods(points, 0.25)

    const moved = points.map((pt) =>
      pt.name === "A" ? { name: pt.name, gps: [pt.gps[0] + 15, pt.gps[1] - 8] as const } : pt,
    )

    const incremental = evaluateByLandmark(moved, "A", 0.25, initial)
    const full = evaluateAllMethods(moved, 0.25)

    expect(incremental).toEqual(full)
    expect(getAffectedMetrics("WestChina", "A")).toContain("ANB&deg")
  })

  it("computes ruler scaling using Euclidean distance (supports tilted rulers)", () => {
    const pts: LandmarkPoint[] = [
      { name: "ruler1", gps: [0, 0] },
      { name: "ruler2", gps: [30, 40] }, // Euclidean distance = 50px
    ]
    expect(computeRulerScaling(pts, 1)).toBeCloseTo(10 / 50, 6)
    expect(computeRulerScaling(pts, 2)).toBeCloseTo(20 / 50, 6)
    expect(computeRulerScaling([{ name: "ruler1", gps: [0, 0] }], 1)).toBe(0)
  })

  it("scales only &mm metrics in formatMetricValue and invalidates ruler-dependent metrics when rulerScaling === 0", () => {
    expect(formatMetricValue(100, "S-N&mm", 0.25, 1)).toBe(25)
    expect(formatMetricValue(100, "S-N&mm", 0.25, 2)).toBe(50)
    expect(formatMetricValue(100, "S-N&mm", 0, 1)).toBe("-")
    expect(formatMetricValue(82.15, "SNA&deg", 0.25, 2)).toBe(82.15)
    expect(formatMetricValue(68.08, "S-Go/N-Me&rate", 0.25, 2)).toBe(68.08)

    const points = loadMockPoints()
    const noRuler = evaluateMethod("Wylie" as MethodId, points, 0)
    expect(noRuler["N-ANS/N-Me&rate"]).toBe("-")
    expect(noRuler["N-Me&mm"]).toBe("-")
  })

  it("classifies clinical status consistently against mean ± SD", () => {
    expect(evaluateMetricStatus(86, 82, 3)).toBe("up")
    expect(evaluateMetricStatus(78, 82, 3)).toBe("down")
    expect(evaluateMetricStatus(82, 82, 3)).toBe("normal")
    expect(evaluateMetricStatus("-", 82, 3)).toBe("normal")
  })
})
