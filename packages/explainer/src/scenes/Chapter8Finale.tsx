import type { CSSProperties } from "react"

import type { AnalysisSnapshot, LandmarkId, MethodId, MethodReportRow, Point2D } from "@ceph/algorithms"

import {
  BASE_SNAPSHOT,
  demoCephEngine,
  easeInOutCubic,
  easeOutCubic,
  getLandmarkCoord,
  getRowByKey,
  lerp,
  segProgress,
} from "../simulation"
import { describeAngleArc, mapDisplayPoint, SkullStage } from "./SkullStage"

export interface Chapter8FinaleProps {
  readonly localSec: number
  readonly durationSec: number
  readonly interactive?: boolean
  readonly sandboxSnapshot?: AnalysisSnapshot
  readonly onLandmarkDrag?: (id: LandmarkId, pos: Point2D) => void
  readonly activeMethodId?: MethodId
  readonly activeNormSetId?: string
}

const UI = '"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace'
const DRAG_IDS: readonly LandmarkId[] = ["A", "B", "Pog", "N", "S", "ruler1", "ruler2"]
const WC_KEYS = [
  "SNA&deg",
  "SNB&deg",
  "ANB&deg",
  "Ptm-A&mm",
  "FH-MP&deg",
  "S-Go/N-Me&rate",
  "U1-L1&deg",
  "UL-EP&mm",
  "Z-Angle&deg",
] as const

const API_LINES = [
  [
    "evaluate",
    "const snap  = engine.evaluate({ points, calibration, orientation })",
    "首次编译求值，返回不可变快照",
    "#38BDF8",
  ],
  [
    "updateLandmark",
    'const moved = engine.updateLandmark(snap, "A", { x: 626, y: 427 })',
    "O(|affected|) 多米诺增量更新",
    "#FB7185",
  ],
  [
    "updateCalibration",
    'const cal   = engine.updateCalibration(moved, { mode: "ruler", referenceMm: 20 })',
    "O(N) 毫秒重标定，零公式重算",
    "#34D399",
  ],
  [
    "getMethodReport",
    'const rpt   = engine.getMethodReport(cal, "WestChina", { normSetId })',
    "一键输出 13 派诊断表 + Overlay",
    "#F59E0B",
  ],
] as const
const RUNTIMES = [
  ["Browser SPA", "React / Konva / SVG", "60fps 拖拽实时刷新临床表格与辅助线", "#38BDF8", 17],
  ["Web Worker", "Off-Main-Thread", "大批量 AI 标点推理后并行头影求值", "#34D399", 19.5],
  ["Node.js API", "SSR / PDF / DICOM", "后端医院报告服务直接复用同一数学内核", "#A78BFA", 22],
  ["Remotion / CLI", "MP4 / 回归批测", "零 DOM 确定性逐帧渲染与 Golden 单测", "#F59E0B", 24.5],
] as const
const LAYERS = [
  ["Layer 0 · 58 Landmarks", "catalog.json 强类型单一数据源", "#E8E2D5"],
  ["Layer 1 · Physical Calibration", "单一权威 mmPerPx，零双重缩放", "#34D399"],
  ["Layer 2 · 8 Primitives + 125 DAG", "拓扑编译 · 增量重算 · 左右镜像归一", "#FB7185"],
  ["Layer 3 · 13 Protocols + NormSets", "学派语义隔离 · 人群常模热切换", "#2DD4BF"],
] as const

