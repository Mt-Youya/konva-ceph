import {
  angleAnteriorProjection,
  angleBetweenLines,
  distancePoints,
  distanceToLine,
  REFERENCE_FRAMES as F,
  frameDelta,
  line,
  ANATOMICAL_PLANES as P,
  proj,
  pt,
  ratio,
} from "../geometry/planes"
import type { MeasurementExpr } from "../types/measurement"

export const SOFT_TISSUE_METRICS = {
  // ── Soft-Tissue Angles ──────────────────────────────────────────────────────
  "soft_tissue.z_angle": angleAnteriorProjection("LLprime", "ULprime", "Pogprime", P.HF),
  "soft_tissue.fh_n_pog_prime": angleBetweenLines(line("Nprime", "Pogprime"), P.HF),
  // Legacy Holdaway soft-tissue facial angle uses the H-line (UL' -> Pog') against Or -> Po.
  "soft_tissue.fh_n_pog_prime.holdaway": angleBetweenLines(P.H_LINE, P.HF),
  "soft_tissue.n_prime_sn_pog_prime": angleBetweenLines(line("Sn", "Nprime"), line("Sn", "Pogprime")),
  "soft_tissue.h_angle": angleBetweenLines(P.H_LINE_REV, line("Pogprime", "Nprime"), { kind: "by-intersection" }),
  "soft_tissue.g_sn_pog_prime": angleBetweenLines(line("Sn", "Pogprime"), line("G", "Sn"), {
    kind: "by-frame-x",
    frame: F.FH,
    a: pt("Sn"),
    b: pt("G"),
  }),
  // Legacy Burstone Sn-Gn'-C uses (Me' -> C) and (Pog' -> Sn) tangents.
  "soft_tissue.sn_gn_prime_c": angleBetweenLines(line("Meprime", "C"), line("Pogprime", "Sn")),
  "soft_tissue.cm_sn_ls": angleBetweenLines(line("Sn", "Cm"), line("Sn", "ULprime")),

  // ── Soft-Tissue Linear Distances (mm) ───────────────────────────────────────
  "soft_tissue.ul_ep": distanceToLine("ULprime", P.EP, true),
  "soft_tissue.ll_ep": distanceToLine("LLprime", P.EP, true),
  "soft_tissue.prn_sn": frameDelta("Prn", "Sn", F.HF, "y", false),
  "soft_tissue.ss_ls": frameDelta("Aprime", "ULprime", F.HF, "y", false),
  "soft_tissue.sn_h": distanceToLine("Sn", P.H_LINE, true),
  "soft_tissue.si_h": distanceToLine("Si", P.H_LINE, true),
  "soft_tissue.li_h": distanceToLine("Li", P.H_LINE_REV, true),
  "soft_tissue.pog_pog_prime": distancePoints("Pog", "Pogprime"),
  // Legacy Holdaway U1-Ls clinical mapping measures UL' perpendicular to Pog'-N'.
  "soft_tissue.u1_ls_holdaway": distanceToLine("ULprime", line("Pogprime", "Nprime"), false),
  "soft_tissue.g_sn_hp": distanceToLine("Sn", line(proj("G", P.HP), "G"), false),
  "soft_tissue.g_pog_prime_hp": distanceToLine("Pogprime", line(proj("G", P.HP), "G"), false),
  "soft_tissue.ls_sn_pog_prime": distanceToLine("ULprime", line("Sn", "Pogprime"), false),
  "soft_tissue.li_sn_pog_prime": distanceToLine("LLprime", line("Sn", "Pogprime"), false),
  "soft_tissue.si_li_pog_prime": distanceToLine("Si", line("LLprime", "Pogprime"), false),
  "soft_tissue.stms_stmi": distancePoints("Stms", "Stmi"),
  "soft_tissue.stms_u1": distancePoints("Stms", "U1"),
  "soft_tissue.ull": distancePoints(proj("Stms", line("Sn", "Pogprime")), "Sn"),
  "soft_tissue.n_prime_sn": frameDelta("Nprime", "Sn", F.FH, "x", true),
  "soft_tissue.n_prime_pog_prime": frameDelta("Nprime", "Pogprime", F.FH, "x", true),

  // ── Soft-Tissue Ratios (%) ──────────────────────────────────────────────────
  "soft_tissue.g_sn_sn_me_prime_ratio": ratio(
    frameDelta("G", "Sn", F.SN, "y", false),
    frameDelta("Sn", "Meprime", F.SN, "y", false),
  ),
  "soft_tissue.sn_gn_prime_c_gn_prime_ratio": ratio(distancePoints("Sn", "Gnprime"), distancePoints("C", "Gnprime")),
  "soft_tissue.sn_stms_stmi_me_prime_ratio": ratio(distancePoints("Sn", "Stms"), distancePoints("Stmi", "Meprime")),
} as const satisfies Readonly<Record<string, MeasurementExpr>>
