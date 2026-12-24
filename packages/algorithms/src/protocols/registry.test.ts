import { describe, expect, it } from "vitest"

import { CANONICAL_METRIC_IDS, CANONICAL_METRICS } from "../catalog"
import type { MetricNorm, NormativeSetSpec, ProtocolSpec } from "../types/protocol"
import { BUILT_IN_PROTOCOLS } from "./built-in"
import {
  BUILT_IN_METHOD_IDS,
  BUILT_IN_METHOD_META,
  createProtocolRegistry,
  ProtocolValidationError,
  validateProtocol,
} from "./registry"

const CANONICAL_METRIC_ID_SET: ReadonlySet<string> = new Set(Object.keys(CANONICAL_METRICS))

describe("built-in clinical protocols", () => {
  it("exports all 13 built-in protocols in exact canonical display order", () => {
    expect(BUILT_IN_PROTOCOLS).toHaveLength(13)
    expect(BUILT_IN_METHOD_IDS).toEqual([
      "WestChina",
      "PerkingUniversity",
      "Downs",
      "McNamara",
      "Steiner",
      "Ricketts",
      "Wylie",
      "Holdaway",
      "Burstone",
      "Jarabak",
      "Tweed",
      "SH9Hospital",
      "DoctorLee",
    ])
    expect(BUILT_IN_METHOD_META.map((meta) => meta.id)).toEqual(BUILT_IN_METHOD_IDS)
    expect(BUILT_IN_METHOD_META.find((meta) => meta.id === "SH9Hospital")).toEqual({
      id: "SH9Hospital",
      label: "九院分析法",
      exportLabel: "上海九院分析法",
    })
  })

  it("validates all 13 built-in protocols against CANONICAL_METRICS", () => {
    for (const protocol of BUILT_IN_PROTOCOLS) {
      expect(() => validateProtocol(protocol, CANONICAL_METRIC_ID_SET)).not.toThrow()
    }
  })

  it("references every single one of the 125 canonical metrics across built-in protocols", () => {
    expect(CANONICAL_METRIC_IDS).toHaveLength(125)

    const referencedIds = new Set<string>()
    for (const protocol of BUILT_IN_PROTOCOLS) {
      for (const item of protocol.items) {
        referencedIds.add(item.metricId)
      }
    }

    const unreferenced = CANONICAL_METRIC_IDS.filter((id) => !referencedIds.has(id))
    expect(unreferenced).toEqual([])
    expect(referencedIds.size).toBe(125)
  })

  it("has zero duplicate item keys in any protocol and fixes DoctorLee row 2 key", () => {
    for (const protocol of BUILT_IN_PROTOCOLS) {
      const keys = protocol.items.map((item) => item.key)
      expect(new Set(keys).size).toBe(keys.length)
    }

    const registry = createProtocolRegistry()
    const doctorLee = registry.getOrThrow("DoctorLee")
    expect(doctorLee.items).toHaveLength(8)
    expect(doctorLee.items[0]).toMatchObject({
      key: "N-FH&mm",
      metricId: "skeletal.n_fh",
      label: "N-FH(mm)",
      category: "skeletal",
    })
    expect(doctorLee.items[1]).toMatchObject({
      key: "ANS-FH&mm",
      metricId: "skeletal.ans_fh",
      label: "ANS-FH(mm)",
      category: "skeletal",
    })
    for (const item of doctorLee.items) {
      expect(item.norm).toBeUndefined()
    }
  })

  it("has zero leading or trailing whitespace in any tip string across all 13 protocols", () => {
    for (const protocol of BUILT_IN_PROTOCOLS) {
      for (const item of protocol.items) {
        if (!item.norm) continue
        expect(item.norm.tips.down).toBe(item.norm.tips.down.trim())
        expect(item.norm.tips.normal).toBe(item.norm.tips.normal.trim())
        expect(item.norm.tips.up).toBe(item.norm.tips.up.trim())
      }
    }
  })

  it("assigns category matching every item's canonical metric prefix", () => {
    for (const protocol of BUILT_IN_PROTOCOLS) {
      for (const item of protocol.items) {
        const expected = item.metricId.startsWith("skeletal.")
          ? "skeletal"
          : item.metricId.startsWith("dental.")
            ? "dental"
            : "soft-tissue"
        expect(item.category).toBe(expected)
      }
    }
  })

  it("applies documented SH9Hospital tip fixes and ALFH/PLFH explicit mapping", () => {
    const registry = createProtocolRegistry()
    const sh9 = registry.getOrThrow("SH9Hospital")
    expect(sh9.items).toHaveLength(41)

    const fhNa = sh9.items.find((item) => item.key === "FH-NA&deg")
    expect(fhNa?.norm?.tips.normal).toBe("上颌骨相对前颅底平面的位置正常")

    const u1L1 = sh9.items.find((item) => item.key === "U1-L1&deg")
    expect(u1L1?.norm?.tips).toEqual({
      down: "上下中切牙的相对突度大",
      normal: "上下中切牙的相对突度正常",
      up: "上下中切牙的相对突度小",
    })

    const alfhPlfh = sh9.items.find((item) => item.key === "ALFH/PLFH&rate")
    expect(alfhPlfh?.metricId).toBe("skeletal.alfh_plfh_ratio")

    expect(sh9.items.find((item) => item.key === "Go-Pog&mm")).toBeUndefined()
  })
})

