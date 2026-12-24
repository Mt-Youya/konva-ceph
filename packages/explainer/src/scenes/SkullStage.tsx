import { useRef } from "react"
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"

import { LANDMARK_CATALOG } from "@ceph/algorithms"
import type { AnalysisSnapshot, LandmarkId, Point2D } from "@ceph/algorithms"

import { LANDMARK_GROUP_COLORS, SKULL_CONTOURS } from "../simulation"

export interface SkullStageProps {
  readonly snapshot: AnalysisSnapshot
  /** SVG viewBox in skull coordinate space (defaults to full lateral profile framing). */
  readonly viewBox?: string
  /** Mirror X horizontally around x = 500 when rendering left-facing X-ray demonstration. */
  readonly mirrorLeft?: boolean
  /** Fraction [0..1] of landmarks revealed sequentially (for Chapter 1 constellation reveal). */
  readonly landmarkReveal?: number
  /** Show subtle soft-tissue & skeletal contour outlines. */
  readonly showContours?: boolean
  /** Highlight specific landmarks with larger glowing rings and labels. */
  readonly highlightedLandmarks?: readonly LandmarkId[]
  /** Dim non-highlighted landmarks to emphasize geometry overlays. */
  readonly dimOthers?: boolean
  /** Show landmark name labels for highlighted points (or all points if "all"). */
  readonly labelMode?: "highlighted" | "key" | "all" | "none"
  /** Optional interactive drag support for specified landmark IDs. */
  readonly draggableLandmarks?: readonly LandmarkId[]
  readonly onLandmarkDrag?: (id: LandmarkId, pos: Point2D) => void
  /** Custom SVG geometry overlays drawn in the exact skull coordinate space. */
  readonly children?: ReactNode
}

const EMPTY_LANDMARKS: readonly LandmarkId[] = []

const KEY_LANDMARKS: ReadonlySet<LandmarkId> = new Set([
  "S",
  "N",
  "A",
  "B",
  "Pog",
  "Me",
  "Go",
  "Go1",
  "Po",
  "Or",
  "U1",
  "L1",
  "Prn",
  "Sn",
  "ruler1",
  "ruler2",
])

const MIRROR_AXIS_X = 500

export function mapDisplayPoint(pt: Point2D, mirrorLeft: boolean): Point2D {
  return mirrorLeft ? { x: MIRROR_AXIS_X * 2 - pt.x, y: pt.y } : pt
}

function buildPolylinePoints(ids: readonly LandmarkId[], snapshot: AnalysisSnapshot, mirrorLeft: boolean): string {
  const coords: string[] = []
  for (const id of ids) {
    const raw = snapshot.coordinates[id]
    if (!raw) continue
    const pt = mapDisplayPoint(raw, mirrorLeft)
    coords.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
  }
  return coords.join(" ")
}

