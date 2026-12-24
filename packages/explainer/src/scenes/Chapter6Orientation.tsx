import type { CSSProperties, ReactNode } from "react"

import { calibrationFromBaseline } from "@ceph/algorithms"
import type { AnalysisSnapshot, LandmarkId, LandmarkPoint, MethodId, MetricOverlay } from "@ceph/algorithms"

import {
  BASE_SNAPSHOT,
  DEFAULT_BASELINE_MM_PER_PX,
  demoCephEngine,
  easeOutCubic,
  getRowByKey,
  SAMPLE_POINTS,
  segProgress,
} from "../simulation"
import { SkullStage } from "./SkullStage"

export interface Chapter6OrientationProps {
  readonly localSec: number
  readonly durationSec: number
}

const UI = '"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace'
const CAL = calibrationFromBaseline(DEFAULT_BASELINE_MM_PER_PX, 10)
const LEFT_PTS: readonly LandmarkPoint[] = SAMPLE_POINTS.map((p) => ({
  name: p.name,
  gps: [1000 - p.gps[0], p.gps[1]] as const,
}))

const R_SNAP = demoCephEngine.evaluate({
  points: SAMPLE_POINTS,
  calibration: CAL,
  orientation: "right",
  includeOverlays: true,
})
const L_SNAP = demoCephEngine.evaluate({
  points: LEFT_PTS,
  calibration: CAL,
  orientation: "left",
  includeOverlays: true,
})
const N_SNAP = demoCephEngine.evaluate({ points: LEFT_PTS, calibration: CAL, orientation: "right" })
const R_REP = {
  WestChina: demoCephEngine.getMethodReport(R_SNAP, "WestChina"),
  SH9Hospital: demoCephEngine.getMethodReport(R_SNAP, "SH9Hospital"),
}
const L_REP = {
  WestChina: demoCephEngine.getMethodReport(L_SNAP, "WestChina"),
  SH9Hospital: demoCephEngine.getMethodReport(L_SNAP, "SH9Hospital"),
}
const N_REP = {
  WestChina: demoCephEngine.getMethodReport(N_SNAP, "WestChina"),
  SH9Hospital: demoCephEngine.getMethodReport(N_SNAP, "SH9Hospital"),
}

const PARITY = [
  ["SNA", "WestChina", "SNA&deg", "°", "无符号夹角"],
  ["ANB", "WestChina", "ANB&deg", "°", "SNA - SNB"],
  ["Wits", "SH9Hospital", "Wits&mm", "mm", "有符号 X 差"],
  ["UL-EP", "WestChina", "UL-EP&mm", "mm", "叉积符号垂距"],
  ["LL-EP", "WestChina", "LL-EP&mm", "mm", "叉积符号垂距"],
  ["G-Sn-Pg'", "SH9Hospital", "G-Sn-Pg'&deg", "°", "frame-x 符号角"],
  ["Z-Angle", "WestChina", "Z-Angle&deg", "°", "最前突唇选点"],
] as const
const PHASES = [
  ["01 左朝向 X 光片符号陷阱", 0, 20],
  ["02 三步刚体镜像流水线", 20, 52],
  ["03 逐位等价校验 & 辅助线逆镜像", 52, 85],
] as const

const FILL: CSSProperties = { flex: 1, minHeight: 0 }
const SB: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
const HDR: CSSProperties = { padding: "11px 16px", borderBottom: "1px solid #1E293B", ...SB }
const ROOT: CSSProperties = {
  width: "100%",
  height: "100%",
  padding: "20px 36px",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 16,
  fontFamily: UI,
  color: "#F8FAFC",
}