describe("validateProtocol", () => {
  const validNorm: MetricNorm = {
    mean: 82,
    sd: 3,
    tips: { down: "low", normal: "ok", up: "high" },
  }

  function createValidProtocol(overrides: Partial<ProtocolSpec> = {}): ProtocolSpec {
    return {
      id: "CustomHospital",
      label: "自定义分析法",
      exportLabel: "自定义分析法",
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: validNorm,
        },
      ],
      ...overrides,
    }
  }

  it("rejects empty id, label, exportLabel, or item key", () => {
    expect(() => validateProtocol(createValidProtocol({ id: "   " }), CANONICAL_METRIC_ID_SET)).toThrow(
      ProtocolValidationError,
    )
    expect(() => validateProtocol(createValidProtocol({ label: "" }), CANONICAL_METRIC_ID_SET)).toThrow(
      ProtocolValidationError,
    )
    expect(() => validateProtocol(createValidProtocol({ exportLabel: " " }), CANONICAL_METRIC_ID_SET)).toThrow(
      ProtocolValidationError,
    )
    expect(() =>
      validateProtocol(
        createValidProtocol({
          items: [{ key: "", metricId: "skeletal.sna", label: "SNA", category: "skeletal" }],
        }),
        CANONICAL_METRIC_ID_SET,
      ),
    ).toThrow(ProtocolValidationError)
  })

  it("rejects duplicate item keys within a protocol", () => {
    const duplicateKeyProtocol = createValidProtocol({
      items: [
        { key: "N-FH&mm", metricId: "skeletal.n_fh", label: "N-FH(mm)", category: "skeletal" },
        { key: "N-FH&mm", metricId: "skeletal.ans_fh", label: "ANS-FH(mm)", category: "skeletal" },
      ],
    })
    expect(() => validateProtocol(duplicateKeyProtocol, CANONICAL_METRIC_ID_SET)).toThrow(ProtocolValidationError)
    expect(() => validateProtocol(duplicateKeyProtocol, CANONICAL_METRIC_ID_SET)).toThrow(/duplicate metric key/i)
  })

  it("rejects unknown canonical metricId", () => {
    const unknownMetricProtocol = createValidProtocol({
      items: [{ key: "FOO&deg", metricId: "skeletal.does_not_exist", label: "FOO", category: "skeletal" }],
    })
    expect(() => validateProtocol(unknownMetricProtocol, CANONICAL_METRIC_ID_SET)).toThrow(ProtocolValidationError)
    expect(() => validateProtocol(unknownMetricProtocol, CANONICAL_METRIC_ID_SET)).toThrow(/unknown canonical metric/i)
  })

  it("rejects negative sd and non-finite mean or sd", () => {
    const negativeSd = createValidProtocol({
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: { ...validNorm, sd: -0.5 },
        },
      ],
    })
    expect(() => validateProtocol(negativeSd, CANONICAL_METRIC_ID_SET)).toThrow(ProtocolValidationError)

    const nanMean = createValidProtocol({
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: { ...validNorm, mean: Number.NaN },
        },
      ],
    })
    expect(() => validateProtocol(nanMean, CANONICAL_METRIC_ID_SET)).toThrow(ProtocolValidationError)

    const infSd = createValidProtocol({
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: { ...validNorm, sd: Number.POSITIVE_INFINITY },
        },
      ],
    })
    expect(() => validateProtocol(infSd, CANONICAL_METRIC_ID_SET)).toThrow(ProtocolValidationError)

    const zeroSd = createValidProtocol({
      items: [
        {
          key: "AFH&mm",
          metricId: "skeletal.tweed_afh",
          label: "AFH",
          category: "skeletal",
          norm: { ...validNorm, sd: 0 },
        },
      ],
    })
    expect(() => validateProtocol(zeroSd, CANONICAL_METRIC_ID_SET)).not.toThrow()
  })
})

