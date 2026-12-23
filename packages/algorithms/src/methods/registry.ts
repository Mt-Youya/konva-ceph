import { ANATOMICAL_PLANES as P } from "../constants/planes"
import type { ITableJson } from "../table-data"
import algosTableData from "../table-data"
import type { AnalysisMethodMeta, AnalysisMethodSpec, MethodId, MetricSpec } from "../types"
import { BASE_METRICS, direct } from "./base-metrics"

/**
 * Builds a method's metric map strictly scoped to its clinical table JSON,
 * layering explicit school-specific overrides over the shared BASE_METRICS.
 */
function buildMethodMetrics(
  table: readonly ITableJson[],
  overrides: Readonly<Record<string, MetricSpec>> = {},
): Readonly<Record<string, MetricSpec>> {
  const result: Record<string, MetricSpec> = {}
  for (const row of table) {
    if (Object.hasOwn(overrides, row.name)) {
      result[row.name] = overrides[row.name]
    } else if (Object.hasOwn(BASE_METRICS, row.name)) {
      result[row.name] = BASE_METRICS[row.name]
    }
  }
  return result
}

export const ANALYSIS_METHOD_REGISTRY: Readonly<Record<MethodId, AnalysisMethodSpec>> = {
  WestChina: {
    id: "WestChina",
    label: "华西分析法",
    exportLabel: "华西分析法",
    metrics: buildMethodMetrics(algosTableData.WestChina),
  },

  PerkingUniversity: {
    id: "PerkingUniversity",
    label: "北大分析法",
    exportLabel: "北大分析法",
    metrics: buildMethodMetrics(algosTableData.PerkingUniversity, {
      "FH-NPo&deg": direct("angleNormal", [...P.HF, ...P.NPog]),
      "NA-APo&deg": direct("angleSignedBySlope", [...P.AN, ...P.APo]),
      "Po-NB&mm": direct("distancePointToLineSigned", ["Pog", ...P.BN]),
      "L1-MP&deg": direct("angleNormal", [...P.L1Line, ...P.MP]),
    }),
  },

  Downs: {
    id: "Downs",
    label: "Downs分析法",
    exportLabel: "Downs分析法",
    metrics: buildMethodMetrics(algosTableData.Downs, {
      "FH-NPo&deg": direct("angleNormal", [...P.HF, ...P.NPog]),
      "NA-APo&deg": direct("angleSignedBySlope", [...P.AN, ...P.APo]),
      "L1-MP&deg": direct("angleNormal", [...P.L1Line, ...P.MP]),
      "AB-NPo&deg": direct("angleSignedBySlope", [...P.BA, ...P.PogN]),
      "OP-FH&deg": direct("angleMidpointUnsigned", [...P.OP, ...P.FH]),
      "L1-OP&deg": direct("angleMidpointUnsigned", [...P.OP, ...P.L1Line]),
    }),
  },

  McNamara: {
    id: "McNamara",
    label: "McNamara分析法",
    exportLabel: "McNamara分析法",
    metrics: buildMethodMetrics(algosTableData.McNamara, {
      "A-Np&mm": direct("distanceFrameHorizontalSigned", ["N", "A", ...P.FH]),
      "U1-A&mm": direct("distanceFrameHorizontalSigned", ["A", "U1", ...P.FH]),
      "Pog-Np&mm": direct("distanceFrameHorizontalSigned", ["N", "Pog", ...P.FH]),
      "Co-A&mm": direct("distanceEuclidean", ["Co", "A"]),
      "Co-Gn&mm": direct("distanceEuclidean", ["Co", "Gn"]),
      "ANS-Me&mm": direct("distanceEuclidean", ["ANS", "Me"]),
      "L1-APog&mm": direct("distancePointToLine", ["L1", "A", "Pog"]),
    }),
  },

  Steiner: {
    id: "Steiner",
    label: "Steiner分析法",
    exportLabel: "Steiner分析法",
    metrics: buildMethodMetrics(algosTableData.Steiner, {
      "SND&deg": direct("angleNormal", [...P.NS, ...P.ND]),
      "GoGn-SN&deg": direct("angleNormal", ["Go", "Gn", ...P.SN]),
      "SE&mm": direct("distanceFrameHorizontal", ["Pcd", "S", ...P.SN]),
      "SL&mm": direct("distanceFrameHorizontal", ["S", "Pog", ...P.SN]),
      "Po-NB&mm": direct("distancePointToLine", ["Pog", "N", "B"]),
    }),
  },

  Ricketts: {
    id: "Ricketts",
    label: "Ricketts分析法",
    exportLabel: "Ricketts分析法",
    metrics: buildMethodMetrics(algosTableData.Ricketts, {
      "FH-NPo&deg": direct("angleNormal", [...P.HF, ...P.NPog]),
      "MP-NPog&deg": direct("angleNormal", ["Me", "Go1", "Pog", "N"]),
      "A-NPog&mm": direct("distancePointToLine", ["A", "N", "Pog"]),
      "L1-APog&mm": direct("distancePointToLine", ["L1", "A", "Pog"]),
      "L1-APog&deg": direct("angleNormal", ["L1A", "L1", "Pog", "A"]),
    }),
  },

  Wylie: {
    id: "Wylie",
    label: "Wylie分析法",
    exportLabel: "Wylie分析法",
    metrics: buildMethodMetrics(algosTableData.Wylie, {
      "ANS-Me&mm": direct("distanceEuclidean", ["ANS", "Me"]),
      "Co-S&mm": direct("distanceEuclidean", ["Co", "S"]),
      "S-Ptm&mm": direct("distanceFrameHorizontal", ["S", "Ptm", ...P.FH]),
      "ANS-Ptm&mm": direct("distanceFrameHorizontal", ["ANS", "Ptm", ...P.FH]),
      "Co-Pog&mm": direct("distanceEuclidean", ["Co", "Pog"]),
      "N-Me&mm": direct("distanceEuclidean", ["N", "Me"]),
      "N-ANS/N-Me&rate": direct("rateFrameVertical", ["N", "ANS", ...P.NMe, ...P.FH], { dependsOnRuler: true }),
    }),
  },

  Holdaway: {
    id: "Holdaway",
    label: "Holdaway分析法",
    exportLabel: "Holdaway分析法",
    metrics: buildMethodMetrics(algosTableData.Holdaway, {
      "A-Npog&mm": direct("distancePointToLine", ["A", "N", "Pog"]),
      "FH-N'Pog'-Holdaway&deg": direct("angleNormal", ["ULprime", "Pogprime", ...P.HF]),
      "Prn-Sn&mm": direct("distanceFrameVertical", ["Prn", "Sn", ...P.HF]),
      "Ss-Ls&mm": direct("distanceFrameVertical", ["Aprime", "ULprime", ...P.HF]),
      "Sn-H&mm": direct("distancePointToLineSigned", ["Sn", "ULprime", "Pogprime"]),
      "U1-Ls&mm": direct("distancePointToLine", ["ULprime", "Pogprime", "Nprime"]),
      "H-N'Pm'&deg": direct("angleSignedByIntersection", ["Pogprime", "ULprime", "Pogprime", "Nprime"]),
      "Si-H&mm": direct("distancePointToLineSigned", ["Si", "ULprime", "Pogprime"]),
      "Li-H&mm": direct("distancePointToLineSigned", ["Li", "Pogprime", "ULprime"]),
      "Pm-Pm'&mm": direct("distanceEuclidean", ["Pog", "Pogprime"]),
    }),
  },

  Burstone: {
    id: "Burstone",
    label: "Burstone分析法",
    exportLabel: "Burstone分析法",
    metrics: buildMethodMetrics(algosTableData.Burstone, {
      "G-Sn-Pg'&deg": direct("angleSignedByFrameX", ["G", "Sn", "Sn", "Pogprime", ...P.FH]),
      "G-Sn&mm": direct("distanceHpVertical", ["G", "Sn", ...P.SN]),
      "G-Pg'&mm": direct("distanceHpVertical", ["G", "Pogprime", ...P.SN]),
      "Sn-Gn'-C&deg": direct("angleNormal", ["Meprime", "C", "Pogprime", "Sn"]),
      "G-Sn/Sn-Me'&rate": direct("rateFrameVertical", ["G", "Sn", "Sn", "Meprime", ...P.SN], { dependsOnRuler: true }),
      "Sn-Gn'/C-Gn'&rate": direct("rateEuclidean", ["Sn", "Gnprime", "C", "Gnprime"], { dependsOnRuler: true }),
      "Cm-Sn-Ls&deg": direct("angleNormal", ["Sn", "Cm", "Sn", "ULprime"]),
      "Ls-SnPg'&mm": direct("distancePointToLine", ["ULprime", "Sn", "Pogprime"]),
      "Li-SnPg'&mm": direct("distancePointToLine", ["LLprime", "Sn", "Pogprime"]),
      "Si-LiPg'&mm": direct("distancePointToLine", ["Si", "LLprime", "Pogprime"]),
      "Sn-Stms/Stmi-Me'&rate": direct("rateEuclidean", ["Sn", "Stms", "Stmi", "Meprime"], { dependsOnRuler: true }),
      "Stms-Stmi&mm": direct("distanceEuclidean", ["Stms", "Stmi"]),
      "Stms-U1&mm": direct("distanceEuclidean", ["Stms", "U1"]),
    }),
  },

  Jarabak: {
    id: "Jarabak",
    label: "Jarabak分析法",
    exportLabel: "Jarabak分析法",
    metrics: buildMethodMetrics(algosTableData.Jarabak, {
      "N-S-Ar&deg": direct("angleNormal", ["S", "N", "S", "Ar"]),
      "S-Ar-Go'&deg": direct("angleNormal", ["Ar", "S", "Ar", "Go2"]),
      "Ar-Go'-Me&deg": direct("angleNormal", ["Go2", "Ar", ...P.MP]),
      "Ar-Go'-N&deg": direct("angleNormal", ["Go2", "Ar", "Go", "N"]),
      "N-Go'-Me&deg": direct("angleNormal", ["Go", "N", ...P.MP]),
      "S-Ar-Go&deg": direct("angleRingSummation", ["N", "S", "Ar", "Go2", "Go1", "Me"]),
      "Ar-S&mm": direct("distanceEuclidean", ["Ar", "S"]),
      "Ar-Go'&mm": direct("distanceEuclidean", ["Ar", "Go2"]),
      "Go'-Me&mm": direct("distanceEuclidean", [...P.MP]),
      "N-Me&mm": direct("distanceEuclidean", ["N", "Me"]),
      "S-Go'&mm": direct("distanceEuclidean", ["S", "Go"]),
      "S-Ar/Ar-Go'&rate": direct("rateEuclidean", ["S", "Ar", "Ar", "Go2"], { dependsOnRuler: true }),
      "S-N/Go'-Me&rate": direct("rateEuclidean", ["S", "N", ...P.MP], { dependsOnRuler: true }),
      "S-Go'/N-Me&rate": direct("rateEuclidean", ["S", "Go", "N", "Me"], { dependsOnRuler: true }),
    }),
  },

  Tweed: {
    id: "Tweed",
    label: "Tweed分析法",
    exportLabel: "Tweed分析法",
    metrics: buildMethodMetrics(algosTableData.Tweed, {
      "FMA&deg": direct("angleNormal", [...P.MP, ...P.FH]),
      "AFH&mm": direct("distancePointToLine", ["Me", ...P.PP]),
      "PFH&mm": direct("distancePfh", ["Ar", "Go2", ...P.MP]),
      "PFH/AFH&rate": direct("ratePfhAfh", ["Me", ...P.PP, "Ar", "Go2", ...P.MP]),
      "OP-FH&deg": direct("angleMidpointUnsigned", [...P.OP, ...P.FH]),
      "L1-MP&deg": direct("angleNormal", [...P.L1Line, ...P.MP]),
      "Wits&mm": direct("distanceWits", ["A", "B", ...P.OP]),
    }),
  },

  SH9Hospital: {
    id: "SH9Hospital",
    label: "九院分析法",
    exportLabel: "上海九院分析法",
    metrics: buildMethodMetrics(algosTableData.SH9Hospital, {
      "FH-NA&deg": direct("angleNormal", ["N", "A", ...P.HF]),
      "Co-Go&mm": direct("distanceEuclidean", ["Co", "Go"]),
      "S-Co&mm": direct("distanceFrameHorizontal", ["S", "Co", ...P.FH]),
      "Ar-Go-Me&deg": direct("angleNormal", ["Go", "Ar", "Go", "Me"]),
      "S-N&mm": direct("distanceEuclidean", ["S", "N"]),
      "SN/GoMe&rate": direct("rateEuclidean", ["S", "N", "Go", "Me"], { dependsOnRuler: true }),
      "S-Go/N-Me&rate": direct("rateEuclidean", ["S", "Go", "N", "Me"], { dependsOnRuler: true }),
      "ANS-Me/N-Me&rate": direct("rateFrameVertical", ["ANS", "Me", ...P.NMe, ...P.FH], { dependsOnRuler: true }),
      "Overjet&mm": direct("distanceOverjet", [...P.OP]),
      "Overbite&mm": direct("distanceOverbite", [...P.OP]),
      "ULL&mm": direct("distanceUpperLipLength", ["Stms", "Sn", "Pogprime"]),
      "N'-Sn&mm": direct("distanceFrameHorizontalSigned", ["Nprime", "Sn", ...P.FH]),
      "N'-Pog'&mm": direct("distanceFrameHorizontalSigned", ["Nprime", "Pogprime", ...P.FH]),
      "FH-NPo&deg": direct("angleNormal", [...P.HF, "N", "Pog"]),
      "NA-APo&deg": direct("angleNormal", ["A", "N", "Pog", "A"]),
      "FH-MP&deg": direct("angleNormal", [...P.FH, "Go", "Me"]),
      "Po-NB&mm": direct("distancePointToLine", ["Pog", "N", "B"]),
      "Wits&mm": direct("distanceWits", ["A", "B", ...P.OP]),
      "L1-MP&deg": direct("angleNormal", [...P.L1Line, ...P.MP]),
      "OP-FH&deg": direct("angleMidpointUnsigned", [...P.OP, ...P.FH]),
      "Go-Pog&mm": direct("distanceProjectedSpan", ["Go", "Pog", ...P.MP]),
      "G-Sn-Pg'&deg": direct("angleSignedByFrameX", ["G", "Sn", "Sn", "Pogprime", ...P.FH]),
      "G-Sn&mm": direct("distanceHpVertical", ["G", "Sn", ...P.SN]),
      "G-Pg'&mm": direct("distanceHpVertical", ["G", "Pogprime", ...P.SN]),
    }),
  },

  DoctorLee: {
    id: "DoctorLee",
    label: "李博分析法",
    exportLabel: "李博分析法",
    metrics: buildMethodMetrics(algosTableData.DoctorLee, {
      "N-FH&mm": direct("distancePointToLine", ["N", ...P.FH]),
      "ANS-FH&mm": direct("distancePointToLine", ["ANS", ...P.FH]),
      "A-FH&mm": direct("distancePointToLine", ["A", ...P.FH]),
      "B-N&mm": direct("distanceFrameVertical", ["N", "B", ...P.FH]),
      "SN-FH&deg": direct("angleSignedByIntersection", [...P.SN, ...P.FH]),
      "A-N&mm": direct("distanceFrameVertical", ["N", "A", ...P.FH]),
      "B-FH&mm": direct("distancePointToLine", ["B", ...P.FH]),
      "Me-FH&mm": direct("distancePointToLine", ["Me", ...P.FH]),
    }),
  },
}

/**
 * Ordered list of all 13 clinical cephalometric analysis methods.
 * Single source of truth for UI dropdowns and CSV/ZIP exports.
 */
export const ANALYSIS_METHODS: readonly AnalysisMethodMeta[] = Object.values(ANALYSIS_METHOD_REGISTRY).map(
  ({ id, label, exportLabel }) => ({ id, label, exportLabel }),
)

export const ANALYSIS_METHOD_IDS: readonly MethodId[] = ANALYSIS_METHODS.map((m) => m.id)
