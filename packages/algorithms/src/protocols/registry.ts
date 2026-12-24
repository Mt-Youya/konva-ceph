import { CANONICAL_METRIC_IDS } from "../catalog"
import type {
  AnalysisMethodMeta,
  BuiltInMethodId,
  MethodId,
  MetricNorm,
  NormativeSetSpec,
  ProtocolMetricItem,
  ProtocolSpec,
} from "../types/protocol"
import { BUILT_IN_PROTOCOLS } from "./built-in"

const DEFAULT_VALID_METRIC_IDS: ReadonlySet<string> = new Set(CANONICAL_METRIC_IDS)

export class ProtocolValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ProtocolValidationError"
  }
}

function validateNorm(norm: MetricNorm, context: string): void {
  if (!Number.isFinite(norm.mean)) {
    throw new ProtocolValidationError(`${context} has non-finite norm mean`)
  }
  if (!Number.isFinite(norm.sd) || norm.sd < 0) {
    throw new ProtocolValidationError(`${context} has invalid norm sd (${norm.sd}); expected finite number >= 0`)
  }
}

function validateNormSet(normSet: NormativeSetSpec): void {
  if (normSet.id.trim().length === 0) {
    throw new ProtocolValidationError("NormativeSetSpec id must be non-empty")
  }
  if (normSet.label.trim().length === 0) {
    throw new ProtocolValidationError(`NormativeSetSpec "${normSet.id}" label must be non-empty`)
  }
  for (const [scopeKey, entries] of Object.entries(normSet.overrides)) {
    for (const [metricKey, norm] of Object.entries(entries)) {
      validateNorm(norm, `NormativeSetSpec "${normSet.id}" override "${scopeKey}.${metricKey}"`)
    }
  }
}

function toMethodMeta(protocol: ProtocolSpec): AnalysisMethodMeta {
  return protocol.description !== undefined
    ? {
        id: protocol.id,
        label: protocol.label,
        exportLabel: protocol.exportLabel,
        description: protocol.description,
      }
    : {
        id: protocol.id,
        label: protocol.label,
        exportLabel: protocol.exportLabel,
      }
}

/**
 * Validates a protocol specification against the set of registered canonical metric IDs.
 */
export function validateProtocol(protocol: ProtocolSpec, validMetricIds: ReadonlySet<string>): void {
  if (protocol.id.trim().length === 0) {
    throw new ProtocolValidationError("Protocol id must be non-empty")
  }
  if (protocol.label.trim().length === 0) {
    throw new ProtocolValidationError(`Protocol "${protocol.id}" label must be non-empty`)
  }
  if (protocol.exportLabel.trim().length === 0) {
    throw new ProtocolValidationError(`Protocol "${protocol.id}" exportLabel must be non-empty`)
  }

  const seenKeys = new Set<string>()
  for (const item of protocol.items) {
    if (item.key.trim().length === 0) {
      throw new ProtocolValidationError(`Protocol "${protocol.id}" contains an item with an empty key`)
    }
    if (seenKeys.has(item.key)) {
      throw new ProtocolValidationError(`Protocol "${protocol.id}" contains duplicate metric key "${item.key}"`)
    }
    seenKeys.add(item.key)

    if (!validMetricIds.has(item.metricId)) {
      throw new ProtocolValidationError(
        `Protocol "${protocol.id}" item "${item.key}" references unknown canonical metric "${item.metricId}"`,
      )
    }

    if (item.norm !== undefined) {
      validateNorm(item.norm, `Protocol "${protocol.id}" item "${item.key}"`)
    }
  }
}

export interface ProtocolRegistryOptions {
  readonly protocols?: readonly ProtocolSpec[]
  readonly normSets?: readonly NormativeSetSpec[]
  readonly validMetricIds?: ReadonlySet<string>
}

export interface ProtocolRegistry {
  list(): readonly AnalysisMethodMeta[]
  get(id: MethodId): ProtocolSpec | undefined
  getOrThrow(id: MethodId): ProtocolSpec
  has(id: MethodId): boolean
  register(protocol: ProtocolSpec): void
  listNormSets(): readonly NormativeSetSpec[]
  registerNormSet(normSet: NormativeSetSpec): void
  resolveNorm(protocolId: MethodId, item: ProtocolMetricItem, normSetId?: string): MetricNorm | null
}

/**
 * Creates a validated clinical protocol and normative-set registry.
 * Defaults to all 13 built-in cephalometric protocols validated against CANONICAL_METRICS.
 */
export function createProtocolRegistry(options: ProtocolRegistryOptions = {}): ProtocolRegistry {
  const validMetricIds = options.validMetricIds ?? DEFAULT_VALID_METRIC_IDS
  const protocols = new Map<MethodId, ProtocolSpec>()
  const normSets = new Map<string, NormativeSetSpec>()

  function list(): readonly AnalysisMethodMeta[] {
    return Array.from(protocols.values(), toMethodMeta)
  }

  function get(id: MethodId): ProtocolSpec | undefined {
    return protocols.get(id)
  }

  function getOrThrow(id: MethodId): ProtocolSpec {
    const protocol = protocols.get(id)
    if (!protocol) {
      throw new ProtocolValidationError(`Unknown cephalometric protocol "${id}"`)
    }
    return protocol
  }

  function has(id: MethodId): boolean {
    return protocols.has(id)
  }

  function register(protocol: ProtocolSpec): void {
    validateProtocol(protocol, validMetricIds)
    protocols.set(protocol.id, protocol)
  }

  function listNormSets(): readonly NormativeSetSpec[] {
    return Array.from(normSets.values())
  }

  function registerNormSet(normSet: NormativeSetSpec): void {
    validateNormSet(normSet)
    normSets.set(normSet.id, normSet)
  }

  function resolveNorm(protocolId: MethodId, item: ProtocolMetricItem, normSetId?: string): MetricNorm | null {
    if (normSetId !== undefined) {
      const normSet = normSets.get(normSetId)
      if (normSet) {
        const protocolOverrides = Object.hasOwn(normSet.overrides, protocolId)
          ? normSet.overrides[protocolId]
          : undefined
        if (protocolOverrides && Object.hasOwn(protocolOverrides, item.key)) {
          return protocolOverrides[item.key]
        }

        const globalOverrides = Object.hasOwn(normSet.overrides, "*") ? normSet.overrides["*"] : undefined
        if (globalOverrides && Object.hasOwn(globalOverrides, item.metricId)) {
          return globalOverrides[item.metricId]
        }
      }
    }

    return item.norm ?? null
  }

  for (const protocol of options.protocols ?? BUILT_IN_PROTOCOLS) {
    register(protocol)
  }

  for (const normSet of options.normSets ?? []) {
    registerNormSet(normSet)
  }

  return {
    list,
    get,
    getOrThrow,
    has,
    register,
    listNormSets,
    registerNormSet,
    resolveNorm,
  }
}

export const BUILT_IN_METHOD_IDS: readonly BuiltInMethodId[] = BUILT_IN_PROTOCOLS.map((protocol) => protocol.id)

export const BUILT_IN_METHOD_META: readonly AnalysisMethodMeta[] = BUILT_IN_PROTOCOLS.map(toMethodMeta)

export { BUILT_IN_PROTOCOLS }
