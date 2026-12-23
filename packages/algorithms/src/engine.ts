import { distanceBetweenPoints, EPSILON, roundTo } from "@ceph/canvas-kit"
import type { IPoint } from "@ceph/shared/types"

import { FORMULAS } from "./formulas"
import { ANALYSIS_METHOD_IDS, ANALYSIS_METHOD_REGISTRY } from "./methods/registry"
import type {
  AllMethodsEvaluation,
  LandmarkPoint,
  MethodEvaluationMap,
  MethodId,
  MetricSpec,
  MetricStatus,
  MetricUnit,
  MetricValue,
} from "./types"

export function getMetricUnit(metricKey: string): MetricUnit {
  if (metricKey.endsWith("&mm")) return "mm"
  if (metricKey.endsWith("&rate")) return "rate"
  return "deg"
}

export function buildPointMap(points: readonly LandmarkPoint[]): Map<string, IPoint> {
  const map = new Map<string, IPoint>()
  for (const pt of points) {
    map.set(pt.name, { x: pt.gps[0], y: pt.gps[1] })
  }
  return map
}

/**
 * Computes ruler calibration factor (mm per pixel) from landmarks `ruler1` and `ruler2`.
 * Uses true Euclidean distance so tilted calibration rulers remain accurate.
 * Returns 0 if either ruler landmark is missing or coincident.
 */
export function computeRulerScaling(points: readonly LandmarkPoint[], unitLength: number): number {
  let r1: IPoint | undefined
  let r2: IPoint | undefined
  for (const pt of points) {
    if (pt.name === "ruler1") r1 = { x: pt.gps[0], y: pt.gps[1] }
    else if (pt.name === "ruler2") r2 = { x: pt.gps[0], y: pt.gps[1] }
  }
  if (!r1 || !r2) return 0
  const pixelDistance = distanceBetweenPoints(r1, r2)
  if (pixelDistance < EPSILON) return 0
  return (unitLength * 10) / pixelDistance
}

function evaluateDirectMetric(
  metricKey: string,
  spec: Extract<MetricSpec, { kind: "direct" }>,
  pointMap: ReadonlyMap<string, IPoint>,
  rulerScaling: number,
): MetricValue {
  const unit = getMetricUnit(metricKey)
  if (rulerScaling === 0 && (unit === "mm" || spec.dependsOnRuler)) {
    return "-"
  }

  const coords: IPoint[] = []
  for (const landmark of spec.landmarks) {
    const pt = pointMap.get(landmark)
    if (!pt) return "-"
    coords.push(pt)
  }

  const raw = FORMULAS[spec.formula](coords)
  if (!Number.isFinite(raw)) return "-"
  return roundTo(raw, 2)
}

/**
 * Evaluates all clinical metrics for a single analysis method.
 * Direct metrics are evaluated first, followed by derived metrics (e.g., ANB = SNA - SNB).
 */
export function evaluateMethod(
  methodId: MethodId,
  points: readonly LandmarkPoint[],
  rulerScaling = 1,
): MethodEvaluationMap {
  const method = ANALYSIS_METHOD_REGISTRY[methodId]
  const pointMap = buildPointMap(points)
  const results: MethodEvaluationMap = {}
  const derivedEntries: Array<[string, Extract<MetricSpec, { kind: "derived" }>]> = []

  for (const [metricKey, spec] of Object.entries(method.metrics)) {
    if (spec.kind === "direct") {
      results[metricKey] = evaluateDirectMetric(metricKey, spec, pointMap, rulerScaling)
    } else {
      derivedEntries.push([metricKey, spec])
    }
  }

  for (const [metricKey, spec] of derivedEntries) {
    if (rulerScaling === 0 && spec.dependsOnRuler) {
      results[metricKey] = "-"
    } else {
      results[metricKey] = spec.compute(results)
    }
  }

  return results
}

/**
 * Evaluates all 13 clinical analysis methods independently (zero cross-school overwrites).
 */
