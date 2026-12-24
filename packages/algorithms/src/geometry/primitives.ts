import {
  createFrameRotator,
  distanceBetweenPoints,
  distancePointToLine,
  EPSILON,
  lineIntersection,
  lineSlope,
  midpoint,
  pointPositionOnSegment,
  pointSideOfVector,
  projectPointOntoLine,
  rotatePointAroundDeg,
  roundTo,
  signedAngleSign,
  vectorAngleDeg,
} from "@ceph/canvas-kit"

import { isLandmarkId } from "../landmarks/catalog"
import type { LandmarkId } from "../landmarks/catalog"
import type {
  AngleAnteriorProjectionExpr,
  AngleBetweenLinesExpr,
  CephOrientation,
  DegenerateReason,
  DerivedExpr,
  EvaluatedMetric,
  LandmarkCoordinateMap,
  LandmarkPoint,
  LengthMeasurementExpr,
  LineExpr,
  MeasurementExpr,
  MetricOutcome,
  MetricOverlay,
  MetricUnit,
  OverlayPoint,
  OverlaySegment,
  Point2D,
  PointExpr,
  RatioExpr,
  RatioOperand,
  ResolvedCalibration,
} from "../types"

export interface EvalContext {
  readonly metricId: string
  readonly coordinates: LandmarkCoordinateMap
  readonly orientation: CephOrientation
  readonly calibration: ResolvedCalibration
  readonly includeOverlays: boolean
  readonly resolvedMetrics: Readonly<Record<string, EvaluatedMetric>>
}

type ResolvedLine = { readonly from: Point2D; readonly to: Point2D }

type LengthGeomResult =
  | { readonly ok: true; readonly rawPixelValue: number; readonly overlay?: MetricOverlay }
  | { readonly ok: false; readonly reason: DegenerateReason }

type RatioOperandResult =
  | { readonly kind: "ok"; readonly value: number; readonly overlay?: MetricOverlay }
  | { readonly kind: "missing-landmarks"; readonly missing: readonly LandmarkId[] }
  | { readonly kind: "degenerate"; readonly reason: DegenerateReason }
  | { readonly kind: "unimplemented"; readonly reason: string }
  | { readonly kind: "uncalibrated" }

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value
}

function mirrorPointX(point: Point2D): Point2D {
  return { x: point.x === 0 ? 0 : -point.x, y: point.y }
}

function collectPoints(points: readonly PointExpr[], out: Set<LandmarkId>): void {
  for (const expr of points) {
    if (expr.kind === "landmark") out.add(expr.id)
    else if (expr.kind === "midpoint") collectPoints([expr.a, expr.b], out)
    else if (expr.kind === "intersection")
      collectPoints([expr.lineA.from, expr.lineA.to, expr.lineB.from, expr.lineB.to], out)
    else if (expr.kind === "projection") collectPoints([expr.point, expr.onto.from, expr.onto.to], out)
    else collectPoints([expr.point, expr.pivot], out)
  }
}

function collectLengthPoints(expr: LengthMeasurementExpr, out: Set<LandmarkId>): void {
  if (expr.kind === "distance-points") collectPoints([expr.a, expr.b], out)
  else if (expr.kind === "distance-point-to-line") collectPoints([expr.point, expr.line.from, expr.line.to], out)
  else if (expr.kind === "distance-projected-span") collectPoints([expr.a, expr.b, expr.onto.from, expr.onto.to], out)
  else collectPoints([expr.a, expr.b, expr.frame.xAxis.from, expr.frame.xAxis.to], out)
}

export function collectExprLandmarks(expr: MeasurementExpr): readonly LandmarkId[] {
  const out = new Set<LandmarkId>()
  if (expr.kind === "angle-between-lines") {
    collectPoints([expr.lineA.from, expr.lineA.to, expr.lineB.from, expr.lineB.to], out)
    if (expr.signRule.kind === "by-frame-x") {
      const { frame, a, b } = expr.signRule
      collectPoints([frame.xAxis.from, frame.xAxis.to, a, b], out)
    }
  } else if (expr.kind === "angle-anterior-projection") {
    collectPoints([expr.candidateA, expr.candidateB, expr.vertex, expr.refLine.from, expr.refLine.to], out)
  } else if (expr.kind === "ratio") {
    if (expr.numerator.kind !== "metric-ref") collectLengthPoints(expr.numerator, out)
    if (expr.denominator.kind !== "metric-ref") collectLengthPoints(expr.denominator, out)
  } else if (expr.kind !== "derived" && expr.kind !== "unimplemented") {
    collectLengthPoints(expr, out)
  }
  return Array.from(out).toSorted()
}

