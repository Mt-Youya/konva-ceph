import type { CSSProperties } from "react"

import { LANDMARK_CATALOG } from "@ceph/algorithms"
import type { AnalysisSnapshot, LandmarkId, Point2D } from "@ceph/algorithms"
import { distanceBetweenPoints } from "@ceph/canvas-kit"

import {
  BASE_SNAPSHOT,
  clamp,
  countLandmarksByGroup,
  demoCephEngine,
  easeInOutCubic,
  easeOutCubic,
  getLandmarkCoord,
  LANDMARK_GROUP_COLORS,
  lerp,
  segProgress,
  SKULL_CONTOURS,
} from "../simulation"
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
const HUD: CSSProperties = {
  position: "absolute",
  top: 18,
  left: 18,
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "10px 16px",
  borderRadius: 12,
  background: "rgba(9,13,20,0.9)",
  border: "1px solid rgba(56,189,248,0.4)",
}

const GOLDEN_FIVE: readonly {
  readonly id: LandmarkId
  readonly cn: string
  readonly role: string
  readonly color: string
}[] = [
  { id: "S", cn: "蝶鞍中心", role: "颅底零点锚", color: "#38BDF8" },
  { id: "N", cn: "鼻根点", role: "前颅底基准", color: "#38BDF8" },
  { id: "A", cn: "上齿槽座点", role: "上颌前突指标", color: "#F59E0B" },
  { id: "B", cn: "下齿槽座点", role: "下颌前突指标", color: "#34D399" },
  { id: "Pog", cn: "颏前点", role: "下巴骨轮廓尖", color: "#A78BFA" },
]

const GROUP_META = [
  { key: "skeletal", label: "骨骼标志点", examples: "S, N, A, B, Pog, Go", color: LANDMARK_GROUP_COLORS.skeletal },
  { key: "dental", label: "牙齿标志点", examples: "U1, L1, U6, L6", color: LANDMARK_GROUP_COLORS.dental },
  {
    key: "soft-tissue",
    label: "软组织标志点",
    examples: "Prn, UL', LL', Pog'",
    color: LANDMARK_GROUP_COLORS["soft-tissue"],
  },
  { key: "calibration", label: "标尺校准点", examples: "ruler1, ruler2", color: LANDMARK_GROUP_COLORS.calibration },
] as const

const PIPELINE = [
  { tag: "L0", name: "58 点坐标", color: "#38BDF8" },
  { tag: "L1", name: "标尺 mmPerPx", color: "#34D399" },
  { tag: "L2", name: "平面+8原语", color: "#F59E0B" },
  { tag: "L3", name: "125节点DAG", color: "#FB7185" },
  { tag: "L4", name: "13学派200项", color: "#A78BFA" },
] as const

const GROUP_COUNTS = countLandmarksByGroup()
const TOTAL_LANDMARKS = Object.keys(LANDMARK_CATALOG).length

function readMetric(snapshot: AnalysisSnapshot, metricId: string): number {
  const outcome = snapshot.metrics[metricId]?.outcome
  return outcome?.kind === "ok" ? outcome.value : 0
}

function polyLen(ids: readonly LandmarkId[], snapshot: AnalysisSnapshot): number {
  let total = 0
  for (let i = 1; i < ids.length; i += 1) {
    total += distanceBetweenPoints(getLandmarkCoord(snapshot, ids[i - 1]), getLandmarkCoord(snapshot, ids[i]))
  }
  return total
}

function polyPts(ids: readonly LandmarkId[], snapshot: AnalysisSnapshot): string {
  return ids
    .map((id) => {
      const p = getLandmarkCoord(snapshot, id)
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
    })
    .join(" ")
}

function computeSweep(localSec: number) {
  if (localSec < 46 || localSec > 56.5) return { snapshot: BASE_SNAPSHOT, dxA: 0, dxPog: 0 }
  let dxA = 0
  let dxB = 0
  let dxPog = 0
  if (localSec < 49.5) {
    const t = easeInOutCubic(segProgress(localSec, 46.8, 49.5))
    dxA = lerp(0, 22, t)
    dxB = lerp(0, -10, t)
    dxPog = lerp(0, -14, t)
  } else if (localSec < 53.5) {
    const t = easeInOutCubic(segProgress(localSec, 50.0, 53.2))
    dxA = lerp(22, -8, t)
    dxB = lerp(-10, 18, t)
    dxPog = lerp(-14, 24, t)
  } else {
    const t = easeInOutCubic(segProgress(localSec, 53.8, 56.0))
    dxA = lerp(-8, 0, t)
    dxB = lerp(18, 0, t)
    dxPog = lerp(24, 0, t)
  }
  const baseA = getLandmarkCoord(BASE_SNAPSHOT, "A")
  const baseB = getLandmarkCoord(BASE_SNAPSHOT, "B")
  const basePog = getLandmarkCoord(BASE_SNAPSHOT, "Pog")
  let next = demoCephEngine.updateLandmark(BASE_SNAPSHOT, "A", { x: baseA.x + dxA, y: baseA.y })
  next = demoCephEngine.updateLandmark(next, "B", { x: baseB.x + dxB, y: baseB.y })
  next = demoCephEngine.updateLandmark(next, "Pog", { x: basePog.x + dxPog, y: basePog.y })
  return { snapshot: next, dxA, dxPog }
}

