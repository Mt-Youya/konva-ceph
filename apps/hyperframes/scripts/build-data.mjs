import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { createServer } from "vite"

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(scriptDir, "..")
const repoRoot = path.resolve(appDir, "../..")

const DEFAULT_BASELINE_MM_PER_PX = 0.2831
const MIRROR_AXIS_X = 500

const SKULL_CONTOURS = {
  softProfile: [
    "G",
    "Nprime",
    "Bri",
    "Prn",
    "Cm",
    "Sn",
    "Aprime",
    "ULprime",
    "Stms",
    "Stmi",
    "LLprime",
    "Si",
    "Pogprime",
    "Gnprime",
    "Meprime",
    "C",
  ],
  cranialBase: ["Ba", "S", "N"],
  maxilla: ["PNS", "ANS", "A", "Spr"],
  mandible: ["Co", "Ar", "Go2", "Go", "Go1", "Me", "Gn", "Pog", "B", "Id"],
  upperIncisor: ["U1A", "U1"],
  lowerIncisor: ["L1A", "L1"],
  upperMolar: ["U6d", "U6", "U6m", "U6A"],
  lowerMolar: ["L6d", "L6", "L6m", "L6A"],
}

function round(value, digits = 2) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function mirrorX(x) {
  return MIRROR_AXIS_X * 2 - x
}

function midpoint(a, b) {
  return { x: round((a.x + b.x) / 2, 2), y: round((a.y + b.y) / 2, 2) }
}

function rotatePoint(point, pivot, deg) {
  const rad = (deg * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const dx = point.x - pivot.x
  const dy = point.y - pivot.y
  return {
    x: round(pivot.x + dx * cos - dy * sin, 2),
    y: round(pivot.y + dx * sin + dy * cos, 2),
  }
}

function intersectLines(p1, p2, p3, p4) {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x)
  if (Math.abs(denom) < 1e-9) return null
  const det1 = p1.x * p2.y - p1.y * p2.x
  const det2 = p3.x * p4.y - p3.y * p4.x
  return {
    x: round((det1 * (p3.x - p4.x) - (p1.x - p2.x) * det2) / denom, 2),
    y: round((det1 * (p3.y - p4.y) - (p1.y - p2.y) * det2) / denom, 2),
  }
}

function projectPointOnLine(point, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-9) return { x: round(a.x, 2), y: round(a.y, 2) }
  const t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq
  return {
    x: round(a.x + t * dx, 2),
    y: round(a.y + t * dy, 2),
  }
}

function buildContourStrings(coordMap, isMirrored) {
  const out = {}
  for (const [key, ids] of Object.entries(SKULL_CONTOURS)) {
    const pts = []
    for (const id of ids) {
      const c = coordMap[id]
      if (!c) continue
      const x = isMirrored ? mirrorX(c.x) : c.x
      pts.push(`${round(x, 1)},${round(c.y, 1)}`)
    }
    out[key] = pts.join(" ")
  }
  return out
}

function getMetricValue(snapshot, metricId, digits = 2) {
  const entry = snapshot.metrics[metricId]
  if (!entry || entry.outcome.kind !== "ok") return null
  return round(entry.outcome.value, digits)
}

function findRow(report, key) {
  const row = report.rows.find((item) => item.key === key)
  if (!row) return null
  return {
    key: row.key,
    metricId: row.metricId,
    label: row.label,
    category: row.category,
    unit: row.unit,
    value: row.value,
    status: row.status,
    standardText: row.standardText,
    interpretation: row.interpretation,
    outcomeKind: row.outcome.kind,
  }
}

