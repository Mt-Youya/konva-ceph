import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react"

import type { AnalysisSnapshot, CephOrientation, LandmarkId, MethodId, Point2D } from "@ceph/algorithms"
import { demoCephEngine, INITIAL_SANDBOX_STATE } from "@ceph/explainer"
import type { SandboxState } from "@ceph/explainer"
import { Button, cn } from "@ceph/ui"

export interface SandboxPanelProps {
  readonly state: SandboxState
  readonly snapshot: AnalysisSnapshot
  readonly onChange: (next: SandboxState) => void
}

const RULER_MM_OPTIONS = [5, 10, 15, 20] as const

const SKELETAL_PRESETS: ReadonlyArray<{
  readonly label: string
  readonly overrides: Readonly<Partial<Record<LandmarkId, Point2D>>>
}> = [
  { label: "默认 I 类", overrides: {} },
  { label: "II 类前突", overrides: { A: { x: 632, y: 432 }, Pog: { x: 586, y: 598 } } },
  { label: "III 类反合", overrides: { A: { x: 594, y: 437 }, Pog: { x: 636, y: 588 } } },
]

function SandboxPanel({ state, snapshot, onChange }: SandboxPanelProps) {
  const methods = demoCephEngine.listMethods()
  const report = demoCephEngine.getMethodReport(snapshot, state.methodId, {
    normSetId: state.normSetId,
  })

  function update<K extends keyof SandboxState>(key: K, value: SandboxState[K]) {
    onChange({ ...state, [key]: value })
  }

  return (
    <aside className="flex h-full w-full flex-col gap-3 overflow-y-auto border-t border-slate-800 bg-[#0D1422] p-4 text-slate-100 lg:w-96 lg:shrink-0 lg:border-t-0 lg:border-l">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-emerald-300">实时引擎交互沙盒</h2>
          <p className="text-xs text-slate-400">可直接在左侧画布拖动 A / B / Pog / N / S / 标尺点</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-xs text-slate-300 hover:bg-slate-800"
          onClick={() => onChange(INITIAL_SANDBOX_STATE)}
        >
          <RotateCcw className="size-3" />
          <span>还原</span>
        </Button>
      </div>

      {/* Quick skeletal profile presets */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-slate-400">快速模拟骨面型</span>
        <div className="grid grid-cols-3 gap-1.5">
          {SKELETAL_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => update("overrides", preset.overrides)}
              className="cursor-pointer rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400 hover:text-sky-300"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Calibration referenceMm */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-400">物理标尺刻度</span>
          <span className="font-mono text-emerald-300 tabular-nums">
            {snapshot.calibration.mmPerPx ? `${snapshot.calibration.mmPerPx.toFixed(4)} mm/px` : "未校准"} (
            {snapshot.calibration.mode})
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {RULER_MM_OPTIONS.map((mm) => (
            <button
              key={mm}
              type="button"
              onClick={() => update("referenceMm", mm)}
              className={cn(
                "cursor-pointer rounded-md border py-1 font-mono text-xs font-semibold transition-colors",
                state.referenceMm === mm
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500",
              )}
            >
              {mm}mm
            </button>
          ))}
        </div>
      </div>

      {/* Orientation & Norm Set */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-400">X 光片朝向</span>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5">
            {(["right", "left"] as const satisfies readonly CephOrientation[]).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => update("orientation", dir)}
                className={cn(
                  "cursor-pointer rounded py-1 text-xs font-medium",
                  state.orientation === dir
                    ? "bg-violet-500/25 text-violet-200"
                    : "text-slate-400 hover:text-slate-200",
                )}
              >
                {dir === "right" ? "面朝右" : "面朝左"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-400">人群常模</span>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => update("normSetId", undefined)}
              className={cn(
                "cursor-pointer rounded py-1 text-xs font-medium",
                !state.normSetId ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-slate-200",
              )}
            >
              成人
            </button>
            <button
              type="button"
              onClick={() => update("normSetId", "mixed-dentition")}
              className={cn(
                "cursor-pointer rounded py-1 text-xs font-medium",
                state.normSetId === "mixed-dentition"
                  ? "bg-rose-500/25 text-rose-200"
                  : "text-slate-400 hover:text-slate-200",
              )}
            >
              替牙期
            </button>
          </div>
        </div>
      </div>

      {/* Protocol selector */}
      <div className="flex flex-col gap-1">
        <label htmlFor="sandbox-protocol-select" className="text-xs font-medium text-slate-400">
          临床分析流派（共 {methods.length} 种）
        </label>
        <select
          id="sandbox-protocol-select"
          value={state.methodId}
          onChange={(e) => update("methodId", e.target.value as MethodId)}
          className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100 outline-none focus:border-sky-400"
        >
          {methods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} ({m.id})
            </option>
          ))}
        </select>
      </div>

      {/* Real-time evaluated rows */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#090D14]">
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs font-semibold text-slate-400">
          <span>{report.label}</span>
          <span>{report.rows.length} 项指标</span>
        </div>
        <div className="flex-1 divide-y divide-slate-800/70 overflow-y-auto">
          {report.rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-slate-200">{row.label}</div>
                <div className="truncate text-[11px] text-slate-500">
                  标准 {row.standardText}
                  {row.interpretation ? ` · ${row.interpretation}` : ""}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 font-mono font-semibold tabular-nums">
                <span
                  className={cn(
                    row.status === "up" && "text-rose-400",
                    row.status === "down" && "text-emerald-400",
                    row.status === "normal" && "text-slate-100",
                  )}
                >
                  {row.value}
                </span>
                {row.status === "up" && <ArrowUp className="size-3 text-rose-400" />}
                {row.status === "down" && <ArrowDown className="size-3 text-emerald-400" />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}

export default SandboxPanel
