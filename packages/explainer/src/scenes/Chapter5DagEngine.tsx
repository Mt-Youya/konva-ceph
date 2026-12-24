import type { CSSProperties, ReactNode } from "react"

import { CANONICAL_METRIC_IDS } from "@ceph/algorithms"
import type { AnalysisSnapshot, LandmarkId, Point2D } from "@ceph/algorithms"

import {
  BASE_SNAPSHOT,
  demoCephEngine,
  easeInOutCubic,
  easeOutCubic,
  getLandmarkCoord,
  getRowByKey,
  lerp,
  SAMPLE_POINTS,
  segProgress,
  TOTAL_CANONICAL_METRICS,
} from "../simulation"
import { SkullStage } from "./SkullStage"

export interface Chapter5DagEngineProps {
  readonly localSec: number
  readonly durationSec: number
}

const UI = '"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace'
const AFF_A = demoCephEngine.getAffectedMetrics("A")
const N_SKEL = CANONICAL_METRIC_IDS.filter((id) => id.startsWith("skeletal.")).length
const N_DENT = CANONICAL_METRIC_IDS.filter((id) => id.startsWith("dental.")).length
const N_SOFT = CANONICAL_METRIC_IDS.filter((id) => id.startsWith("soft_tissue.")).length
const MISS_SNAP = demoCephEngine.evaluate({
  points: SAMPLE_POINTS.filter((pt) => pt.name !== "A" && pt.name !== "B"),
  calibration: BASE_SNAPSHOT.calibrationSpec,
  orientation: "right",
})
const MISS_ANB = getRowByKey(demoCephEngine.getMethodReport(MISS_SNAP, "WestChina"), "ANB&deg")
const MISS_SN = MISS_SNAP.metrics["skeletal.s_n"]?.outcome

const SCHOOLS = [
  ["WestChina", "华西", 36, 106],
  ["PerkingUniversity", "北大", 16, 208],
  ["Steiner", "Steiner", 14, 310],
  ["Tweed", "Tweed", 12, 412],
  ["SH9Hospital", "上海九院", 41, 514],
] as const
const PHASES = [
  ["01 跨学派去重", 0, 20],
  ["02 拓扑编译 & 环检测", 20, 40],
  ["03 多米诺增量重算", 40, 60],
  ["04 结构化诊断 MetricOutcome", 60, 90],
] as const
const DAG_LIST = [
  ["S", 112, 108, "S", "蝶鞍", 0, "", "", 0],
  ["N", 112, 198, "N", "鼻根", 0, "", "", 0],
  ["A", 112, 292, "A", "上齿槽座", 0, "", "", 1],
  ["B", 112, 386, "B", "下齿槽座", 0, "", "", 0],
  ["Ptm", 112, 478, "Ptm/FH", "Po·Or", 0, "", "", 0],
  ["U1L1", 112, 568, "U1/L1", "中切牙", 0, "", "", 0],
  ["SN", 476, 114, "S-N", "skeletal.s_n", 1, "skeletal.s_n", "mm", 0],
  ["SNA", 476, 224, "SNA", "skeletal.sna", 1, "skeletal.sna", "°", 1],
  ["SNB", 476, 334, "SNB", "skeletal.snb", 1, "skeletal.snb", "°", 0],
  ["PtmA", 476, 444, "Ptm-A", "skeletal.ptm_a", 1, "skeletal.ptm_a", "mm", 1],
  ["Wits", 476, 550, "Wits", "skeletal.wits", 1, "skeletal.wits", "mm", 1],
  ["U1L1M", 836, 550, "U1-L1", "dental.u1_l1", 1, "dental.u1_l1", "°", 0],
  ["ANB", 836, 278, "ANB", "SNA - SNB", 2, "skeletal.anb", "°", 1],
] as const
const DAG_MAP = Object.fromEntries(DAG_LIST.map((n) => [n[0], n]))
const DAG_EDGES = [
  ["S", "SN", 0],
  ["N", "SN", 0],
  ["S", "SNA", 0],
  ["N", "SNA", 0],
  ["A", "SNA", 1],
  ["S", "SNB", 0],
  ["N", "SNB", 0],
  ["B", "SNB", 0],
  ["A", "PtmA", 1],
  ["Ptm", "PtmA", 0],
  ["A", "Wits", 1],
  ["B", "Wits", 0],
  ["U1L1", "U1L1M", 0],
  ["SNA", "ANB", 1],
  ["SNB", "ANB", 0],
] as const

