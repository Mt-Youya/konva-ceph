import { describe, expect, it } from "vitest"

import { isLandmarkId, LANDMARK_CATALOG, LANDMARK_IDS } from "./catalog"
import type { LandmarkGroup } from "./catalog"

const VALID_GROUPS: ReadonlySet<LandmarkGroup> = new Set(["skeletal", "dental", "soft-tissue", "calibration"])

describe("LANDMARK_CATALOG", () => {
  it("contains all 58 unique landmarks matching LANDMARK_IDS 1-to-1", () => {
    expect(LANDMARK_IDS).toHaveLength(58)
    expect(new Set(LANDMARK_IDS).size).toBe(58)

    const catalogKeys = Object.keys(LANDMARK_CATALOG).toSorted()
    const idList = Array.from(LANDMARK_IDS).toSorted()
    expect(catalogKeys).toEqual(idList)
  })

  it("validates landmark IDs accurately with isLandmarkId guard", () => {
    for (const id of LANDMARK_IDS) {
      expect(isLandmarkId(id)).toBe(true)
    }
    expect(isLandmarkId("ruler1")).toBe(true)
    expect(isLandmarkId("ruler2")).toBe(true)
    expect(isLandmarkId("Pogprime")).toBe(true)
    expect(isLandmarkId("")).toBe(false)
    expect(isLandmarkId("Pog'")).toBe(false)
    expect(isLandmarkId("R1")).toBe(false)
    expect(isLandmarkId("unknown_landmark")).toBe(false)
  })

  it("assigns valid groups, metadata, and canonical illustration coordinates to every landmark", () => {
    const observedGroups = new Set<LandmarkGroup>()

    for (const id of LANDMARK_IDS) {
      const meta = LANDMARK_CATALOG[id]
      expect(meta.id).toBe(id)
      expect(meta.symbol.length).toBeGreaterThan(0)
      expect(meta.name.length).toBeGreaterThan(0)
      expect(meta.description.length).toBeGreaterThan(0)
      expect(VALID_GROUPS.has(meta.group)).toBe(true)
      observedGroups.add(meta.group)

      if (meta.group === "calibration") {
        expect(meta.illustrationPos).toBeNull()
      } else {
        expect(meta.illustrationPos).not.toBeNull()
        if (meta.illustrationPos !== null) {
          const [x, y] = meta.illustrationPos
          expect(Number.isFinite(x)).toBe(true)
          expect(Number.isFinite(y)).toBe(true)
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(600)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(600)
        }
      }
    }

    expect(observedGroups).toEqual(VALID_GROUPS)
    expect(LANDMARK_CATALOG.ruler1.group).toBe("calibration")
    expect(LANDMARK_CATALOG.ruler2.group).toBe("calibration")
  })
})