export function evaluateAllMethods(points: readonly LandmarkPoint[], rulerScaling = 1): AllMethodsEvaluation {
  const all = {} as AllMethodsEvaluation
  for (const methodId of ANALYSIS_METHOD_IDS) {
    all[methodId] = evaluateMethod(methodId, points, rulerScaling)
  }
  return all
}

/**
 * Returns all metric keys in `methodId` affected when `landmarkName` moves,
 * including downstream derived metrics (e.g., moving S, N, A, or B updates ANB&deg).
 */
export function getAffectedMetrics(methodId: MethodId, landmarkName: string): string[] {
  const metrics = ANALYSIS_METHOD_REGISTRY[methodId].metrics
  const affected = new Set<string>()

  for (const [metricKey, spec] of Object.entries(metrics)) {
    if (spec.kind === "direct" && spec.landmarks.includes(landmarkName)) {
      affected.add(metricKey)
    }
  }

  for (const [metricKey, spec] of Object.entries(metrics)) {
    if (spec.kind === "derived" && spec.dependencies.some((dep) => affected.has(dep))) {
      affected.add(metricKey)
    }
  }

  return Array.from(affected)
}

/**
 * Incrementally recomputes metrics affected by dragging `landmarkName` across all 13 methods.
 * If `landmarkName` is a ruler point (`ruler1`/`ruler2`) or no prior results exist, recomputes all methods.
 */
export function evaluateByLandmark(
  points: readonly LandmarkPoint[],
  landmarkName: string,
  rulerScaling: number,
  previous?: AllMethodsEvaluation | null,
): AllMethodsEvaluation {
  if (!previous || landmarkName === "ruler1" || landmarkName === "ruler2") {
    return evaluateAllMethods(points, rulerScaling)
  }

  const pointMap = buildPointMap(points)
  const next = {} as AllMethodsEvaluation

  for (const methodId of ANALYSIS_METHOD_IDS) {
    const affected = getAffectedMetrics(methodId, landmarkName)
    if (affected.length === 0) {
      next[methodId] = previous[methodId]
      continue
    }

    const methodMetrics = ANALYSIS_METHOD_REGISTRY[methodId].metrics
    const updated: MethodEvaluationMap = { ...previous[methodId] }
    const derivedToUpdate: Array<[string, Extract<MetricSpec, { kind: "derived" }>]> = []

    for (const metricKey of affected) {
      const spec = methodMetrics[metricKey]
      if (!spec) continue
      if (spec.kind === "direct") {
        updated[metricKey] = evaluateDirectMetric(metricKey, spec, pointMap, rulerScaling)
      } else {
        derivedToUpdate.push([metricKey, spec])
      }
    }

    for (const [metricKey, spec] of derivedToUpdate) {
      if (rulerScaling === 0 && spec.dependsOnRuler) {
        updated[metricKey] = "-"
      } else {
        updated[metricKey] = spec.compute(updated)
      }
    }

    next[methodId] = updated
  }

  return next
}

/**
 * Formats a raw evaluated metric value for UI display or CSV export.
 * Only linear metrics (&mm) are scaled by `unitLength * rulerScaling`.
 */
export function formatMetricValue(
  rawValue: MetricValue | undefined,
  metricKey: string,
  rulerScaling: number,
  unitLength: number,
): MetricValue {
  if (rawValue === undefined || rawValue === "-") return "-"
  const unit = getMetricUnit(metricKey)
  if (unit === "mm") {
    if (rulerScaling === 0) return "-"
    return roundTo(rawValue * unitLength * rulerScaling, 2)
  }
  return roundTo(rawValue, 2)
}

/**
 * Classifies a displayed clinical metric value against its reference mean ± standard deviation.
 */
export function evaluateMetricStatus(
  value: MetricValue,
  standardValue: number | string,
  standardDeviation: number | string,
): MetricStatus {
  if (value === "-") return "normal"
  const mean = Number(standardValue)
  const sd = Number(standardDeviation)
  if (!Number.isFinite(mean) || !Number.isFinite(sd)) return "normal"
  if (value > mean + sd) return "up"
  if (value < mean - sd) return "down"
  return "normal"
}
