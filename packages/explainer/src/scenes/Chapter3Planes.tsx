import type { CSSProperties } from "react"

import type { AnalysisSnapshot, LandmarkId, Point2D } from "@ceph/algorithms"
import { distanceBetweenPoints, lineIntersection, midpoint, rotatePointAroundDeg } from "@ceph/canvas-kit"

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
  gap: 18,
  overflow: "hidden",
}
const CARD: CSSProperties = {
  background: "#0F172A",
  border: "1px solid rgba(148,163,184,0.18)",
  borderRadius: 16,
  padding: "18px 22px",
}
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
const MONO: CSSProperties = { fontFamily: MONO_FONT, fontVariantNumeric: "tabular-nums" }

const AST_NODES = [
  { fn: "pt(id)", name: "原始标志点", desc: "强类型 LandmarkId 查找", color: "#38BDF8" },
  { fn: "mid(a, b)", name: "两点中点", desc: "构造咬合平面 OP", color: "#F59E0B" },
  { fn: "intersect(l1, l2)", name: "两线交点", desc: "构造虚拟下颌角 Go*", color: "#FB7185" },
  { fn: "proj(p, line)", name: "正交垂足", desc: "点到平面投影跨度", color: "#34D399" },
  { fn: "rot(p, pivot, deg)", name: "支点旋转", desc: "SN 顺时针 +7° 得 HP", color: "#A78BFA" },
] as const

function readMetric(snapshot: AnalysisSnapshot, metricId: string): number {
  const outcome = snapshot.metrics[metricId]?.outcome
  return outcome?.kind === "ok" ? outcome.value : 0
}

function extendSeg(from: Point2D, to: Point2D, padStart: number, padEnd: number) {
  const len = distanceBetweenPoints(from, to)
  if (len < 0.001) return { a: from, b: to }
  const ux = (to.x - from.x) / len
  const uy = (to.y - from.y) / len
  return {
    a: { x: from.x - ux * padStart, y: from.y - uy * padStart },
    b: { x: to.x + ux * padEnd, y: to.y + uy * padEnd },
  }
}

function DrawLine({
  from,
  to,
  t,
  color,
  w = 2.8,
  dash,
  opacity = 1,
}: {
  readonly from: Point2D
  readonly to: Point2D
  readonly t: number
  readonly color: string
  readonly w?: number
  readonly dash?: string
  readonly opacity?: number
}) {
  const p = clamp(t, 0, 1)
  if (p <= 0.001) return null
  const len = distanceBetweenPoints(from, to)
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
      strokeDasharray={dash ?? len}
      strokeDashoffset={dash ? 0 : len * (1 - p)}
      opacity={dash ? p * opacity : opacity}
    />
  )
}

function getStageIdx(localSec: number): number {
  if (localSec < 18) return 0
  if (localSec < 28) return 1
  if (localSec < 37) return 2
  if (localSec < 47) return 3
  if (localSec < 57) return 4
  if (localSec < 67) return 5
  return 6
}

function getHighlights(stageIdx: number): readonly LandmarkId[] {
  const table: readonly (readonly LandmarkId[])[] = [
    ["S", "N", "Po", "Or", "U6", "L6", "U1", "L1", "Ar", "Go2", "Go1", "Me"],
    ["S", "N"],
    ["Po", "Or", "S", "N"],
    ["U6", "L6", "U1", "L1"],
    ["S", "N"],
    ["Ar", "Go2", "Go1", "Me"],
    ["Po", "Or", "S", "N", "Go", "Go1", "Me", "Gn"],
  ]
  return table[stageIdx] ?? table[0]
}