export function collectExprMetricDeps(expr: MeasurementExpr): readonly string[] {
  if (expr.kind === "derived") return Array.from(new Set(expr.dependencies))
  if (expr.kind === "ratio") {
    const deps = new Set<string>()
    if (expr.numerator.kind === "metric-ref") deps.add(expr.numerator.metricId)
    if (expr.denominator.kind === "metric-ref") deps.add(expr.denominator.metricId)
    return Array.from(deps)
  }
  return []
}

function isLandmarkPointArray(
  points: readonly LandmarkPoint[] | LandmarkCoordinateMap,
): points is readonly LandmarkPoint[] {
  return Array.isArray(points)
}

export function toCoordinateMap(points: readonly LandmarkPoint[] | LandmarkCoordinateMap): LandmarkCoordinateMap {
  if (!isLandmarkPointArray(points)) return points
  const map: Partial<Record<LandmarkId, Point2D>> = {}
  for (const item of points) {
    if (isLandmarkId(item.name)) map[item.name] = { x: item.gps[0], y: item.gps[1] }
  }
  return map
}

export function canonicalizeCoordinates(
  coords: LandmarkCoordinateMap,
  orientation: CephOrientation,
): LandmarkCoordinateMap {
  if (orientation === "right") return coords
  const mirrored: Partial<Record<LandmarkId, Point2D>> = {}
  for (const [key, pt] of Object.entries(coords) as Array<[LandmarkId, Point2D | undefined]>) {
    if (pt !== undefined) mirrored[key] = mirrorPointX(pt)
  }
  return mirrored
}

export function unmirrorOverlay(overlay: MetricOverlay, orientation: CephOrientation): MetricOverlay {
  if (orientation === "right") return overlay
  return {
    segments: overlay.segments.map((item) => ({ ...item, from: mirrorPointX(item.from), to: mirrorPointX(item.to) })),
    points: overlay.points.map((item) => ({ ...item, point: mirrorPointX(item.point) })),
  }
}

function findMissing(expr: MeasurementExpr, coords: LandmarkCoordinateMap): readonly LandmarkId[] {
  return collectExprLandmarks(expr).filter((id) => coords[id] === undefined)
}

function resolvePoint(expr: PointExpr, coords: LandmarkCoordinateMap): Point2D | null {
  if (expr.kind === "landmark") return coords[expr.id] ?? null
  if (expr.kind === "intersection") {
    const lA = resolveLine(expr.lineA, coords)
    const lB = resolveLine(expr.lineB, coords)
    return lA && lB ? lineIntersection(lA.from, lA.to, lB.from, lB.to) : null
  }
  if (expr.kind === "projection") {
    const p = resolvePoint(expr.point, coords)
    const onto = resolveLine(expr.onto, coords)
    return p && onto ? projectPointOntoLine(p, onto.from, onto.to) : null
  }
  const a = resolvePoint(expr.kind === "midpoint" ? expr.a : expr.point, coords)
  const b = resolvePoint(expr.kind === "midpoint" ? expr.b : expr.pivot, coords)
  if (!a || !b) return null
  return expr.kind === "midpoint" ? midpoint(a, b) : rotatePointAroundDeg(a, b, expr.deg)
}

function resolveLine(expr: LineExpr, coords: LandmarkCoordinateMap): ResolvedLine | null {
  const from = resolvePoint(expr.from, coords)
  const to = resolvePoint(expr.to, coords)
  return from && to ? { from, to } : null
}

function overlayPt(expr: PointExpr, point: Point2D, role?: OverlayPoint["role"]): OverlayPoint {
  return expr.kind === "landmark"
    ? { point, label: expr.id, role: role ?? "landmark" }
    : { point, role: role ?? "constructed" }
}

