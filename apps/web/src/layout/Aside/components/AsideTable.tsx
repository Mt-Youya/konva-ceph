import { ArrowDown, ArrowUp } from "lucide-react"

import WarningInfo from "@/assets/icons/WarningInfo.svg?url"
import { useCephDataStore } from "@/stores"
import { defaultCephEngine } from "@ceph/algorithms"
import type { MethodReportRow } from "@ceph/algorithms"
import { Empty, EmptyHeader, EmptyTitle, Tooltip, TooltipContent, TooltipTrigger } from "@ceph/ui"

interface MetricValueCellProps {
  row: MethodReportRow
}

const rowClassName =
  "grid grid-cols-[220px_80px_64px_auto] gap-1.25 border-b-2 border-border p-5 text-left text-sm leading-5.5"

function MetricValueCell({ row }: MetricValueCellProps) {
  const { value, status, interpretation, outcome } = row

  if (status === "up") {
    return (
      <>
        <div className="flex items-center gap-1">
          <span>{value}</span>
          <ArrowUp className="size-3.5 text-destructive" />
        </div>
        <div className="flex items-center justify-center">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex cursor-help items-center justify-center" />}>
              <img src={WarningInfo} alt="warning" role="img" />
            </TooltipTrigger>
            <TooltipContent>{interpretation}</TooltipContent>
          </Tooltip>
        </div>
      </>
    )
  }

  if (status === "down") {
    return (
      <>
        <div className="flex items-center gap-1">
          <span>{value}</span>
          <ArrowDown className="size-3.5 text-emerald-500" />
        </div>
        <div className="flex items-center justify-center">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex cursor-help items-center justify-center" />}>
              <img src={WarningInfo} alt="warning" role="img" />
            </TooltipTrigger>
            <TooltipContent>{interpretation}</TooltipContent>
          </Tooltip>
        </div>
      </>
    )
  }

  if (outcome.kind !== "ok" && interpretation) {
    return (
      <div className="flex items-center">
        <Tooltip>
          <TooltipTrigger
            render={
              <span className="cursor-help text-muted-foreground underline decoration-dotted underline-offset-4" />
            }
          >
            {value}
          </TooltipTrigger>
          <TooltipContent>{interpretation}</TooltipContent>
        </Tooltip>
      </div>
    )
  }

  return <div>{value}</div>
}

function AsideTable() {
  const algorithmWay = useCephDataStore((s) => s.algorithmWay)
  const snapshot = useCephDataStore((s) => s.snapshot)

  const report = snapshot ? defaultCephEngine.getMethodReport(snapshot, algorithmWay.key) : null
  const rows = report?.rows ?? []

  return (
    <div className="mt-5 h-130 text-foreground">
      {rows.length > 0 ? (
        <div className="size-full">
          <div>
            <div className={`${rowClassName} border-b-border text-primary`}>
              <div>测量项目</div>
              <div>标准值</div>
              <div>测量值</div>
            </div>
          </div>
          <div className="h-[calc(100%-62px)] overflow-auto scrollbar-thin">
            {rows.map((row) => (
              <div key={row.key} className={rowClassName}>
                <div>{row.label}</div>
                <div>{row.standardText}</div>
                <MetricValueCell row={row} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty className="border-none">
          <EmptyHeader>
            <EmptyTitle className="text-foreground">暂无数据,请上传图片</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  )
}

export default AsideTable
