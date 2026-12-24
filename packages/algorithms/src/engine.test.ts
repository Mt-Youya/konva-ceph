import { describe, expect, it } from "vitest"

import goldenBaseline from "./__fixtures__/golden-baseline.json"
import sampleCeph from "./__fixtures__/sample-ceph.json"
import {
  BUILT_IN_METHOD_IDS,
  calibrationDirect,
  calibrationFromBaseline,
  calibrationFromRuler,
  createAnalysisEngine,
  defaultCephEngine,
  distancePoints,
} from "./index"
import type { LandmarkPoint, MethodId } from "./index"

const SAMPLE_POINTS: readonly LandmarkPoint[] = sampleCeph.points.map((pt) => ({
  name: pt.name,
  gps: [pt.gps[0], pt.gps[1]] as const,
}))

const GOLDEN_EXPECTED: Readonly<Record<string, Readonly<Record<string, number | string>>>> = goldenBaseline

describe("CephAnalysisEngine golden parity across all 13 clinical protocols", () => {
  it("matches every golden baseline value and restores DoctorLee ANS-FH&mm", () => {
    const snapshot = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationDirect(1),
    })

    const reports = defaultCephEngine.getAllMethodReports(snapshot)
    expect(reports).toHaveLength(13)

    for (const methodId of BUILT_IN_METHOD_IDS) {
      const report = defaultCephEngine.getMethodReport(snapshot, methodId)
      const expected = GOLDEN_EXPECTED[methodId]
      for (const [key, expectedVal] of Object.entries(expected)) {
        const row = report.rows.find((r) => r.key === key)
        expect(row, `${methodId}.${key} should exist`).toBeDefined()
        expect(row?.value, `${methodId}.${key}`).toBe(expectedVal)
      }
    }

    // Restored DoctorLee ANS-FH&mm (previously lost to duplicate N-FH&mm row)
    const doctorLee = defaultCephEngine.getMethodReport(snapshot, "DoctorLee")
    const ansFh = doctorLee.rows.find((r) => r.key === "ANS-FH&mm")
    expect(ansFh?.outcome.kind).toBe("ok")
    expect(typeof ansFh?.value).toBe("number")
    expect(ansFh?.value).not.toBe(77.11)

    // Explicit unimplemented outcome for SH9Hospital ALFH/PLFH&rate
    const sh9 = defaultCephEngine.getMethodReport(snapshot, "SH9Hospital")
    const alfh = sh9.rows.find((r) => r.key === "ALFH/PLFH&rate")
    expect(alfh?.outcome.kind).toBe("unimplemented")
    expect(alfh?.value).toBe("-")
    expect(alfh?.interpretation.length).toBeGreaterThan(0)
  })

  it("isolates school-specific anatomical definitions via explicit canonical metric IDs", () => {
    const snapshot = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationDirect(0.25),
    })
    const westChina = defaultCephEngine.getMethodReport(snapshot, "WestChina")
    const sh9 = defaultCephEngine.getMethodReport(snapshot, "SH9Hospital")

    expect(westChina.rows.find((r) => r.key === "FH-MP&deg")?.value).toBe(22.54)
    expect(sh9.rows.find((r) => r.key === "FH-MP&deg")?.value).toBe(23.97)
    expect(westChina.rows.find((r) => r.key === "S-Go/N-Me&rate")?.value).toBe(68.08)
    expect(sh9.rows.find((r) => r.key === "S-Go/N-Me&rate")?.value).toBe(68.13)
  })
})

