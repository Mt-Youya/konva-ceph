import type { Point2D } from "@ceph/canvas-kit"

import type { LandmarkId } from "../landmarks/catalog"

export type { Point2D }

/** Direction the patient faces on the lateral cephalogram. */
export type CephOrientation = "right" | "left"

/** Physical unit of a cephalometric measurement (aligned with UCUM concepts: deg, mm, %). */
export type MetricUnit = "deg" | "mm" | "rate"

/** Anatomical domain grouping used across clinical cephalometric reports. */
export type MetricCategory = "skeletal" | "dental" | "soft-tissue"

/** Classification relative to normative reference range [mean - sd, mean + sd]. */
export type MetricStatus = "up" | "down" | "normal"

/** Formatted numeric value or unavailable marker. */
export type MetricDisplayValue = number | "-"

export interface LandmarkPoint {
  readonly name: string
  readonly gps: readonly [number, number]
}

export type LandmarkCoordinateMap = Readonly<Partial<Record<LandmarkId, Point2D>>>
