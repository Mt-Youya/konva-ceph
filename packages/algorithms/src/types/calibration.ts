export type CalibrationMode = "ruler" | "fallback" | "direct"

export interface CalibrationSpec {
  /** Physical length in millimeters represented by the calibration ruler (e.g. 5, 10, 15, 20). */
  readonly referenceMm: number
  /** Calibration resolution mode. */
  readonly mode: CalibrationMode
  /**
   * Initial mm/px factor calibrated against a 10mm baseline (e.g. from AI detection backend).
   * Used when `mode === "fallback"`.
   */
  readonly baselineMmPerPx?: number
  /** Explicit mm/px factor used verbatim when `mode === "direct"`. */
  readonly directMmPerPx?: number
}

export interface ResolvedCalibration {
  readonly referenceMm: number
  /** Single source of truth for millimeter-per-pixel scaling; null when uncalibrated. */
  readonly mmPerPx: number | null
  readonly mode: CalibrationMode
  /** Euclidean pixel distance between ruler1 and ruler2 when both exist. */
  readonly rulerPixelLength: number | null
}
