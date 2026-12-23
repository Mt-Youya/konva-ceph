import Konva from "konva"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Group, Image, Layer, Stage } from "react-konva"
import useImage from "use-image"

import { useCanvasViewStore } from "@/stores"
import type { TKWheelEvent } from "@ceph/shared/types"

import BezierLine from "./BezierLine"
import MeasureAngle from "./MeasureAngle"
import MeasureDistance from "./MeasureDistance"

const SCALE_BY = 1.03

function isImageOverViewport(image: HTMLImageElement | undefined, width: number, height: number) {
  const imgWidth = image?.naturalWidth ?? 0
  const imgHeight = image?.naturalHeight ?? 0
  if (!imgWidth || !imgHeight) return false
  return imgHeight > height || imgWidth >= width
}

function fitStageToImage(
  stage: Konva.Stage,
  image: HTMLImageElement | undefined,
  width: number,
  height: number,
): { minScale: number; maxScale: number; scale: number } | null {
  const imgWidth = image?.naturalWidth ?? 0
  const imgHeight = image?.naturalHeight ?? 0
  if (!imgWidth || !imgHeight) return null

  const scaleW = imgWidth / width
  const scaleH = imgHeight / height
  const newScale = scaleW > scaleH ? 1 / scaleW : 1 / scaleH

  stage.scale({ x: newScale, y: newScale })
  stage.x((width * (1 - newScale)) / 2)
  stage.y((height * (1 - newScale)) / 2)

  return {
    minScale: newScale,
    maxScale: newScale * 4,
    scale: newScale,
  }
}

function StageContainer() {
  const imgUrl = useCanvasViewStore((s) => s.imgUrl)
  const lateral = useCanvasViewStore((s) => s.lateral)
  const rotate = useCanvasViewStore((s) => s.rotate)
  const scaleX = useCanvasViewStore((s) => s.scaleX)
  const contrast = useCanvasViewStore((s) => s.contrast)
  const brightness = useCanvasViewStore((s) => s.brightness)
  const isReset = useCanvasViewStore((s) => s.isReset)
  const loadCount = useCanvasViewStore((s) => s.loadCount)
  const setReset = useCanvasViewStore((s) => s.setReset)

  const [layerDraggable, setLayerDraggable] = useState(true)
  const [width, setWidth] = useState(1000)
  const [height, setHeight] = useState(1000)
  const [stageScale, setStageScale] = useState(1)
  const [image] = useImage(imgUrl, "anonymous")

  const scaleBoundsRef = useRef({ minScale: 0.001, maxScale: Number.MAX_SAFE_INTEGER })
  const stageRef = useRef<Konva.Stage>(null)
  const layerRef = useRef<Konva.Layer>(null)
  const imageRef = useRef<Konva.Image>(null)
  const imageGroupRef = useRef<Konva.Group>(null)

  function handleWheel(e: TKWheelEvent) {
    if (e.evt.ctrlKey) return
    e.evt.preventDefault()
    const direction = e.evt.deltaY > 0 ? -1 : 1
    const stage = e.target.getStage()
    const pointer = stage?.getPointerPosition()
    if (!stage || !pointer) return

    const oldScale = stage.scaleX()
    const mousePointTo = {
      x: pointer.x / oldScale - stage.x() / oldScale,
      y: pointer.y / oldScale - stage.y() / oldScale,
    }
    const { maxScale, minScale } = scaleBoundsRef.current
    const newScale =
      direction > 0
        ? oldScale > maxScale
          ? oldScale
          : oldScale * SCALE_BY
        : oldScale < minScale
          ? oldScale
          : oldScale / SCALE_BY
    stage.scale({ x: newScale, y: newScale })
    stage.x(-(mousePointTo.x - pointer.x / newScale) * newScale)
    stage.y(-(mousePointTo.y - pointer.y / newScale) * newScale)
    setStageScale(newScale)
  }

  useEffect(() => {
    const stage = stageRef.current
    const imgNode = imageRef.current
    const stageWrapper = stage?.attrs.container

    function setStageSize() {
      if (!stage || !stageWrapper) return
      stage.width(stageWrapper.clientWidth)
      stage.height(stageWrapper.clientHeight)
      setWidth(stageWrapper.clientWidth)
      setHeight(stageWrapper.clientHeight)
    }

    setStageSize()
    window.addEventListener("resize", setStageSize)
    return () => {
      imgNode?.destroy()
      window.removeEventListener("resize", setStageSize)
    }
  }, [])

  useLayoutEffect(() => {
    if (!isReset) return
    const stage = stageRef.current?.getStage()
    if (!stage) return
    stage.x(0)
    stage.y(0)
    stage.scale({ x: 1, y: 1 })
    setStageScale(1)
    setReset(false)

    if (isImageOverViewport(image, width, height)) {
      const fitted = fitStageToImage(stage, image, width, height)
      if (fitted) {
        scaleBoundsRef.current = { minScale: fitted.minScale, maxScale: fitted.maxScale }
        setStageScale(fitted.scale)
      }
    }
  }, [height, image, isReset, setReset, width])

  useLayoutEffect(() => {
    if (loadCount <= 0) return
    imageRef.current?.cache()
    const stage = stageRef.current?.getStage()
    if (stage && isImageOverViewport(image, width, height)) {
      const fitted = fitStageToImage(stage, image, width, height)
      if (fitted) {
        scaleBoundsRef.current = { minScale: fitted.minScale, maxScale: fitted.maxScale }
        setStageScale(fitted.scale)
      }
    }
  }, [height, image, loadCount, width])

  const measureProps = {
    setLayerDraggable,
    layerWidth: width,
    layerHeight: height,
    scale: stageScale,
  }

  return (
    <Stage
      ref={stageRef}
      onWheel={handleWheel}
      className="h-[calc(100%-100px)] w-full overflow-hidden max-[1300px]:h-[calc(100%-180px)]"
    >
      <Layer draggable={layerDraggable} ref={layerRef}>
        <Group
          x={width / 2}
          y={height / 2}
          scaleX={scaleX}
          rotation={rotate}
          ref={imageGroupRef}
          offset={{ x: (image?.width ?? 0) / 2, y: (image?.height ?? 0) / 2 }}
        >
          <Image
            ref={imageRef}
            image={image}
            contrast={contrast}
            brightness={brightness}
            opacity={lateral ? 1 : 0}
            filters={[Konva.Filters.Brighten, Konva.Filters.Contrast]}
          />
          <BezierLine scale={stageScale} />
        </Group>
        <Group>
          <MeasureDistance {...measureProps} />
          <MeasureAngle {...measureProps} />
        </Group>
      </Layer>
    </Stage>
  )
}

export default StageContainer
