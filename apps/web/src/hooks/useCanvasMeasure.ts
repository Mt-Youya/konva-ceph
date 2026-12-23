import type Konva from "konva"
import { useEffect, useRef, useState } from "react"

import type { IPoint } from "@ceph/shared/types"
import randomUUID from "@ceph/shared/utils/randomUUID"

export interface MeasuredItem {
  id: string
  points: IPoint[]
}

interface UseCanvasMeasureOptions {
  pointsPerItem: number
  active: boolean
  isReset: boolean
  setActive: (active: boolean) => void
  setLayerDraggable: (draggable: boolean) => void
}

/**
 * Shared finite-state machine for interactive multi-point Konva canvas measurements
 * (2-point distance, 3-point angle).
 */
export function useCanvasMeasure({
  pointsPerItem,
  active,
  isReset,
  setActive,
  setLayerDraggable,
}: UseCanvasMeasureOptions) {
  const [items, setItems] = useState<MeasuredItem[]>([])
  const [draft, setDraft] = useState<IPoint[]>([])
  const [pointer, setPointer] = useState<IPoint | null>(null)
  const [offset, setOffset] = useState<IPoint>({ x: 0, y: 0 })
  const [prevActive, setPrevActive] = useState(active)
  const [prevReset, setPrevReset] = useState(isReset)

  if (active !== prevActive) {
    setPrevActive(active)
    if (!active) {
      setDraft([])
      setPointer(null)
    }
  }

  if (isReset !== prevReset) {
    setPrevReset(isReset)
    if (isReset) {
      setItems([])
      setDraft([])
      setPointer(null)
    }
  }

  const groupRef = useRef<Konva.Group>(null)

  function handleClick() {
    const layer = groupRef.current?.getLayer()
    const point = layer?.getRelativePointerPosition()
    if (!point) return

    const nextDraft = [...draft, point]
    if (nextDraft.length >= pointsPerItem) {
      setItems((prev) => [...prev, { id: randomUUID(), points: nextDraft }])
      setDraft([])
      setPointer(null)
      setActive(false)
      setLayerDraggable(true)
    } else {
      setDraft(nextDraft)
    }
  }

  function handleMouseMove() {
    const stage = groupRef.current?.getStage()
    if (!stage) return

    const currentScale = stage.scaleX() || 1
    const nextOffset = {
      x: Math.floor(stage.x() / currentScale),
      y: Math.floor(stage.y() / currentScale),
    }
    if (nextOffset.x !== offset.x || nextOffset.y !== offset.y) {
      setOffset(nextOffset)
    }

    const layer = groupRef.current?.getLayer()
    const pos = layer?.getRelativePointerPosition()
    if (pos) {
      setPointer(pos)
    }
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  useEffect(() => {
    setLayerDraggable(!active)
  }, [active, setLayerDraggable])

  return {
    groupRef,
    items,
    draft,
    pointer,
    offset,
    handleClick,
    handleMouseMove,
    removeItem,
  }
}
