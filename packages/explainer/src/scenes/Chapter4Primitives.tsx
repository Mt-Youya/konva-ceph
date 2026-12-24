import type { CSSProperties } from "react"

import type { AnalysisSnapshot, LandmarkId, Point2D } from "@ceph/algorithms"
import { distanceBetweenPoints, lineIntersection, midpoint, projectPointOntoLine } from "@ceph/canvas-kit"

import { BASE_SNAPSHOT, clamp, easeInOutCubic, easeOutCubic, getLandmarkCoord, lerp, segProgress } from "../simulation"
import { describeAngleArc, SkullStage } from "./SkullStage"

export interface ChapterSceneProps {
  readonly localSec: number
  readonly durationSec: number
}

const MONO_FONT = "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
const SANS_FONT = "Inter, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif"

const ROOT: CSSProperties = {
  width: "100%",
  height: "100%",
  display: "flex",
  gap: 24,
  padding: 24,
  boxSizing: "border-box",
  background: "#090D14",
  color: "#F8FAFC",
  fontFamily: SANS_FONT,
  overflow: "hidden",
}
const STAGE: CSSProperties = {
  flex: "0 0 59%",
  minWidth: 0,
  minHeight: 0,
  position: "relative",
  borderRadius: 18,
  overflow: "hidden",
  border: "1px solid rgba(148,163,184,0.22)",
  background: "#090D14",
  display: "grid",
}
const SIDE: CSSProperties = {
  flex: "1 1 41%",
  minWidth: 0,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  gap: 16,
  overflow: "hidden",
}
const CARD: CSSProperties = {
  background: "#0F172A",
  border: "1px solid rgba(148,163,184,0.18)",
  borderRadius: 16,
  padding: "16px 20px",
}
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
const MONO: CSSProperties = { fontFamily: MONO_FONT, fontVariantNumeric: "tabular-nums" }

interface PrimitiveSpec {
  readonly index: number
  readonly id: string
  readonly cn: string
  readonly color: string
  readonly formula: string
  readonly expr: string
}

const PRIMITIVES: readonly PrimitiveSpec[] = [
  {
    index: 1,
    id: "angle-between-lines",
    cn: "两线夹角",
    color: "#38BDF8",
    formula: "θ = arccos((v₁ · v₂) / (|v₁||v₂|))",
    expr: "angleBetweenLines(P.NS, P.NA)",
  },
  {
    index: 2,
    id: "angle-anterior-projection",
    cn: "最前突点夹角",
    color: "#34D399",
    formula: "winner = argmax_x(proj(UL', FH), proj(LL', FH))",
    expr: 'angleAnteriorProjection("LLprime", "ULprime", "Pogprime", P.HF)',
  },
  {
    index: 3,
    id: "distance-points",
    cn: "两点直线距离",
    color: "#F59E0B",
    formula: "d = mmPerPx · √((x₂ - x₁)² + (y₂ - y₁)²)",
    expr: 'distancePoints("Ar", CONSTRUCTED_GO)',
  },
  {
    index: 4,
    id: "distance-point-to-line",
    cn: "点到线有符号垂距",
    color: "#A78BFA",
    formula: "d = sign(cross(P - A, B - A)) · |P - proj(P, AB)|",
    expr: 'distanceToLine("LLprime", P.EP, true)',
  },
  {
    index: 5,
    id: "distance-projected-span",
    cn: "垂足投影跨度",
    color: "#38BDF8",
    formula: "span = mmPerPx · |proj(A, FH) - proj(Ptm, FH)|",
    expr: 'projectedSpan("Ptm", "A", P.FH)',
  },
  {
    index: 6,
    id: "distance-frame-delta",
    cn: "参考系横纵坐标差",
    color: "#FB7185",
    formula: "Δx' = rot_OP(A).x - rot_OP(B).x  |  Δy' = rot_OP(U1).y - rot_OP(L1).y",
    expr: 'frameDelta("U1", "L1", F.OP, "x" | "y")',
  },
  {
    index: 7,
    id: "ratio",
    cn: "缩放不变百分比",
    color: "#34D399",
    formula: "rate = 100 · (mmPerPx · N_px) / (mmPerPx · D_px)",
    expr: 'ratio(frameDelta("S","Go",F.FH,"y"), frameDelta("N","Me",F.FH,"y"))',
  },
  {
    index: 8,
    id: "derived",
    cn: "代数一致派生指标",
    color: "#F59E0B",
    formula: "ANB = round(SNA) - round(SNB)  |  Σ = ∠1 + ∠2 + ∠3",
    expr: 'derived("deg", deps, fn, { roundInputs: 2 })',
  },
]

