import { describe, expect, it } from "vitest"

import {
  createFrameRotator,
  distanceBetweenPoints,
  distancePointToLine,
  lineIntersection,
  midpoint,
  pointPositionOnSegment,
  pointSideOfVector,
  projectPointOntoLine,
  rotatedLineEquationRad,
  rotatePointDeg,
  rotatePointToFrame,
  roundTo,
  toLineEquation,
  vectorAngleDeg,
} from "./utils"

describe("vectorAngleDeg", () => {
  it("computes 90°, 180°, and 0° angles", () => {
    expect(vectorAngleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90)
    expect(vectorAngleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }, { x: -1, y: 0 })).toBeCloseTo(180)
    expect(vectorAngleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBeCloseTo(0)
  })

  it("returns 0 for coincident / zero-length vectors", () => {
    expect(vectorAngleDeg({ x: 2, y: 3 }, { x: 2, y: 3 }, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(0)
    expect(vectorAngleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 5 })).toBe(0)
  })

  it("clamps floating-point overshoot instead of returning NaN", () => {
    const p1 = { x: 0, y: 0 }
    const p2 = { x: 0.3, y: 0.4 }
    const p3 = { x: 0, y: 0 }
    const p4 = { x: 0.9, y: 1.2 }
    const angle = vectorAngleDeg(p1, p2, p3, p4)
    expect(Number.isNaN(angle)).toBe(false)
    expect(angle).toBeCloseTo(0)
  })
})

describe("distanceBetweenPoints", () => {
  it("computes Euclidean distance", () => {
    expect(distanceBetweenPoints({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5)
    expect(distanceBetweenPoints({ x: 2, y: 2 }, { x: 2, y: 2 })).toBe(0)
  })
})

describe("distancePointToLine", () => {
  it("computes perpendicular distance to a line", () => {
    expect(distancePointToLine({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(4)
  })

  it("falls back to point distance when line points coincide", () => {
    expect(distancePointToLine({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(5)
  })
})

describe("projectPointOntoLine", () => {
  it("computes the foot of perpendicular for normal lines", () => {
    const foot = projectPointOntoLine({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })
    expect(foot.x).toBeCloseTo(3)
    expect(foot.y).toBeCloseTo(0)
  })

  it("returns Pa when line points coincide", () => {
    expect(projectPointOntoLine({ x: 3, y: 4 }, { x: 1, y: 2 }, { x: 1, y: 2 })).toEqual({ x: 1, y: 2 })
  })
})

describe("rotatePointDeg", () => {
  it("rotates axes and quadrant points consistently at 0°, 90°, 180°, and 360°", () => {
    const points = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 2, y: 3 },
      { x: -2, y: 3 },
      { x: -2, y: -3 },
      { x: 2, y: -3 },
    ]

    for (const p of points) {
      const r0 = rotatePointDeg(p.x, p.y, 0)
      expect(r0.x).toBeCloseTo(p.x)
      expect(r0.y).toBeCloseTo(p.y)

      const r90 = rotatePointDeg(p.x, p.y, 90)
      expect(r90.x).toBeCloseTo(-p.y)
      expect(r90.y).toBeCloseTo(p.x)

      const r180 = rotatePointDeg(p.x, p.y, 180)
      expect(r180.x).toBeCloseTo(-p.x)
      expect(r180.y).toBeCloseTo(-p.y)

      const r360 = rotatePointDeg(p.x, p.y, 360)
      expect(r360.x).toBeCloseTo(p.x)
      expect(r360.y).toBeCloseTo(p.y)
    }
  })
})

describe("lineIntersection", () => {
  it("finds the intersection of non-parallel lines", () => {
    const pt = lineIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 2 }, { x: 2, y: 0 })
    expect(pt?.x).toBeCloseTo(1)
    expect(pt?.y).toBeCloseTo(1)
  })

  it("returns null for identical, parallel, scaled, and anti-parallel lines", () => {
    expect(lineIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNull()
    expect(lineIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 2 }, { x: 1, y: 2 })).toBeNull()
    expect(lineIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 2, y: 3 })).toBeNull()
    expect(lineIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 3 }, { x: 1, y: 2 })).toBeNull()
  })
})

describe("pointSideOfVector", () => {
  it("classifies left, right, and collinear points with EPSILON tolerance", () => {
    expect(pointSideOfVector({ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("right")
    expect(pointSideOfVector({ x: 1, y: -1 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("left")
    expect(pointSideOfVector({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("collinear")
    expect(pointSideOfVector({ x: 1, y: 1e-12 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("collinear")
  })
})

describe("pointPositionOnSegment", () => {
  it("classifies before, on, and after along horizontal and vertical segments", () => {
    expect(pointPositionOnSegment({ x: 3, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("after")
    expect(pointPositionOnSegment({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("before")
    expect(pointPositionOnSegment({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("on")
    expect(pointPositionOnSegment({ x: 2 + 1e-12, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBe("on")

    expect(pointPositionOnSegment({ x: 0, y: 3 }, { x: 0, y: 0 }, { x: 0, y: 2 })).toBe("after")
    expect(pointPositionOnSegment({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 2 })).toBe("before")
    expect(pointPositionOnSegment({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: 2 })).toBe("on")
  })

  it("returns null when segment endpoints coincide", () => {
    expect(pointPositionOnSegment({ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeNull()
  })
})

describe("createFrameRotator", () => {
  it("matches rotatePointToFrame across multiple points", () => {
    const pa = { x: 0, y: 0 }
    const pb = { x: 1, y: 1 }
    const rotate = createFrameRotator(pa, pb)
    const samples = [
      { x: 1, y: 0 },
      { x: 0, y: 2 },
      { x: -3, y: 4 },
      { x: 5, y: -2 },
    ]

    for (const p of samples) {
      const a = rotate(p)
      const b = rotatePointToFrame(p, pa, pb)
      expect(a.x).toBeCloseTo(b.x)
      expect(a.y).toBeCloseTo(b.y)
    }
  })
})

describe("rotatedLineEquationRad", () => {
  it("matches toLineEquation sign convention at 0 rad", () => {
    const pa = { x: 1, y: 2 }
    const pb = { x: 4, y: 6 }
    const po = { x: 1, y: 2 }
    const eq = rotatedLineEquationRad(pa, pb, 0, po)
    const expected = toLineEquation(pa, pb)
    expect(eq.A).toBeCloseTo(expected.A)
    expect(eq.B).toBeCloseTo(expected.B)
    expect(eq.C).toBeCloseTo(expected.C)
  })
})

describe("midpoint and roundTo", () => {
  it("computes midpoint and rounds values without -0", () => {
    expect(midpoint({ x: 2, y: 4 }, { x: 6, y: 10 })).toEqual({ x: 4, y: 7 })
    expect(roundTo(-0.0001, 2)).toBe(0)
    expect(Object.is(roundTo(-0.0001, 2), -0)).toBe(false)
    expect(roundTo(12.345, 2)).toBe(12.35)
  })
})
