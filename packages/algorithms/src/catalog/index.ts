import type { MeasurementExpr } from "../types/measurement"
import { DENTAL_METRICS } from "./dental"
import { SKELETAL_METRICS } from "./skeletal"
import { SOFT_TISSUE_METRICS } from "./soft-tissue"

export const CANONICAL_METRICS = {
  ...SKELETAL_METRICS,
  ...DENTAL_METRICS,
  ...SOFT_TISSUE_METRICS,
} as const satisfies Readonly<Record<string, MeasurementExpr>>

export type CanonicalMetricId = keyof typeof CANONICAL_METRICS

export const CANONICAL_METRIC_IDS: readonly CanonicalMetricId[] = Object.keys(CANONICAL_METRICS) as CanonicalMetricId[]

export { DENTAL_METRICS, SKELETAL_METRICS, SOFT_TISSUE_METRICS }