const UNIFIED_SIX: readonly string[] = ["Wits", "Overjet", "Overbite", "A-Np / Pog-Np", "N-ANS", "S-Go 垂距"]

function readMetric(snapshot: AnalysisSnapshot, metricId: string): number {
  const outcome = snapshot.metrics[metricId]?.outcome
  return outcome?.kind === "ok" ? outcome.value : 0
}

function extendLine(from: Point2D, to: Point2D, padStart: number, padEnd: number) {
  const len = distanceBetweenPoints(from, to)
  if (len < 0.001) return { a: from, b: to }
  const ux = (to.x - from.x) / len
  const uy = (to.y - from.y) / len
  return {
    a: { x: from.x - ux * padStart, y: from.y - uy * padStart },
    b: { x: to.x + ux * padEnd, y: to.y + uy * padEnd },
  }
}

function getPrimIdx(localSec: number): number {
  if (localSec < 9) return 0
  if (localSec < 20) return 1
  if (localSec < 31) return 2
  if (localSec < 41) return 3
  if (localSec < 51) return 4
  if (localSec < 61) return 5
  if (localSec < 83) return 6
  if (localSec < 95) return 7
  return 8
}

function getHighlights(primIdx: number, localSec: number): readonly LandmarkId[] {
  if (primIdx === 8) return localSec < 102 ? ["S", "N", "A", "B"] : ["N", "S", "Ar", "Go2", "Me"]
  const table: readonly (readonly LandmarkId[])[] = [
    ["S", "N", "A", "B", "Po", "Or", "U1", "L1"],
    ["S", "N", "A", "B"],
    ["Po", "Or", "ULprime", "LLprime", "Pogprime"],
    ["S", "N", "Co", "Gn", "Ar", "Go2", "Go1", "Me"],
    ["Prn", "Pogprime", "ULprime", "LLprime"],
    ["Po", "Or", "Ptm", "A"],
    ["U6", "L6", "U1", "L1", "A", "B"],
    ["S", "Go", "N", "Me", "Po", "Or"],
  ]
  return table[primIdx] ?? table[0]
}

function SvgTag({
  x,
  y,
  text,
  color,
  anchor = "start",
  size = 12,
}: {
  readonly x: number
  readonly y: number
  readonly text: string
  readonly color: string
  readonly anchor?: "start" | "middle" | "end"
  readonly size?: number
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} fontWeight={700} fontFamily={MONO_FONT}>
      {text}
    </text>
  )
}

function pt(id: LandmarkId): Point2D {
  return getLandmarkCoord(BASE_SNAPSHOT, id)
}

function fmt(metricId: string): string {
  return readMetric(BASE_SNAPSHOT, metricId).toFixed(2)
}

