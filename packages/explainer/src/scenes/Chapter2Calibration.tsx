import type { CSSProperties } from "react"

import { calibrationFromBaseline, calibrationFromRuler } from "@ceph/algorithms"
import type { AnalysisSnapshot, LandmarkId } from "@ceph/algorithms"
import { projectPointOntoLine } from "@ceph/canvas-kit"

import {
  BASE_SNAPSHOT,
  clamp,
  DEFAULT_BASELINE_MM_PER_PX,
  demoCephEngine,
  easeInOutCubic,
  easeOutCubic,
  getLandmarkCoord,
  lerp,
  PIXEL_SNAPSHOT,
  segProgress,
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
const OVERLAY_PANEL: CSSProperties = {
  position: "absolute",
  inset: "70px 26px 26px 26px",
  borderRadius: 16,
  background: "rgba(9,13,20,0.94)",
  padding: "22px 26px",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
}

const PRESETS: readonly number[] = [5, 10, 15, 20]
const MODES = ["fallback", "ruler", "direct"] as const

function readMetric(snapshot: AnalysisSnapshot, metricId: string): number {
  const outcome = snapshot.metrics[metricId]?.outcome
  return outcome?.kind === "ok" ? outcome.value : 0
}

function getBeatMeta(localSec: number): { readonly tag: string; readonly color: string } {
  if (localSec < 9) return { tag: "像素 ≠ 毫米 · 比例尺必要性", color: "#38BDF8" }
  if (localSec < 19) return { tag: "金属标尺端点 ruler1 / ruler2", color: "#34D399" }
  if (localSec < 39) return { tag: "斜置标尺 · |Δy| 误差 vs 勾股欧氏距", color: "#F59E0B" }
  if (localSec < 49) return { tag: "旧架构 unitLength² 双重缩放 Bug 拆解", color: "#FB7185" }
  if (localSec < 70) return { tag: "5 → 10 → 15 → 20mm 实时线性缩放", color: "#34D399" }
  return { tag: "最终单次舍入 · 全局同源 measureDistanceMm", color: "#38BDF8" }
}

function getActiveRefMm(localSec: number): number {
  if (localSec >= 39 && localSec < 49) return 20
  if (localSec < 49) return 10
  if (localSec < 56.5) return 5
  if (localSec < 63.5) return 10
  if (localSec < 70.5) return 15
  return 20
}

function TiltedRulerLoupe({ tiltDeg, highlightPyth }: { readonly tiltDeg: number; readonly highlightPyth: boolean }) {
  const rad = (tiltDeg * Math.PI) / 180
  const rodLen = 132
  const x1 = 148
  const y1 = 46
  const x2 = x1 + Math.sin(rad) * rodLen
  const y2 = y1 + Math.cos(rad) * rodLen
  const truePx = 33.0
  const dxPx = truePx * Math.sin(rad)
  const dyPx = truePx * Math.cos(rad)
  const overshootPct = dyPx > 0.01 ? (truePx / dyPx - 1) * 100 : 0
  const r = 34
  const arcX = x1 + Math.sin(rad) * r
  const arcY = y1 + Math.cos(rad) * r

  return (
    <div style={{ ...OVERLAY_PANEL, border: "1px solid rgba(52,211,153,0.45)" }}>
      <div style={ROW}>
        <span style={{ fontSize: 20, fontWeight: 800 }}>标尺倾斜放大镜 · 欧氏距离验证</span>
        <span
          style={{
            ...MONO,
            padding: "5px 14px",
            borderRadius: 99,
            background: "rgba(245,158,11,0.16)",
            border: "1px solid rgba(245,158,11,0.45)",
            fontSize: 17,
            fontWeight: 800,
            color: "#F59E0B",
          }}
        >
          {`θ = ${tiltDeg.toFixed(1)}°`}
        </span>
      </div>

      <svg viewBox="0 0 420 220" style={{ width: "100%", flex: 1, minHeight: 0, marginTop: 12 }}>
        <defs>
          <pattern id="loupe-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1E293B" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="420" height="220" rx="10" fill="#0B111D" />
        <rect x="0" y="0" width="420" height="220" rx="10" fill="url(#loupe-grid)" opacity="0.65" />

        <line x1={x1} y1={y1} x2={x1} y2={y2} stroke="#FB7185" strokeWidth="2.8" strokeDasharray="6 4" />
        {tiltDeg > 0.5 && (
          <g>
            <line x1={x1} y1={y2} x2={x2} y2={y2} stroke="#F59E0B" strokeWidth="2.6" strokeDasharray="5 3" />
            <rect x={x1} y={y2 - 10} width="10" height="10" fill="none" stroke="#94A3B8" strokeWidth="1.2" />
            <path
              d={`M ${x1} ${y1 + r} A ${r} ${r} 0 0 0 ${arcX.toFixed(1)} ${arcY.toFixed(1)}`}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.2"
            />
            <text
              x={x1 + 12}
              y={y1 + r + 14}
              fill="#F59E0B"
              fontSize="11"
              fontWeight={700}
              fontFamily={MONO_FONT}
            >{`${tiltDeg.toFixed(0)}°`}</text>
          </g>
        )}

        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#34D399"
          strokeWidth={highlightPyth ? 5.4 : 4.2}
          strokeLinecap="round"
        />
        <circle cx={x1} cy={y1} r="5.5" fill="#34D399" stroke="#090D14" strokeWidth="1.8" />
        <circle cx={x2} cy={y2} r="5.5" fill="#34D399" stroke="#090D14" strokeWidth="1.8" />
        <text x={x1 - 50} y={y1 + 4} fill="#E2E8F0" fontSize="11" fontFamily={MONO_FONT}>
          ruler2
        </text>
        <text x={x2 + 10} y={y2 + 4} fill="#E2E8F0" fontSize="11" fontFamily={MONO_FONT}>
          ruler1
        </text>
        <text
          x={x1 - 78}
          y={(y1 + y2) / 2 + 4}
          fill="#FB7185"
          fontSize="12"
          fontWeight={700}
          fontFamily={MONO_FONT}
        >{`|Δy| ${dyPx.toFixed(2)}px`}</text>
        {tiltDeg > 2 && (
          <text
            x={(x1 + x2) / 2 - 22}
            y={y2 + 18}
            fill="#F59E0B"
            fontSize="12"
            fontWeight={700}
            fontFamily={MONO_FONT}
          >{`Δx ${dxPx.toFixed(2)}px`}</text>
        )}
        <text
          x={(x1 + x2) / 2 + 14}
          y={(y1 + y2) / 2 - 6}
          fill="#34D399"
          fontSize="11.5"
          fontWeight={700}
          fontFamily={MONO_FONT}
        >
          {`√(Δx²+Δy²) = ${truePx.toFixed(2)}px`}
        </text>

        <g transform="translate(262, 34)">
          <rect
            x="0"
            y="0"
            width="144"
            height="68"
            rx="8"
            fill="rgba(251,113,133,0.1)"
            stroke="#FB7185"
            strokeWidth="1.2"
          />
          <text x="10" y="20" fill="#FB7185" fontSize="11" fontWeight={700} fontFamily={MONO_FONT}>
            旧版: 只算 |y2 - y1|
          </text>
          <text
            x="10"
            y="42"
            fill="#F8FAFC"
            fontSize="16"
            fontWeight={700}
            fontFamily={MONO_FONT}
          >{`${dyPx.toFixed(2)} px`}</text>
          <text
            x="10"
            y="59"
            fill="#FB7185"
            fontSize="11"
            fontWeight={700}
            fontFamily={MONO_FONT}
          >{`毫米系统误差 +${overshootPct.toFixed(1)}%`}</text>
        </g>

        <g transform="translate(262, 118)">
          <rect
            x="0"
            y="0"
            width="144"
            height="68"
            rx="8"
            fill={highlightPyth ? "rgba(52,211,153,0.18)" : "rgba(52,211,153,0.08)"}
            stroke="#34D399"
            strokeWidth={highlightPyth ? "1.8" : "1.2"}
          />
          <text x="10" y="20" fill="#34D399" fontSize="11" fontWeight={700} fontFamily={MONO_FONT}>
            新版: 欧氏距离
          </text>
          <text
            x="10"
            y="42"
            fill="#F8FAFC"
            fontSize="16"
            fontWeight={700}
            fontFamily={MONO_FONT}
          >{`${truePx.toFixed(2)} px`}</text>
          <text x="10" y="59" fill="#34D399" fontSize="11" fontWeight={700} fontFamily={MONO_FONT}>
            误差 0.0% · 旋转不变
          </text>
        </g>
      </svg>
    </div>
  )
}

function DoubleScalingBugOverlay({ progress }: { readonly progress: number }) {
  const showFix = progress > 0.45
  return (
    <div
      style={{ ...OVERLAY_PANEL, border: "1px solid rgba(251,113,133,0.42)", justifyContent: "space-around", gap: 20 }}
    >
      <div style={{ fontSize: 22, fontWeight: 800 }}>历史缺陷拆解：为什么 20mm 标尺竟被放大 4 倍？</div>

      <div
        style={{
          padding: "20px 22px",
          borderRadius: 14,
          background: "rgba(251,113,133,0.1)",
          border: "1px solid rgba(251,113,133,0.45)",
        }}
      >
        <div style={{ ...ROW, marginBottom: 14 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: "#FB7185" }}>旧架构：unitLength² 双重缩放 Bug</span>
          <span style={{ ...MONO, fontSize: 17, fontWeight: 800, color: "#FB7185", textDecoration: "line-through" }}>
            ERRONEOUS 4×
          </span>
        </div>
        <div style={{ ...MONO, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 16 }}>
          <span style={{ padding: "8px 12px", borderRadius: 8, background: "#0F172A" }}>选档 20mm (×2)</span>
          <span style={{ color: "#FB7185" }}>→</span>
          <span style={{ padding: "8px 12px", borderRadius: 8, background: "#0F172A", color: "#FB7185" }}>
            拖标尺乘 rulerScaling (×2)
          </span>
          <span style={{ color: "#FB7185" }}>→</span>
          <span style={{ padding: "8px 12px", borderRadius: 8, background: "#0F172A", color: "#FB7185" }}>
            表格再乘 unitLength (×2)
          </span>
          <span style={{ color: "#FB7185", fontWeight: 800, textDecoration: "line-through" }}>= 4× 灾难放大!</span>
        </div>
      </div>

      <div
        style={{
          padding: "20px 22px",
          borderRadius: 14,
          background: showFix ? "rgba(52,211,153,0.13)" : "rgba(15,23,42,0.55)",
          border: `1px solid ${showFix ? "#34D399" : "rgba(148,163,184,0.2)"}`,
          opacity: showFix ? 1 : 0.4,
        }}
      >
        <div style={{ ...ROW, marginBottom: 14 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: "#34D399" }}>
            新架构：单一权威系数 ResolvedCalibration
          </span>
          <span style={{ ...MONO, fontSize: 17, fontWeight: 800, color: "#34D399" }}>EXACT 2×</span>
        </div>
        <div style={{ ...MONO, display: "flex", alignItems: "center", gap: 14, fontSize: 18 }}>
          <span
            style={{
              padding: "10px 16px",
              borderRadius: 10,
              background: "#090D14",
              border: "1px solid rgba(52,211,153,0.5)",
              color: "#34D399",
              fontWeight: 800,
            }}
          >
            mmPerPx = referenceMm / distPx
          </span>
          <span style={{ color: "#CBD5E1", fontSize: 15 }}>→ 表格 / CSV / 自由测距统一乘一次</span>
        </div>
      </div>
    </div>
  )
}

export function Chapter2Calibration({ localSec, durationSec }: ChapterSceneProps) {
  const beat = getBeatMeta(localSec)
  const pct = clamp(localSec / Math.max(1, durationSec), 0, 1)
  const inPixelIntro = localSec < 19
  const inTilted = localSec >= 19 && localSec < 39
  const inBug = localSec >= 39 && localSec < 49
  const inSweep = localSec >= 49
  const activeRefMm = getActiveRefMm(localSec)

  const liveSnapshot = inTilted
    ? demoCephEngine.updateCalibration(BASE_SNAPSHOT, calibrationFromRuler(10))
    : demoCephEngine.updateCalibration(BASE_SNAPSHOT, calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, activeRefMm))

  const ptmAPx = readMetric(PIXEL_SNAPSHOT, "skeletal.ptm_a")
  const ptmAMm = readMetric(liveSnapshot, "skeletal.ptm_a")
  const snMm = readMetric(liveSnapshot, "skeletal.s_n")
  const snaDeg = readMetric(liveSnapshot, "skeletal.sna")
  const ratioPct = readMetric(liveSnapshot, "skeletal.s_go_n_me_ratio.fh_vertical")

  const tiltDeg = inTilted ? 30 * easeInOutCubic(segProgress(localSec, 20.5, 28.0)) : 0
  const bugProgress = segProgress(localSec, 39, 48.5)

  const ptPo = getLandmarkCoord(liveSnapshot, "Po")
  const ptOr = getLandmarkCoord(liveSnapshot, "Or")
  const ptPtm = getLandmarkCoord(liveSnapshot, "Ptm")
  const ptA = getLandmarkCoord(liveSnapshot, "A")
  const ptS = getLandmarkCoord(liveSnapshot, "S")
  const ptN = getLandmarkCoord(liveSnapshot, "N")
  const ptR1 = getLandmarkCoord(liveSnapshot, "ruler1")
  const ptR2 = getLandmarkCoord(liveSnapshot, "ruler2")
  const footPtm = projectPointOntoLine(ptPtm, ptPo, ptOr)
  const footA = projectPointOntoLine(ptA, ptPo, ptOr)
  const snaArc = describeAngleArc(ptN, ptS, ptA, 40)

  const highlighted: readonly LandmarkId[] = inPixelIntro
    ? localSec < 9
      ? ["Ptm", "A", "Po", "Or"]
      : ["Ptm", "A", "ruler1", "ruler2"]
    : inSweep
      ? ["ruler1", "ruler2", "Ptm", "A", "S", "N"]
      : ["ruler1", "ruler2"]

  const zoomT = localSec >= 9 && localSec < 19 ? easeOutCubic(segProgress(localSec, 9, 13)) : 0
  const viewBox = `${lerp(250, 340, zoomT).toFixed(1)} ${lerp(155, 145, zoomT).toFixed(1)} ${lerp(495, 420, zoomT).toFixed(1)} ${lerp(520, 440, zoomT).toFixed(1)}`
  const cal = liveSnapshot.calibration

  return (
    <div style={ROOT}>
      <div style={STAGE}>
        <SkullStage
          snapshot={liveSnapshot}
          viewBox={viewBox}
          highlightedLandmarks={highlighted}
          dimOthers={true}
          labelMode="highlighted"
        >
          {(inPixelIntro || inSweep) && (
            <g>
              <line
                x1={ptPo.x - 25}
                y1={ptPo.y}
                x2={ptOr.x + 80}
                y2={ptOr.y}
                stroke="#34D399"
                strokeWidth="1.6"
                strokeDasharray="5 4"
                opacity="0.6"
              />
              <line
                x1={ptPtm.x}
                y1={ptPtm.y}
                x2={footPtm.x}
                y2={footPtm.y}
                stroke="#38BDF8"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <line
                x1={ptA.x}
                y1={ptA.y}
                x2={footA.x}
                y2={footA.y}
                stroke="#38BDF8"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <line x1={footPtm.x} y1={footPtm.y} x2={footA.x} y2={footA.y} stroke="#38BDF8" strokeWidth="3.5" />
              <circle cx={footPtm.x} cy={footPtm.y} r="3.5" fill="#38BDF8" />
              <circle cx={footA.x} cy={footA.y} r="3.5" fill="#38BDF8" />
              <rect
                x={(footPtm.x + footA.x) / 2 - 60}
                y={footPtm.y - 30}
                width="120"
                height="22"
                rx="6"
                fill="rgba(9,13,20,0.9)"
                stroke="#38BDF8"
                strokeWidth="1"
              />
              <text
                x={(footPtm.x + footA.x) / 2}
                y={footPtm.y - 15}
                textAnchor="middle"
                fill="#38BDF8"
                fontSize="12"
                fontWeight={700}
                fontFamily={MONO_FONT}
              >
                {inPixelIntro ? `Ptm-A ${ptmAPx.toFixed(2)} px` : `Ptm-A ${ptmAMm.toFixed(2)} mm`}
              </text>
            </g>
          )}
          <g>
            <line x1={ptR1.x - 10} y1={ptR1.y} x2={ptR1.x + 10} y2={ptR1.y} stroke="#34D399" strokeWidth="2" />
            <line x1={ptR2.x - 10} y1={ptR2.y} x2={ptR2.x + 10} y2={ptR2.y} stroke="#34D399" strokeWidth="2" />
            <line x1={ptR1.x} y1={ptR1.y} x2={ptR2.x} y2={ptR2.y} stroke="#34D399" strokeWidth="4" />
            <rect
              x={ptR1.x - 88}
              y={(ptR1.y + ptR2.y) / 2 - 12}
              width="78"
              height="24"
              rx="6"
              fill="rgba(9,13,20,0.9)"
              stroke="#34D399"
              strokeWidth="1"
            />
            <text
              x={ptR1.x - 49}
              y={(ptR1.y + ptR2.y) / 2 + 4}
              textAnchor="middle"
              fill="#34D399"
              fontSize="11.5"
              fontWeight={700}
              fontFamily={MONO_FONT}
            >
              {inPixelIntro ? "33.00 px" : `${activeRefMm} mm`}
            </text>
          </g>
          {inSweep && (
            <g>
              <line x1={ptS.x} y1={ptS.y} x2={ptN.x} y2={ptN.y} stroke="#F59E0B" strokeWidth="2.8" />
              <line
                x1={ptN.x}
                y1={ptN.y}
                x2={ptA.x}
                y2={ptA.y}
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
              <path d={snaArc.path} fill="none" stroke="#A78BFA" strokeWidth="2.2" />
              <text
                x={(ptS.x + ptN.x) / 2}
                y={(ptS.y + ptN.y) / 2 - 10}
                textAnchor="middle"
                fill="#F59E0B"
                fontSize="12"
                fontWeight={700}
                fontFamily={MONO_FONT}
              >
                {`S-N ${snMm.toFixed(2)} mm`}
              </text>
              <text
                x={snaArc.labelPos.x - 10}
                y={snaArc.labelPos.y + 4}
                fill="#A78BFA"
                fontSize="12"
                fontWeight={700}
                fontFamily={MONO_FONT}
              >
                {`SNA ${snaDeg.toFixed(2)}°`}
              </text>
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
            border: `1px solid ${beat.color}66`,
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: beat.color }} />
          <span style={{ fontSize: 16, fontWeight: 700, color: "#E2E8F0" }}>{beat.tag}</span>
        </div>

        {inPixelIntro && (
          <div
            style={{
              position: "absolute",
              bottom: 18,
              left: 18,
              padding: "12px 18px",
              borderRadius: 12,
              background: "rgba(9,13,20,0.92)",
              border: "1px solid rgba(251,113,133,0.5)",
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <span style={{ ...MONO, fontSize: 22, fontWeight: 800, color: "#FB7185" }}>px ≠ mm</span>
            <span
              style={{ fontSize: 15, color: "#CBD5E1" }}
            >{`屏幕原始像素 ${ptmAPx.toFixed(2)} px，必须经金属标尺映射为真实物理毫米`}</span>
          </div>
        )}

        {inTilted && <TiltedRulerLoupe tiltDeg={tiltDeg} highlightPyth={localSec >= 29} />}
        {inBug && <DoubleScalingBugOverlay progress={bugProgress} />}
      </div>

      <div style={SIDE}>
        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 8 }}>
            <span style={{ ...MONO, fontSize: 14, color: "#34D399", fontWeight: 700 }}>
              CH 02 · CALIBRATION / INDEX.TS
            </span>
            <span style={{ ...MONO, fontSize: 14, color: "#94A3B8" }}>{`${Math.round(pct * 100)}%`}</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 10 }}>单一 mmPerPx 换算与线性刷新</div>
          <div style={{ height: 5, borderRadius: 99, background: "rgba(148,163,184,0.16)", overflow: "hidden" }}>
            <div style={{ width: `${pct * 100}%`, height: "100%", background: "#34D399" }} />
          </div>
        </div>

        <div style={CARD}>
          <div style={{ ...ROW, marginBottom: 12 }}>
            <span style={{ ...MONO, fontSize: 16, fontWeight: 800, color: "#34D399" }}>ResolvedCalibration</span>
            <div style={{ display: "flex", gap: 8 }}>
              {MODES.map((m) => {
                const active = cal.mode === m
                return (
                  <span
                    key={m}
                    style={{
                      ...MONO,
                      padding: "4px 10px",
                      borderRadius: 7,
                      fontSize: 13,
                      fontWeight: 700,
                      background: active ? "rgba(52,211,153,0.22)" : "rgba(148,163,184,0.08)",
                      border: `1px solid ${active ? "#34D399" : "rgba(148,163,184,0.2)"}`,
                      color: active ? "#34D399" : "#64748B",
                    }}
                  >
                    {m}
                  </span>
                )
              })}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 14 }}>
            {PRESETS.map((mm) => {
              const active = cal.referenceMm === mm
              return (
                <div
                  key={mm}
                  style={{
                    ...MONO,
                    padding: "9px 0",
                    borderRadius: 10,
                    textAlign: "center",
                    fontSize: 16,
                    fontWeight: 800,
                    background: active ? "rgba(56,189,248,0.22)" : "#090D14",
                    border: `1px solid ${active ? "#38BDF8" : "rgba(148,163,184,0.16)"}`,
                    color: active ? "#38BDF8" : "#64748B",
                  }}
                >
                  {`${mm} mm`}
                </div>
              )
            })}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                background: "#090D14",
                border: "1px solid rgba(52,211,153,0.38)",
              }}
            >
              <div style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>mmPerPx (单一真源)</div>
              <div style={{ ...MONO, fontSize: 30, fontWeight: 800, color: "#34D399", marginTop: 4 }}>
                {cal.mmPerPx !== null ? cal.mmPerPx.toFixed(4) : "null"}
              </div>
            </div>
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                background: "#090D14",
                border: "1px solid rgba(148,163,184,0.18)",
              }}
            >
              <div style={{ ...MONO, fontSize: 13, color: "#94A3B8" }}>rulerPixelLength</div>
              <div style={{ ...MONO, fontSize: 30, fontWeight: 800, color: "#E2E8F0", marginTop: 4 }}>
                {cal.rulerPixelLength !== null ? `${cal.rulerPixelLength.toFixed(2)} px` : "-"}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            ...CARD,
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={ROW}>
            <span style={{ fontSize: 16, fontWeight: 700, color: "#CBD5E1" }}>线性缩放 vs 缩放不变对比</span>
            <span style={{ ...MONO, fontSize: 14, fontWeight: 700, color: "#38BDF8" }}>O(N) recalibrateGraph</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              { label: "Ptm-A (上颌长)", value: ptmAMm, max: 80, color: "#38BDF8" },
              { label: "S-N (前颅底长)", value: snMm, max: 120, color: "#F59E0B" },
            ].map((item) => (
              <div key={item.label}>
                <div style={{ ...ROW, fontSize: 15, marginBottom: 6 }}>
                  <span style={{ color: "#E2E8F0", fontWeight: 600 }}>{item.label}</span>
                  <span
                    style={{ ...MONO, fontSize: 18, fontWeight: 800, color: item.color }}
                  >{`${item.value.toFixed(2)} mm`}</span>
                </div>
                <div style={{ height: 12, borderRadius: 99, background: "#090D14", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${clamp((item.value / item.max) * 100, 4, 100)}%`,
                      height: "100%",
                      borderRadius: 99,
                      background: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {[
              { label: "SNA (角度)", value: `${snaDeg.toFixed(2)}°` },
              { label: "S-Go/N-Me (比例)", value: `${ratioPct.toFixed(2)}%` },
            ].map((inv) => (
              <div
                key={inv.label}
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "rgba(52,211,153,0.09)",
                  border: "1px solid rgba(52,211,153,0.35)",
                }}
              >
                <div style={ROW}>
                  <span style={{ fontSize: 13, color: "#94A3B8" }}>{inv.label}</span>
                  <span style={{ ...MONO, fontSize: 12, color: "#34D399", fontWeight: 700 }}>恒定不变</span>
                </div>
                <div style={{ ...MONO, fontSize: 26, fontWeight: 800, marginTop: 4 }}>{inv.value}</div>
              </div>
            ))}
          </div>

          {localSec >= 70 && (
            <div
              style={{
                ...MONO,
                padding: "10px 14px",
                borderRadius: 10,
                background: "rgba(56,189,248,0.12)",
                border: "1px solid rgba(56,189,248,0.35)",
                fontSize: 13,
                fontWeight: 700,
                color: "#38BDF8",
              }}
            >
              rawPx × mmPerPx → 单次 roundTo(2) · 表格 / 导出 / 自由测距同源
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
