import type { LandmarkId } from "../landmarks/catalog"
import type {
  AngleAnteriorProjectionExpr,
  AngleBetweenLinesExpr,
  AngleSignRule,
  DerivedExpr,
  DistanceFrameDeltaExpr,
  DistancePointsExpr,
  DistancePointToLineExpr,
  DistanceProjectedSpanExpr,
  FrameExpr,
  LineExpr,
  MetricUnit,
  PointExpr,
  RatioExpr,
  RatioOperand,
  UnimplementedExpr,
} from "../types"

// ── Geometric AST constructors ────────────────────────────────────────────────

export function pt(id: LandmarkId): PointExpr {
  return { kind: "landmark", id }
}

export function mid(a: PointExpr | LandmarkId, b: PointExpr | LandmarkId): PointExpr {
  return {
    kind: "midpoint",
    a: typeof a === "string" ? pt(a) : a,
    b: typeof b === "string" ? pt(b) : b,
  }
}

export function intersect(lineA: LineExpr, lineB: LineExpr): PointExpr {
  return { kind: "intersection", lineA, lineB }
}

export function proj(point: PointExpr | LandmarkId, onto: LineExpr): PointExpr {
  return {
    kind: "projection",
    point: typeof point === "string" ? pt(point) : point,
    onto,
  }
}

export function rot(point: PointExpr | LandmarkId, pivot: PointExpr | LandmarkId, deg: number): PointExpr {
  return {
    kind: "rotated",
    point: typeof point === "string" ? pt(point) : point,
    pivot: typeof pivot === "string" ? pt(pivot) : pivot,
    deg,
  }
}

export function line(from: PointExpr | LandmarkId, to: PointExpr | LandmarkId): LineExpr {
  return {
    kind: "line",
    from: typeof from === "string" ? pt(from) : from,
    to: typeof to === "string" ? pt(to) : to,
  }
}

export function frame(xAxis: LineExpr): FrameExpr {
  return { kind: "frame", xAxis }
}

// ── Standard Anatomical Planes & Reference Frames ─────────────────────────────

/**
 * First-class orthodontic anatomical planes and constructed reference lines.
 * Explicit variants (e.g. MP_GO1_ME vs MP_GO_ME vs MP_GO_GN) eliminate silent cross-school ambiguity.
 */
export const ANATOMICAL_PLANES = {
  /** Frankfort Horizontal Plane (Po -> Or) */
  FH: line("Po", "Or"),
  /** Reversed Frankfort Horizontal Plane (Or -> Po) */
  HF: line("Or", "Po"),
  /** Anterior Cranial Base Plane (S -> N) */
  SN: line("S", "N"),
  /** Reversed Anterior Cranial Base Plane (N -> S) */
  NS: line("N", "S"),
  /** Bisected Occlusal Plane: mid(U6, L6) -> mid(U1, L1) */
  OP: line(mid("U6", "L6"), mid("U1", "L1")),
  /** Palatal Plane (PNS -> ANS) */
  PP: line("PNS", "ANS"),
  /** Tangent Mandibular Plane (Go1 -> Me), used by WestChina / PerkingUniversity / Downs / Ricketts / Tweed */
  MP_GO1_ME: line("Go1", "Me"),
  /** Reversed Tangent Mandibular Plane (Me -> Go1) */
  MP_ME_GO1: line("Me", "Go1"),
  /** Gonion-Menton Mandibular Plane (Go -> Me), used by SH9Hospital */
  MP_GO_ME: line("Go", "Me"),
  /** Gonion-Gnathion Mandibular Plane (Go -> Gn), used by Steiner */
  MP_GO_GN: line("Go", "Gn"),
  /** Posterior Ramus Tangent Line (Ar -> Go2) */
  RAMUS_AR_GO2: line("Ar", "Go2"),
  /** Reversed Posterior Ramus Tangent Line (Go2 -> Ar) */
  RAMUS_GO2_AR: line("Go2", "Ar"),
  /** Upper Central Incisor Long Axis (U1 -> U1A) */
  U1_AXIS: line("U1", "U1A"),
  /** Reversed Upper Central Incisor Long Axis (U1A -> U1) */
  U1_AXIS_REV: line("U1A", "U1"),
  /** Lower Central Incisor Long Axis (L1 -> L1A) */
  L1_AXIS: line("L1", "L1A"),
  /** Reversed Lower Central Incisor Long Axis (L1A -> L1) */
  L1_AXIS_REV: line("L1A", "L1"),
  /** Nasion-A Plane (N -> A) */
  NA: line("N", "A"),
  /** Reversed Nasion-A Plane (A -> N) */
  AN: line("A", "N"),
  /** Nasion-B Plane (N -> B) */
  NB: line("N", "B"),
  /** Reversed Nasion-B Plane (B -> N) */
  BN: line("B", "N"),
  /** Nasion-D Plane (N -> D) */
  ND: line("N", "D"),
  /** B-A Line (B -> A) */
  BA: line("B", "A"),
  /** Facial Plane (N -> Pog) */
  N_POG: line("N", "Pog"),
  /** Reversed Facial Plane (Pog -> N) */
  POG_N: line("Pog", "N"),
  /** A-Pog Plane (Pog -> A) */
  POG_A: line("Pog", "A"),
  /** Reversed A-Pog Plane (A -> Pog) */
  A_POG: line("A", "Pog"),
  /** Ricketts Esthetic Plane (Pog' -> Prn) */
  EP: line("Pogprime", "Prn"),
  /** Holdaway H-Line (UL' -> Pog') */
  H_LINE: line("ULprime", "Pogprime"),
  /** Reversed Holdaway H-Line (Pog' -> UL') */
  H_LINE_REV: line("Pogprime", "ULprime"),
  /** Burstone Horizontal Plane: SN rotated +7° around N */
  HP: line(rot("S", "N", 7), "N"),
} as const