const FILL: CSSProperties = { flex: 1, minHeight: 0 }
const SB: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
const ELLIP: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
const ROOT: CSSProperties = {
  width: "100%",
  height: "100%",
  padding: "20px 36px",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: 14,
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
function colBox(pad: number | string, bd = "#1E293B", bg = "#0F172A", between = false): CSSProperties {
  return {
    ...box(pad, bd, bg),
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    ...(between ? { justifyContent: "space-between" } : {}),
  }
}
function mono(s: number, c: string, w = 600): CSSProperties {
  return { fontFamily: MONO, fontSize: s, color: c, fontWeight: w, fontVariantNumeric: "tabular-nums" }
}
function grid(cols: string, gap: number, fill = false): CSSProperties {
  return { display: "grid", gridTemplateColumns: cols, gap, ...(fill ? FILL : {}) }
}
function statusOf(s: MethodReportRow["status"]): readonly [string, string, string] {
  if (s === "up") return ["↑ 偏大", "#FB7185", "rgba(251,113,133,0.18)"]
  if (s === "down") return ["↓ 偏小", "#38BDF8", "rgba(56,189,248,0.18)"]
  return ["正常", "#34D399", "rgba(52,211,153,0.16)"]
}
function unitOf(u: MethodReportRow["unit"]): string {
  return u === "deg" ? "°" : u === "mm" ? " mm" : "%"
}

function computeSweep(localSec: number): readonly [AnalysisSnapshot, string, string] {
  const [bA, bB, bP] = [
    getLandmarkCoord(BASE_SNAPSHOT, "A"),
    getLandmarkCoord(BASE_SNAPSHOT, "B"),
    getLandmarkCoord(BASE_SNAPSHOT, "Pog"),
  ]
  let [dxA, dxB, dxP] = [9, -1, 0]
  let [label, color] = ["骨性 I 类 · 上下颌关系协调", "#34D399"]

  if (localSec < 39) {
    const t = easeInOutCubic(segProgress(localSec, 30, 35))
    ;[dxA, dxB] = [lerp(0, 10, t), lerp(0, -1, t)]
  } else if (localSec < 51) {
    const t = easeInOutCubic(segProgress(localSec, 39, 46))
    ;[dxA, dxB, dxP] = [lerp(10, 24, t), lerp(-1, -12, t), lerp(0, -16, t)]
    ;[label, color] = ["骨性 II 类 · 上颌前突 / 下颌后缩", "#FB7185"]
  } else if (localSec < 63) {
    const t = easeInOutCubic(segProgress(localSec, 51, 58))
    ;[dxA, dxB, dxP] = [lerp(24, -6, t), lerp(-12, 16, t), lerp(-16, 22, t)]
    ;[label, color] = ["骨性 III 类 · 下颌前突（反合趋势）", "#38BDF8"]
  } else {
    const t = easeInOutCubic(segProgress(localSec, 63, 70))
    ;[dxA, dxB, dxP] = [lerp(-6, 9, t), lerp(16, -1, t), lerp(22, 0, t)]
    label = "恢复骨性 I 类 · 实时增量闭环"
  }

  let snap = demoCephEngine.updateLandmark(BASE_SNAPSHOT, "A", { x: Math.round(bA.x + dxA), y: bA.y })
  snap = demoCephEngine.updateLandmark(snap, "B", { x: Math.round(bB.x + dxB), y: bB.y })
  snap = demoCephEngine.updateLandmark(snap, "Pog", { x: Math.round(bP.x + dxP), y: bP.y })
  return [snap, label, color]
}

function ArchitectureBeat({ localSec }: { readonly localSec: number }) {
  const focus = localSec < 7 ? 0 : localSec < 11 ? 1 : localSec < 15 ? 2 : 3
  return (
    <div style={grid("1.18fr 0.82fr", 22, true)}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={box(22, "#38BDF8")}>
          <div style={{ ...SB, marginBottom: 14 }}>
            <span style={{ fontSize: 20, fontWeight: 800 }}>深模块门面（Deep Module）：4 行代码驱动完整临床闭环</span>
            <span style={mono(13, "#38BDF8")}>packages/algorithms/src/engine.ts</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {API_LINES.map(([fn, code, note, color], idx) => {
              const rev = easeOutCubic(segProgress(localSec, 2 + idx * 3.2, 4.5 + idx * 3.2))
              const on = localSec >= 3 && idx === focus
              return (
                <div
                  key={fn}
                  style={box("12px 16px", on ? color : "#1E293B", on ? "rgba(56,189,248,0.12)" : "#0B1222", {
                    opacity: 0.22 + rev * 0.78,
                    borderRadius: 12,
                  })}
                >
                  <div style={{ ...SB, marginBottom: 4 }}>
                    <span style={mono(13, color, 800)}>
                      0{idx + 1}. engine.{fn}()
                    </span>
                    <span style={{ fontSize: 13, color: "#94A3B8" }}>{note}</span>
                  </div>
                  <div style={{ ...mono(14.5, "#F8FAFC", 500), ...ELLIP }}>{code}</div>
                </div>
              )
            })}
          </div>
        </div>
        <div style={{ ...colBox("16px 22px", "#1E293B", "#0F172A", true), flex: 1 }}>
          <div style={mono(13, "#94A3B8", 700)}>HIDDEN COMPLEXITY INSIDE THE DEEP MODULE</div>
          <div style={{ ...grid("1fr 1fr", 10), marginTop: 8 }}>
            {LAYERS.map(([name, tag, color]) => (
              <div
                key={name}
                style={{
                  padding: "11px 14px",
                  borderRadius: 10,
                  background: "#131C31",
                  borderLeft: `4px solid ${color}`,
                }}
              >
                <div style={mono(13, color, 700)}>{name}</div>
                <div style={{ fontSize: 13, color: "#CBD5E1", marginTop: 4 }}>{tag}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={colBox(22, "#1E293B", "linear-gradient(170deg,#131C31,#0F172A)", true)}>
        <div>
          <div style={mono(13, "#34D399", 700)}>PURE HEADLESS ESM KERNEL</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>零 DOM · 零 Konva · 四端同核运行</div>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            {["0 DOM APIs", "0 Konva Deps", "100% Pure TS", "Immutable"].map((p) => (
              <span
                key={p}
                style={box("4px 10px", "rgba(52,211,153,0.35)", "rgba(52,211,153,0.12)", {
                  borderRadius: 8,
                  ...mono(12, "#34D399", 700),
                })}
              >
                {p}
              </span>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {RUNTIMES.map(([name, tag, desc, color, rev]) => {
            const op = 0.2 + 0.8 * easeOutCubic(segProgress(localSec, rev, rev + 3))
            return (
              <div
                key={name}
                style={box("14px 18px", color, "#0B1222", { opacity: op, borderRadius: 14, ...SB, gap: 12 })}
              >
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>{name}</div>
                  <div style={{ fontSize: 13, color: "#94A3B8", marginTop: 3 }}>{desc}</div>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    padding: "5px 10px",
                    borderRadius: 8,
                    background: "#131C31",
                    ...mono(12, color, 700),
                  }}
                >
                  {tag}
                </span>
              </div>
            )
          })}
        </div>
        <div
          style={box("12px 16px", "rgba(56,189,248,0.3)", "rgba(56,189,248,0.08)", {
            borderRadius: 12,
            fontSize: 14,
            color: "#CBD5E1",
            textAlign: "center",
          })}
        >
          接下来：进入 <strong style={{ color: "#38BDF8" }}>实时骨骼动态演进 &amp; 可拖拽临床诊断沙盒</strong>
        </div>
      </div>
    </div>
  )
}

function LiveSandboxBeat(props: Chapter8FinaleProps) {
  const {
    localSec,
    interactive = false,
    sandboxSnapshot,
    onLandmarkDrag,
    activeMethodId = "WestChina",
    activeNormSetId,
  } = props
  const sweep = interactive && sandboxSnapshot ? null : computeSweep(localSec)
  const snapshot = interactive && sandboxSnapshot ? sandboxSnapshot : sweep ? sweep[0] : BASE_SNAPSHOT
  const methodId = interactive ? activeMethodId : "WestChina"
  const normSetId = interactive ? activeNormSetId : undefined
  const opts = normSetId ? { normSetId } : undefined
  const report = demoCephEngine.getMethodReport(snapshot, methodId, opts)
  const wc = methodId === "WestChina" ? report : demoCephEngine.getMethodReport(snapshot, "WestChina", opts)

  const mirror = snapshot.orientation === "left"
  const pt = (id: LandmarkId) => mapDisplayPoint(getLandmarkCoord(snapshot, id), mirror)
  const [ptS, ptN, ptA, ptB, ptPrn, ptPogP] = [pt("S"), pt("N"), pt("A"), pt("B"), pt("Prn"), pt("Pogprime")]
  const [snaArc, snbArc] = [describeAngleArc(ptN, ptS, ptA, 40), describeAngleArc(ptN, ptS, ptB, 58)]
  const [snaR, snbR, anbR] = [getRowByKey(wc, "SNA&deg"), getRowByKey(wc, "SNB&deg"), getRowByKey(wc, "ANB&deg")]
  const rows: readonly MethodReportRow[] =
    methodId === "WestChina"
      ? WC_KEYS.map((k) => getRowByKey(report, k)).filter((r): r is MethodReportRow => r !== undefined)
      : report.rows.slice(0, 9)
  const cols = "1.15fr 0.72fr 0.75fr 0.56fr 1.45fr"
  const accent = interactive ? "#38BDF8" : (sweep?.[2] ?? "#38BDF8")
  const foot: CSSProperties = {
    position: "absolute",
    left: 14,
    bottom: 14,
    right: 14,
    ...SB,
    padding: "8px 14px",
    borderRadius: 10,
    background: "rgba(9,13,20,0.88)",
    border: "1px solid #334155",
    ...mono(12, "#CBD5E1"),
  }
  const hi: readonly LandmarkId[] = ["S", "N", "A", "B", "Pog", "Prn", "Pogprime"]

  return (
    <div style={grid("0.94fr 1.06fr", 22, true)}>
      <div style={colBox(0, accent)}>
        <div style={{ padding: "12px 18px", borderBottom: "1px solid #1E293B", ...SB }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: accent }}>
            {interactive ? "交互诊断沙盒 · 直接拖动高亮标志点" : (sweep?.[1] ?? "实时头影测量")}
          </span>
          <span style={mono(13, "#94A3B8")}>
            {snapshot.calibration.mmPerPx ? `${snapshot.calibration.mmPerPx.toFixed(4)} mm/px` : "未标定"} ·{" "}
            {snapshot.orientation.toUpperCase()}
          </span>
        </div>
        <div style={{ ...FILL, position: "relative" }}>
          <SkullStage
            snapshot={snapshot}
            mirrorLeft={mirror}
            highlightedLandmarks={hi}
            draggableLandmarks={interactive ? DRAG_IDS : []}
            onLandmarkDrag={interactive ? onLandmarkDrag : undefined}
            dimOthers
            labelMode="highlighted"
          >
            <line x1={ptS.x} y1={ptS.y} x2={ptN.x} y2={ptN.y} stroke="#38BDF8" strokeWidth={2.8} />
            <line x1={ptN.x} y1={ptN.y} x2={ptA.x} y2={ptA.y} stroke="#F59E0B" strokeWidth={2.6} />
            <line x1={ptN.x} y1={ptN.y} x2={ptB.x} y2={ptB.y} stroke="#34D399" strokeWidth={2.4} />
            <path d={snaArc.path} fill="none" stroke="#F59E0B" strokeWidth={2.4} />
            <path d={snbArc.path} fill="none" stroke="#34D399" strokeWidth={2.2} strokeDasharray="4 2" />
            <text
              x={snaArc.labelPos.x}
              y={snaArc.labelPos.y}
              fill="#F59E0B"
              fontSize={13}
              fontWeight={800}
              fontFamily={MONO}
            >
              SNA {typeof snaR?.value === "number" ? `${snaR.value.toFixed(1)}°` : "-"}
            </text>
            <text
              x={snbArc.labelPos.x}
              y={snbArc.labelPos.y + 12}
              fill="#34D399"
              fontSize={12}
              fontWeight={700}
              fontFamily={MONO}
            >
              SNB {typeof snbR?.value === "number" ? `${snbR.value.toFixed(1)}°` : "-"}
            </text>
            <line
              x1={ptPrn.x}
              y1={ptPrn.y}
              x2={ptPogP.x}
              y2={ptPogP.y}
              stroke="#FB7185"
              strokeWidth={2.2}
              strokeDasharray="6 4"
            />
          </SkullStage>
          <div style={foot}>
            <span>
              <span style={{ color: "#38BDF8" }}>━ SN</span> · <span style={{ color: "#F59E0B" }}>━ NA</span> ·{" "}
              <span style={{ color: "#34D399" }}>━ NB</span> · <span style={{ color: "#FB7185" }}>┄ EP 审美线</span>
            </span>
            <span style={{ color: interactive ? "#38BDF8" : "#94A3B8" }}>
              {interactive ? "可拖拽: A · B · Pog · N · S · 标尺" : "LIVE updateLandmark()"}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14, minHeight: 0 }}>
        <div style={grid("repeat(3, 1fr)", 12)}>
          {(
            [
              ["SNA", snaR, "#F59E0B"],
              ["SNB", snbR, "#34D399"],
              ["ANB", anbR, "#FB7185"],
            ] as const
          ).map(([name, row, acc]) => {
            const [sLbl, sCol, sBg] = statusOf(row?.status ?? "normal")
            return (
              <div key={name} style={box("12px 16px", row?.status === "normal" ? "#1E293B" : sCol)}>
                <div style={SB}>
                  <span style={mono(14, acc, 700)}>{name}</span>
                  <span style={{ padding: "2px 8px", borderRadius: 6, ...mono(12, sCol, 800), background: sBg }}>
                    {sLbl}
                  </span>
                </div>
                <div style={{ ...mono(30, "#F8FAFC", 800), marginTop: 4 }}>
                  {typeof row?.value === "number" ? `${row.value.toFixed(2)}°` : "-"}
                </div>
                <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2, ...ELLIP }}>
                  {row?.interpretation ?? ""}
                </div>
              </div>
            )
          })}
        </div>

        <div style={{ ...colBox("16px 18px"), ...FILL }}>
          <div style={{ ...SB, marginBottom: 10 }}>
            <span style={{ fontSize: 17, fontWeight: 800 }}>
              实时临床报告 · <span style={{ color: "#38BDF8" }}>{report.label}</span>
            </span>
            <span
              style={{
                ...mono(12, normSetId ? "#FB7185" : "#34D399"),
                padding: "4px 10px",
                borderRadius: 8,
                background: "#131C31",
              }}
            >
              {normSetId ? `常模: ${normSetId}` : "常模: 标准成人"} · {report.rows.length} 项
            </span>
          </div>
          <div
            style={{
              ...grid(cols, 0),
              padding: "7px 10px",
              borderRadius: 8,
              background: "#131C31",
              ...mono(12, "#94A3B8", 700),
            }}
          >
            <span>指标</span>
            <span style={{ textAlign: "right" }}>实测值</span>
            <span style={{ textAlign: "right" }}>标准</span>
            <span style={{ textAlign: "center" }}>状态</span>
            <span>临床诊断提示</span>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              marginTop: 8,
              flex: 1,
              justifyContent: "space-between",
            }}
          >
            {rows.map((r) => {
              const [sLbl, sCol, sBg] = statusOf(r.status)
              const [bd, bg] = r.status === "normal" ? ["#1E293B", "#0B1222"] : [sCol, sBg]
              return (
                <div
                  key={r.key}
                  style={{
                    ...box("7px 10px", bd, bg),
                    ...grid(cols, 0),
                    alignItems: "center",
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                >
                  <span style={{ fontWeight: 700, ...ELLIP }}>{r.label}</span>
                  <span style={{ ...mono(13, "#F8FAFC", 800), textAlign: "right" }}>
                    {typeof r.value === "number" ? `${r.value.toFixed(2)}${unitOf(r.unit)}` : "-"}
                  </span>
                  <span style={{ ...mono(12, "#94A3B8", 500), textAlign: "right" }}>{r.standardText}</span>
                  <span style={{ ...mono(12, sCol, 800), textAlign: "center" }}>{sLbl}</span>
                  <span style={{ fontSize: 12, color: "#CBD5E1", ...ELLIP }}>{r.interpretation}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Chapter8Finale(props: Chapter8FinaleProps) {
  const showSandbox = Boolean(props.interactive) || props.localSec >= 30
  const tabs = [
    ["01 深模块 4 行门面 & 四端无头内核", !showSandbox],
    [props.interactive ? "02 交互诊断沙盒（自由拖拽）" : "02 骨性 I / II / III 类实时动态演进", showSandbox],
  ] as const
  return (
    <div style={ROOT}>
      <div style={{ ...SB, height: 40 }}>
        <div style={{ display: "flex", gap: 10 }}>
          {tabs.map(([label, on]) => {
            const [bd, bg, c] = on ? ["#38BDF8", "rgba(56,189,248,0.16)", "#38BDF8"] : ["#1E293B", "#0F172A", "#64748B"]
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
        <div style={mono(13, "#94A3B8", 500)}>
          @ceph/algorithms · <strong style={{ color: "#38BDF8" }}>58</strong> PTS ·{" "}
          <strong style={{ color: "#F59E0B" }}>8</strong> PRIMS · <strong style={{ color: "#FB7185" }}>125</strong> DAG
          · <strong style={{ color: "#2DD4BF" }}>13</strong> PROTOCOLS
        </div>
      </div>
      {showSandbox ? <LiveSandboxBeat {...props} /> : <ArchitectureBeat localSec={props.localSec} />}
    </div>
  )
}
