import { useEffect, useRef, useState } from "react"

import { getTableData } from "@/apis/getList"
import { useCanvasViewStore, useCephDataStore } from "@/stores"
import { ImageFileTypes } from "@ceph/shared/types"
import type { ImageExcAll } from "@ceph/shared/types"
import { toast } from "@ceph/ui"

const PROGRESS_STEP_MS = (() => {
  switch (import.meta.env.VITE_MODE) {
    case "qa":
    case "qa2":
    case "production":
      return 120
    default:
      return 40
  }
})()

export function useCephUpload() {
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [imgUrl, setImgUrl] = useState<string | null>(null)
  const [imgType, setImgType] = useState("jpeg")

  const loadCountRef = useRef(0)
  const imgUrlRef = useRef<string | null>(null)

  const setStoreImgUrl = useCanvasViewStore((s) => s.setImgUrl)
  const setLateral = useCanvasViewStore((s) => s.setLateral)
  const setLoadCount = useCanvasViewStore((s) => s.setLoadCount)
  const initializeAnalysis = useCephDataStore((s) => s.initializeAnalysis)

  async function uploadFile(file: File) {
    const formData = new FormData()
    formData.append("file", file)
    setLateral(true)
    setLoading(true)
    setProgress(1)

    const intervalId = setInterval(() => {
      setProgress((prev) => (prev < 99 ? prev + 1 : prev))
    }, PROGRESS_STEP_MS)

    try {
      const { code, data, msg } = await getTableData(formData)
      if (code !== 0) {
        toast.add({
          title: "请求失败",
          description: msg,
          type: "error",
        })
        return
      }
      initializeAnalysis(data.point, data["ruler-scaling"])
      setProgress(100)
    } catch {
      setProgress(0)
    } finally {
      clearInterval(intervalId)
      setLoading(false)
    }
  }

  function triggerUpload() {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.addEventListener("change", async (e: Event) => {
      const target = e.target as HTMLInputElement
      const file = target.files?.[0]
      input.remove()
      if (!file) return

      const type = file.type as ImageExcAll
      if (!ImageFileTypes.includes(type)) return

      if (imgUrlRef.current) {
        URL.revokeObjectURL(imgUrlRef.current)
      }
      const nextUrl = URL.createObjectURL(file)
      imgUrlRef.current = nextUrl
      setImgType(type.split("/")[1] || "jpeg")
      setImgUrl(nextUrl)
      setStoreImgUrl(nextUrl)

      loadCountRef.current += 1
      await uploadFile(file)
      setLoadCount(loadCountRef.current)
    })
    input.click()
  }

  useEffect(
    () => () => {
      if (imgUrlRef.current) {
        URL.revokeObjectURL(imgUrlRef.current)
      }
    },
    [],
  )

  return {
    loading,
    progress,
    imgUrl,
    imgType,
    triggerUpload,
  }
}
