import type Konva from "konva"
import { useEffect, useRef } from "react"
import { Circle, Image, Layer, Stage, Text } from "react-konva"
import useImage from "use-image"

import { useSelectionStore } from "@/stores"

import constants from "../data/constMap.json"

type PointData = {
  key: string
  name: string
  text: string
  pos: number[]
}

const pointConstants: Record<string, PointData> = { ...constants }
const IMG_SCALE = 440 / 600

function AiPicture() {
  const [image] = useImage("http://yayan-dev.oss-cn-shanghai.aliyuncs.com/935a277347b3454fafcb46e69a3caf73.png")
  const selectPointKey = useSelectionStore((s) => s.selectPointKey)
  const stageRef = useRef<Konva.Stage | null>(null)

  const pointData =
    selectPointKey && selectPointKey !== "ruler1" && selectPointKey !== "ruler2"
      ? (pointConstants[selectPointKey] ?? null)
      : null
  const pointX = pointData ? pointData.pos[0] * IMG_SCALE : 0
  const pointY = pointData ? pointData.pos[1] * IMG_SCALE : 0

  useEffect(() => {
    const stage = stageRef.current
    const stageWrapper = stage?.attrs.container
    if (stage && stageWrapper) {
      stage.width(stageWrapper.clientWidth)
      stage.height(stageWrapper.clientHeight)
    }
  }, [])

  return (
    <div className="mt-8 flex flex-col items-start gap-4">
      <p>Ai点介绍</p>
      <div className="size-110 overflow-hidden rounded-md">
        <Stage ref={stageRef} width={440} height={440}>
          <Layer>
            <Image image={image} width={440} height={440} />
            <Circle x={pointX} y={pointY} radius={3} fill="red" />
            <Text x={pointX - 20} y={pointY - 20} text={pointData?.key} fill="#f00" fontSize={14} />
          </Layer>
        </Stage>
      </div>

      <div className="my-2.5 flex flex-col gap-2.5 text-left">
        <p>{pointData?.name}</p>
        <p>{pointData?.text}</p>
      </div>
    </div>
  )
}

export default AiPicture