export function describeAngleArc(
  vertex: Point2D,
  rayAEnd: Point2D,
  rayBEnd: Point2D,
  radius: number,
): { readonly path: string; readonly labelPos: Point2D } {
  const a1 = Math.atan2(rayAEnd.y - vertex.y, rayAEnd.x - vertex.x)
  const a2 = Math.atan2(rayBEnd.y - vertex.y, rayBEnd.x - vertex.x)
  let delta = a2 - a1
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2

  const startX = vertex.x + Math.cos(a1) * radius
  const startY = vertex.y + Math.sin(a1) * radius
  const endX = vertex.x + Math.cos(a1 + delta) * radius
  const endY = vertex.y + Math.sin(a1 + delta) * radius
  const sweepFlag = delta >= 0 ? 1 : 0
  const midAngle = a1 + delta / 2

  return {
    path: `M ${startX.toFixed(1)} ${startY.toFixed(1)} A ${radius} ${radius} 0 0 ${sweepFlag} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
    labelPos: {
      x: vertex.x + Math.cos(midAngle) * (radius + 20),
      y: vertex.y + Math.sin(midAngle) * (radius + 20),
    },
  }
}

export function SkullStage({
  snapshot,
  viewBox = "250 155 495 520",
  mirrorLeft = false,
  landmarkReveal = 1,
  showContours = true,
  highlightedLandmarks = EMPTY_LANDMARKS,
  dimOthers = false,
  labelMode = "highlighted",
  draggableLandmarks = EMPTY_LANDMARKS,
  onLandmarkDrag,
  children,
}: SkullStageProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const draggingRef = useRef<LandmarkId | null>(null)

  const highlightSet = new Set<LandmarkId>(highlightedLandmarks)
  const draggableSet = new Set<LandmarkId>(draggableLandmarks)
  const allEntries = Object.entries(snapshot.coordinates) as Array<[LandmarkId, Point2D]>
  const visibleCount = Math.round(allEntries.length * Math.max(0, Math.min(1, landmarkReveal)))

  function clientToSvgPoint(clientX: number, clientY: number): Point2D | null {
    const svg = svgRef.current
    if (!svg) return null
    const ctm = svg.getScreenCTM()
    if (!ctm) return null
    const pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    const local = pt.matrixTransform(ctm.inverse())
    return mirrorLeft ? { x: MIRROR_AXIS_X * 2 - local.x, y: local.y } : { x: local.x, y: local.y }
  }

  function handlePointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const activeId = draggingRef.current
    if (!activeId || !onLandmarkDrag) return
    const next = clientToSvgPoint(e.clientX, e.clientY)
    if (next) onLandmarkDrag(activeId, { x: Math.round(next.x), y: Math.round(next.y) })
  }

  function handlePointerUp() {
    draggingRef.current = null
  }

  const r1 = snapshot.coordinates.ruler1 ? mapDisplayPoint(snapshot.coordinates.ruler1, mirrorLeft) : null
  const r2 = snapshot.coordinates.ruler2 ? mapDisplayPoint(snapshot.coordinates.ruler2, mirrorLeft) : null

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="h-full w-full select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <defs>
        <pattern id="ceph-drafting-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1E293B" strokeWidth="0.6" opacity="0.6" />
        </pattern>
        <radialGradient id="ceph-lightbox" cx="50%" cy="46%" r="55%">
          <stop offset="0%" stopColor="#162338" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#090D14" stopOpacity="1" />
        </radialGradient>
      </defs>

      <rect x="-200" y="-200" width="1600" height="1400" fill="url(#ceph-lightbox)" />
      <rect x="-200" y="-200" width="1600" height="1400" fill="url(#ceph-drafting-grid)" />

      {showContours && (
        <g opacity={dimOthers ? 0.35 : 0.72} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.softProfile, snapshot, mirrorLeft)}
            stroke="#FB7185"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            opacity="0.7"
          />
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.cranialBase, snapshot, mirrorLeft)}
            stroke="#E8E2D5"
            strokeWidth="2"
            opacity="0.65"
          />
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.maxilla, snapshot, mirrorLeft)}
            stroke="#E8E2D5"
            strokeWidth="2.2"
            opacity="0.8"
          />
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.mandible, snapshot, mirrorLeft)}
            stroke="#E8E2D5"
            strokeWidth="2.5"
            opacity="0.85"
          />
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.upperIncisor, snapshot, mirrorLeft)}
            stroke="#93C5FD"
            strokeWidth="2.5"
          />
          <polyline
            points={buildPolylinePoints(SKULL_CONTOURS.lowerIncisor, snapshot, mirrorLeft)}
            stroke="#93C5FD"
            strokeWidth="2.5"
          />
          <polygon
            points={buildPolylinePoints(SKULL_CONTOURS.upperMolar, snapshot, mirrorLeft)}
            stroke="#93C5FD"
            fill="#60A5FA"
            fillOpacity="0.14"
            strokeWidth="1.4"
          />
          <polygon
            points={buildPolylinePoints(SKULL_CONTOURS.lowerMolar, snapshot, mirrorLeft)}
            stroke="#93C5FD"
            fill="#60A5FA"
            fillOpacity="0.14"
            strokeWidth="1.4"
          />
        </g>
      )}

      {r1 && r2 && (
        <line
          x1={r1.x}
          y1={r1.y}
          x2={r2.x}
          y2={r2.y}
          stroke="#34D399"
          strokeWidth="2.6"
          opacity={dimOthers && !highlightSet.has("ruler1") ? 0.35 : 0.95}
        />
      )}

      {/* Scene-specific geometric overlays */}
      {children}

      {/* Landmarks */}
      <g>
        {allEntries.slice(0, visibleCount).map(([id, raw]) => {
          const pt = mapDisplayPoint(raw, mirrorLeft)
          const meta = LANDMARK_CATALOG[id]
          const color = LANDMARK_GROUP_COLORS[meta.group] ?? "#E8E2D5"
          const isHighlighted = highlightSet.has(id)
          const isDraggable = draggableSet.has(id) && Boolean(onLandmarkDrag)
          const showLabel =
            labelMode === "all" ||
            (labelMode === "key" && (KEY_LANDMARKS.has(id) || isHighlighted)) ||
            (labelMode === "highlighted" && isHighlighted)

          const radius = isDraggable ? 7.5 : isHighlighted ? 5.5 : 2.8
          const opacity = dimOthers && !isHighlighted && !isDraggable ? 0.28 : 1

          return (
            <g
              key={id}
              opacity={opacity}
              style={isDraggable ? { cursor: "grab" } : undefined}
              onPointerDown={
                isDraggable
                  ? (e) => {
                      e.stopPropagation()
                      draggingRef.current = id
                    }
                  : undefined
              }
            >
              {(isHighlighted || isDraggable) && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isDraggable ? 14 : 10}
                  fill={color}
                  fillOpacity="0.18"
                  stroke={color}
                  strokeWidth={isDraggable ? "1.6" : "1"}
                  strokeDasharray={isDraggable ? "3 2" : undefined}
                />
              )}
              <circle cx={pt.x} cy={pt.y} r={radius} fill={color} stroke="#090D14" strokeWidth="1.2" />
              {showLabel && (
                <text
                  x={pt.x + (mirrorLeft ? -10 : 9)}
                  y={pt.y - 6}
                  textAnchor={mirrorLeft ? "end" : "start"}
                  fill={isHighlighted || isDraggable ? "#F8FAFC" : "#CBD5E1"}
                  fontSize={isHighlighted || isDraggable ? 13 : 10}
                  fontWeight={isHighlighted || isDraggable ? 700 : 500}
                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                >
                  {meta.symbol}
                </text>
              )}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
