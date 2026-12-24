import { Fragment } from "react"
import { Group, Text } from "react-konva"

import SingleCircle from "@/components/SingleCircle"
import { useCephDebugHooks } from "@/hooks/useCephDebugHooks"
import { useCanvasViewStore, useCephDataStore, useSelectionStore } from "@/stores"
import type { TKDragEvent } from "@ceph/shared/types"

import { RulerOverlay } from "./RulerOverlay"

interface BezierLineProps {
  scale: number
}

function BezierLine({ scale }: BezierLineProps) {
  const named = useCanvasViewStore((s) => s.named)
  const major = useCanvasViewStore((s) => s.major)
  const scaleX = useCanvasViewStore((s) => s.scaleX)

  const pointList = useCephDataStore((s) => s.pointList)
  const referenceMm = useCephDataStore((s) => s.referenceMm)
  const setReferenceMm = useCephDataStore((s) => s.setReferenceMm)
  const updateLandmark = useCephDataStore((s) => s.updateLandmark)
  const commitLandmarkDrag = useCephDataStore((s) => s.commitLandmarkDrag)

  const setSelectPointKey = useSelectionStore((s) => s.setSelectPointKey)

  useCephDebugHooks()

  const ruler1 = pointList.find((item) => item.name === "ruler1")
  const ruler2 = pointList.find((item) => item.name === "ruler2")
  const rulerPair = ruler1 && ruler2 ? { ruler1: ruler1.gps, ruler2: ruler2.gps } : null

  function handleDragMove(e: TKDragEvent, index: number) {
    updateLandmark(index, e.target.attrs.x, e.target.attrs.y)
  }

  return (
    <Group>
      {rulerPair && (
        <RulerOverlay
          ruler1={rulerPair.ruler1}
          ruler2={rulerPair.ruler2}
          scale={scale}
          scaleX={scaleX}
          referenceMm={referenceMm}
          onReferenceMmChange={setReferenceMm}
        />
      )}
      <Group>
        {pointList.map(({ name, gps: [x, y] }, index) => (
          <Fragment key={name}>
            {major && (
              <SingleCircle
                name={name}
                x={x}
                y={y}
                radius={4 / scale}
                stroke={null}
                onDragEnd={() => commitLandmarkDrag(name)}
                onDragMove={(e: TKDragEvent) => handleDragMove(e, index)}
                onMouseOver={() => setSelectPointKey(name)}
              />
            )}
            {named && (
              <Text
                fill="#f00"
                text={name}
                fontSize={20 / scale}
                scaleX={scaleX}
                x={(scaleX === 1 ? 5 : -8) / scale + x}
                y={(scaleX === 1 ? 5 : 0) / scale + y}
              />
            )}
          </Fragment>
        ))}
      </Group>
    </Group>
  )
}

export default BezierLine