const FILL: CSSProperties = { flex: 1, minHeight: 0 }
const SB: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
const HDR: CSSProperties = { padding: "12px 18px", borderBottom: "1px solid #1E293B", ...SB }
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
function fmtVal(snap: AnalysisSnapshot, id: string, unit: string): string {
  const o = snap.metrics[id]?.outcome
  return o && o.kind === "ok" ? `${o.value.toFixed(2)}${unit}` : "-"
}
function cubicPt(
  t: number,
  x0: number,
  y0: number,
  c1: number,
  y1: number,
  c2: number,
  y2: number,
  x3: number,
  y3: number,
): Point2D {
  const i = 1 - t
  return {
    x: i ** 3 * x0 + 3 * i ** 2 * t * c1 + 3 * i * t ** 2 * c2 + t ** 3 * x3,
    y: i ** 3 * y0 + 3 * i ** 2 * t * y1 + 3 * i * t ** 2 * y2 + t ** 3 * y3,
  }
}
function tx(x: number, y: number, t: ReactNode, c = "#F8FAFC", s = 14, b = false, m = false, a?: "middle" | "end") {
  return (
    <text x={x} y={y} fill={c} fontSize={s} fontWeight={b ? 700 : 500} fontFamily={m ? MONO : UI} textAnchor={a}>
      {t}
    </text>
  )
}

