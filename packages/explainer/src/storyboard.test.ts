import { describe, expect, it } from "vitest"

import type { LandmarkId, Point2D } from "@ceph/algorithms"

import {
  BASE_SNAPSHOT,
  demoCephEngine,
  evaluateSandbox,
  getRowByKey,
  INITIAL_SANDBOX_STATE,
  SAMPLE_POINTS,
} from "./simulation"
import {
  CHAPTERS,
  formatTimecode,
  getChapterAtTime,
  getCueAtTime,
  SUBTITLE_CUES,
  TOTAL_DURATION_SEC,
  TOTAL_FRAMES,
  VIDEO_FPS,
} from "./storyboard"

describe("Explainer storyboard timeline & cues", () => {
  it("defines an 11m30s (690s) timeline at 30fps yielding 20,700 frames", () => {
    expect(TOTAL_DURATION_SEC).toBeGreaterThanOrEqual(600)
    expect(TOTAL_DURATION_SEC).toBe(690)
    expect(VIDEO_FPS).toBe(30)
    expect(TOTAL_FRAMES).toBe(20700)
  })

  it("keeps all 8 chapters strictly contiguous from 0 to 690s with zero gaps or overlaps", () => {
    expect(CHAPTERS).toHaveLength(8)
    expect(CHAPTERS[0].startSec).toBe(0)
    expect(CHAPTERS[CHAPTERS.length - 1].endSec).toBe(TOTAL_DURATION_SEC)

    let cursor = 0
    for (let i = 0; i < CHAPTERS.length; i += 1) {
      const ch = CHAPTERS[i]
      expect(ch.index).toBe(i + 1)
      expect(ch.startSec).toBe(cursor)
      expect(ch.durationSec).toBeGreaterThan(0)
      expect(ch.endSec).toBe(ch.startSec + ch.durationSec)
      expect(getChapterAtTime(ch.startSec).id).toBe(ch.id)
      expect(getChapterAtTime(ch.endSec - 0.1).id).toBe(ch.id)
      cursor = ch.endSec
    }

    expect(cursor).toBe(TOTAL_DURATION_SEC)
    expect(getChapterAtTime(-5).id).toBe("opening")
    expect(getChapterAtTime(TOTAL_DURATION_SEC + 10).id).toBe("finale")
  })

  it("keeps all subtitle cues strictly ordered, contiguous from 0 to 690s, and inside their chapter bounds", () => {
    expect(SUBTITLE_CUES.length).toBeGreaterThan(0)
    expect(SUBTITLE_CUES[0].startSec).toBe(0)
    expect(SUBTITLE_CUES[SUBTITLE_CUES.length - 1].endSec).toBe(TOTAL_DURATION_SEC)

    const chapterMap = new Map(CHAPTERS.map((ch) => [ch.id, ch]))
    const seenIds = new Set<string>()
    let cursor = 0

    for (const cue of SUBTITLE_CUES) {
      expect(seenIds.has(cue.id), `duplicate cue id ${cue.id}`).toBe(false)
      seenIds.add(cue.id)

      expect(cue.text.trim().length).toBeGreaterThan(0)
      expect(cue.startSec).toBe(cursor)
      expect(cue.endSec).toBeGreaterThan(cue.startSec)

      const chapter = chapterMap.get(cue.chapterId)
      expect(chapter, `unknown chapterId ${cue.chapterId}`).toBeDefined()
      expect(cue.startSec).toBeGreaterThanOrEqual(chapter!.startSec)
      expect(cue.endSec).toBeLessThanOrEqual(chapter!.endSec)

      expect(getCueAtTime(cue.startSec + 0.01).id).toBe(cue.id)
      cursor = cue.endSec
    }

    expect(cursor).toBe(TOTAL_DURATION_SEC)
    expect(formatTimecode(0)).toBe("00:00")
    expect(formatTimecode(355)).toBe("05:55")
    expect(formatTimecode(TOTAL_DURATION_SEC)).toBe("11:30")
  })
})