function segment(from: Point2D, to: Point2D, role: OverlaySegment["role"]): OverlaySegment {
  return { from, to, role }
}

function makeMetric(
  metricId: string,
  outcome: MetricOutcome,
  rawPixelValue: number | null = null,
  overlay?: MetricOverlay,
): EvaluatedMetric {
  return overlay !== undefined ? { metricId, outcome, rawPixelValue, overlay } : { metricId, outcome, rawPixelValue }
}

function okMetric(
  metricId: string,
  value: number,
  unit: MetricUnit,
  rawPixelValue: number | null = null,
  overlay?: MetricOverlay,
): EvaluatedMetric {
  return makeMetric(metricId, { kind: "ok", value: normalizeZero(value), unit }, rawPixelValue, overlay)
}

function missingMetric(metricId: string, missing: readonly LandmarkId[], unit: MetricUnit): EvaluatedMetric {
  return makeMetric(metricId, { kind: "missing-landmarks", missing, unit })
}

function degenerate(metricId: string, reason: DegenerateReason, unit: MetricUnit): EvaluatedMetric {
  return makeMetric(metricId, { kind: "degenerate", reason, unit })
}

function buildOverlay(
  ctx: Pick<EvalContext, "includeOverlays" | "orientation">,
  segments: readonly OverlaySegment[],
  points: readonly OverlayPoint[],
): MetricOverlay | undefined {
  return ctx.includeOverlays ? unmirrorOverlay({ segments, points }, ctx.orientation) : undefined
}

function evaluateAngleBetweenLines(expr: AngleBetweenLinesExpr, ctx: EvalContext): EvaluatedMetric {
  const missing = findMissing(expr, ctx.coordinates)
  if (missing.length > 0) return missingMetric(ctx.metricId, missing, "deg")

  const lA = resolveLine(expr.lineA, ctx.coordinates)
  const lB = resolveLine(expr.lineB, ctx.coordinates)
  if (!lA || !lB) return degenerate(ctx.metricId, "parallel-lines", "deg")

  const angle = vectorAngleDeg(lA.from, lA.to, lB.from, lB.to)
  let value = angle

  if (expr.signRule.kind === "by-intersection") {
    const pi = lineIntersection(lA.from, lA.to, lB.from, lB.to)
    const posA = pi ? pointPositionOnSegment(pi, lA.from, lA.to) : null
    const posB = pi ? pointPositionOnSegment(pi, lB.from, lB.to) : null
    value = posA === null || posB === null ? 0 : angle * signedAngleSign(posA, posB)
  } else if (expr.signRule.kind === "by-slope") {
    const s1 = lineSlope(lA.from, lA.to)
    const s2 = lineSlope(lB.from, lB.to)
    value = s1 === null && s2 === null ? 0 : s1 === null || s2 === null ? angle : s1 < s2 ? -angle : angle
  } else if (expr.signRule.kind === "by-frame-x") {
    const axis = resolveLine(expr.signRule.frame.xAxis, ctx.coordinates)
    const ptA = resolvePoint(expr.signRule.a, ctx.coordinates)
    const ptB = resolvePoint(expr.signRule.b, ctx.coordinates)
    if (!axis || !ptA || !ptB) return degenerate(ctx.metricId, "parallel-lines", "deg")
    const rotate = createFrameRotator(axis.from, axis.to)
    value = rotate(ptA).x - rotate(ptB).x > 0 ? -angle : angle
  }

  if (!Number.isFinite(value)) return degenerate(ctx.metricId, "non-finite", "deg")

  const pi = ctx.includeOverlays ? lineIntersection(lA.from, lA.to, lB.from, lB.to) : null
  const overlay = buildOverlay(
    ctx,
    [segment(lA.from, lA.to, "measured"), segment(lB.from, lB.to, "reference")],
    [
      overlayPt(expr.lineA.from, lA.from),
      overlayPt(expr.lineA.to, lA.to),
      overlayPt(expr.lineB.from, lB.from),
      overlayPt(expr.lineB.to, lB.to),
      ...(pi ? [{ point: pi, role: "vertex" as const }] : []),
    ],
  )
  return okMetric(ctx.metricId, value, "deg", null, overlay)
}

