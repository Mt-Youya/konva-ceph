import {
  calibrationDirect,
  calibrationFromBaseline,
  CANONICAL_METRIC_IDS,
  createAnalysisEngine,
  defaultCephEngine,
  LANDMARK_CATALOG,
} from "@ceph/algorithms"
import type {
  AnalysisSnapshot,
  CephAnalysisEngine,
  CephOrientation,
  LandmarkId,
  LandmarkPoint,
  MethodId,
  MethodReport,
  Point2D,
} from "@ceph/algorithms"

import sampleData from "./data/sample-points.json"

export const SAMPLE_POINTS: readonly LandmarkPoint[] = sampleData.points.map((pt) => ({
  name: pt.name,
  gps: [pt.gps[0], pt.gps[1]] as const,
}))

export const DEFAULT_BASELINE_MM_PER_PX = 0.2831

/**
 * Extended engine adding a pluggable Mixed-Dentition (替牙期儿童) normative set
 * to demonstrate Layer 3 norm-set switching live without recomputing geometry.
 */
export const demoCephEngine: CephAnalysisEngine = createAnalysisEngine({
  normSets: [
    {
      id: "mixed-dentition",
      label: "替牙期儿童常模",
      population: "7-11 岁替牙期",
      overrides: {
        WestChina: {
          "SNA&deg": {
            mean: 78,
            sd: 1.5,
            tips: {
              down: "替牙期上颌相对后缩",
              normal: "替牙期上颌发育正常",
              up: "替牙期上颌相对前突（提示关注骨性II类趋势）",
            },
          },
          "SNB&deg": {
            mean: 76.5,
            sd: 1.5,
            tips: {
              down: "替牙期下颌相对后缩",
              normal: "替牙期下颌发育正常",
              up: "替牙期下颌相对前突",
            },
          },
          "ANB&deg": {
            mean: 3.5,
            sd: 1.2,
            tips: {
              down: "替牙期骨性III类反合倾向",
              normal: "替牙期上下颌关系协调",
              up: "替牙期骨性II类前突倾向",
            },
          },
          "FH-MP&deg": {
            mean: 30,
            sd: 3,
            tips: {
              down: "替牙期偏水平生长型",
              normal: "替牙期平均生长型",
              up: "替牙期偏垂直高角生长型",
            },
          },
        },
      },
    },
  ],
})

export const BASE_SNAPSHOT: AnalysisSnapshot = demoCephEngine.evaluate({
  points: SAMPLE_POINTS,
  calibration: calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, 10),
  orientation: "right",
  includeOverlays: true,
})

export const PIXEL_SNAPSHOT: AnalysisSnapshot = defaultCephEngine.evaluate({
  points: SAMPLE_POINTS,
  calibration: calibrationDirect(1),
  orientation: "right",
  includeOverlays: true,
})

export const TOTAL_CANONICAL_METRICS = CANONICAL_METRIC_IDS.length

/** Smooth anatomical contour polylines connecting real landmarks for clear non-medical visualization. */
export const SKULL_CONTOURS: Readonly<Record<string, readonly LandmarkId[]>> = {
  softProfile: [
    "G",
    "Nprime",
    "Bri",
    "Prn",
    "Cm",
    "Sn",
    "Aprime",
    "ULprime",
    "Stms",
    "Stmi",
    "LLprime",
    "Si",
    "Pogprime",
    "Gnprime",
    "Meprime",
    "C",
  ],
  cranialBase: ["Ba", "S", "N"],
  maxilla: ["PNS", "ANS", "A", "Spr"],
  mandible: ["Co", "Ar", "Go2", "Go", "Go1", "Me", "Gn", "Pog", "B", "Id"],
  upperIncisor: ["U1A", "U1"],
  lowerIncisor: ["L1A", "L1"],
  upperMolar: ["U6d", "U6", "U6m", "U6A"],
  lowerMolar: ["L6d", "L6", "L6m", "L6A"],
} as const

export const LANDMARK_GROUP_COLORS: Readonly<Record<string, string>> = {
  skeletal: "#E8E2D5",
  dental: "#60A5FA",
  "soft-tissue": "#FB7185",
  calibration: "#34D399",
}

// ── Deterministic animation math helpers ──────────────────────────────────────

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1)
  return 1 - (1 - x) ** 3
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

/** Computes normalized [0..1] progress for a sub-segment `[start, end]` inside a chapter's local seconds. */
export function segProgress(localSec: number, start: number, end: number): number {
  if (end <= start) return localSec >= end ? 1 : 0
  return clamp((localSec - start) / (end - start), 0, 1)
}

export function getLandmarkCoord(snapshot: AnalysisSnapshot, id: LandmarkId): Point2D {
  return snapshot.coordinates[id] ?? { x: 0, y: 0 }
}

export function getRowByKey(report: MethodReport, key: string) {
  return report.rows.find((row) => row.key === key)
}

export interface SandboxState {
  readonly overrides: Readonly<Partial<Record<LandmarkId, Point2D>>>
  readonly referenceMm: number
  readonly orientation: CephOrientation
  readonly methodId: MethodId
  readonly normSetId: string | undefined
}

export const INITIAL_SANDBOX_STATE: SandboxState = {
  overrides: {},
  referenceMm: 10,
  orientation: "right",
  methodId: "WestChina",
  normSetId: undefined,
}

export function evaluateSandbox(state: SandboxState): AnalysisSnapshot {
  const points: LandmarkPoint[] = SAMPLE_POINTS.map((pt) => {
    const custom = state.overrides[pt.name as LandmarkId]
    if (custom) {
      return { name: pt.name, gps: [custom.x, custom.y] as const }
    }
    return pt
  })

  const rulerMoved = Boolean(state.overrides.ruler1 || state.overrides.ruler2)
  const calibration = rulerMoved
    ? { mode: "ruler" as const, referenceMm: state.referenceMm }
    : calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, state.referenceMm)

  return demoCephEngine.evaluate({
    points,
    calibration,
    orientation: state.orientation,
    includeOverlays: true,
  })
}

export function countLandmarksByGroup(): Readonly<Record<string, number>> {
  const counts: Record<string, number> = {
    skeletal: 0,
    dental: 0,
    "soft-tissue": 0,
    calibration: 0,
  }
  for (const meta of Object.values(LANDMARK_CATALOG)) {
    counts[meta.group] = (counts[meta.group] ?? 0) + 1
  }
  return counts
}