function PrimitiveOverlay({ primIdx, localSec }: { readonly primIdx: number; readonly localSec: number }) {
  if (primIdx === 0) {
    const sn = extendLine(pt("S"), pt("N"), 30, 30)
    const fh = extendLine(pt("Po"), pt("Or"), 30, 50)
    const pogP = pt("Pogprime")
    const prn = pt("Prn")
    return (
      <g opacity={0.65}>
        <line x1={sn.a.x} y1={sn.a.y} x2={sn.b.x} y2={sn.b.y} stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 4" />
        <line x1={fh.a.x} y1={fh.a.y} x2={fh.b.x} y2={fh.b.y} stroke="#34D399" strokeWidth="2" strokeDasharray="5 4" />
        <line x1={pogP.x} y1={pogP.y} x2={prn.x} y2={prn.y} stroke="#A78BFA" strokeWidth="2" strokeDasharray="5 4" />
      </g>
    )
  }

  if (primIdx === 1 || (primIdx === 8 && localSec < 102)) {
    const ptS = pt("S")
    const ptN = pt("N")
    const ptA = pt("A")
    const ptB = pt("B")
    const t = primIdx === 1 ? easeOutCubic(segProgress(localSec, 9.2, 13.5)) : 1
    const snaArc = describeAngleArc(ptN, ptS, ptA, 48)
    const snbArc = describeAngleArc(ptN, ptS, ptB, 76)
    return (
      <g>
        <line x1={ptS.x} y1={ptS.y} x2={ptN.x} y2={ptN.y} stroke="#38BDF8" strokeWidth="2.8" />
        <line x1={ptN.x} y1={ptN.y} x2={ptA.x} y2={ptA.y} stroke="#F59E0B" strokeWidth="2.6" />
        <line x1={ptN.x} y1={ptN.y} x2={ptB.x} y2={ptB.y} stroke="#34D399" strokeWidth="2.6" />
        <path d={snaArc.path} fill="none" stroke="#F59E0B" strokeWidth="2.6" opacity={t} />
        <path d={snbArc.path} fill="none" stroke="#34D399" strokeWidth="2.6" opacity={t} />
        <SvgTag
          x={snaArc.labelPos.x - 16}
          y={snaArc.labelPos.y + 4}
          text={`SNA ${fmt("skeletal.sna")}°`}
          color="#F59E0B"
          size={13}
        />
        <SvgTag
          x={snbArc.labelPos.x - 18}
          y={snbArc.labelPos.y + 18}
          text={`SNB ${fmt("skeletal.snb")}°`}
          color="#34D399"
          size={13}
        />
      </g>
    )
  }

  if (primIdx === 2) {
    const [ptPo, ptOr, ptUL, ptLL, ptPogP] = [pt("Po"), pt("Or"), pt("ULprime"), pt("LLprime"), pt("Pogprime")]
    const fh = extendLine(ptPo, ptOr, 30, 120)
    const projUL = projectPointOntoLine(ptUL, ptPo, ptOr)
    const projLL = projectPointOntoLine(ptLL, ptPo, ptOr)
    const winner = projUL.x > projLL.x ? ptUL : ptLL
    const vertex = lineIntersection(winner, ptPogP, ptPo, ptOr) ?? (projUL.x > projLL.x ? projUL : projLL)
    const zArc = describeAngleArc(vertex, ptPo, ptPogP, 42)
    return (
      <g>
        <line x1={fh.a.x} y1={fh.a.y} x2={fh.b.x} y2={fh.b.y} stroke="#34D399" strokeWidth="2.4" />
        <line
          x1={ptUL.x}
          y1={ptUL.y}
          x2={projUL.x}
          y2={projUL.y}
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <line
          x1={ptLL.x}
          y1={ptLL.y}
          x2={projLL.x}
          y2={projLL.y}
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle cx={projUL.x} cy={projUL.y} r="3.5" fill="#38BDF8" />
        <circle cx={projLL.x} cy={projLL.y} r="3.5" fill="#94A3B8" />
        <circle
          cx={winner.x}
          cy={winner.y}
          r="12"
          fill="#34D399"
          fillOpacity="0.22"
          stroke="#34D399"
          strokeWidth="1.8"
        />
        <line x1={vertex.x} y1={vertex.y} x2={ptPogP.x} y2={ptPogP.y} stroke="#F59E0B" strokeWidth="2.8" />
        <path d={zArc.path} fill="none" stroke="#F59E0B" strokeWidth="2.6" />
        <SvgTag
          x={zArc.labelPos.x - 42}
          y={zArc.labelPos.y + 8}
          text={`Z-Angle ${fmt("soft_tissue.z_angle")}°`}
          color="#F59E0B"
          size={13}
        />
        <SvgTag x={winner.x + 14} y={winner.y - 4} text="最前突 ✓" color="#34D399" size={11} />
      </g>
    )
  }

  if (primIdx === 3) {
    const [ptS, ptN, ptCo, ptGn, ptAr, ptGo1] = [pt("S"), pt("N"), pt("Co"), pt("Gn"), pt("Ar"), pt("Go1")]
    const goStar = lineIntersection(ptAr, pt("Go2"), ptGo1, pt("Me")) ?? ptGo1
    return (
      <g>
        <line x1={ptS.x} y1={ptS.y} x2={ptN.x} y2={ptN.y} stroke="#38BDF8" strokeWidth="3" />
        <line x1={ptCo.x} y1={ptCo.y} x2={ptGn.x} y2={ptGn.y} stroke="#F59E0B" strokeWidth="3" />
        <line x1={ptAr.x} y1={ptAr.y} x2={goStar.x} y2={goStar.y} stroke="#FB7185" strokeWidth="3" />
        <circle cx={goStar.x} cy={goStar.y} r="5" fill="#FB7185" stroke="#090D14" strokeWidth="1.4" />
        <SvgTag
          x={(ptS.x + ptN.x) / 2}
          y={(ptS.y + ptN.y) / 2 - 10}
          text={`S-N ${fmt("skeletal.s_n")} mm`}
          color="#38BDF8"
          anchor="middle"
        />
        <SvgTag
          x={(ptCo.x + ptGn.x) / 2 + 12}
          y={(ptCo.y + ptGn.y) / 2 - 8}
          text={`Co-Gn ${fmt("skeletal.co_gn")} mm`}
          color="#F59E0B"
        />
        <SvgTag
          x={ptAr.x - 10}
          y={(ptAr.y + goStar.y) / 2}
          text={`PFH ${fmt("skeletal.tweed_pfh")} mm`}
          color="#FB7185"
          anchor="end"
        />
      </g>
    )
  }

  if (primIdx === 4) {
    const [ptPogP, ptPrn, ptUL, ptLL] = [pt("Pogprime"), pt("Prn"), pt("ULprime"), pt("LLprime")]
    const ep = extendLine(ptPogP, ptPrn, 28, 28)
    const footUL = projectPointOntoLine(ptUL, ptPogP, ptPrn)
    const footLL = projectPointOntoLine(ptLL, ptPogP, ptPrn)
    return (
      <g>
        <line x1={ep.a.x} y1={ep.a.y} x2={ep.b.x} y2={ep.b.y} stroke="#A78BFA" strokeWidth="2.8" />
        <line x1={ptUL.x} y1={ptUL.y} x2={footUL.x} y2={footUL.y} stroke="#38BDF8" strokeWidth="3" />
        <line x1={ptLL.x} y1={ptLL.y} x2={footLL.x} y2={footLL.y} stroke="#FB7185" strokeWidth="3" />
        <circle cx={footUL.x} cy={footUL.y} r="3.2" fill="#38BDF8" />
        <circle cx={footLL.x} cy={footLL.y} r="3.2" fill="#FB7185" />
        <SvgTag x={ep.b.x - 42} y={ep.b.y - 6} text="EP (Pog'→Prn)" color="#A78BFA" size={11} />
        <SvgTag
          x={ptUL.x - 98}
          y={ptUL.y + 4}
          text={`UL' ${fmt("soft_tissue.ul_ep")}mm (左−)`}
          color="#38BDF8"
          size={11}
        />
        <SvgTag
          x={ptLL.x - 105}
          y={ptLL.y + 4}
          text={`LL' +${fmt("soft_tissue.ll_ep")}mm (右+)`}
          color="#FB7185"
          size={11}
        />
      </g>
    )
  }

  if (primIdx === 5) {
    const [ptPo, ptOr, ptPtm, ptA] = [pt("Po"), pt("Or"), pt("Ptm"), pt("A")]
    const fh = extendLine(ptPo, ptOr, 30, 80)
    const footPtm = projectPointOntoLine(ptPtm, ptPo, ptOr)
    const footA = projectPointOntoLine(ptA, ptPo, ptOr)
    return (
      <g>
        <line x1={fh.a.x} y1={fh.a.y} x2={fh.b.x} y2={fh.b.y} stroke="#34D399" strokeWidth="2.2" />
        <line
          x1={ptPtm.x}
          y1={ptPtm.y}
          x2={footPtm.x}
          y2={footPtm.y}
          stroke="#38BDF8"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <line x1={ptA.x} y1={ptA.y} x2={footA.x} y2={footA.y} stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 3" />
        <line x1={footPtm.x} y1={footPtm.y} x2={footA.x} y2={footA.y} stroke="#F59E0B" strokeWidth="4" />
        <circle cx={footPtm.x} cy={footPtm.y} r="4.5" fill="#F59E0B" stroke="#090D14" strokeWidth="1.2" />
        <circle cx={footA.x} cy={footA.y} r="4.5" fill="#F59E0B" stroke="#090D14" strokeWidth="1.2" />
        <SvgTag
          x={(footPtm.x + footA.x) / 2}
          y={footPtm.y - 14}
          text={`Ptm-A = ${fmt("skeletal.ptm_a")} mm`}
          color="#F59E0B"
          anchor="middle"
          size={13}
        />
      </g>
    )
  }

  if (primIdx === 6) {
    const [ptU1, ptA, ptB] = [pt("U1"), pt("A"), pt("B")]
    const mid6 = midpoint(pt("U6"), pt("L6"))
    const mid1 = midpoint(ptU1, pt("L1"))
    const op = extendLine(mid6, mid1, 65, 65)
    const len = Math.max(0.001, Math.hypot(mid1.x - mid6.x, mid1.y - mid6.y))
    const nx = -(mid1.y - mid6.y) / len
    const ny = (mid1.x - mid6.x) / len
    const projA = projectPointOntoLine(ptA, mid6, mid1)
    const projB = projectPointOntoLine(ptB, mid6, mid1)
    return (
      <g>
        <line x1={op.a.x} y1={op.a.y} x2={op.b.x} y2={op.b.y} stroke="#F59E0B" strokeWidth="2.8" />
        <line
          x1={mid1.x - nx * 72}
          y1={mid1.y - ny * 72}
          x2={mid1.x + nx * 72}
          y2={mid1.y + ny * 72}
          stroke="#38BDF8"
          strokeWidth="1.8"
          strokeDasharray="5 4"
        />
        <line
          x1={ptA.x}
          y1={ptA.y}
          x2={projA.x}
          y2={projA.y}
          stroke="#FB7185"
          strokeWidth="1.8"
          strokeDasharray="3 3"
        />
        <line
          x1={ptB.x}
          y1={ptB.y}
          x2={projB.x}
          y2={projB.y}
          stroke="#FB7185"
          strokeWidth="1.8"
          strokeDasharray="3 3"
        />
        <line x1={projA.x} y1={projA.y} x2={projB.x} y2={projB.y} stroke="#FB7185" strokeWidth="4.2" />
        <SvgTag x={op.a.x} y={op.a.y - 10} text="OP 坐标系 X' 轴" color="#F59E0B" size={11} />
        <SvgTag x={mid1.x - nx * 76} y={mid1.y - ny * 76} text="Y'" color="#38BDF8" size={11} />
        <SvgTag
          x={projB.x - 16}
          y={projB.y + 20}
          text={`Wits ${fmt("skeletal.wits")}mm`}
          color="#FB7185"
          anchor="end"
          size={11}
        />
        <SvgTag
          x={ptU1.x + 12}
          y={ptU1.y - 8}
          text={`OJ ${fmt("dental.overjet")} / OB ${fmt("dental.overbite")}`}
          color="#34D399"
          size={11}
        />
      </g>
    )
  }

  if (primIdx === 7) {
    const [ptS, ptGo, ptN, ptMe] = [pt("S"), pt("Go"), pt("N"), pt("Me")]
    const fh = extendLine(pt("Po"), pt("Or"), 30, 65)
    return (
      <g>
        <line
          x1={fh.a.x}
          y1={fh.a.y}
          x2={fh.b.x}
          y2={fh.b.y}
          stroke="#94A3B8"
          strokeWidth="1.6"
          strokeDasharray="5 4"
        />
        <line x1={ptS.x} y1={ptS.y} x2={ptS.x} y2={ptGo.y} stroke="#34D399" strokeWidth="3.6" />
        <line x1={ptS.x} y1={ptGo.y} x2={ptGo.x} y2={ptGo.y} stroke="#34D399" strokeWidth="1.4" strokeDasharray="3 3" />
        <line x1={ptN.x + 18} y1={ptN.y} x2={ptN.x + 18} y2={ptMe.y} stroke="#38BDF8" strokeWidth="3.6" />
        <line
          x1={ptN.x}
          y1={ptN.y}
          x2={ptN.x + 18}
          y2={ptN.y}
          stroke="#38BDF8"
          strokeWidth="1.4"
          strokeDasharray="3 3"
        />
        <line
          x1={ptMe.x}
          y1={ptMe.y}
          x2={ptN.x + 18}
          y2={ptMe.y}
          stroke="#38BDF8"
          strokeWidth="1.4"
          strokeDasharray="3 3"
        />
        <SvgTag x={ptS.x - 10} y={(ptS.y + ptGo.y) / 2} text="S-Go 后面高" color="#34D399" anchor="end" />
        <SvgTag x={ptN.x + 26} y={(ptN.y + ptMe.y) / 2} text="N-Me 前面高" color="#38BDF8" />
      </g>
    )
  }

  const [ptN, ptS, ptAr, ptGo2, ptMe] = [pt("N"), pt("S"), pt("Ar"), pt("Go2"), pt("Me")]
  const a1 = describeAngleArc(ptS, ptN, ptAr, 34)
  const a2 = describeAngleArc(ptAr, ptS, ptGo2, 30)
  const a3 = describeAngleArc(ptGo2, ptAr, ptMe, 34)
  return (
    <g>
      <polyline
        points={`${ptN.x},${ptN.y} ${ptS.x},${ptS.y} ${ptAr.x},${ptAr.y} ${ptGo2.x},${ptGo2.y} ${ptMe.x},${ptMe.y}`}
        fill="none"
        stroke="#F59E0B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d={a1.path} fill="none" stroke="#38BDF8" strokeWidth="2.4" />
      <path d={a2.path} fill="none" stroke="#34D399" strokeWidth="2.4" />
      <path d={a3.path} fill="none" stroke="#FB7185" strokeWidth="2.4" />
      <SvgTag x={a1.labelPos.x - 4} y={a1.labelPos.y + 4} text={`${fmt("skeletal.n_s_ar")}°`} color="#38BDF8" />
      <SvgTag x={a2.labelPos.x - 24} y={a2.labelPos.y + 4} text={`${fmt("skeletal.s_ar_go2")}°`} color="#34D399" />
      <SvgTag x={a3.labelPos.x + 2} y={a3.labelPos.y + 6} text={`${fmt("skeletal.ar_go2_me")}°`} color="#FB7185" />
    </g>
  )
}