export const REFERENCE_FRAMES = {
  FH: frame(ANATOMICAL_PLANES.FH),
  HF: frame(ANATOMICAL_PLANES.HF),
  SN: frame(ANATOMICAL_PLANES.SN),
  OP: frame(ANATOMICAL_PLANES.OP),
} as const

/** Constructed Gonion intersection of posterior ramus tangent (Ar-Go2) and mandibular plane (Go1-Me). */
export const CONSTRUCTED_GO = intersect(ANATOMICAL_PLANES.RAMUS_AR_GO2, ANATOMICAL_PLANES.MP_GO1_ME)

// ── Typed Measurement Expression Constructors ─────────────────────────────────

export function angleBetweenLines(
  lineA: LineExpr,
  lineB: LineExpr,
  signRule: AngleSignRule = { kind: "unsigned" },
): AngleBetweenLinesExpr {
  return { kind: "angle-between-lines", unit: "deg", lineA, lineB, signRule }
}

export function angleAnteriorProjection(
  candidateA: PointExpr | LandmarkId,
  candidateB: PointExpr | LandmarkId,
  vertex: PointExpr | LandmarkId,
  refLine: LineExpr,
): AngleAnteriorProjectionExpr {
  return {
    kind: "angle-anterior-projection",
    unit: "deg",
    candidateA: typeof candidateA === "string" ? pt(candidateA) : candidateA,
    candidateB: typeof candidateB === "string" ? pt(candidateB) : candidateB,
    vertex: typeof vertex === "string" ? pt(vertex) : vertex,
    refLine,
  }
}

export function distancePoints(a: PointExpr | LandmarkId, b: PointExpr | LandmarkId): DistancePointsExpr {
  return {
    kind: "distance-points",
    unit: "mm",
    a: typeof a === "string" ? pt(a) : a,
    b: typeof b === "string" ? pt(b) : b,
  }
}

export function distanceToLine(
  point: PointExpr | LandmarkId,
  targetLine: LineExpr,
  signed = false,
): DistancePointToLineExpr {
  return {
    kind: "distance-point-to-line",
    unit: "mm",
    point: typeof point === "string" ? pt(point) : point,
    line: targetLine,
    signed,
  }
}

export function projectedSpan(
  a: PointExpr | LandmarkId,
  b: PointExpr | LandmarkId,
  onto: LineExpr,
  signed = false,
): DistanceProjectedSpanExpr {
  return {
    kind: "distance-projected-span",
    unit: "mm",
    a: typeof a === "string" ? pt(a) : a,
    b: typeof b === "string" ? pt(b) : b,
    onto,
    signed,
  }
}

export function frameDelta(
  a: PointExpr | LandmarkId,
  b: PointExpr | LandmarkId,
  targetFrame: FrameExpr,
  axis: "x" | "y",
  signed = false,
): DistanceFrameDeltaExpr {
  return {
    kind: "distance-frame-delta",
    unit: "mm",
    a: typeof a === "string" ? pt(a) : a,
    b: typeof b === "string" ? pt(b) : b,
    frame: targetFrame,
    axis,
    signed,
  }
}

export function metricRef(metricId: string): { readonly kind: "metric-ref"; readonly metricId: string } {
  return { kind: "metric-ref", metricId }
}

export function ratio(numerator: RatioOperand, denominator: RatioOperand): RatioExpr {
  return { kind: "ratio", unit: "rate", numerator, denominator }
}

export function derived(
  unit: MetricUnit,
  dependencies: readonly string[],
  compute: (values: Readonly<Record<string, number>>) => number,
  options?: { readonly roundInputs?: number },
): DerivedExpr {
  return options?.roundInputs !== undefined
    ? { kind: "derived", unit, dependencies, roundInputs: options.roundInputs, compute }
    : { kind: "derived", unit, dependencies, compute }
}

export function unimplemented(unit: MetricUnit, reason: string): UnimplementedExpr {
  return { kind: "unimplemented", unit, reason }
}
