import JSZip from "jszip"

import type { IPointItem } from "@/stores/types"
import { algosTableData, ANALYSIS_METHODS, evaluateMetricStatus, formatMetricValue } from "@ceph/algorithms"
import type { AllMethodsEvaluation } from "@ceph/algorithms"
import { arrayToCsvSheets } from "@ceph/shared/utils/array2Csv"
import { dataURLtoBlob } from "@ceph/shared/utils/base64ToBlob"
import randomUUID from "@ceph/shared/utils/randomUUID"

export interface ExportCephZipOptions {
  pointList: readonly IPointItem[]
  calcAlgorithmsMap: AllMethodsEvaluation | null
  unitLength: number
  rulerScaling: number
  imgUrl: string
  imgType: string
}

function translateToNOrigin(point: readonly [number, number], originN: readonly [number, number]): [string, string] {
  return [(point[0] - originN[0]).toFixed(2), (point[1] - originN[1]).toFixed(2)]
}

function renderLandmarkOverlayBase64(imgUrl: string, pointList: readonly IPointItem[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.src = imgUrl
    img.addEventListener(
      "load",
      () => {
        const canvas = document.createElement("canvas")
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          reject(new Error("Canvas 2D context unavailable"))
          return
        }
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        ctx.drawImage(img, 0, 0)

        for (const pointItem of pointList) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(pointItem.gps[0], pointItem.gps[1], 3, 0, 2 * Math.PI, true)
          ctx.fillStyle = "#fff"
          ctx.fill()
          ctx.strokeStyle = "#fff"
          ctx.stroke()
          ctx.closePath()
          ctx.font = "14px Arial"
          ctx.fillStyle = "red"
          ctx.fillText(pointItem.name, pointItem.gps[0] + 5, pointItem.gps[1] - 5)
          ctx.restore()
        }

        const dataUrl = canvas.toDataURL()
        canvas.remove()
        resolve(dataUrl.slice(dataUrl.indexOf(",") + 1))
      },
      { once: true },
    )
    img.addEventListener("error", () => reject(new Error("Failed to load X-ray image for export")), { once: true })
  })
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Exports all 13 clinical analysis CSV sheets, N-origin landmark coordinates CSV,
 * original X-ray image, and landmark-annotated X-ray image as a single ZIP archive.
 */
export async function exportCephZip({
  pointList,
  calcAlgorithmsMap,
  unitLength,
  rulerScaling,
  imgUrl,
  imgType,
}: ExportCephZipOptions): Promise<void> {
  const markedImageBase64 = await renderLandmarkOverlayBase64(imgUrl, pointList)
  const zip = new JSZip()

  const sheets = ANALYSIS_METHODS.map(({ id, exportLabel }) => {
    const methodValues = calcAlgorithmsMap?.[id]
    const table = algosTableData[id].map((item) => {
      const value = formatMetricValue(methodValues?.[item.name], item.name, rulerScaling, unitLength)
      const status = evaluateMetricStatus(value, item.standard_value, item.standard_deviation)
      const desc = item.tips?.[status] ?? ""
      return {
        测量项目: item.measure_name,
        标准值: item.standard_value,
        标准差: item.standard_deviation,
        测量值: value,
        测量结果描述: desc,
      }
    })
    return { name: exportLabel, table }
  })

  const originN = pointList.find((p) => p.name === "N")?.gps ?? [0, 0]
  const coordinateTable = pointList.map((p, index) => ({
    序号: index + 1,
    点简写: p.name,
    点坐标: translateToNOrigin(p.gps, originN).join(","),
  }))

  const originalBlob = await dataURLtoBlob(imgUrl)
  const csvSheets = arrayToCsvSheets([...sheets, { name: "坐标版", table: coordinateTable }])
  for (const sheet of csvSheets) {
    zip.file(`分析法/${sheet.name}.csv`, sheet.blob)
  }
  zip.file(`xray_头颅侧位定位片.${imgType}`, originalBlob)
  zip.file(`xray_头颅侧位定位片_Landmark.${imgType}`, markedImageBase64, { base64: true })

  const archive = await zip.generateAsync({ type: "blob" })
  triggerBlobDownload(archive, `头影测量_${randomUUID()}.zip`)
}