function getLiveSummary(primIdx: number, localSec: number) {
  const s = BASE_SNAPSHOT
  switch (primIdx) {
    case 1:
      return [
        { label: "SNA", value: `${readMetric(s, "skeletal.sna").toFixed(2)}°`, color: "#F59E0B" },
        { label: "SNB", value: `${readMetric(s, "skeletal.snb").toFixed(2)}°`, color: "#34D399" },
      ]
    case 2:
      return [
        { label: "Z-Angle (最前突唇)", value: `${readMetric(s, "soft_tissue.z_angle").toFixed(2)}°`, color: "#F59E0B" },
      ]
    case 3:
      return [
        { label: "S-N", value: `${readMetric(s, "skeletal.s_n").toFixed(2)} mm`, color: "#38BDF8" },
        { label: "Co-Gn", value: `${readMetric(s, "skeletal.co_gn").toFixed(2)} mm`, color: "#F59E0B" },
        { label: "PFH", value: `${readMetric(s, "skeletal.tweed_pfh").toFixed(2)} mm`, color: "#FB7185" },
      ]
    case 4:
      return [
        { label: "UL'-EP (左侧负)", value: `${readMetric(s, "soft_tissue.ul_ep").toFixed(2)} mm`, color: "#38BDF8" },
        { label: "LL'-EP (右侧正)", value: `+${readMetric(s, "soft_tissue.ll_ep").toFixed(2)} mm`, color: "#FB7185" },
      ]
    case 5:
      return [
        { label: "Ptm-A (FH 垂足跨度)", value: `${readMetric(s, "skeletal.ptm_a").toFixed(2)} mm`, color: "#F59E0B" },
      ]
    case 6:
      return [
        { label: "Wits (X')", value: `${readMetric(s, "skeletal.wits").toFixed(2)} mm`, color: "#FB7185" },
        { label: "Overjet (X')", value: `${readMetric(s, "dental.overjet").toFixed(2)} mm`, color: "#34D399" },
        { label: "Overbite (Y')", value: `${readMetric(s, "dental.overbite").toFixed(2)} mm`, color: "#38BDF8" },
      ]
    case 7:
      return [
        {
          label: "S-Go / N-Me",
          value: `${readMetric(s, "skeletal.s_go_n_me_ratio.fh_vertical").toFixed(2)}%`,
          color: "#34D399",
        },
      ]
    case 8:
      return localSec < 102
        ? [
            {
              label: "SNA - SNB = ANB",
              value: `${readMetric(s, "skeletal.sna").toFixed(2)}° - ${readMetric(s, "skeletal.snb").toFixed(2)}° = ${readMetric(s, "skeletal.anb").toFixed(2)}°`,
              color: "#F59E0B",
            },
          ]
        : [
            {
              label: "Jarabak 三角总和",
              value: `${readMetric(s, "skeletal.n_s_ar").toFixed(2)}° + ${readMetric(s, "skeletal.s_ar_go2").toFixed(2)}° + ${readMetric(s, "skeletal.ar_go2_me").toFixed(2)}° = ${readMetric(s, "skeletal.jarabak_sum").toFixed(2)}°`,
              color: "#F59E0B",
            },
          ]
    default:
      return [{ label: "算法收敛率", value: "25 旧公式 → 8 正交原语", color: "#F59E0B" }]
  }
}