describe("Explainer live simulation & sandbox", () => {
  it("flips WestChina SNA status via mixed-dentition norm set without altering its 80.43° value", () => {
    const adultReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "WestChina")
    const childReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "WestChina", {
      normSetId: "mixed-dentition",
    })

    const adultSna = getRowByKey(adultReport, "SNA&deg")
    const childSna = getRowByKey(childReport, "SNA&deg")

    expect(adultSna?.value).toBe(80.43)
    expect(adultSna?.standardText).toBe("83 ± 4")
    expect(adultSna?.status).toBe("normal")

    expect(childSna?.value).toBe(80.43)
    expect(childSna?.exactValue).toBe(adultSna?.exactValue)
    expect(childSna?.standardText).toBe("78 ± 1.5")
    expect(childSna?.status).toBe("up")
    expect(childSna?.interpretation).toContain("替牙期上颌相对前突")
  })

  it("updates landmarks, ruler calibration, and left/right orientation cleanly via evaluateSandbox", () => {
    const baseSnap = evaluateSandbox(INITIAL_SANDBOX_STATE)
    const baseWc = demoCephEngine.getMethodReport(baseSnap, "WestChina")
    const baseSna = getRowByKey(baseWc, "SNA&deg")?.value as number
    const basePtmA = getRowByKey(baseWc, "Ptm-A&mm")?.exactValue as number

    // 1. Landmark override moves A forward -> increases SNA & ANB without moving S-N
    const movedSnap = evaluateSandbox({
      ...INITIAL_SANDBOX_STATE,
      overrides: { A: { x: 635, y: 435 } },
    })
    const movedWc = demoCephEngine.getMethodReport(movedSnap, "WestChina")
    expect(getRowByKey(movedWc, "SNA&deg")?.value as number).toBeGreaterThan(baseSna)
    expect(movedSnap.metrics["skeletal.s_n"]?.outcome).toEqual(baseSnap.metrics["skeletal.s_n"]?.outcome)

    // 2. Reference mm change scales linear mm metrics linearly while keeping angular SNA invariant
    const scaledSnap = evaluateSandbox({
      ...INITIAL_SANDBOX_STATE,
      referenceMm: 20,
    })
    const scaledWc = demoCephEngine.getMethodReport(scaledSnap, "WestChina")
    expect(scaledSnap.calibration.mmPerPx).toBeCloseTo((baseSnap.calibration.mmPerPx ?? 0) * 2, 9)
    expect(getRowByKey(scaledWc, "Ptm-A&mm")?.exactValue).toBeCloseTo(basePtmA * 2, 6)
    expect(getRowByKey(scaledWc, "SNA&deg")?.value).toBe(baseSna)

    // 3. Moving ruler2 switches calibration mode to live "ruler" (50px apart at 20mm -> 0.4 mm/px)
    const rulerSnap = evaluateSandbox({
      ...INITIAL_SANDBOX_STATE,
      referenceMm: 20,
      overrides: { ruler2: { x: 693, y: 171 } },
    })
    expect(rulerSnap.calibration.mode).toBe("ruler")
    expect(rulerSnap.calibration.mmPerPx).toBeCloseTo(0.4, 9)

    // 4. Mirroring anatomical coordinates with orientation: "left" preserves clinical values exactly
    const mirroredOverrides: Partial<Record<LandmarkId, Point2D>> = {}
    for (const pt of SAMPLE_POINTS) {
      if (pt.name === "ruler1" || pt.name === "ruler2") continue
      mirroredOverrides[pt.name as LandmarkId] = { x: 1000 - pt.gps[0], y: pt.gps[1] }
    }
    const leftSnap = evaluateSandbox({
      ...INITIAL_SANDBOX_STATE,
      orientation: "left",
      overrides: mirroredOverrides,
    })
    const leftWc = demoCephEngine.getMethodReport(leftSnap, "WestChina")
    expect(leftSnap.orientation).toBe("left")
    expect(getRowByKey(leftWc, "SNA&deg")?.value).toBe(baseSna)
    expect(getRowByKey(leftWc, "UL-EP&mm")?.value).toBe(getRowByKey(baseWc, "UL-EP&mm")?.value)
    expect(getRowByKey(leftWc, "Z-Angle&deg")?.value).toBe(getRowByKey(baseWc, "Z-Angle&deg")?.value)
  })
})
