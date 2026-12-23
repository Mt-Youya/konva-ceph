import { roundTo } from "@ceph/canvas-kit"

import { ANATOMICAL_PLANES as P } from "../constants/planes"
import type { DerivedMetricSpec, DirectMetricSpec, FormulaId, MetricSpec } from "../types"

export function direct(
  formula: FormulaId,
  landmarks: readonly string[],
  options?: { dependsOnRuler?: boolean },
): DirectMetricSpec {
  return options?.dependsOnRuler
    ? { kind: "direct", formula, landmarks, dependsOnRuler: true }
    : { kind: "direct", formula, landmarks }
}

/**
 * Standard orthodontic derived metric: ANB = SNA - SNB.
 * Computed from already-rounded SNA and SNB so displayed values are always algebraically consistent.
 */
export const ANB_DERIVED_METRIC: DerivedMetricSpec = {
  kind: "derived",
  dependencies: ["SNA&deg", "SNB&deg"],
  compute(values) {
    const sna = values["SNA&deg"]
    const snb = values["SNB&deg"]
    if (typeof sna !== "number" || typeof snb !== "number") return "-"
    return roundTo(sna - snb, 2)
  },
}

/**
 * Shared baseline cephalometric metric definitions (WestChina / common standard).
 * Individual clinical schools pick only metrics declared in their table-data JSON
 * and explicitly override school-specific landmarks or formulas.
 */
export const BASE_METRICS: Readonly<Record<string, MetricSpec>> = {
  // Angles
  "SNA&deg": direct("angleNormal", [...P.NS, ...P.NA]),
  "SNB&deg": direct("angleNormal", [...P.NS, ...P.NB]),
  "ANB&deg": ANB_DERIVED_METRIC,
  "PP-FH&deg": direct("angleSignedByIntersection", [...P.PP, ...P.FH]),
  "PP-GoGn&deg": direct("angleSignedByIntersection", ["Go", "Gn", ...P.PP]),
  "OP-SN&deg": direct("angleMidpointSigned", [...P.OP, ...P.SN]),
  "MP-SN&deg": direct("angleNormal", [...P.SN, ...P.MP]),
  "FH-MP&deg": direct("angleNormal", [...P.FH, ...P.MP]),
  "SGn-FH&deg": direct("angleNormal", ["S", "Gn", ...P.FH]),
  "NBa-PtGn&deg": direct("angleNormal", ["N", "Ba", "Pt", "Gn"]),
  "U1-L1&deg": direct("angleNormal", [...P.U1Line, ...P.L1Line]),
  "U1-SN&deg": direct("angleNormal", ["U1A", "U1", ...P.NS]),
  "U1-NA&deg": direct("angleNormal", [...P.AN, ...P.U1Line]),
  "L1-NB&deg": direct("angleNormal", [...P.L1Line, ...P.NB]),
  "L1-FH&deg": direct("angleNormal", [...P.L1Line, ...P.HF]),
  "Z-Angle&deg": direct("angleRightmostProjection", ["LLprime", "Pogprime", "ULprime", ...P.HF]),
  "FH-N'Pog'&deg": direct("angleNormal", ["Nprime", "Pogprime", ...P.HF]),
  "N'-Sn-Pog'&deg": direct("angleNormal", ["Sn", "Nprime", "Sn", "Pogprime"]),

  // Linear distances (mm)
  "Ptm-A&mm": direct("distanceProjectedSpan", ["Ptm", "A", ...P.FH]),
  "Go-Pog&mm": direct("distanceProjectedSpan", ["Go", "Pog", ...P.MP]),
  "Go-Co&mm": direct("distanceProjectedSpan", ["Go", "Co", ...P.ArGo2]),
  "N-ANS&mm": direct("distanceFrameVertical", ["N", "ANS", ...P.FH]),
  "S-Go&mm": direct("distanceFrameVertical", ["S", "Go", ...P.FH]),
  "U1-NA&mm": direct("distancePointToLineSigned", ["U1", ...P.AN]),
  "L1-NB&mm": direct("distancePointToLineSigned", ["L1", ...P.BN]),
  "U1-Apo&mm": direct("distancePointToLineSigned", ["U1", ...P.APo]),
  "L1-Apo&mm": direct("distancePointToLineSigned", ["L1", ...P.APo]),
  "U6-PP&mm": direct("distancePointToLine", ["U6", ...P.PP]),
  "L1-MP&mm": direct("distancePointToLine", ["L1", ...P.MP]),
  "U1-PP&mm": direct("distancePointToLine", ["U1", ...P.PP]),
  "L6-MP&mm": direct("distancePointToLine", ["L6", ...P.MP]),
  "U6-MP&mm": direct("distancePointToLine", ["U6", ...P.MP]),
  "Ptm-U6&mm": direct("distanceProjectedSpanSigned", ["Ptm", "U6", ...P.FH]),
  "UL-EP&mm": direct("distancePointToLineSigned", ["ULprime", ...P.EP]),
  "LL-EP&mm": direct("distancePointToLineSigned", ["LLprime", ...P.EP]),

  // Ratios (%)
  "S-Go/N-Me&rate": direct("rateFrameVertical", ["S", "Go", ...P.NMe, ...P.FH]),
  "ANS-Me/N-Me&rate": direct("rateFrameVertical", ["ANS", "Me", ...P.NMe, ...P.FH]),
}