function classifyAnb(anb: number) {
  if (anb > 4.7) return { code: "CLASS II", title: "骨性 II 类", desc: "上颌前突 / 小下巴趋势", color: "#F59E0B" }
  if (anb < 0) return { code: "CLASS III", title: "骨性 III 类", desc: "下颌前突 / 地包天趋势", color: "#A78BFA" }
  return { code: "CLASS I", title: "骨性 I 类", desc: "上下颌矢状关系协调", color: "#34D399" }
}

function beatLabel(localSec: number): string {
  if (localSec < 9) return "软组织侧貌轮廓"
  if (localSec < 18) return "X 光骨性显影"
  if (localSec < 36) return "58 标志点星座图"
  if (localSec < 46) return "黄金五点核心骨架"
  if (localSec < 56) return "实时骨面型演进"
  return "catalog.json 单一数据源"
}

function AnimLine({
  from,
  to,
  t,
  color,
  w = 2.6,
  dash,
}: {
  readonly from: Point2D
  readonly to: Point2D
  readonly t: number
  readonly color: string
  readonly w?: number
  readonly dash?: string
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
      opacity={dash ? p : 0.95}
    />
  )
}

export function Chapter1Opening({ localSec, durationSec }: ChapterSceneProps) {
  const { snapshot, dxA, dxPog } = computeSweep(localSec)
  const isIntro = localSec < 18
  const softReveal = easeOutCubic(segProgress(localSec, 0.4, 7.8))
  const boneReveal = easeOutCubic(segProgress(localSec, 9.2, 16.5))
  const landmarkReveal = localSec < 18 ? 0 : easeOutCubic(segProgress(localSec, 18, 34))
  const inGolden = localSec >= 36 && localSec < 46
  const inSweep = localSec >= 46 && localSec < 56.5
  const inCatalog = localSec >= 56.5

  const highlighted: readonly LandmarkId[] = inGolden || inSweep ? ["S", "N", "A", "B", "Pog"] : []
  const ptS = getLandmarkCoord(snapshot, "S")
  const ptN = getLandmarkCoord(snapshot, "N")
  const ptA = getLandmarkCoord(snapshot, "A")
  const ptB = getLandmarkCoord(snapshot, "B")
  const ptPog = getLandmarkCoord(snapshot, "Pog")
  const lineT = inSweep ? 1 : easeOutCubic(segProgress(localSec, 36.5, 42.5))

  const sna = readMetric(snapshot, "skeletal.sna")
  const snb = readMetric(snapshot, "skeletal.snb")
  const anb = readMetric(snapshot, "skeletal.anb")
  const skel = classifyAnb(anb)
  const snaArc = describeAngleArc(ptN, ptS, ptA, 48)
  const snbArc = describeAngleArc(ptN, ptS, ptB, 72)

  const activeGroupIdx = localSec >= 27 && localSec < 36 ? Math.min(3, Math.floor((localSec - 27) / 2.25)) : -1
  const revealed = Math.round(TOTAL_LANDMARKS * landmarkReveal)
  const pct = clamp(localSec / Math.max(1, durationSec), 0, 1)
  const anbPct = clamp(((anb + 8) / 18) * 100, 4, 96)

  const softLen = polyLen(SKULL_CONTOURS.softProfile, snapshot)
  const mandLen = polyLen(SKULL_CONTOURS.mandible, snapshot)
  const maxLen = polyLen(SKULL_CONTOURS.maxilla, snapshot)
  const cranLen = polyLen(SKULL_CONTOURS.cranialBase, snapshot)

  return (
    <div style={ROOT}>
      <div style={STAGE}>
        <SkullStage
          snapshot={snapshot}
          showContours={!isIntro}
          landmarkReveal={landmarkReveal}
          highlightedLandmarks={highlighted}
          dimOthers={inGolden || inSweep}
          labelMode={inGolden || inSweep ? "highlighted" : inCatalog ? "key" : "none"}
        >
          {isIntro && (
            <g strokeLinecap="round" strokeLinejoin="round" fill="none">
              <polyline
                points={polyPts(SKULL_CONTOURS.softProfile, snapshot)}
                stroke="#FB7185"
                strokeWidth="3.2"
                strokeDasharray={softLen}
                strokeDashoffset={softLen * (1 - softReveal)}
                opacity={0.92}
              />
              {boneReveal > 0.01 && (
                <g opacity={boneReveal * 0.85}>
                  <polyline
                    points={polyPts(SKULL_CONTOURS.cranialBase, snapshot)}
                    stroke="#E8E2D5"
                    strokeWidth="2.2"
                    strokeDasharray={cranLen}
                    strokeDashoffset={cranLen * (1 - boneReveal)}
                  />
                  <polyline
                    points={polyPts(SKULL_CONTOURS.maxilla, snapshot)}
                    stroke="#E8E2D5"
                    strokeWidth="2.4"
                    strokeDasharray={maxLen}
                    strokeDashoffset={maxLen * (1 - boneReveal)}
                  />
                  <polyline
                    points={polyPts(SKULL_CONTOURS.mandible, snapshot)}
                    stroke="#E8E2D5"
                    strokeWidth="2.6"
                    strokeDasharray={mandLen}
                    strokeDashoffset={mandLen * (1 - boneReveal)}
                  />
                  <polyline
                    points={polyPts(SKULL_CONTOURS.upperIncisor, snapshot)}
                    stroke="#93C5FD"
                    strokeWidth="2.4"
                  />
                  <polyline
                    points={polyPts(SKULL_CONTOURS.lowerIncisor, snapshot)}
                    stroke="#93C5FD"
                    strokeWidth="2.4"
                  />
                  <polygon
                    points={polyPts(SKULL_CONTOURS.upperMolar, snapshot)}
                    stroke="#93C5FD"
                    fill="#60A5FA"
                    fillOpacity="0.16"
                    strokeWidth="1.4"
                  />
                  <polygon
                    points={polyPts(SKULL_CONTOURS.lowerMolar, snapshot)}
                    stroke="#93C5FD"
                    fill="#60A5FA"
                    fillOpacity="0.16"
                    strokeWidth="1.4"
                  />
                </g>
              )}
            </g>
          )}
          {(inGolden || inSweep) && (
            <g>
              <AnimLine from={ptS} to={ptN} t={lineT} color="#38BDF8" w={2.8} />
              <AnimLine from={ptN} to={ptA} t={lineT} color="#F59E0B" />
              <AnimLine from={ptN} to={ptB} t={lineT} color="#34D399" />
              <AnimLine from={ptN} to={ptPog} t={lineT} color="#A78BFA" w={1.6} dash="5 4" />
              {inSweep && (
                <g>
                  <path d={snaArc.path} fill="none" stroke="#F59E0B" strokeWidth="2.5" />
                  <path d={snbArc.path} fill="none" stroke="#34D399" strokeWidth="2.5" />
                  <text
                    x={snaArc.labelPos.x - 14}
                    y={snaArc.labelPos.y + 4}
                    fill="#F59E0B"
                    fontSize="13"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >
                    {`SNA ${sna.toFixed(1)}°`}
                  </text>
                  <text
                    x={snbArc.labelPos.x - 16}
                    y={snbArc.labelPos.y + 18}
                    fill="#34D399"
                    fontSize="13"
                    fontWeight={700}
                    fontFamily={MONO_FONT}
                  >
                    {`SNB ${snb.toFixed(1)}°`}
                  </text>
                  {Math.abs(dxA) > 1.5 && (
                    <line
                      x1={ptA.x - dxA}
                      y1={ptA.y}
                      x2={ptA.x}
                      y2={ptA.y}
                      stroke="#F59E0B"
                      strokeWidth="2.6"
                      strokeDasharray="3 2"
                    />
                  )}
                  {Math.abs(dxPog) > 1.5 && (
                    <line
                      x1={ptPog.x - dxPog}
                      y1={ptPog.y}
                      x2={ptPog.x}
                      y2={ptPog.y}
                      stroke="#A78BFA"
                      strokeWidth="2.6"
                      strokeDasharray="3 2"
                    />
                  )}
                </g>
              )}
            </g>
          )}
        </SkullStage>

        <div style={HUD}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#38BDF8" }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: "#E2E8F0" }}>{beatLabel(localSec)}</span>
          <span
            style={{ ...MONO, fontSize: 15, fontWeight: 700, color: "#38BDF8" }}
          >{`${revealed}/${TOTAL_LANDMARKS} pts`}</span>
        </div>

        {inSweep && (
          <div style={{ ...HUD, top: "auto", bottom: 18, borderColor: skel.color, padding: "12px 18px", gap: 14 }}>
            <span
              style={{
                ...MONO,
                padding: "5px 10px",
                borderRadius: 8,
                background: `${skel.color}22`,
                color: skel.color,
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {skel.code}
            </span>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{skel.title}</div>
              <div style={{ fontSize: 14, color: "#94A3B8" }}>{skel.desc}</div>
            </div>
            <span style={{ ...MONO, fontSize: 22, fontWeight: 700, color: skel.color }}>
              {`ANB ${anb >= 0 ? "+" : ""}${anb.toFixed(2)}°`}
            </span>
          </div>
        )}
      </div>

      <div style={SIDE}>
        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 8 }}>
            <span style={{ ...MONO, fontSize: 14, color: "#38BDF8", fontWeight: 700 }}>
              CH 01 · LANDMARKS / CATALOG.JSON
            </span>
            <span style={{ ...MONO, fontSize: 14, color: "#94A3B8" }}>{`${Math.round(pct * 100)}%`}</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 10 }}>侧位 X 光片 → 58 点几何星座</div>
          <div style={{ height: 5, borderRadius: 99, background: "rgba(148,163,184,0.16)", overflow: "hidden" }}>
            <div style={{ width: `${pct * 100}%`, height: "100%", background: "#38BDF8" }} />
          </div>
        </div>

        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 12 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>四大类解剖标志点</span>
            <span
              style={{ ...MONO, fontSize: 15, fontWeight: 700, color: "#38BDF8" }}
            >{`TOTAL = ${TOTAL_LANDMARKS}`}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {GROUP_META.map((g, idx) => {
              const active = activeGroupIdx === idx
              return (
                <div
                  key={g.key}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: active ? "rgba(56,189,248,0.14)" : "#090D14",
                    border: `1px solid ${active ? g.color : "rgba(148,163,184,0.16)"}`,
                  }}
                >
                  <div style={{ ...ROW, marginBottom: 4 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700 }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: g.color }} />
                      {g.label}
                    </span>
                    <span style={{ ...MONO, fontSize: 20, fontWeight: 800, color: g.color }}>
                      {GROUP_COUNTS[g.key] ?? 0}
                    </span>
                  </div>
                  <div style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>{g.examples}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div
          style={{ ...CARD, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}
        >
          {localSec < 36 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: "#CBD5E1" }}>为什么需要量化几何？</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: "rgba(251,113,133,0.08)",
                    border: "1px solid rgba(251,113,133,0.28)",
                  }}
                >
                  <div style={{ fontSize: 14, color: "#FB7185", fontWeight: 700, marginBottom: 6 }}>肉眼主观印象</div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: "#E2E8F0" }}>“嘴有点凸 / 下巴后缩”</div>
                  <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 6 }}>无法定量制定矫正移动方案</div>
                </div>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: "rgba(52,211,153,0.08)",
                    border: "1px solid rgba(52,211,153,0.32)",
                  }}
                >
                  <div style={{ fontSize: 14, color: "#34D399", fontWeight: 700, marginBottom: 6 }}>几何坐标精测</div>
                  <div style={{ ...MONO, fontSize: 22, fontWeight: 800 }}>0.1 mm · 0.1°</div>
                  <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 6 }}>58 点二维坐标驱动 200 项指标</div>
                </div>
              </div>
              <div
                style={{
                  ...MONO,
                  padding: "12px 16px",
                  borderRadius: 12,
                  background: "#090D14",
                  border: "1px solid rgba(148,163,184,0.16)",
                  fontSize: 15,
                  color: "#94A3B8",
                }}
              >
                <span style={{ color: "#38BDF8" }}>LandmarkPoint</span>
                {` = { name: "A", gps: [${ptA.x.toFixed(0)}, ${ptA.y.toFixed(0)}] }`}
              </div>
            </div>
          )}

          {inGolden && (
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1", marginBottom: 2 }}>
                黄金五点 · 决定侧貌轮廓的 5 位主角
              </div>
              {GOLDEN_FIVE.map((item) => {
                const pt = getLandmarkCoord(snapshot, item.id)
                return (
                  <div
                    key={item.id}
                    style={{
                      ...ROW,
                      padding: "9px 14px",
                      borderRadius: 10,
                      background: "#090D14",
                      border: `1px solid ${item.color}44`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span
                        style={{
                          ...MONO,
                          minWidth: 42,
                          textAlign: "center",
                          padding: "3px 8px",
                          borderRadius: 7,
                          background: `${item.color}22`,
                          color: item.color,
                          fontSize: 14,
                          fontWeight: 800,
                        }}
                      >
                        {item.id}
                      </span>
                      <span style={{ fontSize: 16, fontWeight: 700 }}>{item.cn}</span>
                      <span style={{ fontSize: 14, color: "#94A3B8" }}>{item.role}</span>
                    </div>
                    <span
                      style={{ ...MONO, fontSize: 14, color: "#94A3B8" }}
                    >{`(${pt.x.toFixed(0)}, ${pt.y.toFixed(0)})`}</span>
                  </div>
                )
              })}
            </div>
          )}

          {inSweep && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={ROW}>
                <span style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>
                  实时引擎求值 · 骨性 I / II / III 类
                </span>
                <span style={{ ...MONO, fontSize: 14, fontWeight: 700, color: "#34D399" }}>updateLandmark()</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                {[
                  { label: "SNA", value: sna, color: "#F59E0B" },
                  { label: "SNB", value: snb, color: "#34D399" },
                  { label: "ANB", value: anb, color: skel.color },
                ].map((m) => (
                  <div
                    key={m.label}
                    style={{
                      padding: "14px 10px",
                      borderRadius: 12,
                      background: "#090D14",
                      border: `1px solid ${m.color}44`,
                      textAlign: "center",
                    }}
                  >
                    <div style={{ ...MONO, fontSize: 14, color: "#94A3B8", marginBottom: 6 }}>{m.label}</div>
                    <div
                      style={{ ...MONO, fontSize: 30, fontWeight: 800, color: m.color }}
                    >{`${m.value.toFixed(2)}°`}</div>
                  </div>
                ))}
              </div>
              <div>
                <div style={{ ...ROW, ...MONO, fontSize: 13, marginBottom: 8 }}>
                  <span style={{ color: "#A78BFA" }}>{"Class III (<0°)"}</span>
                  <span style={{ color: "#34D399" }}>{"Class I (0~4.7°)"}</span>
                  <span style={{ color: "#F59E0B" }}>{"Class II (>4.7°)"}</span>
                </div>
                <div
                  style={{
                    position: "relative",
                    height: 14,
                    borderRadius: 99,
                    background:
                      "linear-gradient(90deg, #A78BFA 0%, #A78BFA 42%, #34D399 44%, #34D399 68%, #F59E0B 70%, #F59E0B 100%)",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: -5,
                      left: `${anbPct}%`,
                      transform: "translateX(-50%)",
                      width: 8,
                      height: 24,
                      borderRadius: 4,
                      background: "#F8FAFC",
                      border: "2px solid #090D14",
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {inCatalog && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>单一数据源 → 强类型推导护城河</div>
              <div
                style={{
                  ...ROW,
                  ...MONO,
                  gap: 8,
                  padding: "14px 16px",
                  borderRadius: 12,
                  background: "#090D14",
                  border: "1px solid rgba(56,189,248,0.32)",
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                <span style={{ color: "#34D399" }}>catalog.json</span>
                <span style={{ color: "#64748B" }}>{"──▶"}</span>
                <span style={{ color: "#38BDF8" }}>LANDMARK_CATALOG</span>
                <span style={{ color: "#64748B" }}>{"──▶"}</span>
                <span style={{ color: "#F59E0B" }}>LandmarkId (58)</span>
              </div>
              <div style={{ fontSize: 15, color: "#94A3B8", lineHeight: 1.55 }}>
                消除前端零散文案贴错事故：编译期拦截任何拼错的点位 ID，驱动下游四层纯数学流水线。
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {PIPELINE.map((step, idx) => {
                  const lit = localSec >= 65 && idx <= Math.floor(segProgress(localSec, 65, 73) * PIPELINE.length)
                  return (
                    <div
                      key={step.tag}
                      style={{
                        flex: 1,
                        padding: "10px 6px",
                        borderRadius: 10,
                        background: lit ? `${step.color}1E` : "#090D14",
                        border: `1px solid ${lit ? step.color : "rgba(148,163,184,0.16)"}`,
                        textAlign: "center",
                      }}
                    >
                      <div style={{ ...MONO, fontSize: 13, color: step.color, fontWeight: 800 }}>{step.tag}</div>
                      <div style={{ fontSize: 13, color: "#E2E8F0", fontWeight: 600, marginTop: 4 }}>{step.name}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
