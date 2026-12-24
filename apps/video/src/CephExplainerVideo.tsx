import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion"

import { ExplainerStage } from "@ceph/explainer"

export interface CephExplainerVideoProps {
  /** Timeline start offset in seconds (0 for full film, chapter.startSec for standalone chapter). */
  readonly startOffsetSec?: number
  /** Toggle bottom Chinese broadcast subtitle bar. */
  readonly showSubtitle?: boolean
}

export function CephExplainerVideo({ startOffsetSec = 0, showSubtitle = true }: CephExplainerVideoProps) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const timeSec = startOffsetSec + frame / fps

  return (
    <AbsoluteFill style={{ backgroundColor: "#090D14" }}>
      <ExplainerStage timeSec={timeSec} viewportMode="fixed-1080p" showSubtitle={showSubtitle} />
    </AbsoluteFill>
  )
}
