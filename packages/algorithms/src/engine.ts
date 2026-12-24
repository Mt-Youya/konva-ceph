import { roundTo } from "@ceph/canvas-kit"

import { calibrationFromRuler, measureDistanceMm, resolveCalibration } from "./calibration"
import { CANONICAL_METRICS } from "./catalog"
import { toCoordinateMap } from "./geometry/primitives"
import { compileMeasurementGraph } from "./graph/compiler"
import { evaluateGraph, evaluateGraphIncremental, recalibrateGraph } from "./graph/evaluator"
import { isLandmarkId, LANDMARK_CATALOG } from "./landmarks/catalog"
import type { LandmarkId, LandmarkMeta } from "./landmarks/catalog"
import { BUILT_IN_PROTOCOLS, createProtocolRegistry } from "./protocols/registry"
import type {
  AnalysisInput,
  AnalysisMethodMeta,
  AnalysisSnapshot,
  CalibrationSpec,
  EvaluatedMetric,
  MeasurementExpr,
  MethodId,
  MethodReport,
  MethodReportRow,
  MetricDisplayValue,
  MetricNorm,
  MetricOutcome,
  MetricStatus,
  NormativeSetSpec,
  Point2D,
  ProtocolSpec,
  ReportOptions,
  ResolvedCalibration,
} from "./types"

export interface CreateEngineOptions {
  /** Additional custom measurements merged into the compiled DAG alongside the built-in catalog. */
  readonly customMetrics?: Readonly<Record<string, MeasurementExpr>>
  /** Additional clinical analysis protocols registered alongside the 13 built-in protocols. */
  readonly customProtocols?: readonly ProtocolSpec[]
  /** Optional pluggable population normative datasets (e.g. mixed dentition, gender, ethnic norms). */
  readonly normSets?: readonly NormativeSetSpec[]
}

export interface CephAnalysisEngine {
  evaluate(input: AnalysisInput): AnalysisSnapshot
  updateLandmark(snapshot: AnalysisSnapshot, landmark: LandmarkId | string, position: Point2D): AnalysisSnapshot
  updateCalibration(snapshot: AnalysisSnapshot, calibration: CalibrationSpec): AnalysisSnapshot
  getMethodReport(snapshot: AnalysisSnapshot, methodId: MethodId, options?: ReportOptions): MethodReport
  getAllMethodReports(snapshot: AnalysisSnapshot, options?: ReportOptions): readonly MethodReport[]
  measureDistanceMm(a: Point2D, b: Point2D, calibration: ResolvedCalibration): number | null
  getAffectedMetrics(landmark: LandmarkId): readonly string[]
  registerProtocol(protocol: ProtocolSpec): void
  registerNormSet(normSet: NormativeSetSpec): void
  listMethods(): readonly AnalysisMethodMeta[]
  listNormSets(): readonly NormativeSetSpec[]
  getLandmarkCatalog(): Readonly<Record<LandmarkId, LandmarkMeta>>
}

function classifyStatus(value: MetricDisplayValue, norm: MetricNorm | null): MetricStatus {
  if (value === "-" || norm === null) return "normal"
  if (value > norm.mean + norm.sd) return "up"
  if (value < norm.mean - norm.sd) return "down"
  return "normal"
}

function formatOutcomeInterpretation(outcome: MetricOutcome, status: MetricStatus, norm: MetricNorm | null): string {
  switch (outcome.kind) {
    case "ok":
      return norm ? norm.tips[status] : ""
    case "missing-landmarks":
      return `缺少标志点: ${outcome.missing.join(", ")}`
    case "uncalibrated":
      return "请先校准标尺"
    case "degenerate":
      return "几何退化，无法计算"
    case "unimplemented":
      return outcome.reason
  }
}

function buildReportRow(
  item: ProtocolSpec["items"][number],
  evaluated: EvaluatedMetric | undefined,
  norm: MetricNorm | null,
  precision: number,
): MethodReportRow {
  const outcome: MetricOutcome = evaluated?.outcome ?? {
    kind: "unimplemented",
    reason: "未注册测量公式",
    unit: "deg",
  }

  const exactValue = outcome.kind === "ok" ? outcome.value : null
  const value: MetricDisplayValue = exactValue !== null ? roundTo(exactValue, precision) : "-"
  const status = classifyStatus(value, norm)
  const standardText = norm ? `${norm.mean} ± ${norm.sd}` : "-"
  const interpretation = formatOutcomeInterpretation(outcome, status, norm)

  return {
    key: item.key,
    metricId: item.metricId,
    label: item.label,
    category: item.category,
    unit: outcome.unit,
    value,
    exactValue,
    outcome,
    status,
    norm,
    standardText,
    interpretation,
    tips: norm ? norm.tips : null,
    ...(evaluated?.overlay ? { overlay: evaluated.overlay } : {}),
  }
}

/**
 * Creates a headless, immutable cephalometric analysis engine backed by a precompiled DAG.
 * Deduplicates shared measurements across clinical protocols and supports O(|affected|) landmark updates
 * as well as O(N) recalibration without re-running angular or geometric construction formulas.
 */
