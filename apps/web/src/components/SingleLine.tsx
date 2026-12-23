import type Konva from "konva"
import { useRef, useState } from "react"
import { Group, Label, Line, Tag, Text } from "react-konva"

import { useCephDataStore } from "@/stores"
import { computeRulerScaling } from "@ceph/algorithms"
import { distanceBetweenPoints, roundTo } from "@ceph/canvas-kit"
import type { IPoint, TKDragEvent } from "@ceph/shared/types"

import SingleCircle from "./SingleCircle"

interface IProps {
  points: IPoint[]
  movePoint: IPoint | null
  scale: number
  closeDistance: () => void
}

function SingleLine({ points, movePoint, closeDistance, scale = 1 }: IProps) {
  const [dragged, setDragged] = useState<{ source: IPoint[]; pts: IPoint[] } | null>(null)
  const activePoints = dragged?.source === points ? dragged.pts : points
  const [p1, p2] = activePoints

  const unitLength = useCephDataStore((s) => s.unitLength)
  const pointList = useCephDataStore((s) => s.pointList)

  const circle1Ref = useRef<Konva.Circle>(null)
  const circle2Ref = useRef<Konva.Circle>(null)

  function handleCircleMove(e: TKDragEvent, targetIndex: 0 | 1) {
    e.cancelBubble = true
    const nextPoint = { x: Number(e.target.attrs.x), y: Number(e.target.attrs.y) }
    const nextPts = [...activePoints]
    nextPts[targetIndex] = nextPoint
    setDragged({ source: points, pts: nextPts })
  }

  const endPoint = p2 ?? movePoint ?? p1
  const mmPerPx = computeRulerScaling(pointList, unitLength)
  const distanceMm = p2 ? roundTo(distanceBetweenPoints(p1, p2) * (mmPerPx > 0 ? mmPerPx : 1), 1) : 0
  const labelText = `${distanceMm} mm`
  const anchor = p2 && p2.x > p1.x ? p2 : p1
  const closeOffsetX = Math.max(60, labelText.length * 8 + 24)

  return (
    <Group draggable>
      <Line stroke="#83ECCB" points={[p1.x, p1.y, endPoint.x, endPoint.y]} strokeWidth={5 / scale} />
      <SingleCircle
        ref={circle1Ref}
        point={p1}
        radius={5 / scale}
        strokeWidth={2 / scale}
        onDragMove={(e: TKDragEvent) => handleCircleMove(e, 0)}
      />
      {p2 && (
        <>
          <SingleCircle
            ref={circle2Ref}
            point={p2}
            radius={5 / scale}
            strokeWidth={2 / scale}
            onDragMove={(e: TKDragEvent) => handleCircleMove(e, 1)}
          />
          <Group scale={{ x: 1 / scale, y: 1 / scale }}>
            <Label x={anchor.x * scale + 10} y={anchor.y * scale}>
              <Tag fill="#414141" cornerRadius={4} />
              <Text padding={10} fill="#83eccb" text={labelText} />
            </Label>
            <Label x={anchor.x * scale + 10 + closeOffsetX} y={anchor.y * scale}>
              <Tag fill="#414141" cornerRadius={4} />
              <Text padding={10} fill="#fff" text="X" onClick={closeDistance} />
            </Label>
          </Group>
        </>
      )}
    </Group>
  )
}

export default SingleLine