function getAstReadout(stageIdx: number) {
  switch (stageIdx) {
    case 1:
      return {
        title: "SN · 前颅底零刻度线",
        accent: "#38BDF8",
        lines: ['ANATOMICAL_PLANES.SN = line("S", "N")'],
        note: "蝶鞍中心 S 至鼻根点 N，颅底变化最小，是最核心的基准零线。",
      }
    case 2:
      return {
        title: "FH · 眼耳天然水平面",
        accent: "#34D399",
        lines: ['ANATOMICAL_PLANES.FH = line("Po", "Or")'],
        note: "连接耳点 Po 与眶点 Or，自然平视时与地面平行，常用作天然 X 轴。",
      }
    case 3:
      return {
        title: "OP · 中点构造咬合平面",
        accent: "#F59E0B",
        lines: ['const M6 = mid("U6", "L6")', 'const M1 = mid("U1", "L1")', "ANATOMICAL_PLANES.OP = line(M6, M1)"],
        note: "分别取磨牙与切牙两组中点连线构成等分咬合平面 OP。",
      }
    case 4:
      return {
        title: "HP · Burstone 旋转水平面",
        accent: "#A78BFA",
        lines: ['ANATOMICAL_PLANES.HP = line(rot("S", "N", 7), "N")'],
        note: "以鼻根 N 为圆心将 SN 顺时针旋转 +7°，耳点模糊时精确替代 FH。",
      }
    case 5:
      return {
        title: "CONSTRUCTED_GO · 切线交点",
        accent: "#FB7185",
        lines: [
          'const RAMUS = line("Ar", "Go2")',
          'const MP    = line("Go1", "Me")',
          "CONSTRUCTED_GO = intersect(RAMUS, MP)",
        ],
        note: "延长升支与下颌底缘切线相交得虚拟下颌角 Go*；平行时返回退化态。",
      }
    case 6:
      return {
        title: "显式区分三大流派下颌平面",
        accent: "#38BDF8",
        lines: [
          'MP_GO1_ME: line("Go1", "Me") // 华西 · Downs · Tweed',
          'MP_GO_ME:  line("Go",  "Me") // 上海九院',
          'MP_GO_GN:  line("Go",  "Gn") // Steiner',
        ],
        note: "显式命名彻底消除跨流派混淆，同一患者三种角度透明可见。",
      }
    default:
      return {
        title: "构造几何抽象语法树 AST",
        accent: "#60A5FA",
        lines: ["PointExpr = pt | mid | intersect | proj | rot", "LineExpr  = line(PointExpr, PointExpr)"],
        note: "用强类型 AST 替代无名字符串数组，像搭乐高一样声明解剖蓝图。",
      }
  }
}