describe("CephAnalysisEngine calibration, incremental updates, orientation, and extensibility", () => {
  it("prevents unitLength double-scaling when changing referenceMm before and after dragging ruler landmarks", () => {
    const initial = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationFromBaseline(0.25, 10),
    })
    const sn10 = defaultCephEngine
      .getMethodReport(initial, "SH9Hospital")
      .rows.find((r) => r.key === "S-N&mm")?.exactValue
    expect(sn10).not.toBeNull()
    expect(initial.calibration.mmPerPx).toBeCloseTo(0.25, 9)

    const ref20 = defaultCephEngine.updateCalibration(initial, {
      ...initial.calibrationSpec,
      referenceMm: 20,
    })
    const sn20 = defaultCephEngine
      .getMethodReport(ref20, "SH9Hospital")
      .rows.find((r) => r.key === "S-N&mm")?.exactValue
    expect(ref20.calibration.mmPerPx).toBeCloseTo(0.5, 9)
    expect(sn20).toBeCloseTo((sn10 ?? 0) * 2, 6)

    // Drag ruler2 to 50px away from ruler1 while referenceMm = 20mm -> mmPerPx = 20 / 50 = 0.4
    const afterDrag = defaultCephEngine.updateLandmark(ref20, "ruler2", { x: 693, y: 171 })
    expect(afterDrag.calibration.mode).toBe("ruler")
    expect(afterDrag.calibration.mmPerPx).toBeCloseTo(0.4, 9)

    const snAfterDrag = defaultCephEngine
      .getMethodReport(afterDrag, "SH9Hospital")
      .rows.find((r) => r.key === "S-N&mm")?.exactValue
    const rawSnPx =
      defaultCephEngine.evaluate({ points: SAMPLE_POINTS, calibration: calibrationDirect(1) }).metrics["skeletal.s_n"]
        .rawPixelValue ?? 0
    expect(snAfterDrag).toBeCloseTo(rawSnPx * 0.4, 6)

    const ref5 = defaultCephEngine.updateCalibration(afterDrag, {
      ...afterDrag.calibrationSpec,
      referenceMm: 5,
    })
    expect(ref5.calibration.mmPerPx).toBeCloseTo(0.1, 9)
    expect(defaultCephEngine.measureDistanceMm({ x: 0, y: 0 }, { x: 30, y: 40 }, ref5.calibration)).toBeCloseTo(5, 6)
  })

  it("keeps scale-invariant ratios working even when uncalibrated, while marking mm metrics uncalibrated", () => {
    const uncalibrated = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationDirect(0),
    })

    const wylie = defaultCephEngine.getMethodReport(uncalibrated, "Wylie")
    const nMe = wylie.rows.find((r) => r.key === "N-Me&mm")
    const ratioRow = wylie.rows.find((r) => r.key === "N-ANS/N-Me&rate")

    expect(nMe?.outcome.kind).toBe("uncalibrated")
    expect(nMe?.value).toBe("-")
    expect(nMe?.interpretation).toBe("请先校准标尺")

    expect(ratioRow?.outcome.kind).toBe("ok")
    expect(ratioRow?.value).toBe(43.72)
  })

  it("matches full evaluate after incremental updateLandmark and propagates through multi-hop DAG", () => {
    const initial = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationFromRuler(10),
    })

    const nextPos = { x: 626, y: 427 }
    const incremental = defaultCephEngine.updateLandmark(initial, "A", nextPos)
    const movedPoints = SAMPLE_POINTS.map((pt) =>
      pt.name === "A" ? { name: pt.name, gps: [nextPos.x, nextPos.y] as const } : pt,
    )
    const full = defaultCephEngine.evaluate({
      points: movedPoints,
      calibration: calibrationFromRuler(10),
    })

    for (const methodId of BUILT_IN_METHOD_IDS) {
      expect(defaultCephEngine.getMethodReport(incremental, methodId).rows).toEqual(
        defaultCephEngine.getMethodReport(full, methodId).rows,
      )
    }

    expect(defaultCephEngine.getAffectedMetrics("A")).toContain("skeletal.anb")
    expect(incremental.metrics["skeletal.s_n"]).toBe(initial.metrics["skeletal.s_n"])
  })

  it("produces identical clinical values and image-aligned overlays for left-facing cephalograms", () => {
    const rightSnapshot = defaultCephEngine.evaluate({
      points: SAMPLE_POINTS,
      calibration: calibrationDirect(0.25),
      orientation: "right",
      includeOverlays: true,
    })

    const mirrorX = 1000
    const leftPoints: LandmarkPoint[] = SAMPLE_POINTS.map((pt) => ({
      name: pt.name,
      gps: [mirrorX - pt.gps[0], pt.gps[1]] as const,
    }))

    const leftSnapshot = defaultCephEngine.evaluate({
      points: leftPoints,
      calibration: calibrationDirect(0.25),
      orientation: "left",
      includeOverlays: true,
    })

    for (const methodId of BUILT_IN_METHOD_IDS) {
      const rightRows = defaultCephEngine.getMethodReport(rightSnapshot, methodId).rows
      const leftRows = defaultCephEngine.getMethodReport(leftSnapshot, methodId).rows
      for (let i = 0; i < rightRows.length; i += 1) {
        expect(leftRows[i].value, `${methodId}.${rightRows[i].key}`).toBe(rightRows[i].value)
      }
    }

    const leftSnaOverlay = defaultCephEngine
      .getMethodReport(leftSnapshot, "WestChina")
      .rows.find((r) => r.key === "SNA&deg")?.overlay
    expect(leftSnaOverlay?.segments.length).toBeGreaterThan(0)
    for (const seg of leftSnaOverlay?.segments ?? []) {
      expect(seg.from.x).toBeGreaterThan(0)
      expect(seg.to.x).toBeGreaterThan(0)
    }
  })

  it("reports exact missing landmarks instead of collapsing to opaque '-'", () => {
    const withoutAAndB = SAMPLE_POINTS.filter((pt) => pt.name !== "A" && pt.name !== "B")
    const snapshot = defaultCephEngine.evaluate({
      points: withoutAAndB,
      calibration: calibrationDirect(0.25),
    })

    const anb = defaultCephEngine.getMethodReport(snapshot, "WestChina").rows.find((r) => r.key === "ANB&deg")
    expect(anb?.value).toBe("-")
    expect(anb?.outcome).toEqual({
      kind: "missing-landmarks",
      missing: ["A", "B"],
      unit: "deg",
    })
    expect(anb?.interpretation).toBe("缺少标志点: A, B")
  })

  it("supports custom clinical metrics, custom protocols, and pluggable population norm sets", () => {
    const engine = createAnalysisEngine({
      customMetrics: {
        "custom.n_pog_length": distancePoints("N", "Pog"),
      },
      customProtocols: [
        {
          id: "CustomHospital",
          label: "自定义医院分析法",
          exportLabel: "自定义医院分析法",
          items: [
            {
              key: "SNA&deg",
              metricId: "skeletal.sna",
              label: "SNA",
              category: "skeletal",
              norm: {
                mean: 82,
                sd: 2,
                tips: { down: "偏小", normal: "正常", up: "偏大" },
              },
            },
            {
              key: "N-Pog&mm",
              metricId: "custom.n_pog_length",
              label: "面长(N-Pog)",
              category: "skeletal",
            },
          ],
        },
      ],
      normSets: [
        {
          id: "mixed-dentition",
          label: "替牙期儿童常模",
          overrides: {
            CustomHospital: {
              "SNA&deg": {
                mean: 79,
                sd: 1,
                tips: { down: "儿童偏小", normal: "儿童正常", up: "儿童偏大" },
              },
            },
          },
        },
      ],
    })

    expect(engine.listMethods().map((m) => m.id)).toContain("CustomHospital")
    const snapshot = engine.evaluate({ points: SAMPLE_POINTS, calibration: calibrationDirect(0.25) })

    const defaultReport = engine.getMethodReport(snapshot, "CustomHospital" as MethodId)
    expect(defaultReport.rows[0].status).toBe("normal")
    expect(defaultReport.rows[1].outcome.kind).toBe("ok")

    const childReport = engine.getMethodReport(snapshot, "CustomHospital" as MethodId, {
      normSetId: "mixed-dentition",
    })
    expect(childReport.rows[0].status).toBe("up")
    expect(childReport.rows[0].interpretation).toBe("儿童偏大")
  })
})