export function createAnalysisEngine(options: CreateEngineOptions = {}): CephAnalysisEngine {
  const mergedCatalog: Record<string, MeasurementExpr> = {
    ...CANONICAL_METRICS,
    ...options.customMetrics,
  }

  const graph = compileMeasurementGraph(mergedCatalog)
  const validMetricIds = new Set(Object.keys(mergedCatalog))

  const protocolRegistry = createProtocolRegistry({
    protocols: [...BUILT_IN_PROTOCOLS, ...(options.customProtocols ?? [])],
    normSets: options.normSets,
    validMetricIds,
  })

  function evaluate(input: AnalysisInput): AnalysisSnapshot {
    const coordinates = toCoordinateMap(input.points)
    const orientation = input.orientation ?? "right"
    const includeOverlays = input.includeOverlays ?? false
    const calibrationSpec = input.calibration ?? calibrationFromRuler()
    const calibration = resolveCalibration(coordinates, calibrationSpec)

    const metrics = evaluateGraph(graph, coordinates, calibration, {
      orientation,
      includeOverlays,
    })

    return {
      coordinates,
      orientation,
      calibrationSpec,
      calibration,
      includeOverlays,
      metrics,
    }
  }

  function updateLandmark(
    snapshot: AnalysisSnapshot,
    landmark: LandmarkId | string,
    position: Point2D,
  ): AnalysisSnapshot {
    if (!isLandmarkId(landmark)) return snapshot

    const nextCoordinates = {
      ...snapshot.coordinates,
      [landmark]: { x: position.x, y: position.y },
    }

    if (landmark === "ruler1" || landmark === "ruler2") {
      const nextSpec: CalibrationSpec = {
        mode: "ruler",
        referenceMm: snapshot.calibrationSpec.referenceMm,
      }
      const nextCalibration = resolveCalibration(nextCoordinates, nextSpec)
      const nextMetrics = recalibrateGraph(graph, snapshot.metrics, nextCalibration)
      return {
        ...snapshot,
        coordinates: nextCoordinates,
        calibrationSpec: nextSpec,
        calibration: nextCalibration,
        metrics: nextMetrics,
      }
    }

    const nextMetrics = evaluateGraphIncremental(
      graph,
      snapshot.metrics,
      nextCoordinates,
      landmark,
      snapshot.calibration,
      {
        orientation: snapshot.orientation,
        includeOverlays: snapshot.includeOverlays,
      },
    )

    return {
      ...snapshot,
      coordinates: nextCoordinates,
      metrics: nextMetrics,
    }
  }

  function updateCalibration(snapshot: AnalysisSnapshot, calibrationSpec: CalibrationSpec): AnalysisSnapshot {
    const nextCalibration = resolveCalibration(snapshot.coordinates, calibrationSpec)
    const nextMetrics = recalibrateGraph(graph, snapshot.metrics, nextCalibration)
    return {
      ...snapshot,
      calibrationSpec,
      calibration: nextCalibration,
      metrics: nextMetrics,
    }
  }

  function getMethodReport(
    snapshot: AnalysisSnapshot,
    methodId: MethodId,
    reportOptions: ReportOptions = {},
  ): MethodReport {
    const protocol = protocolRegistry.getOrThrow(methodId)
    const precision = reportOptions.precision ?? 2
    const normSetId = reportOptions.normSetId ?? null

    const rows = protocol.items.map((item) => {
      const evaluated = snapshot.metrics[item.metricId]
      const norm = protocolRegistry.resolveNorm(methodId, item, reportOptions.normSetId)
      return buildReportRow(item, evaluated, norm, precision)
    })

    return {
      methodId: protocol.id,
      label: protocol.label,
      exportLabel: protocol.exportLabel,
      normSetId,
      calibration: snapshot.calibration,
      rows,
    }
  }

  function getAllMethodReports(snapshot: AnalysisSnapshot, reportOptions: ReportOptions = {}): readonly MethodReport[] {
    return protocolRegistry.list().map((meta) => getMethodReport(snapshot, meta.id, reportOptions))
  }

  function getAffectedMetrics(landmark: LandmarkId): readonly string[] {
    return graph.landmarkDependents.get(landmark) ?? []
  }

  return {
    evaluate,
    updateLandmark,
    updateCalibration,
    getMethodReport,
    getAllMethodReports,
    measureDistanceMm,
    getAffectedMetrics,
    registerProtocol: (protocol) => protocolRegistry.register(protocol),
    registerNormSet: (normSet) => protocolRegistry.registerNormSet(normSet),
    listMethods: () => protocolRegistry.list(),
    listNormSets: () => protocolRegistry.listNormSets(),
    getLandmarkCatalog: () => LANDMARK_CATALOG,
  }
}

/** Default precompiled engine containing all 13 built-in clinical cephalometric analysis protocols. */
export const defaultCephEngine: CephAnalysisEngine = createAnalysisEngine()