function CompressionBeat({ localSec }: { readonly localSec: number }) {
  const ct = easeInOutCubic(segProgress(localSec, 3, 14))
  const bt = easeOutCubic(segProgress(localSec, 9, 17))
  const pulse = (localSec * 0.45) % 1
  const cats = [
    ["骨骼指标 Skeletal", N_SKEL, "#E8E2D5", "skeletal.sna · anb · wits"],
    ["牙性指标 Dental", N_DENT, "#38BDF8", "dental.u1_l1 · overjet · overbite"],
    ["软组织指标 Soft Tissue", N_SOFT, "#FB7185", "soft_tissue.ul_ep · z_angle"],
  ] as const

  return (
    <div style={grid("1.36fr 0.64fr", 22, true)}>
      <div style={colBox(20)}>
        <div style={{ ...SB, marginBottom: 6 }}>
          <span style={{ fontSize: 18, fontWeight: 700 }}>跨 13 学派去重收敛：公共几何只计算一次</span>
          <span style={mono(14, "#FB7185")}>SNA 共享 5 派 → 1 规范节点</span>
        </div>
        <svg viewBox="0 0 1120 620" style={{ width: "100%", height: "100%", flex: 1 }}>
          <defs>
            <linearGradient id="c5-flow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#FB7185" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          {tx(24, 38, "13 学派原始表格 (200 行)", "#94A3B8", 15, true)}
          {tx(688, 38, `规范指标 DAG (${TOTAL_CANONICAL_METRICS} 节点)`, "#FB7185", 15, true)}
          {SCHOOLS.map(([id, label, rows, y], idx) => {
            const sy = y + 32
            const dot = cubicPt((pulse + idx * 0.17) % 1, 356, sy, 500, sy, 550, 310, 685, 310)
            const d = `M 356 ${sy} C 500 ${sy}, 550 310, 685 310`
            return (
              <g key={id}>
                <rect x={24} y={y} width={332} height={64} rx={12} fill="#131C31" stroke="#334155" strokeWidth={1.5} />
                {tx(42, y + 28, label, "#F8FAFC", 17, true)}
                {tx(42, y + 50, `${id} · ${rows} rows`, "#94A3B8", 12, false, true)}
                <rect x={272} y={y + 18} width={70} height={28} rx={7} fill="rgba(56,189,248,0.18)" stroke="#38BDF8" />
                {tx(307, y + 37, "SNA", "#38BDF8", 14, true, true, "middle")}
                <path
                  d={d}
                  fill="none"
                  stroke="url(#c5-flow)"
                  strokeWidth={2.4 + ct * 1.4}
                  strokeDasharray="600"
                  strokeDashoffset={600 * (1 - ct)}
                  opacity={0.35 + ct * 0.65}
                />
                {ct > 0.25 && <circle cx={dot.x} cy={dot.y} r={5.5} fill="#FB7185" />}
              </g>
            )
          })}
          {tx(
            172,
            606,
            "+ 其余 8 个流派 (Downs / Ricketts / Jarabak ...) 共 81 行",
            "#64748B",
            13,
            false,
            false,
            "middle",
          )}
          <g opacity={0.4 + ct * 0.6}>
            <rect x={685} y={218} width={404} height={184} rx={20} fill="#131C31" stroke="#FB7185" strokeWidth={2.5} />
            {tx(712, 258, "CANONICAL NODE (COMPUTED ONCE)", "#FB7185", 15, true, true)}
            {tx(712, 310, "skeletal.sna", "#F8FAFC", 34, true, true)}
            {tx(
              712,
              350,
              `= ${fmtVal(BASE_SNAPSHOT, "skeletal.sna", "°")} · 5 派零冗余共享`,
              "#34D399",
              22,
              true,
              true,
            )}
            {tx(712, 382, "依赖标志点: [S, N, A] → 供给 derived: ANB", "#94A3B8", 14)}
          </g>
        </svg>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={box("24px 28px", "#334155", "linear-gradient(160deg,#131C31,#0F172A)", { textAlign: "center" })}>
          <span style={mono(15, "#94A3B8")}>DEDUPLICATED DAG SIZE</span>
          <div style={{ ...mono(82, ct > 0.7 ? "#34D399" : "#FB7185", 800), lineHeight: 1.08, margin: "8px 0" }}>
            {Math.round(lerp(200, TOTAL_CANONICAL_METRICS, ct))}
          </div>
          <div style={{ fontSize: 16, color: "#CBD5E1" }}>
            200 条目 → <strong style={{ color: "#34D399" }}>{TOTAL_CANONICAL_METRICS} 规范节点</strong> (-37.5%)
          </div>
        </div>
        <div style={{ ...colBox(24), flex: 1, justifyContent: "space-between" }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>三大规范目录分布</div>
          {cats.map(([label, cnt, color, ex]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={SB}>
                <span style={{ fontSize: 16, fontWeight: 600 }}>{label}</span>
                <span style={mono(24, color, 800)}>{Math.round(cnt * bt)}</span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: "#1E293B", overflow: "hidden" }}>
                <div
                  style={{ height: "100%", width: `${(cnt / TOTAL_CANONICAL_METRICS) * 100 * bt}%`, background: color }}
                />
              </div>
              <span style={mono(12, "#64748B", 500)}>{ex}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DagSvgDiagram({
  snapshot,
  mode,
  localSec,
}: {
  readonly snapshot: AnalysisSnapshot
  readonly mode: "compile" | "domino"
  readonly localSec: number
}) {
  const ops =
    mode === "compile"
      ? [
          easeOutCubic(segProgress(localSec, 20, 23)),
          easeOutCubic(segProgress(localSec, 23, 27)),
          easeOutCubic(segProgress(localSec, 26, 30)),
        ]
      : [1, 1, 1]
  const cyc = mode === "compile" ? segProgress(localSec, 30.5, 32) * (1 - segProgress(localSec, 38.5, 39.8)) : 0
  const pulse = ((localSec - 40) * 0.75) % 1
  const snSame = snapshot.metrics["skeletal.s_n"] === BASE_SNAPSHOT.metrics["skeletal.s_n"]
  const u1Same = snapshot.metrics["dental.u1_l1"] === BASE_SNAPSHOT.metrics["dental.u1_l1"]
  const cols = [
    [32, 196, "LAYER 0 · 原始标志点", "#E8E2D5", ops[0]],
    [348, 280, "LAYER 1 · 直接指标", "#38BDF8", ops[1]],
    [702, 290, "LAYER 2 · 派生/比例", "#F59E0B", ops[2]],
  ] as const

  return (
    <svg viewBox="0 0 1020 640" style={{ width: "100%", height: "100%" }}>
      <defs>
        <marker id="dag-a0" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#475569" />
        </marker>
        <marker id="dag-a1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#FB7185" />
        </marker>
      </defs>
      {cols.map(([x, w, title, color, op]) => (
        <g key={title} opacity={0.35 + op * 0.65}>
          <rect x={x} y={16} width={w} height={608} rx={14} fill="#0B1222" stroke="#1E293B" />
          {tx(x + 16, 44, title, color, 14, true, true)}
        </g>
      ))}
      {DAG_EDGES.map(([from, to, hot]) => {
        const [a, b] = [DAG_MAP[from], DAG_MAP[to]]
        const [x1, x2] = [a[1] + (a[5] === 0 ? 74 : 112), b[1] - 112]
        const mx = (x1 + x2) / 2
        const isHot = mode === "domino" && hot === 1
        const pt = cubicPt(pulse, x1, a[2], mx, a[2], mx, b[2], x2, b[2])
        const d = `M ${x1} ${a[2]} C ${mx} ${a[2]}, ${mx} ${b[2]}, ${x2} ${b[2]}`
        const mk = isHot ? "url(#dag-a1)" : "url(#dag-a0)"
        return (
          <g key={`${from}-${to}`} opacity={Math.min(ops[a[5]], ops[b[5]])}>
            <path
              d={d}
              fill="none"
              stroke={isHot ? "#FB7185" : "#334155"}
              strokeWidth={isHot ? 3.2 : 1.6}
              markerEnd={mk}
            />
            {isHot && <circle cx={pt.x} cy={pt.y} r={8} fill="#FB7185" opacity={0.28} />}
            {isHot && <circle cx={pt.x} cy={pt.y} r={4.5} fill="#FB7185" />}
          </g>
        )
      })}
      {DAG_LIST.map(([k, x, y, label, sub, layer, mid, unit, hot]) => {
        const lm = layer === 0
        const [w, h] = lm ? [148, 56] : [224, 74]
        const [isHot, isCached] = [mode === "domino" && hot === 1, mode === "domino" && !lm && hot === 0]
        const stroke = isHot ? "#FB7185" : isCached ? "#34D399" : lm ? "#E8E2D5" : "#38BDF8"
        const fill = isHot ? "rgba(251,113,133,0.14)" : isCached ? "rgba(52,211,153,0.1)" : "#131C31"
        const cTxt = (k === "SN" && snSame) || (k === "U1L1M" && u1Same) ? "CACHED (引用复用)" : "CACHED"
        const subTxt = isCached ? cTxt : isHot && !lm ? "RECOMPUTED ↻" : sub
        const subCol = isCached ? "#34D399" : isHot ? "#FDA4AF" : "#94A3B8"
        const [rx, ry] = [x - w / 2, y - h / 2]
        return (
          <g key={k} opacity={ops[layer]}>
            <rect
              x={rx}
              y={ry}
              width={w}
              height={h}
              rx={12}
              fill={fill}
              stroke={stroke}
              strokeWidth={isHot ? 2.5 : 1.5}
            />
            {tx(rx + 14, y - (lm ? 4 : 10), label, "#F8FAFC", lm ? 17 : 18, true, true)}
            {!lm &&
              tx(rx + w - 14, y - 9, fmtVal(snapshot, mid, unit), isHot ? "#FB7185" : "#34D399", 18, true, true, "end")}
            {tx(rx + 14, y + (lm ? 17 : 18), subTxt, subCol, 12, isCached, !isCached)}
          </g>
        )
      })}
      {cyc > 0.02 && (
        <g opacity={cyc}>
          <rect x={698} y={384} width={296} height={126} rx={14} fill="#1F0F19" stroke="#FB7185" strokeWidth={2.4} />
          {tx(716, 414, "✕ GraphCompilationError", "#FB7185", 15, true, true)}
          {tx(716, 442, "环依赖拦截：metric.A ↔ metric.B", "#F8FAFC", 14)}
          <path
            d="M 736 474 C 786 454, 866 454, 916 474 M 916 486 C 866 504, 786 504, 736 486"
            fill="none"
            stroke="#FB7185"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
          {tx(826, 486, "A ⇄ B CYCLE BLOCKED", "#FDA4AF", 13, true, true, "middle")}
        </g>
      )}
    </svg>
  )
}

function DominoBeat({ localSec }: { readonly localSec: number }) {
  const baseA = getLandmarkCoord(BASE_SNAPSHOT, "A")
  const amp = easeOutCubic(segProgress(localSec, 40, 42.5))
  const ph = (localSec - 40) * 0.9
  const movedA: Point2D = {
    x: Math.round(baseA.x + Math.sin(ph) * 18 * amp),
    y: Math.round(baseA.y + Math.cos(ph * 1.15) * 10 * amp),
  }
  const live = demoCephEngine.updateLandmark(BASE_SNAPSHOT, "A", movedA)
  const [ptS, ptN, ptB] = [getLandmarkCoord(live, "S"), getLandmarkCoord(live, "N"), getLandmarkCoord(live, "B")]
  const badge: CSSProperties = {
    position: "absolute",
    left: 14,
    bottom: 14,
    padding: "8px 14px",
    borderRadius: 10,
    background: "rgba(9,13,20,0.88)",
    border: "1px solid #334155",
    ...mono(13, "#CBD5E1", 500),
  }

  return (
    <div style={grid("0.78fr 1.22fr", 22, true)}>
      <div style={colBox(0)}>
        <div style={HDR}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>拖动单个标志点 A</span>
          <span style={mono(14, "#FB7185", 700)}>
            受影响 {AFF_A.length} / {TOTAL_CANONICAL_METRICS} 节点
          </span>
        </div>
        <div style={{ ...FILL, position: "relative" }}>
          <SkullStage
            snapshot={live}
            highlightedLandmarks={["A", "N", "S", "B", "Ptm"]}
            dimOthers
            labelMode="highlighted"
          >
            <line x1={ptS.x} y1={ptS.y} x2={ptN.x} y2={ptN.y} stroke="#38BDF8" strokeWidth={2.4} />
            <line x1={ptN.x} y1={ptN.y} x2={movedA.x} y2={movedA.y} stroke="#FB7185" strokeWidth={2.8} />
            <line x1={ptN.x} y1={ptN.y} x2={ptB.x} y2={ptB.y} stroke="#34D399" strokeWidth={2} opacity={0.7} />
            <circle
              cx={baseA.x}
              cy={baseA.y}
              r={5}
              fill="none"
              stroke="#F59E0B"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
            <line
              x1={baseA.x}
              y1={baseA.y}
              x2={movedA.x}
              y2={movedA.y}
              stroke="#F59E0B"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          </SkullStage>
          <div style={badge}>
            A: ({movedA.x}, {movedA.y}) · updateLandmark(snap, &quot;A&quot;, pos)
          </div>
        </div>
      </div>
      <div style={colBox(14)}>
        <div style={{ ...SB, padding: "2px 8px 8px" }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>反向邻接索引：仅重算红色支路，无关节点引用复用</span>
          <span style={mono(13, "#34D399")}>metrics[&quot;skeletal.s_n&quot;] === prev (true)</span>
        </div>
        <div style={FILL}>
          <DagSvgDiagram snapshot={live} mode="domino" localSec={localSec} />
        </div>
      </div>
    </div>
  )
}

function DiagnosticsBeat({ localSec }: { readonly localSec: number }) {
  const dropped = localSec >= 64
  const [baseA, baseB] = [getLandmarkCoord(BASE_SNAPSHOT, "A"), getLandmarkCoord(BASE_SNAPSHOT, "B")]
  const snVal = MISS_SN && MISS_SN.kind === "ok" ? `${MISS_SN.value.toFixed(2)} mm` : "-"
  const interp = MISS_ANB?.interpretation ?? "缺少标志点: A, B"
  const miss: readonly LandmarkId[] =
    MISS_ANB?.outcome.kind === "missing-landmarks" ? MISS_ANB.outcome.missing : ["A", "B"]
  const rows = [
    ["ok", "#34D399", "正常观测值", `S-N = ${snVal}（未受影响继续输出）`, 67, 0],
    ["missing-landmarks", "#FB7185", `缺失点聚合: [${miss.join(", ")}]`, `ANB → "${interp}"`, 70, 1],
    ["uncalibrated", "#F59E0B", "未校准标尺", '毫米项 → "请先校准标尺"（角度/比例不受影响）', 73, 0],
    ["degenerate", "#A78BFA", "几何退化保护", 'parallel-lines / zero-length → "几何退化，无法计算"', 76, 0],
    ["unimplemented", "#38BDF8", "显式临床待确认", '"上海九院 ALFH/PLFH 临床计算口径待确认"', 79, 0],
  ] as const

  return (
    <div style={grid("0.78fr 1.22fr", 22, true)}>
      <div style={colBox(0)}>
        <div style={HDR}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>
            {dropped ? "模拟缺失标志点 A 与 B" : "完整 58 标志点输入"}
          </span>
          <span style={mono(13, dropped ? "#FB7185" : "#34D399")}>{dropped ? "56 / 58 POINTS" : "58 / 58 POINTS"}</span>
        </div>
        <div style={FILL}>
          <SkullStage
            snapshot={dropped ? MISS_SNAP : BASE_SNAPSHOT}
            highlightedLandmarks={dropped ? ["S", "N"] : ["S", "N", "A", "B"]}
            dimOthers
            labelMode="highlighted"
          >
            {dropped &&
              (
                [
                  [baseA, "A (缺失)"],
                  [baseB, "B (缺失)"],
                ] as const
              ).map(([pt, name]) => (
                <g key={name}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={14 + Math.sin(localSec * 4) * 2.5}
                    fill="rgba(251,113,133,0.14)"
                    stroke="#FB7185"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                  <path
                    d={`M ${pt.x - 6} ${pt.y - 6} L ${pt.x + 6} ${pt.y + 6} M ${pt.x + 6} ${pt.y - 6} L ${pt.x - 6} ${pt.y + 6}`}
                    stroke="#FB7185"
                    strokeWidth={2.2}
                  />
                  {tx(pt.x + 18, pt.y + 5, name, "#FB7185", 14, true, true)}
                </g>
              ))}
          </SkullStage>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={grid("0.84fr 1.16fr", 16)}>
          <div style={box(18, "#334155", "#0F172A", { opacity: 0.72 })}>
            <div style={mono(13, "#94A3B8")}>LEGACY 信息黑洞</div>
            <div style={{ ...mono(32, "#64748B", 800), textDecoration: "line-through", marginTop: 4 }}>
              ANB: &quot;-&quot;
            </div>
            <div style={{ fontSize: 14, color: "#94A3B8", marginTop: 6 }}>
              漏标了哪个点？没标尺？还是两线平行？医生无从判断。
            </div>
          </div>
          <div style={box(18, "#FB7185", "rgba(251,113,133,0.08)")}>
            <div style={mono(13, "#FB7185", 700)}>LIVE ENGINE · DICOM SR 结构化结果</div>
            <div style={{ fontSize: 24, fontWeight: 800, marginTop: 4 }}>{interp}</div>
            <div
              style={{ ...mono(13, "#FDA4AF", 500), marginTop: 8 }}
            >{`{ kind: "missing-landmarks", missing: ["${miss.join('", "')}"], unit: "deg" }`}</div>
          </div>
        </div>
        <div style={{ ...colBox(20, "#1E293B", "#0F172A", 11), flex: 1 }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>五种判别联合状态 · MetricOutcome</div>
          {rows.map(([kind, color, title, detail, at, hi]) => {
            const op = 0.22 + 0.78 * easeOutCubic(segProgress(localSec, at, at + 2.5))
            const [bd, bg] = hi ? ["#FB7185", "rgba(251,113,133,0.14)"] : ["#1E293B", "#131C31"]
            return (
              <div
                key={kind}
                style={{
                  ...box("11px 16px", bd, bg),
                  ...grid("212px 1fr", 14),
                  opacity: op,
                  alignItems: "center",
                  borderRadius: 12,
                }}
              >
                <span style={mono(14, color, 700)}>{kind}</span>
                <div style={{ ...SB, gap: 12 }}>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{title}</span>
                  <span style={mono(13, "#CBD5E1", 500)}>{detail}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function Chapter5DagEngine({ localSec }: Chapter5DagEngineProps) {
  return (
    <div style={ROOT}>
      <div style={{ ...SB, height: 42 }}>
        <div style={{ display: "flex", gap: 10 }}>
          {PHASES.map(([label, s, e]) => {
            const [on, done] = [localSec >= s && localSec < e, localSec >= e]
            const [bd, bg, c] = on
              ? ["#FB7185", "rgba(251,113,133,0.16)", "#FB7185"]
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
          DAG NODES: <strong style={{ color: "#F8FAFC" }}>{TOTAL_CANONICAL_METRICS}</strong> · FROM{" "}
          <strong style={{ color: "#FB7185" }}>200</strong> ROWS
        </div>
      </div>
      {localSec < 20 ? (
        <CompressionBeat localSec={localSec} />
      ) : localSec < 40 ? (
        <div style={{ ...colBox(18), ...FILL }}>
          <div style={{ ...SB, padding: "0 8px 10px" }}>
            <span style={{ fontSize: 18, fontWeight: 700 }}>
              启动期 Kahn 拓扑排序：按层求值，零容忍环依赖与悬空引用
            </span>
            <span style={mono(14, "#38BDF8")}>graph/compiler.ts · O(V + E)</span>
          </div>
          <div style={FILL}>
            <DagSvgDiagram snapshot={BASE_SNAPSHOT} mode="compile" localSec={localSec} />
          </div>
        </div>
      ) : localSec < 60 ? (
        <DominoBeat localSec={localSec} />
      ) : (
        <DiagnosticsBeat localSec={localSec} />
      )}
    </div>
  )
}
