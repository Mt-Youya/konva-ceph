import type { CanonicalMetricId } from "../../catalog"
import type { MetricCategory } from "../../types/primitives"
import type { BuiltInMethodId, MetricNorm, MetricTips, ProtocolMetricItem, ProtocolSpec } from "../../types/protocol"

export interface BuiltInProtocolSpec extends ProtocolSpec {
  readonly id: BuiltInMethodId
}

export function inferMetricCategory(metricId: CanonicalMetricId): MetricCategory {
  if (metricId.startsWith("skeletal.")) return "skeletal"
  if (metricId.startsWith("dental.")) return "dental"
  return "soft-tissue"
}

export function norm(mean: number, sd: number, down: string, normal: string, up: string): MetricNorm {
  const tips: MetricTips = { down, normal, up }
  return { mean, sd, tips }
}

export function metric(
  key: string,
  metricId: CanonicalMetricId,
  label: string,
  itemNorm?: MetricNorm,
): ProtocolMetricItem {
  const category = inferMetricCategory(metricId)
  return itemNorm !== undefined
    ? { key, metricId, label, category, norm: itemNorm }
    : { key, metricId, label, category }
}