async function main() {
  const fixturePath = path.join(repoRoot, "packages/algorithms/src/__fixtures__/sample-ceph.json")
  const rawFixture = JSON.parse(await readFile(fixturePath, "utf8"))
  const samplePoints = rawFixture.points.map((pt) => ({
    name: pt.name,
    gps: [pt.gps[0], pt.gps[1]],
  }))

  const server = await createServer({
    root: repoRoot,
    logLevel: "error",
    server: { middlewareMode: true },
    appType: "custom",
    resolve: {
      alias: {
        "@ceph/algorithms": path.join(repoRoot, "packages/algorithms/src/index.ts"),
        "@ceph/canvas-kit": path.join(repoRoot, "packages/canvas-kit/src/index.ts"),
      },
    },
  })

  try {
    const algo = await server.ssrLoadModule("/packages/algorithms/src/index.ts")
    const catalogMod = await server.ssrLoadModule("/packages/algorithms/src/catalog/index.ts")
    const storyboardMod = await server.ssrLoadModule("/packages/explainer/src/storyboard.ts")

    const mixedDentitionNormSet = {
      id: "mixed-dentition",
      label: "替牙期儿童常模",
      population: "7-11 岁替牙期",
      overrides: {
        WestChina: {
          "SNA&deg": {
            mean: 78,
            sd: 1.5,
            tips: {
              down: "替牙期上颌相对后缩",
              normal: "替牙期上颌发育正常",
              up: "替牙期上颌相对前突（提示关注骨性II类趋势）",
            },
          },
          "SNB&deg": {
            mean: 76.5,
            sd: 1.5,
            tips: {
              down: "替牙期下颌相对后缩",
              normal: "替牙期下颌发育正常",
              up: "替牙期下颌相对前突",
            },
          },
          "ANB&deg": {
            mean: 3.5,
            sd: 1.2,
            tips: {
              down: "替牙期骨性III类反合倾向",
              normal: "替牙期上下颌关系协调",
              up: "替牙期骨性II类前突倾向",
            },
          },
          "FH-MP&deg": {
            mean: 30,
            sd: 3,
            tips: {
              down: "替牙期偏水平生长型",
              normal: "替牙期平均生长型",
              up: "替牙期偏垂直高角生长型",
            },
          },
        },
      },
    }

    const engine = algo.createAnalysisEngine({
      normSets: [mixedDentitionNormSet],
    })

    const baseCalibration = algo.calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, 10)
    const baseSnapshot = engine.evaluate({
      points: samplePoints,
      calibration: baseCalibration,
      orientation: "right",
      includeOverlays: true,
    })

    const coordMap = baseSnapshot.coordinates
    const landmarkCatalog = engine.getLandmarkCatalog()

    const landmarks = []
    const landmarkCounts = { total: 0, skeletal: 0, dental: 0, "soft-tissue": 0, calibration: 0 }
    for (const [id, pt] of Object.entries(coordMap)) {
      const meta = landmarkCatalog[id]
      if (!meta) continue
      landmarks.push({
        id,
        symbol: meta.symbol,
        name: meta.name,
        group: meta.group,
        x: round(pt.x, 1),
        y: round(pt.y, 1),
      })
      landmarkCounts.total += 1
      landmarkCounts[meta.group] = (landmarkCounts[meta.group] ?? 0) + 1
    }

    // Chapter 2: Calibration sweep (5 / 10 / 15 / 20 mm) & tilted ruler analysis
    const r1 = coordMap.ruler1
    const r2 = coordMap.ruler2
    const rulerPxDist = round(Math.hypot(r2.x - r1.x, r2.y - r1.y), 2)

    const calibrationSweep = [5, 10, 15, 20].map((refMm) => {
      const snap = engine.updateCalibration(
        baseSnapshot,
        algo.calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, refMm),
      )
      return {
        referenceMm: refMm,
        mmPerPx: round(snap.calibration.mmPerPx, 4),
        ptmA: getMetricValue(snap, "skeletal.ptm_a"),
        snLength: getMetricValue(snap, "skeletal.s_n"),
        goPog: getMetricValue(snap, "skeletal.go_pog"),
        sna: getMetricValue(snap, "skeletal.sna"),
        faceHeightRatio: getMetricValue(snap, "skeletal.s_go_n_me_ratio.fh_vertical"),
      }
    })

    const tiltDeg = 30
    const tiltRad = (tiltDeg * Math.PI) / 180
    const demoLenPx = 126
    const tiltDx = round(demoLenPx * Math.sin(tiltRad), 2)
    const tiltDy = round(demoLenPx * Math.cos(tiltRad), 2)
    const naiveMmPerPx = round(10 / tiltDy, 4)
    const trueMmPerPx = round(10 / demoLenPx, 4)
    const tiltOverestimatePct = round((naiveMmPerPx / trueMmPerPx - 1) * 100, 1)

    // Chapter 3: Anatomical planes & constructed points
    const midMolar = midpoint(coordMap.U6, coordMap.L6)
    const midIncisor = midpoint(coordMap.U1, coordMap.L1)
    const hpStart = rotatePoint(coordMap.S, coordMap.N, 7)
    const constructedGo = intersectLines(coordMap.Ar, coordMap.Go2, coordMap.Go1, coordMap.Me)

    const westChinaReport = engine.getMethodReport(baseSnapshot, "WestChina")
    const sh9Report = engine.getMethodReport(baseSnapshot, "SH9Hospital")
    const steinerReport = engine.getMethodReport(baseSnapshot, "Steiner")
    const doctorLeeReport = engine.getMethodReport(baseSnapshot, "DoctorLee")

    const planes = {
      sn: [coordMap.S, coordMap.N],
      fh: [coordMap.Po, coordMap.Or],
      op: [midMolar, midIncisor],
      hp: [hpStart, coordMap.N],
      constructedGo,
      mpGo1Me: {
        line: [coordMap.Go1, coordMap.Me],
        angleFh: getMetricValue(baseSnapshot, "skeletal.fh_mp.go1_me"),
        school: "华西 / Downs",
      },
      mpGoMe: {
        line: [coordMap.Go, coordMap.Me],
        angleFh: getMetricValue(baseSnapshot, "skeletal.fh_mp.go_me"),
        school: "上海九院",
      },
      mpGoGn: {
        line: [coordMap.Go, coordMap.Gn],
        angleSn: getMetricValue(baseSnapshot, "skeletal.mp_sn"),
        steinerGoGnSn: findRow(steinerReport, "GoGn-SN&deg")?.value ?? getMetricValue(baseSnapshot, "skeletal.mp_sn"),
        school: "Steiner",
      },
    }

    // Chapter 4: 8 Geometric Primitives with exact geometry overlays
    const ptmFootFh = projectPointOnLine(coordMap.Ptm, coordMap.Po, coordMap.Or)
    const aFootFh = projectPointOnLine(coordMap.A, coordMap.Po, coordMap.Or)
    const ulFootEp = projectPointOnLine(coordMap.Ls, coordMap.Prn, coordMap.Pogprime)
    const llFootEp = projectPointOnLine(coordMap.Li, coordMap.Prn, coordMap.Pogprime)
    const aFootOp = projectPointOnLine(coordMap.A, midMolar, midIncisor)
    const bFootOp = projectPointOnLine(coordMap.B, midMolar, midIncisor)

    const primitives = {
      angleBetweenLines: {
        sna: getMetricValue(baseSnapshot, "skeletal.sna"),
        snb: getMetricValue(baseSnapshot, "skeletal.snb"),
      },
      angleAnteriorProjection: {
        zAngle: getMetricValue(baseSnapshot, "soft_tissue.z_angle"),
        mostAnteriorLip: coordMap.Ls.x >= coordMap.Li.x ? "Ls" : "Li",
      },
      distancePoints: {
        sn: getMetricValue(baseSnapshot, "skeletal.s_n"),
        coGn: getMetricValue(baseSnapshot, "skeletal.co_gn"),
        pfh: getMetricValue(baseSnapshot, "skeletal.tweed_pfh"),
      },
      distanceToLine: {
        ulEp: getMetricValue(baseSnapshot, "soft_tissue.ul_ep"),
        llEp: getMetricValue(baseSnapshot, "soft_tissue.ll_ep"),
        ulFootEp,
        llFootEp,
      },
      projectedSpan: {
        ptmA: getMetricValue(baseSnapshot, "skeletal.ptm_a"),
        ptmFootFh,
        aFootFh,
      },
      frameDelta: {
        wits: getMetricValue(baseSnapshot, "skeletal.wits"),
        overjet: getMetricValue(baseSnapshot, "dental.overjet"),
        overbite: getMetricValue(baseSnapshot, "dental.overbite"),
        aFootOp,
        bFootOp,
      },
      ratio: {
        sGoNMeFh: getMetricValue(baseSnapshot, "skeletal.s_go_n_me_ratio.fh_vertical"),
        sGoNMeEuc: getMetricValue(baseSnapshot, "skeletal.s_go_n_me_ratio.euclidean"),
        ansMeNMe: getMetricValue(baseSnapshot, "skeletal.ans_me_n_me_ratio"),
      },
      derived: {
        anb: getMetricValue(baseSnapshot, "skeletal.anb"),
        sna: getMetricValue(baseSnapshot, "skeletal.sna"),
        snb: getMetricValue(baseSnapshot, "skeletal.snb"),
        jarabakSum: getMetricValue(baseSnapshot, "skeletal.jarabak_sum"),
        nSAr: getMetricValue(baseSnapshot, "skeletal.n_s_ar"),
        sArGo: getMetricValue(baseSnapshot, "skeletal.s_ar_go2"),
        arGoMe: getMetricValue(baseSnapshot, "skeletal.ar_go2_me"),
      },
    }

    // Chapter 5: 125-node Compiled DAG & Incremental Domino
    const allReports = engine.getAllMethodReports(baseSnapshot)
    const totalProtocolRows = allReports.reduce((sum, r) => sum + r.rows.length, 0)
    const affectedByA = [...engine.getAffectedMetrics("A")]

    const shiftedASnapshot = engine.updateLandmark(baseSnapshot, "A", {
      x: coordMap.A.x + 18,
      y: coordMap.A.y,
    })

    const missingABPoints = samplePoints.filter((pt) => pt.name !== "A" && pt.name !== "B")
    const missingABSnapshot = engine.evaluate({
      points: missingABPoints,
      calibration: baseCalibration,
      orientation: "right",
    })
    const missingABReport = engine.getMethodReport(missingABSnapshot, "WestChina")
    const missingAnbRow = findRow(missingABReport, "ANB&deg")

    const dag = {
      totalProtocolRows,
      canonicalCount: algo.CANONICAL_METRIC_IDS.length,
      skeletalCount: Object.keys(catalogMod.SKELETAL_METRICS).length,
      dentalCount: Object.keys(catalogMod.DENTAL_METRICS).length,
      softTissueCount: Object.keys(catalogMod.SOFT_TISSUE_METRICS).length,
      affectedByACount: affectedByA.length,
      affectedByASample: affectedByA.slice(0, 8),
      unaffectedCount: algo.CANONICAL_METRIC_IDS.length - affectedByA.length,
      aMovedDeltaPx: 18,
      beforeMoveA: {
        sna: getMetricValue(baseSnapshot, "skeletal.sna"),
        anb: getMetricValue(baseSnapshot, "skeletal.anb"),
        ptmA: getMetricValue(baseSnapshot, "skeletal.ptm_a"),
        wits: getMetricValue(baseSnapshot, "skeletal.wits"),
        snLength: getMetricValue(baseSnapshot, "skeletal.s_n"),
        u1L1: getMetricValue(baseSnapshot, "dental.u1_l1"),
      },
      afterMoveA: {
        sna: getMetricValue(shiftedASnapshot, "skeletal.sna"),
        anb: getMetricValue(shiftedASnapshot, "skeletal.anb"),
        ptmA: getMetricValue(shiftedASnapshot, "skeletal.ptm_a"),
        wits: getMetricValue(shiftedASnapshot, "skeletal.wits"),
        snLength: getMetricValue(shiftedASnapshot, "skeletal.s_n"),
        u1L1: getMetricValue(shiftedASnapshot, "dental.u1_l1"),
      },
      referencePreservedSn: baseSnapshot.metrics["skeletal.s_n"] === shiftedASnapshot.metrics["skeletal.s_n"],
      referencePreservedU1L1: baseSnapshot.metrics["dental.u1_l1"] === shiftedASnapshot.metrics["dental.u1_l1"],
      missingABOutcome: {
        kind: missingABSnapshot.metrics["skeletal.anb"]?.outcome.kind ?? "missing-landmarks",
        missing: missingABSnapshot.metrics["skeletal.anb"]?.outcome.missing ?? ["A", "B"],
        interpretation: missingAnbRow?.interpretation ?? "缺少标志点: A, B",
      },
    }

    // Chapter 6: Left vs Right Orientation Parity
    const mirroredPoints = samplePoints.map((pt) => ({
      name: pt.name,
      gps: [mirrorX(pt.gps[0]), pt.gps[1]],
    }))
    const leftSnapshot = engine.evaluate({
      points: mirroredPoints,
      calibration: baseCalibration,
      orientation: "left",
      includeOverlays: true,
    })

    const leftReports = engine.getAllMethodReports(leftSnapshot)
    let matchedRows = 0
    let totalCheckedRows = 0
    for (let i = 0; i < allReports.length; i += 1) {
      const rightRows = allReports[i].rows
      const leftRows = leftReports[i].rows
      for (let j = 0; j < rightRows.length; j += 1) {
        totalCheckedRows += 1
        if (rightRows[j].value === leftRows[j].value) {
          matchedRows += 1
        }
      }
    }

    const parityMetricIds = [
      { id: "skeletal.sna", label: "SNA", unit: "°" },
      { id: "skeletal.anb", label: "ANB", unit: "°" },
      { id: "skeletal.wits", label: "Wits", unit: "mm" },
      { id: "soft_tissue.ul_ep", label: "UL-EP", unit: "mm" },
      { id: "soft_tissue.ll_ep", label: "LL-EP", unit: "mm" },
      { id: "soft_tissue.z_angle", label: "Z-Angle", unit: "°" },
      { id: "dental.overjet", label: "Overjet", unit: "mm" },
      { id: "skeletal.fh_mp.go1_me", label: "FH-MP", unit: "°" },
    ]

    const orientation = {
      matchedRows,
      totalCheckedRows,
      parityMetrics: parityMetricIds.map((item) => {
        const rightVal = getMetricValue(baseSnapshot, item.id)
        const leftVal = getMetricValue(leftSnapshot, item.id)
        return {
          label: item.label,
          unit: item.unit,
          right: rightVal,
          left: leftVal,
          delta: rightVal !== null && leftVal !== null ? round(Math.abs(rightVal - leftVal), 2) : 0,
        }
      }),
    }

    // Chapter 7: 13 Clinical Protocols + Adult vs Mixed-Dentition Norms
    const protocolsSummary = allReports.map((rep) => {
      let skeletal = 0
      let dental = 0
      let softTissue = 0
      for (const row of rep.rows) {
        if (row.category === "skeletal") skeletal += 1
        else if (row.category === "dental") dental += 1
        else softTissue += 1
      }
      return {
        id: rep.methodId,
        label: rep.label,
        rowCount: rep.rows.length,
        skeletal,
        dental,
        softTissue,
      }
    })

    const mixedReport = engine.getMethodReport(baseSnapshot, "WestChina", {
      normSetId: "mixed-dentition",
    })

    const normComparisonKeys = ["SNA&deg", "SNB&deg", "ANB&deg", "FH-MP&deg"]
    const normComparison = normComparisonKeys.map((key) => {
      const adultRow = findRow(westChinaReport, key)
      const childRow = findRow(mixedReport, key)
      return {
        key,
        label: adultRow?.label ?? key,
        value: adultRow?.value ?? "-",
        adult: {
          standardText: adultRow?.standardText ?? "-",
          status: adultRow?.status ?? "normal",
          interpretation: adultRow?.interpretation ?? "",
        },
        child: {
          standardText: childRow?.standardText ?? "-",
          status: childRow?.status ?? "normal",
          interpretation: childRow?.interpretation ?? "",
        },
      }
    })

    const protocols = {
      count: protocolsSummary.length,
      summary: protocolsSummary,
      westChinaVsSh9: {
        fhMpWestChina: findRow(westChinaReport, "FH-MP&deg"),
        fhMpSh9: findRow(sh9Report, "FH-MP&deg"),
        ratioWestChina: findRow(westChinaReport, "S-Go/N-Me&rate"),
        ratioSh9: findRow(sh9Report, "S-Go/N-Me&rate"),
        sh9AlfhPlfh: findRow(sh9Report, "ALFH/PLFH&rate"),
        doctorLeeCount: doctorLeeReport.rows.length,
        doctorLeeAnsFh: findRow(doctorLeeReport, "ANS-FH&mm"),
      },
      normComparison,
    }

    // Chapter 8: Finale skeletal class live demo (Baseline vs Class II vs Class III)
    const classIISnap = engine.updateLandmark(baseSnapshot, "A", {
      x: coordMap.A.x + 22,
      y: coordMap.A.y,
    })
    const classIIReport = engine.getMethodReport(classIISnap, "WestChina")

    let classIIISnap = engine.updateLandmark(baseSnapshot, "B", {
      x: coordMap.B.x + 20,
      y: coordMap.B.y,
    })
    classIIISnap = engine.updateLandmark(classIIISnap, "Pog", {
      x: coordMap.Pog.x + 24,
      y: coordMap.Pog.y,
    })
    const classIIIReport = engine.getMethodReport(classIIISnap, "WestChina")

    const finale = {
      baseline: {
        label: "基准骨性 I 类",
        sna: findRow(westChinaReport, "SNA&deg"),
        snb: findRow(westChinaReport, "SNB&deg"),
        anb: findRow(westChinaReport, "ANB&deg"),
        aPos: coordMap.A,
        bPos: coordMap.B,
        pogPos: coordMap.Pog,
      },
      classII: {
        label: "A 点前移 +22px → 骨性 II 类",
        sna: findRow(classIIReport, "SNA&deg"),
        snb: findRow(classIIReport, "SNB&deg"),
        anb: findRow(classIIReport, "ANB&deg"),
        aPos: classIISnap.coordinates.A,
        bPos: classIISnap.coordinates.B,
        pogPos: classIISnap.coordinates.Pog,
      },
      classIII: {
        label: "B / Pog 前移 → 骨性 III 类",
        sna: findRow(classIIIReport, "SNA&deg"),
        snb: findRow(classIIIReport, "SNB&deg"),
        anb: findRow(classIIIReport, "ANB&deg"),
        aPos: classIIISnap.coordinates.A,
        bPos: classIIISnap.coordinates.B,
        pogPos: classIIISnap.coordinates.Pog,
      },
    }

    const payload = {
      generatedAt: "deterministic-fixture-build",
      totalDurationSec: storyboardMod.TOTAL_DURATION_SEC,
      chapters: storyboardMod.CHAPTERS,
      landmarkCounts,
      landmarks,
      coordMap,
      contoursRight: buildContourStrings(coordMap, false),
      contoursLeft: buildContourStrings(coordMap, true),
      calibration: {
        baselineMmPerPx: DEFAULT_BASELINE_MM_PER_PX,
        rulerPxDist,
        ruler1: coordMap.ruler1,
        ruler2: coordMap.ruler2,
        sweep: calibrationSweep,
        tiltDemo: {
          tiltDeg,
          demoLenPx,
          tiltDx,
          tiltDy,
          trueMmPerPx,
          naiveMmPerPx,
          overestimatePct: tiltOverestimatePct,
        },
      },
      planes,
      primitives,
      dag,
      orientation,
      protocols,
      finale,
    }

    const assetsDir = path.join(appDir, "assets")
    await mkdir(assetsDir, { recursive: true })
    const outputPath = path.join(assetsDir, "ceph-data.js")
    const jsOutput = `// Auto-generated by apps/hyperframes/scripts/build-data.mjs from real @ceph/algorithms\nwindow.CEPH_EXPLAINER_DATA = ${JSON.stringify(payload, null, 2)}\n`
    await writeFile(outputPath, jsOutput, "utf8")

    console.log(
      `Generated ${outputPath} (${landmarks.length} landmarks, ${dag.canonicalCount} canonical metrics, ${protocols.count} protocols, ${dag.totalProtocolRows} rows, parity ${orientation.matchedRows}/${orientation.totalCheckedRows})`,
    )
  } finally {
    await server.close()
  }
}

await main()
