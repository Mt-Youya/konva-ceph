import type { CSSProperties } from "react"

import type { MethodReport, MethodReportRow } from "@ceph/algorithms"

import { BASE_SNAPSHOT, clamp, demoCephEngine, easeOutCubic, getRowByKey, segProgress } from "../simulation"

export interface Chapter7ProtocolsProps {
  readonly localSec: number
  readonly durationSec: number
}

const UI = '"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif'
const MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace'
const LOCAL_SET = new Set(["WestChina", "PerkingUniversity", "SH9Hospital", "DoctorLee"])

const SUMMARIES = demoCephEngine.listMethods().map((meta) => {
  const r = demoCephEngine.getMethodReport(BASE_SNAPSHOT, meta.id)
  return {
    meta,
    total: r.rows.length,
    sk: r.rows.filter((x) => x.category === "skeletal").length,
    dn: r.rows.filter((x) => x.category === "dental").length,
    st: r.rows.filter((x) => x.category === "soft-tissue").length,
    local: LOCAL_SET.has(meta.id),
  }
})
const TOTAL_ROWS = SUMMARIES.reduce((acc, s) => acc + s.total, 0)

const WC_ADULT: MethodReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "WestChina")
const WC_CHILD: MethodReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "WestChina", {
  normSetId: "mixed-dentition",
})
const SH9_REP: MethodReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "SH9Hospital")
const LEE_REP: MethodReport = demoCephEngine.getMethodReport(BASE_SNAPSHOT, "DoctorLee")
const NORM_KEYS = ["SNA&deg", "SNB&deg", "ANB&deg", "FH-MP&deg"] as const
const PHASES = [
  ["01 13 套内置正畸流派", 0, 20],
  ["02 学派语义隔离 & 注册守门员", 20, 42],
  ["03 可热切换人群常模 & 运行时扩展", 42, 85],
] as const

const FILL: CSSProperties = { flex: 1, minHeight: 0 }
const SB: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center" }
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
function colBox(pad: number | string, bd = "#1E293B", bg = "#0F172A", op = 1): CSSProperties {
  return { ...box(pad, bd, bg), opacity: op, display: "flex", flexDirection: "column", justifyContent: "space-between" }
}
function mono(s: number, c: string, w = 600): CSSProperties {
  return { fontFamily: MONO, fontSize: s, color: c, fontWeight: w, fontVariantNumeric: "tabular-nums" }
}
function grid(cols: string, gap: number, fill = false): CSSProperties {
  return { display: "grid", gridTemplateColumns: cols, gap, ...(fill ? FILL : {}) }
}
function fmtRow(row: MethodReportRow | undefined, unit: string): string {
  return row && typeof row.value === "number" ? `${row.value.toFixed(2)}${unit}` : "-"
}
function badgeOf(status: MethodReportRow["status"]): readonly [string, string, string] {
  if (status === "up") return ["↑ 偏大", "#FB7185", "rgba(251,113,133,0.18)"]
  if (status === "down") return ["↓ 偏小", "#38BDF8", "rgba(56,189,248,0.18)"]
  return ["✓ 正常", "#34D399", "rgba(52,211,153,0.16)"]
}

