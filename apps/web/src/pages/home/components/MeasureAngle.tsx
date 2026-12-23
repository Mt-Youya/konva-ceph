import { Group, Label, Rect, Tag, Text } from "react-konva"

import SingleAngle from "@/components/SingleAngle"
import { useCanvasMeasure } from "@/hooks/useCanvasMeasure"
import { useCanvasViewStore } from "@/stores"

interface IProps {
  layerWidth?: number
  layerHeight?: number
  scale?: number
  setLayerDraggable: (draggable: boolean) => void
}

function MeasureAngle({ layerWidth = 1200, layerHeight = 1100, scale = 1, setLayerDraggable }: IProps) {
  const angle = useCanvasViewStore((s) => s.angle)
  const isReset = useCanvasViewStore((s) => s.isReset)
  const setAngle = useCanvasViewStore((s) => s.setAngle)

  const { groupRef, items, draft, pointer, offset, handleClick, handleMouseMove, removeItem } = useCanvasMeasure({
    pointsPerItem: 3,
    active: angle,
    isReset,
    setActive: setAngle,
    setLayerDraggable,
  })

  const hintText = draft.length === 0 ? "单击确定角度起点" : draft.length === 2 ? "单击确定夹角位置" : null

  return (
    <>
      <Group ref={groupRef}>
        {items.map((item) => (
          <SingleAngle
            key={item.id}
            points={item.points}
            movePoint={pointer}
            scale={scale}
            closeAngle={() => removeItem(item.id)}
          />
        ))}
        {draft.length > 0 && (
          <SingleAngle key="draft-angle" points={draft} movePoint={pointer} scale={scale} closeAngle={() => {}} />
        )}
      </Group>
      {angle && (
        <Group>
          {hintText && pointer && (
            <Label x={pointer.x + 5 / scale} y={pointer.y + 5 / scale}>
              <Tag fill="#32393F" cornerRadius={3 / scale} />
              <Text fill="#fff" text={hintText} fontSize={14 / scale} padding={5 / scale} />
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

export default MeasureAngle