function evaluateAngleAnteriorProjection(expr: AngleAnteriorProjectionExpr, ctx: EvalContext): EvaluatedMetric {
  const missing = findMissing(expr, ctx.coordinates)
  if (missing.length > 0) return missingMetric(ctx.metricId, missing, "deg")

  const candA = resolvePoint(expr.candidateA, ctx.coordinates)
  const candB = resolvePoint(expr.candidateB, ctx.coordinates)
  const vertex = resolvePoint(expr.vertex, ctx.coordinates)
  const ref = resolveLine(expr.refLine, ctx.coordinates)
  if (!candA || !candB || !vertex || !ref) return degenerate(ctx.metricId, "parallel-lines", "deg")

  const projA = projectPointOntoLine(candA, ref.from, ref.to)
  const projB = projectPointOntoLine(candB, ref.from, ref.to)
  const pickA = projA.x > projB.x
  const chosen = pickA ? candA : candB
  const chosenProj = pickA ? projA : projB
  const value = vectorAngleDeg(chosen, vertex, ref.from, ref.to)
  if (!Number.isFinite(value)) return degenerate(ctx.metricId, "non-finite", "deg")

  const overlay = buildOverlay(
    ctx,
    [
      segment(ref.from, ref.to, "reference"),
      segment(chosen, vertex, "measured"),
      segment(chosen, chosenProj, "projection"),
    ],
    [
      overlayPt(pickA ? expr.candidateA : expr.candidateB, chosen),
      overlayPt(expr.vertex, vertex, "vertex"),
      { point: chosenProj, role: "foot" },
    ],
  )
  return okMetric(ctx.metricId, value, "deg", null, overlay)
}

function finishLength(raw: number, overlay?: MetricOverlay): LengthGeomResult {
  return Number.isFinite(raw)
    ? { ok: true, rawPixelValue: normalizeZero(raw), overlay }
    : { ok: false, reason: "non-finite" }
}

function evaluateLengthGeometry(
  expr: LengthMeasurementExpr,
  ctx: Pick<EvalContext, "coordinates" | "includeOverlays" | "orientation">,
): LengthGeomResult {
  const coords = ctx.coordinates
  if (expr.kind === "distance-points") {
    const a = resolvePoint(expr.a, coords)
    const b = resolvePoint(expr.b, coords)
    if (!a || !b) return { ok: false, reason: "parallel-lines" }
    return finishLength(
      distanceBetweenPoints(a, b),
      buildOverlay(ctx, [segment(a, b, "measured")], [overlayPt(expr.a, a), overlayPt(expr.b, b)]),
    )
  }
  if (expr.kind === "distance-point-to-line") {
    const p = resolvePoint(expr.point, coords)
    const l = resolveLine(expr.line, coords)
    if (!p || !l) return { ok: false, reason: "parallel-lines" }
    const d =
      expr.signed && l.from.y >= l.to.y ? distancePointToLine(p, l.to, l.from) : distancePointToLine(p, l.from, l.to)
    const side = expr.signed ? pointSideOfVector(p, l.from, l.to) : "right"
    const raw = !expr.signed ? d : side === "collinear" ? 0 : side === "left" ? -d : d
    const foot = ctx.includeOverlays ? projectPointOntoLine(p, l.from, l.to) : null
    const overlay = foot
      ? buildOverlay(
          ctx,
          [segment(l.from, l.to, "reference"), segment(p, foot, "measured")],
          [overlayPt(expr.point, p), { point: foot, role: "foot" }],
        )
      : undefined
    return finishLength(raw, overlay)
  }
  if (expr.kind === "distance-projected-span") {
    const a = resolvePoint(expr.a, coords)
    const b = resolvePoint(expr.b, coords)
    const onto = resolveLine(expr.onto, coords)
    if (!a || !b || !onto) return { ok: false, reason: "parallel-lines" }
    const f1 = projectPointOntoLine(a, onto.from, onto.to)
    const f2 = projectPointOntoLine(b, onto.from, onto.to)
    const d = distanceBetweenPoints(f1, f2)
    const side = expr.signed ? pointSideOfVector(b, a, f1) : "right"
    const raw = !expr.signed ? d : side === "collinear" ? 0 : side === "left" ? -d : d
    return finishLength(
      raw,
      buildOverlay(
        ctx,
        [
          segment(onto.from, onto.to, "reference"),
          segment(a, f1, "projection"),
          segment(b, f2, "projection"),
          segment(f1, f2, "measured"),
        ],
        [overlayPt(expr.a, a), overlayPt(expr.b, b), { point: f1, role: "foot" }, { point: f2, role: "foot" }],
      ),
    )
  }
  const a = resolvePoint(expr.a, coords)
  const b = resolvePoint(expr.b, coords)
  const axis = resolveLine(expr.frame.xAxis, coords)
  if (!a || !b || !axis) return { ok: false, reason: "parallel-lines" }
  const rotate = createFrameRotator(axis.from, axis.to)
  const rA = rotate(a)
  const rB = rotate(b)
  const delta = expr.axis === "x" ? rA.x - rB.x : rA.y - rB.y
  return finishLength(
    expr.signed ? delta : Math.abs(delta),
    buildOverlay(
      ctx,
      [segment(axis.from, axis.to, "reference"), segment(a, b, "measured")],
      [overlayPt(expr.a, a), overlayPt(expr.b, b)],
    ),
  )
}

