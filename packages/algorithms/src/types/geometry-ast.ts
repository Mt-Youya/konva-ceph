import type { Point2D } from "@ceph/canvas-kit"

import type { LandmarkId } from "../landmarks/catalog"

export type PointExpr =
  | { readonly kind: "landmark"; readonly id: LandmarkId }
  | { readonly kind: "midpoint"; readonly a: PointExpr; readonly b: PointExpr }
  | { readonly kind: "intersection"; readonly lineA: LineExpr; readonly lineB: LineExpr }
  | { readonly kind: "projection"; readonly point: PointExpr; readonly onto: LineExpr }
  | { readonly kind: "rotated"; readonly point: PointExpr; readonly pivot: PointExpr; readonly deg: number }

export interface LineExpr {
  readonly kind: "line"
  readonly from: PointExpr
  readonly to: PointExpr
}

export interface FrameExpr {
  readonly kind: "frame"
  readonly xAxis: LineExpr
}

export interface OverlaySegment {
  readonly from: Point2D
  readonly to: Point2D
  readonly role: "reference" | "measured" | "projection"
}

export interface OverlayPoint {
  readonly point: Point2D
  readonly label?: string
  readonly role: "landmark" | "constructed" | "foot" | "vertex"
}

export interface MetricOverlay {
  readonly segments: readonly OverlaySegment[]
  readonly points: readonly OverlayPoint[]
}