function ProtocolsGridBeat({ localSec }: { readonly localSec: number }) {
  return (
    <div style={grid("repeat(5, 1fr)", 14, true)}>
      {SUMMARIES.map((it, idx) => {
        const rev = easeOutCubic(segProgress(localSec, idx * 0.9, idx * 0.9 + 2.8))
        const bd = it.local ? "rgba(45,212,191,0.4)" : "#1E293B"
        const st = {
          ...colBox("16px 18px", bd, "#0F172A", 0.15 + rev * 0.85),
          transform: `translateY(${(1 - rev) * 14}px)`,
        }
        const [tBg, tCol] = it.local ? ["rgba(45,212,191,0.16)", "#2DD4BF"] : ["rgba(56,189,248,0.14)", "#38BDF8"]
        return (
          <div key={it.meta.id} style={st}>
            <div>
              <div style={SB}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: tBg,
                    color: tCol,
                  }}
                >
                  {it.local ? "本土经典" : "国际流派"}
                </span>
                <span style={mono(22, "#F8FAFC", 800)}>
                  {it.total}
                  <span style={{ fontSize: 12, color: "#94A3B8", marginLeft: 3 }}>项</span>
                </span>
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, marginTop: 10 }}>{it.meta.label}</div>
              <div style={{ ...mono(12, "#94A3B8", 500), marginTop: 2 }}>{it.meta.id}</div>
            </div>
            <div>
              <div
                style={{
                  height: 7,
                  borderRadius: 999,
                  background: "#1E293B",
                  overflow: "hidden",
                  display: "flex",
                  gap: 1,
                }}
              >
                <div style={{ width: `${(it.sk / it.total) * 100}%`, background: "#E8E2D5" }} />
                <div style={{ width: `${(it.dn / it.total) * 100}%`, background: "#38BDF8" }} />
                <div style={{ width: `${(it.st / it.total) * 100}%`, background: "#FB7185" }} />
              </div>
              <div style={{ ...SB, marginTop: 6, ...mono(11, "#64748B", 500) }}>
                <span>骨 {it.sk}</span>
                <span>牙 {it.dn}</span>
                <span>软 {it.st}</span>
              </div>
            </div>
          </div>
        )
      })}
      <div
        style={{ ...colBox("18px 24px", "#2DD4BF", "linear-gradient(135deg,#131C31,#0F172A)"), gridColumn: "span 2" }}
      >
        <div style={mono(13, "#2DD4BF", 700)}>protocols/built-in/*.ts · ZERO INHERITANCE</div>
        <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.35 }}>
          13 个独立强类型协议文件 · 显式绑定规范指标 ID、排序、标准均值与临床提示
        </div>
        <div style={{ display: "flex", gap: 18, ...mono(13, "#94A3B8") }}>
          <span style={{ color: "#E8E2D5" }}>■ 骨性 Skeletal</span>
          <span style={{ color: "#38BDF8" }}>■ 牙性 Dental</span>
          <span style={{ color: "#FB7185" }}>■ 软组织 Soft-Tissue</span>
        </div>
      </div>
    </div>
  )
}

function IsolationBeat({ localSec }: { readonly localSec: number }) {
  const [c1, c2, c3] = [
    easeOutCubic(segProgress(localSec, 20, 24)),
    easeOutCubic(segProgress(localSec, 28, 32)),
    easeOutCubic(segProgress(localSec, 34, 38)),
  ]
  const alfh = getRowByKey(SH9_REP, "ALFH/PLFH&rate")
  const [wcFh, shFh] = [fmtRow(getRowByKey(WC_ADULT, "FH-MP&deg"), "°"), fmtRow(getRowByKey(SH9_REP, "FH-MP&deg"), "°")]
  const [wcRt, shRt] = [
    fmtRow(getRowByKey(WC_ADULT, "S-Go/N-Me&rate"), "%"),
    fmtRow(getRowByKey(SH9_REP, "S-Go/N-Me&rate"), "%"),
  ]
  const pairs = [
    [
      "FH-MP (下颌平面角)",
      "skeletal.fh_mp.go1_me",
      "切点 Go1 → Me",
      wcFh,
      "skeletal.fh_mp.go_me",
      "解剖点 Go → Me",
      shFh,
    ],
    [
      "S-Go/N-Me (后前面高比)",
      "skeletal.s_go_n_me_ratio.fh_vertical",
      "FH 竖直投影比",
      wcRt,
      "skeletal.s_go_n_me_ratio.euclidean",
      "两点欧氏直线比",
      shRt,
    ],
  ] as const

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, ...FILL }}>
      <div style={box(22, localSec < 30 ? "#2DD4BF" : "#1E293B", "#0F172A", { opacity: 0.25 + c1 * 0.75 })}>
        <div style={{ ...SB, marginBottom: 14 }}>
          <span style={{ fontSize: 19, fontWeight: 800 }}>同名不同义的彻底隔离：华西分析法 vs 上海九院分析法</span>
          <span style={mono(13, "#2DD4BF")}>EXPLICIT CANONICAL METRIC IDS · LIVE BASE_SNAPSHOT</span>
        </div>
        <div style={grid("1fr 1fr", 18)}>
          {pairs.map(([title, lId, lDef, lVal, rId, rDef, rVal]) => (
            <div key={title} style={box(16, "#1E293B", "#0B1222", { borderRadius: 14 })}>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>{title}</div>
              <div style={{ ...grid("1fr 36px 1fr", 10), alignItems: "center" }}>
                <div style={box(12, "rgba(56,189,248,0.4)", "#131C31", { borderRadius: 10 })}>
                  <div style={{ fontSize: 13, color: "#38BDF8", fontWeight: 700 }}>WestChina 华西</div>
                  <div style={{ ...mono(30, "#F8FAFC", 800), margin: "4px 0" }}>{lVal}</div>
                  <div style={{ fontSize: 13, color: "#CBD5E1" }}>{lDef}</div>
                  <div style={{ ...mono(11, "#64748B", 500), marginTop: 4 }}>{lId}</div>
                </div>
                <div style={{ textAlign: "center", ...mono(18, "#F59E0B", 800) }}>≠</div>
                <div style={box(12, "rgba(45,212,191,0.45)", "#131C31", { borderRadius: 10 })}>
                  <div style={{ fontSize: 13, color: "#2DD4BF", fontWeight: 700 }}>SH9Hospital 上海九院</div>
                  <div style={{ ...mono(30, "#F8FAFC", 800), margin: "4px 0" }}>{rVal}</div>
                  <div style={{ fontSize: 13, color: "#CBD5E1" }}>{rDef}</div>
                  <div style={{ ...mono(11, "#64748B", 500), marginTop: 4 }}>{rId}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={grid("1fr 1fr", 20, true)}>
        <div style={colBox(22, localSec >= 30 && localSec < 36 ? "#F59E0B" : "#1E293B", "#0F172A", 0.25 + c2 * 0.75)}>
          <div>
            <div style={SB}>
              <span style={{ fontSize: 18, fontWeight: 800, color: "#F59E0B" }}>
                ProtocolRegistry 守门员修复历史 Bug
              </span>
              <span style={mono(13, "#94A3B8")}>DoctorLee · 李博分析法</span>
            </div>
            <p style={{ fontSize: 14, color: "#CBD5E1", margin: "10px 0 14px", lineHeight: 1.5 }}>
              旧代码重复键 <code style={mono(13, "#FB7185")}>&quot;N-FH&amp;mm&quot;</code> 静默覆盖了{" "}
              <strong style={{ color: "#34D399" }}>ANS-FH(mm)</strong>。启动期查重恢复两项独立实测值：
            </p>
          </div>
          <div style={grid("1fr 1fr", 14)}>
            <div style={box("14px 16px", "#334155", "#131C31", { borderRadius: 12 })}>
              <div style={mono(13, "#94A3B8")}>N-FH(mm) · skeletal.n_fh</div>
              <div style={{ ...mono(30, "#38BDF8", 800), marginTop: 4 }}>
                {fmtRow(getRowByKey(LEE_REP, "N-FH&mm"), " mm")}
              </div>
            </div>
            <div style={box("14px 16px", "#34D399", "rgba(52,211,153,0.1)", { borderRadius: 12 })}>
              <div style={mono(13, "#34D399", 700)}>ANS-FH(mm) · RESTORED ✓</div>
              <div style={{ ...mono(30, "#34D399", 800), marginTop: 4 }}>
                {fmtRow(getRowByKey(LEE_REP, "ANS-FH&mm"), " mm")}
              </div>
            </div>
          </div>
        </div>

        <div style={colBox(22, localSec >= 36 ? "#38BDF8" : "#1E293B", "#0F172A", 0.25 + c3 * 0.75)}>
          <div>
            <div style={SB}>
              <span style={{ fontSize: 18, fontWeight: 800, color: "#38BDF8" }}>
                医学严谨性：显式待确认，绝不臆造公式
              </span>
              <span style={mono(13, "#94A3B8")}>SH9Hospital</span>
            </div>
            <p style={{ fontSize: 14, color: "#CBD5E1", margin: "10px 0 14px", lineHeight: 1.5 }}>
              针对口径尚待确认的 <code style={mono(13, "#38BDF8")}>ALFH/PLFH</code>，显式声明{" "}
              <code style={mono(13, "#A78BFA")}>unimplemented(...)</code>，前后端透明呈现：
            </p>
          </div>
          <div style={box("14px 18px", "#38BDF8", "#0B1222", { borderRadius: 12, ...SB, gap: 16 })}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={mono(17, "#F8FAFC", 800)}>ALFH/PLFH</span>
                <span
                  style={{
                    ...mono(12, "#38BDF8", 700),
                    padding: "2px 8px",
                    borderRadius: 6,
                    background: "rgba(56,189,248,0.18)",
                  }}
                >
                  {alfh?.outcome.kind ?? "unimplemented"}
                </span>
              </div>
              <div style={{ fontSize: 14, marginTop: 6 }}>
                {alfh?.interpretation ?? "上海九院 ALFH/PLFH 临床计算口径待确认"}
              </div>
            </div>
            <div style={mono(32, "#94A3B8", 800)}>{String(alfh?.value ?? "-")}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function NormBar({
  value,
  mean,
  sd,
  status,
}: {
  readonly value: number
  readonly mean: number
  readonly sd: number
  readonly status: MethodReportRow["status"]
}) {
  const [min, max] = [mean - sd * 3.2, mean + sd * 3.2]
  const pct = (v: number) => clamp(((v - min) / (max - min)) * 100, 3, 97)
  const [low, high] = [pct(mean - sd), pct(mean + sd)]
  const dot = status === "up" ? "#FB7185" : status === "down" ? "#38BDF8" : "#34D399"
  return (
    <div style={{ width: "100%", height: 6, borderRadius: 999, background: "#1E293B", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          left: `${low}%`,
          width: `${high - low}%`,
          height: "100%",
          borderRadius: 999,
          background: "rgba(52,211,153,0.45)",
          border: "1px solid #34D399",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: `${pct(value)}%`,
          top: "50%",
          width: 14,
          height: 14,
          borderRadius: "50%",
          background: dot,
          border: "2px solid #090D14",
          transform: "translate(-50%, -50%)",
        }}
      />
    </div>
  )
}

function normToggleStyle(on: boolean, bg: string): CSSProperties {
  return {
    padding: "8px 16px",
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 700,
    background: on ? bg : "transparent",
    color: on ? "#090D14" : "#94A3B8",
  }
}

function NormSwitchingBeat({ localSec }: { readonly localSec: number }) {
  const isChild = (localSec >= 53 && localSec < 60) || localSec >= 64
  const showExt = localSec >= 73
  const extT = easeOutCubic(segProgress(localSec, 73, 77))
  const report = isChild ? WC_CHILD : WC_ADULT

  return (
    <div style={grid(showExt ? "1.22fr 0.78fr" : "1fr", 20, true)}>
      <div style={{ ...colBox(22, isChild ? "#FB7185" : "#34D399"), gap: 16 }}>
        <div style={SB}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>同一份患者几何快照 · 零重算热切换人群常模</div>
            <div style={{ ...mono(13, "#94A3B8", 500), marginTop: 4 }}>
              getMethodReport(BASE_SNAPSHOT, &quot;WestChina&quot;{isChild ? ', { normSetId: "mixed-dentition" }' : ""})
            </div>
          </div>
          <div style={box(5, "#334155", "#0B1222", { display: "flex", gap: 8, borderRadius: 12 })}>
            <div style={normToggleStyle(!isChild, "#34D399")}>成人常模 (默认)</div>
            <div style={normToggleStyle(isChild, "#FB7185")}>替牙期儿童常模 (7-11岁)</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1, justifyContent: "space-between" }}>
          {NORM_KEYS.map((key) => {
            const row = getRowByKey(report, key)
            if (!row || typeof row.value !== "number" || !row.norm) return null
            const [bTxt, bCol, bBg] = badgeOf(row.status)
            const isSna = key === "SNA&deg"
            const [bd, bg] = isSna
              ? [isChild ? "#FB7185" : "#34D399", isChild ? "rgba(251,113,133,0.12)" : "#131C31"]
              : ["#1E293B", "#131C31"]
            return (
              <div
                key={key}
                style={{
                  ...box("14px 18px", bd, bg),
                  ...grid("110px 128px 150px 1fr 1.25fr", 16),
                  alignItems: "center",
                  borderRadius: 14,
                }}
              >
                <div>
                  <div style={mono(19, "#F8FAFC", 800)}>{row.label.split("(")[0]}</div>
                  <div style={mono(11, "#64748B", 500)}>{isSna ? "焦点指标" : "WestChina"}</div>
                </div>
                <div style={mono(26, "#F8FAFC", 800)}>{row.value.toFixed(2)}°</div>
                <div>
                  <div style={mono(11, "#94A3B8", 500)}>人群标准均值</div>
                  <div style={mono(18, isChild ? "#FB7185" : "#34D399", 700)}>{row.standardText}</div>
                </div>
                <NormBar value={row.value} mean={row.norm.mean} sd={row.norm.sd} status={row.status} />
                <div style={{ ...SB, gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: isSna ? 700 : 500 }}>{row.interpretation}</span>
                  <span
                    style={{
                      flexShrink: 0,
                      padding: "4px 10px",
                      borderRadius: 8,
                      ...mono(13, bCol, 800),
                      background: bBg,
                    }}
                  >
                    {bTxt}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        <div
          style={box("10px 16px", "#1E293B", "#0B1222", { ...SB, borderRadius: 10, fontSize: 14, color: "#CBD5E1" })}
        >
          <span>
            <strong style={mono(14, "#F8FAFC", 800)}>SNA = 80.43°</strong> 数值不变：常模{" "}
            <strong style={mono(14, "#34D399", 700)}>83 ± 4</strong> →{" "}
            <strong style={mono(14, "#FB7185", 700)}>78 ± 1.5</strong>，诊断即时翻转！
          </span>
          <span style={mono(13, "#2DD4BF")}>O(1) Norm Lookup</span>
        </div>
      </div>

      {showExt && (
        <div style={colBox(22, "#2DD4BF", "linear-gradient(170deg,#131C31,#0F172A)", extT)}>
          <div>
            <div style={mono(13, "#2DD4BF", 700)}>RUNTIME EXTENSIBILITY</div>
            <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>零源码修改扩展医院专属分析法</div>
            <pre
              style={box(16, "#1E293B", "#090D14", {
                margin: "16px 0 0",
                borderRadius: 12,
                ...mono(13.5, "#CBD5E1", 500),
                lineHeight: 1.65,
              })}
            >
              {`const engine = createAnalysisEngine({\n  customMetrics: {\n    "custom.n_pog": distancePoints("N", "Pog"),\n  },\n  customProtocols: [hospitalSpec],\n  normSets: [mixedDentitionNorms],\n})`}
            </pre>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              "✓ 自动并入 125+ 节点 DAG 拓扑与环检测",
              "✓ 自动校验自定义协议无重复键、无悬空 ID",
              "✓ 同快照同时输出 13 派与院内专表",
            ].map((line) => (
              <div
                key={line}
                style={box("10px 14px", "rgba(45,212,191,0.28)", "rgba(45,212,191,0.08)", {
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 600,
                })}
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function Chapter7Protocols({ localSec }: Chapter7ProtocolsProps) {
  return (
    <div style={ROOT}>
      <div style={{ ...SB, height: 42 }}>
        <div style={{ display: "flex", gap: 10 }}>
          {PHASES.map(([label, s, e]) => {
            const [on, done] = [localSec >= s && localSec < e, localSec >= e]
            const [bd, bg, c] = on
              ? ["#2DD4BF", "rgba(45,212,191,0.16)", "#2DD4BF"]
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
          PROTOCOLS: <strong style={{ color: "#2DD4BF" }}>{SUMMARIES.length}</strong> · TOTAL ITEMS:{" "}
          <strong style={{ color: "#F8FAFC" }}>{TOTAL_ROWS}</strong>
        </div>
      </div>
      {localSec < 20 ? (
        <ProtocolsGridBeat localSec={localSec} />
      ) : localSec < 42 ? (
        <IsolationBeat localSec={localSec} />
      ) : (
        <NormSwitchingBeat localSec={localSec} />
      )}
    </div>
  )
}