export function Chapter3Planes({ localSec, durationSec }: ChapterSceneProps) {
  const stageIdx = getStageIdx(localSec)
  const pct = clamp(localSec / Math.max(1, durationSec), 0, 1)

  const ptS = getLandmarkCoord(BASE_SNAPSHOT, "S")
  const ptN = getLandmarkCoord(BASE_SNAPSHOT, "N")
  const ptPo = getLandmarkCoord(BASE_SNAPSHOT, "Po")
  const ptOr = getLandmarkCoord(BASE_SNAPSHOT, "Or")
  const ptU6 = getLandmarkCoord(BASE_SNAPSHOT, "U6")
  const ptL6 = getLandmarkCoord(BASE_SNAPSHOT, "L6")
  const ptU1 = getLandmarkCoord(BASE_SNAPSHOT, "U1")
  const ptL1 = getLandmarkCoord(BASE_SNAPSHOT, "L1")
  const ptAr = getLandmarkCoord(BASE_SNAPSHOT, "Ar")
  const ptGo2 = getLandmarkCoord(BASE_SNAPSHOT, "Go2")
  const ptGo1 = getLandmarkCoord(BASE_SNAPSHOT, "Go1")
  const ptGo = getLandmarkCoord(BASE_SNAPSHOT, "Go")
  const ptMe = getLandmarkCoord(BASE_SNAPSHOT, "Me")
  const ptGn = getLandmarkCoord(BASE_SNAPSHOT, "Gn")

  const mid6 = midpoint(ptU6, ptL6)
  const mid1 = midpoint(ptU1, ptL1)
  const goStar = lineIntersection(ptAr, ptGo2, ptGo1, ptMe) ?? ptGo1

  const snT = localSec >= 18 ? easeOutCubic(segProgress(localSec, 18.2, 23.5)) : 0
  const fhT = localSec >= 28 ? easeOutCubic(segProgress(localSec, 28.2, 33.5)) : 0
  const opMidT = localSec >= 37 ? easeOutCubic(segProgress(localSec, 37.2, 40.8)) : 0
  const opLineT = localSec >= 40.5 ? easeOutCubic(segProgress(localSec, 40.8, 45.2)) : 0
  const hpDeg = localSec >= 47 ? 7 * easeInOutCubic(segProgress(localSec, 48.0, 53.5)) : 0
  const hpRotS = rotatePointAroundDeg(ptS, ptN, hpDeg)
  const goExtT = localSec >= 57 ? easeOutCubic(segProgress(localSec, 57.5, 62.5)) : 0
  const goBloom = localSec >= 62 ? easeOutCubic(segProgress(localSec, 62.2, 65.5)) : 0
  const mp1T = localSec >= 67 ? easeOutCubic(segProgress(localSec, 67.2, 70.5)) : 0
  const mp2T = localSec >= 70.5 ? easeOutCubic(segProgress(localSec, 70.5, 73.8)) : 0
  const mp3T = localSec >= 73.8 ? easeOutCubic(segProgress(localSec, 73.8, 77.0)) : 0

  const snExt = extendSeg(ptS, ptN, 48, 52)
  const fhExt = extendSeg(ptPo, ptOr, 45, 72)
  const opExt = extendSeg(mid6, mid1, 55, 58)
  const hpExt = extendSeg(hpRotS, ptN, 52, 56)
  const mp1Ext = extendSeg(ptGo1, ptMe, 48, 36)
  const mp2Ext = extendSeg(ptGo, ptMe, 34, 36)
  const mp3Ext = extendSeg(ptGo, ptGn, 34, 34)
  const hpArc = describeAngleArc(ptN, ptS, hpRotS, 86)

  const snFhDeg = readMetric(BASE_SNAPSHOT, "skeletal.sn_fh")
  const opSnDeg = readMetric(BASE_SNAPSHOT, "dental.op_sn")
  const pfhMm = readMetric(BASE_SNAPSHOT, "skeletal.tweed_pfh")
  const fhMpWc = readMetric(BASE_SNAPSHOT, "skeletal.fh_mp.go1_me")
  const fhMpSh9 = readMetric(BASE_SNAPSHOT, "skeletal.fh_mp.go_me")
  const goGnSn = readMetric(BASE_SNAPSHOT, "skeletal.go_gn_sn")

  const mpZoom = localSec >= 67 ? easeInOutCubic(segProgress(localSec, 67, 72)) : 0
  const viewBox = `${lerp(250, 310, mpZoom).toFixed(1)} ${lerp(155, 240, mpZoom).toFixed(1)} ${lerp(495, 385, mpZoom).toFixed(1)} ${lerp(520, 415, mpZoom).toFixed(1)}`
  const ast = getAstReadout(stageIdx)

  const ledger = [
    { stage: 1, id: "SN", desc: "前颅底平面 (S → N)", metric: `SN-FH ${snFhDeg.toFixed(2)}°`, color: "#38BDF8" },
    { stage: 2, id: "FH", desc: "眼耳水平面 (Po → Or)", metric: "天然水平 X 轴", color: "#34D399" },
    {
      stage: 3,
      id: "OP",
      desc: "咬合平面 mid(U6,L6)→mid(U1,L1)",
      metric: `OP-SN ${opSnDeg.toFixed(2)}°`,
      color: "#F59E0B",
    },
    { stage: 4, id: "HP", desc: "Burstone 水平面 (SN + 7°)", metric: "+7.0° 绕 N 旋转", color: "#A78BFA" },
    { stage: 5, id: "Go*", desc: "构造交点 CONSTRUCTED_GO", metric: `PFH ${pfhMm.toFixed(2)} mm`, color: "#FB7185" },
    {
      stage: 6,
      id: "3×MP",
      desc: "华西 / 九院 / Steiner 下颌平面",
      metric: `${fhMpWc.toFixed(2)}° / ${fhMpSh9.toFixed(2)}° / ${goGnSn.toFixed(1)}°`,
      color: "#38BDF8",
    },
  ] as const

  return (
    <div style={ROOT}>
      <div style={STAGE}>
        <SkullStage
          snapshot={BASE_SNAPSHOT}
          viewBox={viewBox}
          highlightedLandmarks={getHighlights(stageIdx)}
          dimOthers={true}
          labelMode="highlighted"
        >
          {snT > 0 && (
            <g>
              <DrawLine
                from={snExt.a}
                to={snExt.b}
                t={snT}
                color="#38BDF8"
                w={stageIdx === 1 || stageIdx === 4 ? 3 : 1.7}
                dash={stageIdx === 4 ? "6 4" : undefined}
                opacity={stageIdx === 1 ? 1 : stageIdx === 4 ? 0.7 : 0.45}
              />
              {stageIdx === 1 && (
                <text
                  x={snExt.a.x + 8}
                  y={snExt.a.y - 8}
                  fill="#38BDF8"
                  fontSize="13"
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                >
                  SN (S → N)
                </text>
              )}
            </g>
          )}
          {fhT > 0 && (
            <g>
              <DrawLine
                from={fhExt.a}
                to={fhExt.b}
                t={fhT}
                color="#34D399"
                w={stageIdx === 2 ? 3 : stageIdx === 6 ? 2.1 : 1.6}
                opacity={stageIdx === 2 ? 1 : stageIdx === 6 ? 0.75 : 0.35}
              />
              {(stageIdx === 2 || stageIdx === 6) && (
                <text
                  x={fhExt.a.x + 6}
                  y={fhExt.a.y - 8}
                  fill="#34D399"
                  fontSize="12"
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                >
                  FH (Po → Or)
                </text>
              )}
            </g>
          )}
          {opMidT > 0 && (
            <g opacity={stageIdx === 3 ? 1 : 0.25}>
              <line
                x1={ptU6.x}
                y1={ptU6.y}
                x2={ptL6.x}
                y2={ptL6.y}
                stroke="#F59E0B"
                strokeWidth="1.6"
                strokeDasharray="3 3"
                opacity={opMidT}
              />
              <line
                x1={ptU1.x}
                y1={ptU1.y}
                x2={ptL1.x}
                y2={ptL1.y}
                stroke="#F59E0B"
                strokeWidth="1.6"
                strokeDasharray="3 3"
                opacity={opMidT}
              />
              <circle cx={mid6.x} cy={mid6.y} r={5 * opMidT} fill="#F59E0B" stroke="#090D14" strokeWidth="1.4" />
              <circle
                cx={mid6.x}
                cy={mid6.y}
                r={11 * opMidT}
                fill="#F59E0B"
                fillOpacity="0.18"
                stroke="#F59E0B"
                strokeWidth="1"
              />
              <circle cx={mid1.x} cy={mid1.y} r={5 * opMidT} fill="#F59E0B" stroke="#090D14" strokeWidth="1.4" />
              <circle
                cx={mid1.x}
                cy={mid1.y}
                r={11 * opMidT}
                fill="#F59E0B"
                fillOpacity="0.18"
                stroke="#F59E0B"
                strokeWidth="1"
              />
              <DrawLine from={opExt.a} to={opExt.b} t={opLineT} color="#F59E0B" w={3} />
              {stageIdx === 3 && (
                <>
                  <text
                    x={mid6.x - 42}
                    y={mid6.y - 14}
                    fill="#F59E0B"
                    fontSize="11"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >
                    mid(U6,L6)
                  </text>
                  <text
                    x={mid1.x + 12}
                    y={mid1.y - 12}
                    fill="#F59E0B"
                    fontSize="11"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >
                    mid(U1,L1)
                  </text>
                  {opLineT > 0.7 && (
                    <text
                      x={opExt.a.x}
                      y={opExt.a.y + 18}
                      fill="#F59E0B"
                      fontSize="13"
                      fontWeight={700}
                      fontFamily={MONO_FONT}
                    >
                      OP · 咬合平面
                    </text>
                  )}
                </>
              )}
            </g>
          )}
          {stageIdx === 4 && (
            <g>
              <line
                x1={hpExt.a.x}
                y1={hpExt.a.y}
                x2={hpExt.b.x}
                y2={hpExt.b.y}
                stroke="#A78BFA"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx={hpRotS.x} cy={hpRotS.y} r="5" fill="#A78BFA" stroke="#090D14" strokeWidth="1.4" />
              {hpDeg > 0.4 && (
                <g>
                  <path d={hpArc.path} fill="none" stroke="#A78BFA" strokeWidth="2.4" />
                  <text
                    x={hpArc.labelPos.x - 24}
                    y={hpArc.labelPos.y + 4}
                    fill="#A78BFA"
                    fontSize="13"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >{`+${hpDeg.toFixed(1)}°`}</text>
                </g>
              )}
              <text
                x={hpExt.a.x + 6}
                y={hpExt.a.y - 10}
                fill="#A78BFA"
                fontSize="13"
                fontWeight={700}
                fontFamily={MONO_FONT}
              >
                HP = rot(S, N, +7°)
              </text>
            </g>
          )}
          {stageIdx === 5 && (
            <g>
              <line x1={ptAr.x} y1={ptAr.y} x2={ptGo2.x} y2={ptGo2.y} stroke="#38BDF8" strokeWidth="2.6" />
              <line x1={ptGo1.x} y1={ptGo1.y} x2={ptMe.x} y2={ptMe.y} stroke="#F59E0B" strokeWidth="2.6" />
              <line
                x1={ptGo2.x}
                y1={ptGo2.y}
                x2={lerp(ptGo2.x, goStar.x, goExtT)}
                y2={lerp(ptGo2.y, goStar.y, goExtT)}
                stroke="#38BDF8"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
              <line
                x1={ptGo1.x}
                y1={ptGo1.y}
                x2={lerp(ptGo1.x, goStar.x, goExtT)}
                y2={lerp(ptGo1.y, goStar.y, goExtT)}
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
              {goBloom > 0.01 && (
                <g opacity={goBloom}>
                  <circle
                    cx={goStar.x}
                    cy={goStar.y}
                    r={16 * goBloom}
                    fill="#FB7185"
                    fillOpacity="0.22"
                    stroke="#FB7185"
                    strokeWidth="1.6"
                  />
                  <circle cx={goStar.x} cy={goStar.y} r="5.5" fill="#FB7185" stroke="#090D14" strokeWidth="1.6" />
                  <line
                    x1={goStar.x - 10}
                    y1={goStar.y}
                    x2={goStar.x + 10}
                    y2={goStar.y}
                    stroke="#FB7185"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={goStar.x}
                    y1={goStar.y - 10}
                    x2={goStar.x}
                    y2={goStar.y + 10}
                    stroke="#FB7185"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={goStar.x - 118}
                    y={goStar.y + 14}
                    width="140"
                    height="24"
                    rx="6"
                    fill="rgba(9,13,20,0.92)"
                    stroke="#FB7185"
                    strokeWidth="1"
                  />
                  <text
                    x={goStar.x - 48}
                    y={goStar.y + 30}
                    textAnchor="middle"
                    fill="#FB7185"
                    fontSize="11"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >
                    CONSTRUCTED_GO
                  </text>
                </g>
              )}
            </g>
          )}
          {stageIdx === 6 && (
            <g>
              <DrawLine from={mp1Ext.a} to={mp1Ext.b} t={mp1T} color="#38BDF8" w={3} />
              <DrawLine from={mp2Ext.a} to={mp2Ext.b} t={mp2T} color="#FB7185" w={3} />
              <DrawLine from={mp3Ext.a} to={mp3Ext.b} t={mp3T} color="#F59E0B" w={3} />
              {mp1T > 0.7 && (
                <text
                  x={mp1Ext.b.x + 4}
                  y={mp1Ext.b.y + 16}
                  fill="#38BDF8"
                  fontSize="11"
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                >{`MP_GO1_ME · ${fhMpWc.toFixed(2)}°`}</text>
              )}
              {mp2T > 0.7 && (
                <text
                  x={mp2Ext.a.x - 52}
                  y={mp2Ext.a.y - 10}
                  fill="#FB7185"
                  fontSize="11"
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                >{`MP_GO_ME · ${fhMpSh9.toFixed(2)}°`}</text>
              )}
              {mp3T > 0.7 && (
                <text
                  x={mp3Ext.b.x + 4}
                  y={mp3Ext.b.y - 2}
                  fill="#F59E0B"
                  fontSize="11"
                  fontWeight={700}
                  fontFamily={MONO_FONT}
                >{`MP_GO_GN · ${goGnSn.toFixed(1)}°`}</text>
              )}
            </g>
          )}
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
            border: `1px solid ${ast.accent}66`,
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: ast.accent }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: "#E2E8F0" }}>{ast.title}</span>
        </div>

        {stageIdx === 6 && (
          <div
            style={{
              position: "absolute",
              bottom: 18,
              left: 18,
              right: 18,
              padding: "14px 18px",
              borderRadius: 14,
              background: "rgba(9,13,20,0.92)",
              border: "1px solid rgba(148,163,184,0.28)",
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 14,
            }}
          >
            {[
              { name: "华西 MP_GO1_ME", val: `FH-MP ${fhMpWc.toFixed(2)}°`, color: "#38BDF8" },
              { name: "九院 MP_GO_ME", val: `FH-MP ${fhMpSh9.toFixed(2)}°`, color: "#FB7185" },
              { name: "Steiner MP_GO_GN", val: `GoGn-SN ${goGnSn.toFixed(1)}°`, color: "#F59E0B" },
            ].map((school) => (
              <div key={school.name}>
                <div style={{ fontSize: 13, fontWeight: 700, color: school.color }}>{school.name}</div>
                <div style={{ ...MONO, fontSize: 18, fontWeight: 800, marginTop: 3 }}>{school.val}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={SIDE}>
        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 8 }}>
            <span style={{ ...MONO, fontSize: 14, color: "#60A5FA", fontWeight: 700 }}>
              CH 03 · GEOMETRY / PLANES.TS
            </span>
            <span style={{ ...MONO, fontSize: 14, color: "#94A3B8" }}>{`${Math.round(pct * 100)}%`}</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 10 }}>构造几何 AST 与解剖参考平面</div>
          <div style={{ height: 5, borderRadius: 99, background: "rgba(148,163,184,0.16)", overflow: "hidden" }}>
            <div style={{ width: `${pct * 100}%`, height: "100%", background: "#60A5FA" }} />
          </div>
        </div>

        <div style={{ ...CARD, borderColor: `${ast.accent}55` }}>
          <div style={{ ...ROW, marginBottom: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: ast.accent }}>{ast.title}</span>
            <span style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>Typed AST</span>
          </div>
          <div
            style={{
              ...MONO,
              padding: "12px 16px",
              borderRadius: 12,
              background: "#090D14",
              border: "1px solid rgba(148,163,184,0.16)",
              fontSize: 14,
              lineHeight: 1.7,
              color: "#E2E8F0",
              marginBottom: 10,
            }}
          >
            {ast.lines.map((lineText) => (
              <div key={lineText} style={{ whiteSpace: "pre-wrap" }}>
                {lineText}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 14, color: "#94A3B8", lineHeight: 1.55 }}>{ast.note}</div>
        </div>

        <div
          style={{
            ...CARD,
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          {stageIdx === 0 ? (
            <>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>五种一等构造点表达式</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {AST_NODES.map((node, idx) => {
                  const active = localSec >= 9 && idx === Math.min(4, Math.floor((localSec - 9) / 1.8))
                  return (
                    <div
                      key={node.fn}
                      style={{
                        ...ROW,
                        padding: "10px 14px",
                        borderRadius: 10,
                        background: active ? `${node.color}1C` : "#090D14",
                        border: `1px solid ${active ? node.color : "rgba(148,163,184,0.15)"}`,
                      }}
                    >
                      <span style={{ ...MONO, fontSize: 14, fontWeight: 700, color: node.color }}>{node.fn}</span>
                      <span style={{ fontSize: 14, color: "#CBD5E1" }}>{`${node.name} · ${node.desc}`}</span>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div style={ROW}>
                <span style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>解剖蓝图参考平面清单</span>
                <span style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>BASE_SNAPSHOT 实测</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {ledger.map((item) => {
                  const active = stageIdx === item.stage
                  const done = stageIdx > item.stage
                  return (
                    <div
                      key={item.id}
                      style={{
                        ...ROW,
                        padding: "9px 12px",
                        borderRadius: 10,
                        background: active ? `${item.color}1E` : "#090D14",
                        border: `1px solid ${active ? item.color : done ? "rgba(148,163,184,0.24)" : "rgba(148,163,184,0.1)"}`,
                        opacity: active || done ? 1 : 0.45,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                          style={{
                            ...MONO,
                            minWidth: 46,
                            textAlign: "center",
                            padding: "3px 6px",
                            borderRadius: 6,
                            background: `${item.color}24`,
                            color: item.color,
                            fontSize: 13,
                            fontWeight: 800,
                          }}
                        >
                          {item.id}
                        </span>
                        <span style={{ fontSize: 14, color: "#E2E8F0", fontWeight: active ? 700 : 500 }}>
                          {item.desc}
                        </span>
                      </div>
                      <span style={{ ...MONO, fontSize: 14, fontWeight: 700, color: item.color }}>{item.metric}</span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