export function Chapter4Primitives({ localSec, durationSec }: ChapterSceneProps) {
  const primIdx = getPrimIdx(localSec)
  const pct = clamp(localSec / Math.max(1, durationSec), 0, 1)
  const active = primIdx > 0 ? PRIMITIVES[primIdx - 1] : null
  const sweepIdx = primIdx === 0 ? Math.min(8, Math.floor(segProgress(localSec, 1, 8.5) * 8) + 1) : 0

  const epZoom =
    primIdx === 4
      ? clamp(easeInOutCubic(segProgress(localSec, 41, 43)) - easeInOutCubic(segProgress(localSec, 49.5, 51)), 0, 1)
      : 0
  const viewBox = `${lerp(250, 455, epZoom).toFixed(1)} ${lerp(155, 345, epZoom).toFixed(1)} ${lerp(495, 290, epZoom).toFixed(1)} ${lerp(520, 295, epZoom).toFixed(1)}`
  const cancelT = primIdx === 7 ? easeOutCubic(segProgress(localSec, 86, 90.5)) : 0
  const metrics = getLiveSummary(primIdx, localSec)
  const accent = active?.color ?? "#F59E0B"

  return (
    <div style={ROOT}>
      <div style={STAGE}>
        <SkullStage
          snapshot={BASE_SNAPSHOT}
          viewBox={viewBox}
          highlightedLandmarks={getHighlights(primIdx, localSec)}
          dimOthers={true}
          labelMode="highlighted"
        >
          <PrimitiveOverlay primIdx={primIdx} localSec={localSec} />
        </SkullStage>

        <div
          style={{
            position: "absolute",
            top: 18,
            left: 18,
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 16px",
            borderRadius: 12,
            background: "rgba(9,13,20,0.9)",
            border: `1px solid ${accent}66`,
          }}
        >
          <span
            style={{
              ...MONO,
              padding: "3px 9px",
              borderRadius: 7,
              background: `${accent}24`,
              color: accent,
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            {primIdx === 0 ? "8 PRIMITIVES" : `0${primIdx} / 08`}
          </span>
          <span style={{ fontSize: 16, fontWeight: 700 }}>
            {active ? `${active.cn} · ${active.id}` : "25 个医学公式 → 8 把正交几何尺"}
          </span>
        </div>

        {primIdx === 7 && (
          <div
            style={{
              ...ROW,
              ...MONO,
              position: "absolute",
              bottom: 18,
              left: 18,
              right: 18,
              padding: "14px 20px",
              borderRadius: 14,
              background: "rgba(9,13,20,0.93)",
              border: "1px solid rgba(52,211,153,0.48)",
              fontSize: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span>(</span>
              <span
                style={{
                  color: cancelT > 0.3 ? "#FB7185" : "#34D399",
                  textDecoration: cancelT > 0.45 ? "line-through" : "none",
                }}
              >
                mmPerPx
              </span>
              <span>· S-Go) / (</span>
              <span
                style={{
                  color: cancelT > 0.3 ? "#FB7185" : "#34D399",
                  textDecoration: cancelT > 0.45 ? "line-through" : "none",
                }}
              >
                mmPerPx
              </span>
              <span>· N-Me)</span>
            </div>
            <span style={{ fontSize: 24, fontWeight: 800, color: "#34D399" }}>
              {`= ${fmt("skeletal.s_go_n_me_ratio.fh_vertical")}%`}
            </span>
          </div>
        )}

        {primIdx === 6 && localSec >= 72 && (
          <div
            style={{
              position: "absolute",
              bottom: 18,
              left: 18,
              right: 18,
              padding: "14px 18px",
              borderRadius: 14,
              background: "rgba(9,13,20,0.93)",
              border: "1px solid rgba(251,113,133,0.45)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 700, color: "#FB7185" }}>
              1 个 distance-frame-delta 统一吸收 6 条旧公式
            </span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {UNIFIED_SIX.map((name) => (
                <span
                  key={name}
                  style={{
                    ...MONO,
                    padding: "4px 10px",
                    borderRadius: 7,
                    background: "rgba(251,113,133,0.14)",
                    border: "1px solid rgba(251,113,133,0.35)",
                    fontSize: 13,
                  }}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={SIDE}>
        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 6 }}>
            <span style={{ ...MONO, fontSize: 14, color: "#F59E0B", fontWeight: 700 }}>
              CH 04 · GEOMETRY / PRIMITIVES.TS
            </span>
            <span style={{ ...MONO, fontSize: 14, color: "#94A3B8" }}>{`${Math.round(pct * 100)}%`}</span>
          </div>
          <div style={{ fontSize: 23, fontWeight: 800, marginBottom: 8 }}>8 把正交几何尺统一 200 项临床指标</div>
          <div style={{ height: 5, borderRadius: 99, background: "rgba(148,163,184,0.16)", overflow: "hidden" }}>
            <div style={{ width: `${pct * 100}%`, height: "100%", background: "#F59E0B" }} />
          </div>
        </div>

        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 10 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: "#CBD5E1" }}>八大几何原语进度清单</span>
            <span style={{ ...MONO, fontSize: 14, fontWeight: 700, color: accent }}>
              {primIdx > 0 ? `ACTIVE #${primIdx}/8` : `PREVIEW #${sweepIdx}/8`}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {PRIMITIVES.map((spec) => {
              const isAct = primIdx === spec.index || (primIdx === 0 && sweepIdx === spec.index)
              const isDone = primIdx > spec.index
              return (
                <div
                  key={spec.id}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: isAct ? `${spec.color}20` : "#090D14",
                    border: `1px solid ${isAct ? spec.color : isDone ? "rgba(52,211,153,0.32)" : "rgba(148,163,184,0.14)"}`,
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    opacity: isAct || isDone || primIdx === 0 ? 1 : 0.45,
                  }}
                >
                  <span
                    style={{
                      ...MONO,
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      flexShrink: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 13,
                      fontWeight: 800,
                      background: isDone ? "rgba(52,211,153,0.22)" : `${spec.color}26`,
                      color: isDone ? "#34D399" : spec.color,
                    }}
                  >
                    {isDone ? "✓" : spec.index}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: isAct ? "#F8FAFC" : "#CBD5E1",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {spec.cn}
                    </div>
                    <div
                      style={{
                        ...MONO,
                        fontSize: 12,
                        color: "#94A3B8",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {spec.id}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div
          style={{
            ...CARD,
            flex: 1,
            minHeight: 0,
            borderColor: `${accent}55`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <div style={{ ...ROW, marginBottom: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: accent }}>
                {active ? `#${active.index} ${active.cn}` : "正交抽象 · 零重复几何内核"}
              </span>
              <span style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>BASE_SNAPSHOT</span>
            </div>
            <div
              style={{
                ...MONO,
                padding: "10px 14px",
                borderRadius: 10,
                background: "#090D14",
                border: "1px solid rgba(148,163,184,0.16)",
                fontSize: 13,
                lineHeight: 1.6,
                color: "#E2E8F0",
              }}
            >
              <div style={{ color: accent, fontWeight: 700 }}>
                {active ? active.formula : "MeasurementExpr = 8 Orthogonal Primitives"}
              </div>
              <div style={{ color: "#94A3B8", marginTop: 4 }}>
                {active ? active.expr : "125 Canonical Metrics · 13 Protocols · 200 Rows"}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {metrics.map((m) => (
              <div
                key={m.label}
                style={{
                  flex: "1 1 130px",
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#090D14",
                  border: `1px solid ${m.color}44`,
                }}
              >
                <div style={{ fontSize: 13, color: "#94A3B8", marginBottom: 3 }}>{m.label}</div>
                <div style={{ ...MONO, fontSize: 19, fontWeight: 800, color: m.color }}>{m.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