function box(pad: number | string, bd = "#1E293B", bg = "#0F172A", extra?: CSSProperties): CSSProperties {
  return {
    background: bg,
    border: `1px solid ${bd}`,
    borderRadius: 16,
    boxSizing: "border-box",
    padding: pad,
    ...extra,
  }
}
function colBox(pad: number | string, bd = "#1E293B", bg = "#0F172A", gap = 0): CSSProperties {
  return { ...box(pad, bd, bg), display: "flex", flexDirection: "column", gap, overflow: "hidden" }
}
function mono(s: number, c: string, w = 600): CSSProperties {
  return { fontFamily: MONO, fontSize: s, color: c, fontWeight: w, fontVariantNumeric: "tabular-nums" }
}
function grid(cols: string, gap: number, fill = false): CSSProperties {
  return { display: "grid", gridTemplateColumns: cols, gap, ...(fill ? FILL : {}) }
}
function readVal(rep: typeof R_REP, m: MethodId, key: string, unit: string): string {
  const r = getRowByKey(m === "SH9Hospital" ? rep.SH9Hospital : rep.WestChina, key)
  return r && typeof r.value === "number" ? `${r.value.toFixed(2)}${unit}` : "-"
}
function drawOverlay(ov: MetricOverlay | undefined, rc: string, mc: string, pc: string, opacity = 1) {
  if (!ov || opacity <= 0.01) return null
  return (
    <g opacity={opacity}>
      {ov.segments.map((s) => {
        const stroke = s.role === "reference" ? rc : s.role === "measured" ? mc : pc
        const k = `${s.role}-${s.from.x.toFixed(1)}-${s.from.y.toFixed(1)}-${s.to.x.toFixed(1)}-${s.to.y.toFixed(1)}`
        const dash = s.role === "projection" ? "5 3" : undefined
        return (
          <line
            key={k}
            x1={s.from.x}
            y1={s.from.y}
            x2={s.to.x}
            y2={s.to.y}
            stroke={stroke}
            strokeWidth={dash ? 2.2 : 2.8}
            strokeDasharray={dash}
          />
        )
      })}
      {ov.points.map((p) => {
        const r = p.role === "foot" || p.role === "vertex" ? 5 : 3.5
        return (
          <circle
            key={`${p.role}-${p.point.x.toFixed(1)}-${p.point.y.toFixed(1)}`}
            cx={p.point.x}
            cy={p.point.y}
            r={r}
            fill={p.role === "foot" ? pc : mc}
            stroke="#090D14"
            strokeWidth={1.2}
          />
        )
      })}
    </g>
  )
}
function skullBox(
  head: readonly [string, string, string, string, string],
  snap: AnalysisSnapshot,
  hi: readonly LandmarkId[],
  mirror: boolean,
  dim: boolean,
  children: ReactNode,
  footer?: ReactNode,
) {
  const [title, tc, right, rc, bd] = head
  return (
    <div style={colBox(0, bd)}>
      <div style={HDR}>
        <span style={{ fontSize: 15, fontWeight: 700, color: tc }}>{title}</span>
        <span style={mono(13, rc)}>{right}</span>
      </div>
      <div style={{ ...FILL, position: "relative" }}>
        <SkullStage
          snapshot={snap}
          mirrorLeft={mirror}
          highlightedLandmarks={hi}
          dimOthers={dim}
          labelMode="highlighted"
        >
          {children}
        </SkullStage>
        {footer}
      </div>
    </div>
  )
}

