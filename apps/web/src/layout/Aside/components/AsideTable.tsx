import { ArrowDown, ArrowUp } from "lucide-react"

import WarningInfo from "@/assets/icons/WarningInfo.svg?url"
import { useCephDataStore } from "@/stores"
import { algosTableData, evaluateMetricStatus, formatMetricValue } from "@ceph/algorithms"
import type { MetricStatus, MetricValue } from "@ceph/algorithms"
import { Empty, EmptyHeader, EmptyTitle, Tooltip, TooltipContent, TooltipTrigger } from "@ceph/ui"

interface MetricValueCellProps {
  value: MetricValue
  status: MetricStatus
  tips: {
    up: string
    down: string
    normal: string
  }
}

const rowClassName =
  "grid grid-cols-[220px_80px_64px_auto] gap-1.25 border-b-2 border-border p-5 text-left text-sm leading-5.5"

function MetricValueCell({ value, status, tips }: MetricValueCellProps) {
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
            <TooltipContent>{tips.up}</TooltipContent>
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
            <TooltipContent>{tips.down}</TooltipContent>
          </Tooltip>
        </div>
      </>
    )
  }
  return <>{value}</>
}

function AsideTable() {
  const unitLength = useCephDataStore((s) => s.unitLength)
  const rulerScaling = useCephDataStore((s) => s.rulerScaling)
  const algorithmWay = useCephDataStore((s) => s.algorithmWay)
  const calcAlgorithmsMap = useCephDataStore((s) => s.calcAlgorithmsMap)

  const rows = calcAlgorithmsMap
    ? algosTableData[algorithmWay.key].map((item) => {
        const value = formatMetricValue(
          calcAlgorithmsMap[algorithmWay.key]?.[item.name],
          item.name,
          rulerScaling,
          unitLength,
        )
        const status = evaluateMetricStatus(value, item.standard_value, item.standard_deviation)
        return {
          name: item.name,
          measureName: item.measure_name,
          standardText: `${item.standard_value} ± ${item.standard_deviation}`,
          value,
          status,
          tips: item.tips,
        }
      })
    : []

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
              <div key={row.name} className={rowClassName}>
                <div>{row.measureName}</div>
                <div>{row.standardText}</div>
                <MetricValueCell value={row.value} status={row.status} tips={row.tips} />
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