function evaluateLengthMetric(expr: LengthMeasurementExpr, ctx: EvalContext): EvaluatedMetric {
  const missing = findMissing(expr, ctx.coordinates)
  if (missing.length > 0) return missingMetric(ctx.metricId, missing, "mm")
  const geom = evaluateLengthGeometry(expr, ctx)
  if (!geom.ok) return degenerate(ctx.metricId, geom.reason, "mm")
  if (ctx.calibration.mmPerPx === null) {
    return makeMetric(ctx.metricId, { kind: "uncalibrated", unit: "mm" }, geom.rawPixelValue, geom.overlay)
  }
  const scaled = geom.rawPixelValue * ctx.calibration.mmPerPx
  if (!Number.isFinite(scaled)) return degenerate(ctx.metricId, "non-finite", "mm")
  return okMetric(ctx.metricId, scaled, "mm", geom.rawPixelValue, geom.overlay)
}

function resolveRatioOperand(operand: RatioOperand, ctx: EvalContext): RatioOperandResult {
  if (operand.kind === "metric-ref") {
    const dep = ctx.resolvedMetrics[operand.metricId]
    if (!dep) return { kind: "unimplemented", reason: `Unresolved metric reference: ${operand.metricId}` }
    if (dep.outcome.kind === "missing-landmarks") return { kind: "missing-landmarks", missing: dep.outcome.missing }
    if (dep.outcome.kind === "degenerate") return { kind: "degenerate", reason: dep.outcome.reason }
    if (dep.outcome.kind === "unimplemented") return { kind: "unimplemented", reason: dep.outcome.reason }
    const overlay = ctx.includeOverlays ? dep.overlay : undefined
    if (dep.rawPixelValue !== null) return { kind: "ok", value: dep.rawPixelValue, overlay }
    return dep.outcome.kind === "ok" ? { kind: "ok", value: dep.outcome.value, overlay } : { kind: "uncalibrated" }
  }
  const missing = findMissing(operand, ctx.coordinates)
  if (missing.length > 0) return { kind: "missing-landmarks", missing }
  const geom = evaluateLengthGeometry(operand, ctx)
  return geom.ok
    ? { kind: "ok", value: geom.rawPixelValue, overlay: geom.overlay }
    : { kind: "degenerate", reason: geom.reason }
}