describe("createProtocolRegistry", () => {
  it("supports custom hospital protocol registration and lookup", () => {
    const registry = createProtocolRegistry()
    expect(registry.list()).toHaveLength(13)
    expect(registry.has("WestChina")).toBe(true)
    expect(registry.has("HospitalA")).toBe(false)
    expect(registry.get("HospitalA")).toBeUndefined()
    expect(() => registry.getOrThrow("HospitalA")).toThrow(ProtocolValidationError)

    const customProtocol: ProtocolSpec = {
      id: "HospitalA",
      label: "协和自定义分析法",
      exportLabel: "协和医院分析法",
      description: "Custom clinical protocol",
      items: [
        {
          key: "SNA&deg",
          metricId: "skeletal.sna",
          label: "SNA",
          category: "skeletal",
          norm: { mean: 82.5, sd: 3.5, tips: { down: "后缩", normal: "正常", up: "前突" } },
        },
        {
          key: "SNB&deg",
          metricId: "skeletal.snb",
          label: "SNB",
          category: "skeletal",
          norm: { mean: 80.2, sd: 3.2, tips: { down: "后缩", normal: "正常", up: "前突" } },
        },
      ],
    }

    registry.register(customProtocol)
    expect(registry.has("HospitalA")).toBe(true)
    expect(registry.getOrThrow("HospitalA")).toEqual(customProtocol)
    expect(registry.list()).toHaveLength(14)
    expect(registry.list().at(-1)).toEqual({
      id: "HospitalA",
      label: "协和自定义分析法",
      exportLabel: "协和医院分析法",
      description: "Custom clinical protocol",
    })

    expect(() =>
      registry.register({
        ...customProtocol,
        id: "BrokenHospital",
        items: [{ key: "BAD&deg", metricId: "skeletal.unknown", label: "BAD", category: "skeletal" }],
      }),
    ).toThrow(ProtocolValidationError)
    expect(registry.has("BrokenHospital")).toBe(false)
  })

  it("resolves NormativeSetSpec overrides by [protocolId][key], then ['*'][metricId], then item.norm, then null", () => {
    const protocolKeyOverride: MetricNorm = {
      mean: 81.2,
      sd: 3.1,
      tips: { down: "儿童上颌后缩", normal: "儿童上颌正常", up: "儿童上颌前突" },
    }
    const wildcardMetricOverride: MetricNorm = {
      mean: 82.0,
      sd: 3.4,
      tips: { down: "通用儿童后缩", normal: "通用儿童正常", up: "通用儿童前突" },
    }
    const snbWildcardOverride: MetricNorm = {
      mean: 78.5,
      sd: 3.0,
      tips: { down: "儿童下颌后缩", normal: "儿童下颌正常", up: "儿童下颌前突" },
    }

    const pediatricNormSet: NormativeSetSpec = {
      id: "cn-pediatric-mixed",
      label: "中国替牙期儿童标准",
      population: "Chinese Mixed Dentition (7-11y)",
      overrides: {
        WestChina: {
          "SNA&deg": protocolKeyOverride,
        },
        "*": {
          "skeletal.sna": wildcardMetricOverride,
          "skeletal.snb": snbWildcardOverride,
        },
      },
    }

    const registry = createProtocolRegistry()
    expect(registry.listNormSets()).toEqual([])

    registry.registerNormSet(pediatricNormSet)
    expect(registry.listNormSets()).toEqual([pediatricNormSet])

    const westChina = registry.getOrThrow("WestChina")
    const steiner = registry.getOrThrow("Steiner")
    const doctorLee = registry.getOrThrow("DoctorLee")

    const westChinaSna = westChina.items[0]
    const westChinaSnb = westChina.items[1]
    const westChinaAnb = westChina.items[2]
    const steinerSna = steiner.items[0]
    const doctorLeeNFh = doctorLee.items[0]

    // [protocolId][item.key] takes precedence over ["*"][item.metricId]
    expect(registry.resolveNorm("WestChina", westChinaSna, "cn-pediatric-mixed")).toEqual(protocolKeyOverride)

    // ["*"][item.metricId] applies when no protocol-specific key override exists
    expect(registry.resolveNorm("WestChina", westChinaSnb, "cn-pediatric-mixed")).toEqual(snbWildcardOverride)
    expect(registry.resolveNorm("Steiner", steinerSna, "cn-pediatric-mixed")).toEqual(wildcardMetricOverride)

    // Falls back to item.norm when neither override matches
    expect(registry.resolveNorm("WestChina", westChinaAnb, "cn-pediatric-mixed")).toEqual(westChinaAnb.norm)

    // Falls back to item.norm when normSetId is omitted or unknown
    expect(registry.resolveNorm("WestChina", westChinaSna)).toEqual(westChinaSna.norm)
    expect(registry.resolveNorm("WestChina", westChinaSna, "non-existent-set")).toEqual(westChinaSna.norm)

    // Returns null when protocol item omits norm and no override applies
    expect(registry.resolveNorm("DoctorLee", doctorLeeNFh)).toBeNull()
    expect(registry.resolveNorm("DoctorLee", doctorLeeNFh, "cn-pediatric-mixed")).toBeNull()
  })
})