function MirrorTrapBeat({ localSec }: { readonly localSec: number }) {
  const wt = easeOutCubic(segProgress(localSec, 8, 15))
  const broken = [
    ["Wits", "SH9Hospital", "Wits&mm", "mm", "A/B 前后关系反转"],
    ["UL-EP", "WestChina", "UL-EP&mm", "mm", "叉积左右侧翻号"],
    ["G-Sn-Pg'", "SH9Hospital", "G-Sn-Pg'&deg", "°", "frame-x 符号取反"],
    ["Z-Angle", "WestChina", "Z-Angle&deg", "°", "最前突唇选成更靠后"],
  ] as const
  const hi: readonly LandmarkId[] = ["A", "B", "ULprime", "LLprime", "Pogprime"]

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, ...FILL }}>
      <div style={grid("1fr 1fr", 22, true)}>
        {skullBox(
          [
            '标准右朝向侧位片 · orientation: "right"',
            "#38BDF8",
            "面朝右 (X+ 向前) →",
            "#38BDF8",
            "rgba(56,189,248,0.45)",
          ],
          BASE_SNAPSHOT,
          hi,
          false,
          false,
          <>
            <line x1={650} y1={205} x2={718} y2={205} stroke="#38BDF8" strokeWidth={3} />
            <polygon points="718,197 734,205 718,213" fill="#38BDF8" />
            <text x={646} y={192} fill="#38BDF8" fontSize={14} fontWeight={700} fontFamily={MONO}>
              X+ ANTERIOR
            </text>
          </>,
        )}
        {skullBox(
          ["左朝向 X 光片 · mirrorLeft={true}", "#A78BFA", "← 面朝左 (X- 向前)", "#FB7185", "rgba(167,139,250,0.5)"],
          BASE_SNAPSHOT,
          hi,
          true,
          false,
          <>
            <line x1={350} y1={205} x2={282} y2={205} stroke="#FB7185" strokeWidth={3} />
            <polygon points="282,197 266,205 282,213" fill="#FB7185" />
            <text x={272} y={192} fill="#FB7185" fontSize={14} fontWeight={700} fontFamily={MONO}>
              X- ANTERIOR (!)
            </text>
          </>,
        )}
      </div>
      <div
        style={box("16px 22px", wt > 0.3 ? "#FB7185" : "#1E293B", "rgba(251,113,133,0.06)", {
          opacity: 0.25 + wt * 0.75,
        })}
      >
        <div style={{ ...SB, marginBottom: 12 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#FB7185" }}>
            ✕ 朴素 x &gt; x 公式面对左朝向 X 光片时，有符号指标立刻正负颠倒：
          </span>
          <span style={mono(13, "#FDA4AF", 500)}>Naive orientation=&quot;right&quot; on left-facing points</span>
        </div>
        <div style={grid("repeat(4, 1fr)", 14)}>
          {broken.map(([label, m, key, u, why]) => (
            <div key={label} style={box("10px 14px", "#334155", "#0F172A", { borderRadius: 12 })}>
              <div style={{ ...SB, ...mono(14, "#F8FAFC", 700) }}>
                <span>{label}</span>
                <span style={{ color: "#FB7185" }}>INVERTED</span>
              </div>
              <div style={{ ...mono(17, "#34D399", 700), marginTop: 6 }}>
                {readVal(R_REP, m, key, u)} <span style={{ color: "#64748B" }}>→</span>{" "}
                <span style={{ color: "#FB7185", fontWeight: 800 }}>{readVal(N_REP, m, key, u)}</span>
              </div>
              <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 4 }}>{why}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PipelineBeat({ localSec }: { readonly localSec: number }) {
  const [s1, s2, s3] = [
    easeOutCubic(segProgress(localSec, 21, 29)),
    easeOutCubic(segProgress(localSec, 31, 40)),
    easeOutCubic(segProgress(localSec, 42, 50)),
  ]
  const act = localSec < 31 ? 1 : localSec < 42 ? 2 : 3
  const steps = [
    [
      "STEP 1",
      "canonicalizeCoordinates",
      "x → -x 镜像归一",
      "入口边界一次水平反射，瞬间进入标准右朝向",
      "#A78BFA",
      act === 1,
      s1,
    ],
    [
      "STEP 2",
      "125-Node Pure DAG",
      "0 条 if (left) 分支",
      "8 大原语与 125 个规范节点原封不动求值",
      "#38BDF8",
      act === 2,
      s2,
    ],
    [
      "STEP 3",
      "unmirrorOverlay",
      "segment.x → -x 逆镜像",
      "参考线与垂足精确翻回原左朝向像素坐标",
      "#34D399",
      act === 3,
      s3,
    ],
  ] as const
  const hi: readonly LandmarkId[] = ["S", "N", "A", "ULprime", "Prn", "Pogprime"]
  const traces = [
    ["原左朝向像素 (1000 - x)", "A = (389, 435)", "#334155", "#131C31", "#94A3B8", "↓ Step 1: x → -x", "#A78BFA"],
    [
      "标准右朝向空间 (平移不变)",
      "A' = (-389, 435)",
      "#A78BFA",
      "rgba(167,139,250,0.12)",
      "#C4B5FD",
      "↓ Step 3: unmirrorOverlay",
      "#34D399",
    ],
    ["Overlay 精确贴回原图", "seg.to = (389, 435)", "#34D399", "rgba(52,211,153,0.12)", "#6EE7B7", "", ""],
  ] as const

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, ...FILL }}>
      <div style={{ ...grid("1fr 44px 1fr 44px 1fr", 6), alignItems: "center" }}>
        {steps.map(([num, title, f, d, color, on, p], idx) => (
          <div key={num} style={{ display: "contents" }}>
            <div
              style={box("15px 18px", on ? color : "#1E293B", on ? "#131C31" : "#0F172A", { opacity: 0.35 + p * 0.65 })}
            >
              <div style={SB}>
                <span style={mono(13, color, 800)}>{num}</span>
                <span style={mono(13, "#CBD5E1", 500)}>{f}</span>
              </div>
              <div style={{ ...mono(19, "#F8FAFC", 800), marginTop: 6 }}>{title}</div>
              <div style={{ fontSize: 14, color: "#94A3B8", marginTop: 4 }}>{d}</div>
            </div>
            {idx < 2 && (
              <div
                style={{
                  ...mono(26, steps[idx + 1][6] > 0.1 ? steps[idx + 1][4] : "#334155", 800),
                  textAlign: "center",
                }}
              >
                →
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={grid("1fr 300px 1fr", 18, true)}>
        {skullBox(
          [
            "右朝向基准 · RIGHT_SNAPSHOT",
            "#38BDF8",
            `SNA = ${readVal(R_REP, "WestChina", "SNA&deg", "°")}`,
            "#34D399",
            "#1E293B",
          ],
          R_SNAP,
          hi,
          false,
          true,
          <>
            {drawOverlay(R_SNAP.metrics["skeletal.sna"]?.overlay, "#38BDF8", "#F59E0B", "#34D399")}
            {drawOverlay(R_SNAP.metrics["soft_tissue.ul_ep"]?.overlay, "#FB7185", "#FB7185", "#A78BFA")}
          </>,
        )}
        <div style={{ ...colBox(18, "#1E293B", "#0B1222"), justifyContent: "space-between" }}>
          <div style={mono(14, "#A78BFA", 700)}>COORDINATE TRACE (点 A)</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, ...mono(13, "#CBD5E1", 500) }}>
            {traces.map(([lbl, val, bd, bg, lc, arrow, ac]) => (
              <div key={lbl} style={{ display: "contents" }}>
                <div style={box(11, bd, bg, { borderRadius: 10 })}>
                  <div style={{ color: lc }}>{lbl}</div>
                  <div style={{ color: "#F8FAFC", fontSize: 16, fontWeight: 700, marginTop: 3 }}>{val}</div>
                </div>
                {arrow && <div style={{ textAlign: "center", color: ac, fontWeight: 700 }}>{arrow}</div>}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: "#94A3B8", textAlign: "center" }}>两套输入产出完全一致的 125 节点快照</div>
        </div>
        {skullBox(
          [
            "左朝向实算 · LEFT_SNAPSHOT",
            "#A78BFA",
            `SNA = ${readVal(L_REP, "WestChina", "SNA&deg", "°")}`,
            "#34D399",
            s3 > 0.3 ? "#34D399" : "#1E293B",
          ],
          L_SNAP,
          hi,
          false,
          true,
          <>
            {drawOverlay(L_SNAP.metrics["skeletal.sna"]?.overlay, "#38BDF8", "#F59E0B", "#34D399", s3)}
            {drawOverlay(L_SNAP.metrics["soft_tissue.ul_ep"]?.overlay, "#FB7185", "#FB7185", "#A78BFA", s3)}
          </>,
        )}
      </div>
    </div>
  )
}

function ParityBeat({ localSec }: { readonly localSec: number }) {
  const cols = "1.1fr 0.9fr 1fr 1fr 0.95fr"
  const legend: CSSProperties = {
    position: "absolute",
    left: 14,
    bottom: 14,
    display: "flex",
    gap: 12,
    padding: "8px 14px",
    borderRadius: 10,
    background: "rgba(9,13,20,0.88)",
    border: "1px solid #334155",
    ...mono(12, "#CBD5E1"),
  }
  return (
    <div style={grid("0.86fr 1.14fr", 22, true)}>
      {skullBox(
        ["左朝向原图 + unmirrorOverlay() 实时叠绘", "#F8FAFC", "SNA & E-Plane", "#34D399", "rgba(52,211,153,0.45)"],
        L_SNAP,
        ["S", "N", "A", "Prn", "Pogprime", "ULprime", "LLprime"],
        false,
        true,
        <>
          {drawOverlay(L_SNAP.metrics["skeletal.sna"]?.overlay, "#38BDF8", "#F59E0B", "#34D399")}
          {drawOverlay(L_SNAP.metrics["soft_tissue.ul_ep"]?.overlay, "#FB7185", "#FB7185", "#A78BFA")}
          {drawOverlay(L_SNAP.metrics["soft_tissue.ll_ep"]?.overlay, "#FB7185", "#FB7185", "#38BDF8")}
        </>,
        <div style={legend}>
          <span style={{ color: "#38BDF8" }}>━ SN / NA (SNA)</span>
          <span style={{ color: "#FB7185" }}>━ E-Plane (Prn-Pog&apos;)</span>
          <span style={{ color: "#A78BFA" }}>┄ 唇垂足投影</span>
        </div>,
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ ...colBox(20), flex: 1 }}>
          <div style={{ ...SB, marginBottom: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 700 }}>左右朝向 X 光片逐位等价实时验证表</span>
            <span style={mono(13, "#34D399", 700)}>LIVE demoCephEngine.evaluate()</span>
          </div>
          <div
            style={{
              ...grid(cols, 0),
              padding: "10px 14px",
              borderRadius: 10,
              background: "#131C31",
              ...mono(13, "#94A3B8", 700),
            }}
          >
            <span>METRIC</span>
            <span>TYPE</span>
            <span style={{ textAlign: "right", color: "#38BDF8" }}>RIGHT (→)</span>
            <span style={{ textAlign: "right", color: "#A78BFA" }}>LEFT (←)</span>
            <span style={{ textAlign: "right", color: "#34D399" }}>PARITY</span>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginTop: 10,
              flex: 1,
              justifyContent: "space-between",
            }}
          >
            {PARITY.map(([label, m, key, unit, note], idx) => {
              const rev = easeOutCubic(segProgress(localSec, 53 + idx * 2.2, 55.5 + idx * 2.2))
              const [rv, lv] = [readVal(R_REP, m, key, unit), readVal(L_REP, m, key, unit)]
              const ok = rv === lv && rev > 0.7
              const [bd, bg] = ok ? ["rgba(52,211,153,0.35)", "rgba(52,211,153,0.08)"] : ["#1E293B", "#0B1222"]
              return (
                <div
                  key={label}
                  style={{
                    ...box("10px 14px", bd, bg),
                    ...grid(cols, 0),
                    opacity: 0.2 + rev * 0.8,
                    alignItems: "center",
                    borderRadius: 10,
                  }}
                >
                  <span style={mono(16, "#F8FAFC", 700)}>{label}</span>
                  <span style={{ fontSize: 13, color: "#94A3B8" }}>{note}</span>
                  <span style={{ ...mono(17, "#38BDF8", 700), textAlign: "right" }}>{rv}</span>
                  <span style={{ ...mono(17, "#A78BFA", 700), textAlign: "right" }}>{lv}</span>
                  <span style={{ ...mono(14, "#34D399", 800), textAlign: "right" }}>
                    {rv === lv ? "✓ Δ = 0.00" : "DIFF"}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        <div style={box("14px 20px", "#334155", "#0F172A", SB)}>
          <span style={{ fontSize: 15, fontWeight: 600, color: "#CBD5E1" }}>
            <strong style={{ color: "#34D399" }}>engine.test.ts</strong> 全量对称性单测锁死：13 学派 × 200 行输出左右
            100% 等价
          </span>
          <span style={mono(13, "#A78BFA")}>mirrorX = 1000 - x · PASS</span>
        </div>
      </div>
    </div>
  )
}

export function Chapter6Orientation({ localSec }: Chapter6OrientationProps) {
  return (
    <div style={ROOT}>
      <div style={{ ...SB, height: 42 }}>
        <div style={{ display: "flex", gap: 10 }}>
          {PHASES.map(([label, s, e]) => {
            const [on, done] = [localSec >= s && localSec < e, localSec >= e]
            const [bd, bg, c] = on
              ? ["#A78BFA", "rgba(167,139,250,0.16)", "#A78BFA"]
              : [done ? "#334155" : "#1E293B", "#0F172A", done ? "#CBD5E1" : "#64748B"]
            return (
              <div
                key={label}
                style={box("7px 16px", bd, bg, {
                  borderRadius: 999,
                  fontSize: 15,
                  fontWeight: on ? 700 : 500,
                  color: c,
                })}
              >
                {label}
              </div>
            )
          })}
        </div>
        <div style={mono(14, "#94A3B8", 500)}>
          SYMMETRY: <strong style={{ color: "#A78BFA" }}>x → -x</strong> · ZERO{" "}
          <strong style={{ color: "#34D399" }}>if (left)</strong> BRANCHES
        </div>
      </div>
      {localSec < 20 ? (
        <MirrorTrapBeat localSec={localSec} />
      ) : localSec < 52 ? (
        <PipelineBeat localSec={localSec} />
      ) : (
        <ParityBeat localSec={localSec} />
      )}
    </div>
  )
}
