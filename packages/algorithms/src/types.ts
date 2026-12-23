import type { IPoint } from "@ceph/shared/types"

export type MethodId =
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

export type MetricUnit = "deg" | "mm" | "rate"

export type MetricStatus = "up" | "down" | "normal"

export interface LandmarkPoint {
  name: string
  gps: readonly [number, number]
}

export type AngleFormulaId =
  | "angleNormal"
  | "angleMidpointSigned"
  | "angleMidpointUnsigned"
  | "angleSignedByIntersection"
  | "angleRightmostProjection"
  | "angleSignedBySlope"
  | "angleSignedByFrameX"
  | "angleRingSummation"

export type DistanceFormulaId =
  | "distanceEuclidean"
  | "distancePointToLine"
  | "distancePointToLineSigned"
  | "distanceProjectedSpan"
  | "distanceProjectedSpanSigned"
  | "distanceFrameVertical"
  | "distanceFrameHorizontal"
  | "distanceFrameHorizontalSigned"
  | "distanceHpVertical"
  | "distanceWits"
  | "distancePfh"
  | "distanceOverjet"
  | "distanceOverbite"
  | "distanceUpperLipLength"

export type RateFormulaId = "rateEuclidean" | "rateFrameVertical" | "ratePfhAfh"

export type FormulaId = AngleFormulaId | DistanceFormulaId | RateFormulaId

export type FormulaFn = (points: readonly IPoint[]) => number

export interface DirectMetricSpec {
  readonly kind: "direct"
  readonly formula: FormulaId
  readonly landmarks: readonly string[]
  /** When true, metric is invalidated ("-") if ruler calibration is missing (rulerScaling === 0). */
  readonly dependsOnRuler?: boolean
}

export interface DerivedMetricSpec {
  readonly kind: "derived"
  readonly dependencies: readonly string[]
  readonly compute: (values: Readonly<Record<string, MetricValue>>) => MetricValue
  readonly dependsOnRuler?: boolean
}

export type MetricSpec = DirectMetricSpec | DerivedMetricSpec

export interface AnalysisMethodMeta {
  readonly id: MethodId
  /** UI dropdown display label */
  readonly label: string
  /** CSV/ZIP export display label */
  readonly exportLabel: string
}

export interface AnalysisMethodSpec extends AnalysisMethodMeta {
  readonly metrics: Readonly<Record<string, MetricSpec>>
}

export type MetricValue = number | "-"

export type MethodEvaluationMap = Record<string, MetricValue>

export type AllMethodsEvaluation = Record<MethodId, MethodEvaluationMap>
