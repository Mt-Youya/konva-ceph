import type Konva from "konva"
import { useRef, useState } from "react"
import { Group, Label, Line, Tag, Text } from "react-konva"

import { vectorAngleDeg } from "@ceph/canvas-kit"
import type { IPoint, TKDragEvent } from "@ceph/shared/types"

import SingleCircle from "./SingleCircle"

interface IProps {
  points: IPoint[]
  movePoint: IPoint | null
  scale: number
  closeAngle: () => void
}

function SingleAngle({ points, movePoint, closeAngle, scale = 1 }: IProps) {
  const [dragged, setDragged] = useState<{ source: IPoint[]; pts: IPoint[] } | null>(null)
  const activePoints = dragged?.source === points ? dragged.pts : points
  const [p1, p2, p3] = activePoints

  const circle1Ref = useRef<Konva.Circle>(null)
  const circle2Ref = useRef<Konva.Circle>(null)
  const circle3Ref = useRef<Konva.Circle>(null)

  function handleCircleMove(e: TKDragEvent, targetIndex: 0 | 1 | 2) {
    e.cancelBubble = true
    const nextPoint = { x: Number(e.target.attrs.x), y: Number(e.target.attrs.y) }
    const nextPts = [...activePoints]
    nextPts[targetIndex] = nextPoint
    setDragged({ source: points, pts: nextPts })
  }

  const line1End = p2 ?? movePoint ?? p1
  const line2End = p3 ?? movePoint ?? p2
  const angle = p2 && p3 ? Math.round(vectorAngleDeg(p2, p1, p2, p3)) : null
  const labelText = angle !== null ? `${angle} °` : ""
  const closeOffsetX = Math.max(52, labelText.length * 8 + 24)

  return (
    <Group draggable>
      <Line stroke="#ffe40080" points={[p1.x, p1.y, line1End.x, line1End.y]} strokeWidth={5 / scale} />
      <SingleCircle
        stroke="#FFE400"
        ref={circle1Ref}
        point={p1}
        radius={5 / scale}
        strokeWidth={2 / scale}
        onDragMove={(e: TKDragEvent) => handleCircleMove(e, 0)}
      />
      {p2 && line2End && (
        <>
          <Line stroke="#ffe40080" strokeWidth={5 / scale} points={[p2.x, p2.y, line2End.x, line2End.y]} />
          <SingleCircle
            stroke="#FFE400"
            ref={circle2Ref}
            point={p2}
            radius={5 / scale}
            strokeWidth={2 / scale}
            onDragMove={(e: TKDragEvent) => handleCircleMove(e, 1)}
          />
        </>
      )}
      {p2 && p3 && (
        <>
          <Group scale={{ x: 1 / scale, y: 1 / scale }}>
            <Label x={p2.x * scale + 10} y={p2.y * scale}>
              <Tag fill="#32393F" cornerRadius={4} />
              <Text padding={10} fill="#FFE400" text={labelText} />
            </Label>
            <Label x={p2.x * scale + 10 + closeOffsetX} y={p2.y * scale}>
              <Tag fill="#32393F" cornerRadius={4} />
              <Text padding={10} fill="#fff" text="X" onClick={closeAngle} />
            </Label>
          </Group>
          <SingleCircle
            stroke="#FFE400"
            ref={circle3Ref}
            point={p3}
            radius={5 / scale}
            strokeWidth={2 / scale}
            onDragMove={(e: TKDragEvent) => handleCircleMove(e, 2)}
          />
        </>
      )}
    </Group>
  )
}

export default SingleAngle
