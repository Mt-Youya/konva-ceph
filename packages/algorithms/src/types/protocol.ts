import type { CalibrationSpec, ResolvedCalibration } from "./calibration"
import type { MetricOverlay } from "./geometry-ast"
import type { EvaluatedMetric, MetricOutcome } from "./measurement"
import type {
  CephOrientation,
  LandmarkCoordinateMap,
  LandmarkPoint,
  MetricCategory,
  MetricDisplayValue,
  MetricStatus,
  MetricUnit,
} from "./primitives"

export type BuiltInMethodId =
  | "WestChina"
  | "PerkingUniversity"
  | "Downs"
  | "McNamara"
  | "Steiner"
  | "Ricketts"
  | "Wylie"
  | "Holdaway"
  | "Burstone"
  | "Jarabak"
  | "Tweed"
  | "SH9Hospital"
  | "DoctorLee"

export type MethodId = BuiltInMethodId | (string & {})

export interface MetricTips {
  readonly down: string
  readonly normal: string
  readonly up: string
}

export interface MetricNorm {
  readonly mean: number
  readonly sd: number
  readonly tips: MetricTips
}

export interface ProtocolMetricItem {
  /** Stable metric key within the protocol (e.g. "SNA&deg", "FH-MP&deg"). */
  readonly key: string
  /** Canonical measurement ID defined in the DAG catalog. */
  readonly metricId: string
  /** Display name rendered in clinical tables and CSV exports. */
  readonly label: string
  /** Clinical anatomical group. */
  readonly category: MetricCategory
  /** Normative reference; omitted when the protocol defines no standard range (e.g. DoctorLee). */
  readonly norm?: MetricNorm
}

export interface AnalysisMethodMeta {
  readonly id: MethodId
  readonly label: string
  readonly exportLabel: string
  readonly description?: string
}

export interface ProtocolSpec extends AnalysisMethodMeta {
  readonly items: readonly ProtocolMetricItem[]
}

export interface NormativeSetSpec {
  readonly id: string
  readonly label: string
  readonly population?: string
  /** Override norms keyed by `[protocolId][metricKey]` or `"*"` keyed by `canonicalMetricId`. */
  readonly overrides: Readonly<Record<string, Readonly<Record<string, MetricNorm>>>>
}

export interface AnalysisInput {
  readonly points: readonly LandmarkPoint[] | LandmarkCoordinateMap
  readonly calibration?: CalibrationSpec
  readonly orientation?: CephOrientation
  /** When true, computes canvas-ready geometric overlays for every evaluated metric. */
  readonly includeOverlays?: boolean
}

export interface AnalysisSnapshot {
  readonly coordinates: LandmarkCoordinateMap
  readonly orientation: CephOrientation
  readonly calibrationSpec: CalibrationSpec
  readonly calibration: ResolvedCalibration
  readonly includeOverlays: boolean
  /** Evaluated canonical metrics keyed by canonical metric ID. */
  readonly metrics: Readonly<Record<string, EvaluatedMetric>>
}

export interface ReportOptions {
  readonly normSetId?: string
  /** Number of decimal places for formatted numeric output (default: 2). */
  readonly precision?: number
}

export interface MethodReportRow {
  readonly key: string
  readonly metricId: string
  readonly label: string
  readonly category: MetricCategory
  readonly unit: MetricUnit
  readonly value: MetricDisplayValue
  readonly exactValue: number | null
  readonly outcome: MetricOutcome
  readonly status: MetricStatus
  readonly norm: MetricNorm | null
  readonly standardText: string
  readonly interpretation: string
  readonly tips: MetricTips | null
  readonly overlay?: MetricOverlay
}

export interface MethodReport {
  readonly methodId: MethodId
  readonly label: string
  readonly exportLabel: string
  readonly normSetId: string | null
  readonly calibration: ResolvedCalibration
  readonly rows: readonly MethodReportRow[]
}
