import {
  angleBetweenLines,
  distanceToLine,
  REFERENCE_FRAMES as F,
  frameDelta,
  ANATOMICAL_PLANES as P,
  projectedSpan,
} from "../geometry/planes"
import type { MeasurementExpr } from "../types/measurement"

export const DENTAL_METRICS = {
  // ── Occlusal & Dental Angles ────────────────────────────────────────────────
  "dental.op_sn": angleBetweenLines(P.OP, P.SN, { kind: "by-intersection" }),
  "dental.op_fh": angleBetweenLines(P.OP, P.FH),
  "dental.u1_l1": angleBetweenLines(P.U1_AXIS, P.L1_AXIS),
  "dental.u1_sn": angleBetweenLines(P.U1_AXIS_REV, P.NS),
  "dental.u1_na.deg": angleBetweenLines(P.AN, P.U1_AXIS),
  "dental.l1_nb.deg": angleBetweenLines(P.L1_AXIS, P.NB),
  "dental.l1_fh": angleBetweenLines(P.L1_AXIS, P.HF),
  "dental.l1_mp.deg": angleBetweenLines(P.L1_AXIS, P.MP_GO1_ME),
  "dental.l1_op": angleBetweenLines(P.OP, P.L1_AXIS),
  "dental.l1_apo.deg": angleBetweenLines(P.L1_AXIS_REV, P.POG_A),

  // ── Dental Linear Distances (mm) ────────────────────────────────────────────
  "dental.u1_na.mm": distanceToLine("U1", P.AN, true),
  "dental.l1_nb.mm": distanceToLine("L1", P.BN, true),
  "dental.u1_apo": distanceToLine("U1", P.POG_A, true),
  "dental.l1_apo.signed": distanceToLine("L1", P.POG_A, true),
  "dental.l1_apo.unsigned": distanceToLine("L1", P.A_POG, false),
  "dental.u1_a": frameDelta("A", "U1", F.FH, "x", true),
  "dental.u1_pp": distanceToLine("U1", P.PP, false),
  "dental.u6_pp": distanceToLine("U6", P.PP, false),
  "dental.l1_mp.mm": distanceToLine("L1", P.MP_GO1_ME, false),
  "dental.l6_mp": distanceToLine("L6", P.MP_GO1_ME, false),
  "dental.ptm_u6": projectedSpan("Ptm", "U6", P.FH, true),
  "dental.overjet": frameDelta("U1", "L1", F.OP, "x", false),
  "dental.overbite": frameDelta("U1", "L1", F.OP, "y", false),
} as const satisfies Readonly<Record<string, MeasurementExpr>>