function evaluateRatio(expr: RatioExpr, ctx: EvalContext): EvaluatedMetric {
  const num = resolveRatioOperand(expr.numerator, ctx)
  const den = resolveRatioOperand(expr.denominator, ctx)
  if (num.kind === "missing-landmarks" || den.kind === "missing-landmarks") {
    const missing = Array.from(
      new Set<LandmarkId>([
        ...(num.kind === "missing-landmarks" ? num.missing : []),
        ...(den.kind === "missing-landmarks" ? den.missing : []),
      ]),
    ).toSorted()
    return missingMetric(ctx.metricId, missing, "rate")
  }
  for (const op of [num, den]) {
    if (op.kind === "degenerate") return degenerate(ctx.metricId, op.reason, "rate")
    if (op.kind === "unimplemented")
      return makeMetric(ctx.metricId, { kind: "unimplemented", reason: op.reason, unit: "rate" })
    if (op.kind === "uncalibrated") return makeMetric(ctx.metricId, { kind: "uncalibrated", unit: "rate" })
  }
  if (num.kind !== "ok" || den.kind !== "ok" || !Number.isFinite(num.value) || !Number.isFinite(den.value)) {
    return degenerate(ctx.metricId, "non-finite", "rate")
  }
  if (Math.abs(den.value) < EPSILON) return degenerate(ctx.metricId, "zero-denominator", "rate")
  const value = (100 * num.value) / den.value
  if (!Number.isFinite(value)) return degenerate(ctx.metricId, "non-finite", "rate")
  const overlay =
    ctx.includeOverlays && (num.overlay || den.overlay)
      ? {
          segments: [...(num.overlay?.segments ?? []), ...(den.overlay?.segments ?? [])],
          points: [...(num.overlay?.points ?? []), ...(den.overlay?.points ?? [])],
        }
      : undefined
  return okMetric(ctx.metricId, value, "rate", null, overlay)
}

export function evaluateDerivedExpr(
  metricId: string,
  expr: DerivedExpr,
  resolvedMetrics: Readonly<Record<string, EvaluatedMetric>>,
): EvaluatedMetric {
  const missing = new Set<LandmarkId>()
  let hasUncalibrated = false
  let degenerateReason: DegenerateReason | null = null
  let unimplementedReason: string | null = null
  const values: Record<string, number> = {}

  for (const depId of expr.dependencies) {
    const dep = resolvedMetrics[depId]
    if (!dep) unimplementedReason ??= `Unresolved dependency: ${depId}`
    else if (dep.outcome.kind === "missing-landmarks") for (const id of dep.outcome.missing) missing.add(id)
    else if (dep.outcome.kind === "uncalibrated") hasUncalibrated = true
    else if (dep.outcome.kind === "degenerate") degenerateReason ??= dep.outcome.reason
    else if (dep.outcome.kind === "unimplemented") unimplementedReason ??= dep.outcome.reason
    else
      values[depId] = expr.roundInputs !== undefined ? roundTo(dep.outcome.value, expr.roundInputs) : dep.outcome.value
  }

  if (missing.size > 0) return missingMetric(metricId, Array.from(missing).toSorted(), expr.unit)
  if (hasUncalibrated) return makeMetric(metricId, { kind: "uncalibrated", unit: expr.unit })
  if (degenerateReason !== null) return degenerate(metricId, degenerateReason, expr.unit)
  if (unimplementedReason !== null) {
    return makeMetric(metricId, { kind: "unimplemented", reason: unimplementedReason, unit: expr.unit })
  }
  const computed = expr.compute(values)
  return Number.isFinite(computed)
    ? okMetric(metricId, computed, expr.unit)
    : degenerate(metricId, "non-finite", expr.unit)
}

export function evaluateMeasurementExpr(expr: MeasurementExpr, ctx: EvalContext): EvaluatedMetric {
  if (expr.kind === "angle-between-lines") return evaluateAngleBetweenLines(expr, ctx)
  if (expr.kind === "angle-anterior-projection") return evaluateAngleAnteriorProjection(expr, ctx)
  if (expr.kind === "ratio") return evaluateRatio(expr, ctx)
  if (expr.kind === "derived") return evaluateDerivedExpr(ctx.metricId, expr, ctx.resolvedMetrics)
  if (expr.kind === "unimplemented")
    return makeMetric(ctx.metricId, { kind: "unimplemented", reason: expr.reason, unit: expr.unit })
  return evaluateLengthMetric(expr, ctx)
}
