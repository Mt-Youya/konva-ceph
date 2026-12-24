import type { LandmarkId } from "../landmarks/catalog"
import type { FrameExpr, LineExpr, MetricOverlay, PointExpr } from "./geometry-ast"
import type { MetricUnit } from "./primitives"

export type DegenerateReason = "parallel-lines" | "zero-length" | "zero-denominator" | "non-finite"

export type AngleSignRule =
  | { readonly kind: "unsigned" }
  | { readonly kind: "by-intersection" }
  | { readonly kind: "by-slope" }
  | {
      readonly kind: "by-frame-x"
      readonly frame: FrameExpr
      readonly a: PointExpr
      readonly b: PointExpr
    }

export interface AngleBetweenLinesExpr {
  readonly kind: "angle-between-lines"
  readonly unit: "deg"
  readonly lineA: LineExpr
  readonly lineB: LineExpr
  readonly signRule: AngleSignRule
}

export interface AngleAnteriorProjectionExpr {
  readonly kind: "angle-anterior-projection"
  readonly unit: "deg"
  readonly candidateA: PointExpr
  readonly candidateB: PointExpr
  readonly vertex: PointExpr
  readonly refLine: LineExpr
}

export interface DistancePointsExpr {
  readonly kind: "distance-points"
  readonly unit: "mm"
  readonly a: PointExpr
  readonly b: PointExpr
}

export interface DistancePointToLineExpr {
  readonly kind: "distance-point-to-line"
  readonly unit: "mm"
  readonly point: PointExpr
  readonly line: LineExpr
  readonly signed: boolean
}

export interface DistanceProjectedSpanExpr {
  readonly kind: "distance-projected-span"
  readonly unit: "mm"
  readonly a: PointExpr
  readonly b: PointExpr
  readonly onto: LineExpr
  readonly signed: boolean
}

export interface DistanceFrameDeltaExpr {
  readonly kind: "distance-frame-delta"
  readonly unit: "mm"
  readonly a: PointExpr
  readonly b: PointExpr
  readonly frame: FrameExpr
  readonly axis: "x" | "y"
  readonly signed: boolean
}

export type LengthMeasurementExpr =
  | DistancePointsExpr
  | DistancePointToLineExpr
  | DistanceProjectedSpanExpr
  | DistanceFrameDeltaExpr

export type RatioOperand = LengthMeasurementExpr | { readonly kind: "metric-ref"; readonly metricId: string }

export interface RatioExpr {
  readonly kind: "ratio"
  readonly unit: "rate"
  readonly numerator: RatioOperand
  readonly denominator: RatioOperand
}

export interface DerivedExpr {
  readonly kind: "derived"
  readonly unit: MetricUnit
  readonly dependencies: readonly string[]
  /** When provided, dependency values are rounded to this many decimals before `compute` (e.g. ANB = SNA - SNB). */
  readonly roundInputs?: number
  readonly compute: (values: Readonly<Record<string, number>>) => number
}

export interface UnimplementedExpr {
  readonly kind: "unimplemented"
  readonly unit: MetricUnit
  readonly reason: string
}

export type MeasurementExpr =
  | AngleBetweenLinesExpr
  | AngleAnteriorProjectionExpr
  | LengthMeasurementExpr
  | RatioExpr
  | DerivedExpr
  | UnimplementedExpr

export type MetricOutcome =
  | { readonly kind: "ok"; readonly value: number; readonly unit: MetricUnit }
  | { readonly kind: "missing-landmarks"; readonly missing: readonly LandmarkId[]; readonly unit: MetricUnit }
  | { readonly kind: "uncalibrated"; readonly unit: MetricUnit }
  | { readonly kind: "degenerate"; readonly reason: DegenerateReason; readonly unit: MetricUnit }
  | { readonly kind: "unimplemented"; readonly reason: string; readonly unit: MetricUnit }

export interface EvaluatedMetric {
  readonly metricId: string
  readonly outcome: MetricOutcome
  /** Full-precision pixel length prior to mmPerPx scaling for linear metrics, enabling O(N) recalibration. */
  readonly rawPixelValue: number | null
  readonly overlay?: MetricOverlay
}
