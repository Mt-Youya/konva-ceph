import { canonicalizeCoordinates, evaluateDerivedExpr, evaluateMeasurementExpr } from "../geometry/primitives"
import type { LandmarkId } from "../landmarks/catalog"
import type {
  CephOrientation,
  EvaluatedMetric,
  LandmarkCoordinateMap,
  MetricOutcome,
  ResolvedCalibration,
} from "../types"
import type { CompiledMeasurementGraph } from "./compiler"

export interface GraphEvalOptions {
  readonly orientation: CephOrientation
  readonly includeOverlays: boolean
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value
}

export function evaluateGraph(
  graph: CompiledMeasurementGraph,
  coordinates: LandmarkCoordinateMap,
  calibration: ResolvedCalibration,
  options: GraphEvalOptions,
): Readonly<Record<string, EvaluatedMetric>> {
  const canonicalCoords = canonicalizeCoordinates(coordinates, options.orientation)
  const results: Record<string, EvaluatedMetric> = {}

  for (const metricId of graph.topologicalOrder) {
    const expr = graph.catalog[metricId]
    results[metricId] = evaluateMeasurementExpr(expr, {
      metricId,
      coordinates: canonicalCoords,
      orientation: options.orientation,
      calibration,
      includeOverlays: options.includeOverlays,
      resolvedMetrics: results,
    })
  }

  return results
}

export function evaluateGraphIncremental(
  graph: CompiledMeasurementGraph,
  prevMetrics: Readonly<Record<string, EvaluatedMetric>>,
  nextCoordinates: LandmarkCoordinateMap,
  changedLandmark: LandmarkId,
  calibration: ResolvedCalibration,
  options: GraphEvalOptions,
): Readonly<Record<string, EvaluatedMetric>> {
  const affected = graph.landmarkDependents.get(changedLandmark)
  if (!affected || affected.length === 0) {
    return prevMetrics
  }

  const canonicalCoords = canonicalizeCoordinates(nextCoordinates, options.orientation)
  const nextMetrics: Record<string, EvaluatedMetric> = { ...prevMetrics }

  for (const metricId of affected) {
    const expr = graph.catalog[metricId]
    nextMetrics[metricId] = evaluateMeasurementExpr(expr, {
      metricId,
      coordinates: canonicalCoords,
      orientation: options.orientation,
      calibration,
      includeOverlays: options.includeOverlays,
      resolvedMetrics: nextMetrics,
    })
  }

  return nextMetrics
}

export function recalibrateGraph(
  graph: CompiledMeasurementGraph,
  prevMetrics: Readonly<Record<string, EvaluatedMetric>>,
  nextCalibration: ResolvedCalibration,
): Readonly<Record<string, EvaluatedMetric>> {
  const nextMetrics: Record<string, EvaluatedMetric> = { ...prevMetrics }
  const updatedIds = new Set<string>()

  for (const metricId of graph.topologicalOrder) {
    const expr = graph.catalog[metricId]
    const prev = prevMetrics[metricId]
    if (!prev) continue

    if (expr.kind === "derived") {
      if (expr.dependencies.some((depId) => updatedIds.has(depId))) {
        nextMetrics[metricId] = evaluateDerivedExpr(metricId, expr, nextMetrics)
        updatedIds.add(metricId)
      }
      continue
    }

    if (expr.unit === "mm" && prev.rawPixelValue !== null) {
      let nextOutcome: MetricOutcome
      if (nextCalibration.mmPerPx === null) {
        nextOutcome = { kind: "uncalibrated", unit: "mm" }
      } else {
        const scaled = prev.rawPixelValue * nextCalibration.mmPerPx
        nextOutcome = Number.isFinite(scaled)
          ? { kind: "ok", value: normalizeZero(scaled), unit: "mm" }
          : { kind: "degenerate", reason: "non-finite", unit: "mm" }
      }

      nextMetrics[metricId] =
        prev.overlay !== undefined
          ? { metricId, outcome: nextOutcome, rawPixelValue: prev.rawPixelValue, overlay: prev.overlay }
          : { metricId, outcome: nextOutcome, rawPixelValue: prev.rawPixelValue }
      updatedIds.add(metricId)
    }
  }

  return nextMetrics
}
