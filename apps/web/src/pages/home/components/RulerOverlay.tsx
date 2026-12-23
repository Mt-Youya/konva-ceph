import { Line } from "react-konva"
import { Html } from "react-konva-utils"

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@ceph/ui"

const RULER_UNIT_OPTIONS = [
  { value: 5, label: "5mm" },
  { value: 10, label: "10mm" },
  { value: 15, label: "15mm" },
  { value: 20, label: "20mm" },
] as const

interface RulerOverlayProps {
  ruler1: readonly [number, number]
  ruler2: readonly [number, number]
  scale: number
  scaleX: number
  unitLength: number
  onUnitLengthChange: (unitLength: number) => void
}

export function RulerOverlay({ ruler1, ruler2, scale, scaleX, unitLength, onUnitLengthChange }: RulerOverlayProps) {
  const selectedMm = Math.round(unitLength * 10)
  const ratioStyle = {
    left: `${ruler1[0] + 30 / scale}px`,
    top: `${Math.ceil((ruler1[1] + ruler2[1]) / 2) + 10 / scale}px`,
    transform: `scaleX(${scaleX / scale}) scaleY(${1 / scale})`,
  }

  return (
    <>
      <Html>
        <div className="absolute whitespace-nowrap" style={ratioStyle}>
          <Select
            items={RULER_UNIT_OPTIONS}
            value={selectedMm}
            onValueChange={(value) => {
              if (value != null) onUnitLengthChange(Number(value) / 10)
            }}
          >
            <SelectTrigger size="sm" className="border-border bg-secondary text-secondary-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {RULER_UNIT_OPTIONS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </Html>
      <Line points={[ruler1[0], ruler1[1], ruler2[0], ruler2[1]]} stroke="#FF005C" />
    </>
  )
}
