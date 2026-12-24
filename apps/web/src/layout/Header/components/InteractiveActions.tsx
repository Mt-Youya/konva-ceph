import { Link } from "@tanstack/react-router"
import { Loader2, PlayCircle } from "lucide-react"
import { useState } from "react"

import { angleIcon, distanceIcon, resetIcon } from "@/assets/headers"
import { useCephUpload } from "@/hooks/useCephUpload"
import { exportCephZip } from "@/services/exportCephZip"
import { useCanvasViewStore, useCephDataStore } from "@/stores"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Progress,
  Separator,
  toast,
} from "@ceph/ui"

import { actionKeys } from "../data/data"
import type { ActionType } from "../data/data"
import {
  headerActionActiveClassName,
  headerActionClassName,
  headerBtnContainerClassName,
  headerButtonClassName,
  headerInteractiveWrapperClassName,
  headerLoadingButtonClassName,
  headerMeasureContainerClassName,
  headerResetButtonClassName,
} from "./styles"

type TInteractiveActionType = Extract<ActionType, "angle" | "distance" | "reset">

function InteractiveActions() {
  const [savedOpen, setSavedOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const angle = useCanvasViewStore((s) => s.angle)
  const distance = useCanvasViewStore((s) => s.distance)
  const setAngle = useCanvasViewStore((s) => s.setAngle)
  const setDistance = useCanvasViewStore((s) => s.setDistance)
  const setReset = useCanvasViewStore((s) => s.setReset)
  const resetView = useCanvasViewStore((s) => s.resetView)

  const pointList = useCephDataStore((s) => s.pointList)
  const snapshot = useCephDataStore((s) => s.snapshot)
  const restoreSnapshot = useCephDataStore((s) => s.restoreSnapshot)

  const { loading, progress, imgUrl, imgType, triggerUpload } = useCephUpload()

  function handleAction(action: TInteractiveActionType) {
    switch (action) {
      case actionKeys.ANGLE:
        if (distance) setDistance(false)
        setAngle(!angle)
        return
      case actionKeys.DISTANCE:
        if (angle) setAngle(false)
        setDistance(!distance)
        return
      case actionKeys.RESET:
        setReset(true)
        restoreSnapshot()
        resetView()
        return
    }
  }

  async function handleDownload() {
    if (!pointList.length || !imgUrl) {
      toast.add({
        title: "提示",
        description: "暂无头测点相关信息,请先上传头影图片!",
      })
      return
    }
    setDownloading(true)
    try {
      await exportCephZip({
        pointList,
        snapshot,
        imgUrl,
        imgType,
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <div className={headerInteractiveWrapperClassName}>
        <div className={headerMeasureContainerClassName}>
          <div
            onClick={() => handleAction("distance")}
            className={cn(headerActionClassName, distance && headerActionActiveClassName)}
          >
            <img src={distanceIcon} alt="测距" />
            <span> 测距 </span>
          </div>
          <div
            onClick={() => handleAction("angle")}
            className={cn(headerActionClassName, angle && headerActionActiveClassName)}
          >
            <img src={angleIcon} alt="测角度" />
            <span> 测角度 </span>
          </div>
        </div>
        <div className={headerBtnContainerClassName}>
          <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
            <AlertDialogTrigger render={<button type="button" className={headerResetButtonClassName} />}>
              <img src={resetIcon} alt="reset" />
              <span> 重置 </span>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>重置提示!</AlertDialogTitle>
                <AlertDialogDescription>确定重置嘛?</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    handleAction("reset")
                    setResetOpen(false)
                  }}
                >
                  确定
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button className={headerButtonClassName} onClick={triggerUpload}>
            <span> 上传 </span>
          </Button>
          <Button className={headerLoadingButtonClassName} onClick={handleDownload} disabled={downloading}>
            {downloading && <Loader2 className="animate-spin" data-icon="inline-start" />}
            <span> 下载 </span>
          </Button>
          <Link
            to="/demo"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/10 px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
          >
            <PlayCircle className="size-4" />
            <span>原理动画</span>
          </Link>
        </div>
      </div>

      <Dialog open={loading} onOpenChange={() => {}}>
        <DialogContent
          showCloseButton={false}
          className="w-100 items-center gap-6 rounded-xl p-8 shadow-[0_0_20px_#363636]"
        >
          <DialogHeader className="items-center pr-0">
            <DialogTitle>正在为您生成头影测量 ...</DialogTitle>
          </DialogHeader>
          <div className="flex w-full flex-col items-center gap-2">
            <Progress value={progress} className="w-full" />
            <span className="text-sm font-medium text-foreground">{progress}%</span>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={savedOpen} onOpenChange={setSavedOpen}>
        <DialogContent className="w-130 p-8 sm:max-w-130">
          <DialogHeader>
            <DialogTitle>保存成功</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground">头测分析结果已保存，您可以关闭页面并回到方案设计页面</p>
          <Separator className="my-2.5" />
          <DialogFooter>
            <Button onClick={() => setSavedOpen(false)}>我知道了</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export default InteractiveActions
