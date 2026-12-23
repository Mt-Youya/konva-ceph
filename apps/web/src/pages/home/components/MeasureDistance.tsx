import { Group, Label, Rect, Tag, Text } from "react-konva"

import SingleLine from "@/components/SingleLine"
import { useCanvasMeasure } from "@/hooks/useCanvasMeasure"
import { useCanvasViewStore } from "@/stores"

interface IProps {
  layerWidth?: number
  layerHeight?: number
  scale?: number
  setLayerDraggable: (draggable: boolean) => void
}

function MeasureDistance({ layerWidth = 1200, layerHeight = 1100, scale = 1, setLayerDraggable }: IProps) {
  const distance = useCanvasViewStore((s) => s.distance)
  const isReset = useCanvasViewStore((s) => s.isReset)
  const setDistance = useCanvasViewStore((s) => s.setDistance)

  const { groupRef, items, draft, pointer, offset, handleClick, handleMouseMove, removeItem } = useCanvasMeasure({
    pointsPerItem: 2,
    active: distance,
    isReset,
    setActive: setDistance,
    setLayerDraggable,
  })

  return (
    <>
      <Group ref={groupRef}>
        {items.map((item) => (
          <SingleLine
            key={item.id}
            points={item.points}
            movePoint={pointer}
            scale={scale}
            closeDistance={() => removeItem(item.id)}
          />
        ))}
        {draft.length > 0 && (
          <SingleLine key="draft-distance" points={draft} movePoint={pointer} scale={scale} closeDistance={() => {}} />
        )}
      </Group>
      {distance && (
        <Group>
          {draft.length === 0 && pointer && (
            <Label x={pointer.x + 5 / scale} y={pointer.y + 5 / scale}>
              <Tag fill="#32393F" cornerRadius={3 / scale} />
              <Text fill="#fff" text="单击确定测距起点" fontSize={14 / scale} padding={5 / scale} />
            </Label>
          )}
          <Rect
            width={layerWidth / scale}
            height={layerHeight / scale}
            offset={offset}
            onMouseMove={handleMouseMove}
            onClick={handleClick}
          />
        </Group>
      )}
    </>
  )
}

export default MeasureDistance
