import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"

import type { AnalysisSnapshot, LandmarkId, MethodId, Point2D } from "@ceph/algorithms"

import { Chapter1Opening } from "./scenes/Chapter1Opening"
import { Chapter2Calibration } from "./scenes/Chapter2Calibration"
import { Chapter3Planes } from "./scenes/Chapter3Planes"
import { Chapter4Primitives } from "./scenes/Chapter4Primitives"
import { Chapter5DagEngine } from "./scenes/Chapter5DagEngine"
import { Chapter6Orientation } from "./scenes/Chapter6Orientation"
import { Chapter7Protocols } from "./scenes/Chapter7Protocols"
import { Chapter8Finale } from "./scenes/Chapter8Finale"
import { clamp } from "./simulation"
import { CHAPTERS, formatTimecode, getChapterAtTime, getCueAtTime, TOTAL_DURATION_SEC } from "./storyboard"
import type { ChapterMeta } from "./storyboard"

export interface ExplainerStageProps {
  /** Playback timestamp in seconds across the full 690s timeline. */
  readonly timeSec: number
  /** Show the bottom broadcast subtitle and 8-segment chapter progress rail (default: true). */
  readonly showSubtitle?: boolean
  /** Exact 1920x1080 px for Remotion, or auto-scaled 16:9 wrapper for web (default: "responsive"). */
  readonly viewportMode?: "fixed-1080p" | "responsive"
  /** Optional interactive sandbox props forwarded to Chapter 8 Finale. */
  readonly interactive?: boolean
  readonly sandboxSnapshot?: AnalysisSnapshot
  readonly onLandmarkDrag?: (id: LandmarkId, pos: Point2D) => void
  readonly activeMethodId?: MethodId
  readonly activeNormSetId?: string
}

const STAGE_WIDTH = 1920
const STAGE_HEIGHT = 1080
const HUD_HEIGHT = 68
const SUBTITLE_HEIGHT = 140

const FONT_UI = '"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif'
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace'

const SCOPED_CSS = `
.ceph-explainer-stage svg.h-full.w-full { width: 100%; height: 100%; display: block; }
.ceph-explainer-stage .select-none { user-select: none; -webkit-user-select: none; }
`

function renderActiveScene(chapter: ChapterMeta, localSec: number, props: ExplainerStageProps) {
  switch (chapter.id) {
    case "opening":
      return <Chapter1Opening localSec={localSec} durationSec={chapter.durationSec} />
    case "calibration":
      return <Chapter2Calibration localSec={localSec} durationSec={chapter.durationSec} />
    case "planes":
      return <Chapter3Planes localSec={localSec} durationSec={chapter.durationSec} />
    case "primitives":
      return <Chapter4Primitives localSec={localSec} durationSec={chapter.durationSec} />
    case "dag-engine":
      return <Chapter5DagEngine localSec={localSec} durationSec={chapter.durationSec} />
    case "orientation":
      return <Chapter6Orientation localSec={localSec} durationSec={chapter.durationSec} />
    case "protocols":
      return <Chapter7Protocols localSec={localSec} durationSec={chapter.durationSec} />
    case "finale":
      return (
        <Chapter8Finale
          localSec={localSec}
          durationSec={chapter.durationSec}
          interactive={props.interactive}
          sandboxSnapshot={props.sandboxSnapshot}
          onLandmarkDrag={props.onLandmarkDrag}
          activeMethodId={props.activeMethodId}
          activeNormSetId={props.activeNormSetId}
        />
      )
  }
}

function StageArtboard(props: ExplainerStageProps & { readonly scale: number }) {
  const { timeSec, showSubtitle = true, scale } = props
  const clampedTime = clamp(timeSec, 0, TOTAL_DURATION_SEC)
  const chapter = getChapterAtTime(clampedTime)
  const cue = getCueAtTime(clampedTime)
  const localSec = clamp(clampedTime - chapter.startSec, 0, chapter.durationSec)
  const contentHeight = showSubtitle ? STAGE_HEIGHT - HUD_HEIGHT - SUBTITLE_HEIGHT : STAGE_HEIGHT - HUD_HEIGHT

  const artboardStyle: CSSProperties = {
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    background: "#090D14",
    color: "#F8FAFC",
    fontFamily: FONT_UI,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    position: "relative",
    boxSizing: "border-box",
    transform: scale === 1 ? undefined : `scale(${scale})`,
    transformOrigin: "top left",
  }

  return (
    <div className="ceph-explainer-stage" style={artboardStyle}>
      <style>{SCOPED_CSS}</style>

      {/* Top Broadcast HUD Bar (68px) */}
      <header
        style={{
          height: HUD_HEIGHT,
          padding: "0 36px",
          background: "#0B111D",
          borderBottom: "1px solid #1E293B",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: chapter.accent,
                display: "inline-block",
              }}
            />
            <span style={{ fontFamily: FONT_MONO, fontSize: 14, fontWeight: 700, color: "#94A3B8" }}>
              @ceph/algorithms
            </span>
          </div>
          <span
            style={{
              padding: "4px 12px",
              borderRadius: 999,
              fontFamily: FONT_MONO,
              fontSize: 14,
              fontWeight: 800,
              color: chapter.accent,
              background: "rgba(15, 23, 42, 0.9)",
              border: `1px solid ${chapter.accent}`,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {String(chapter.index).padStart(2, "0")} / {String(CHAPTERS.length).padStart(2, "0")}
          </span>
          <span style={{ fontSize: 21, fontWeight: 800, color: "#F8FAFC", letterSpacing: "-0.01em" }}>
            {chapter.title}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span
            style={{
              padding: "5px 14px",
              borderRadius: 8,
              background: "#0F172A",
              border: "1px solid #334155",
              fontFamily: FONT_MONO,
              fontSize: 14,
              fontWeight: 600,
              color: chapter.accent,
            }}
          >
            {chapter.moduleTag}
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 16,
              fontWeight: 700,
              color: "#CBD5E1",
              fontVariantNumeric: "tabular-nums",
              minWidth: 132,
              textAlign: "right",
            }}
          >
            {formatTimecode(clampedTime)} / {formatTimecode(TOTAL_DURATION_SEC)}
          </span>
        </div>
      </header>

      {/* Main Content Canvas (872px with subtitle, 1012px without) */}
      <main style={{ width: STAGE_WIDTH, height: contentHeight, overflow: "hidden", flexShrink: 0 }}>
        {renderActiveScene(chapter, localSec, props)}
      </main>

      {/* Bottom Broadcast Subtitle & 8-Segment Progress Rail (140px) */}
      {showSubtitle && (
        <footer
          style={{
            height: SUBTITLE_HEIGHT,
            background: "linear-gradient(180deg, #0B111D 0%, #090D14 100%)",
            borderTop: "1px solid #1E293B",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flexShrink: 0,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              flex: 1,
              padding: "14px 64px 10px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              gap: 6,
            }}
          >
            {cue.headline && (
              <div style={{ fontSize: 19, fontWeight: 800, color: chapter.accent, letterSpacing: "0.01em" }}>
                {cue.headline}
              </div>
            )}
            <div style={{ fontSize: 25, fontWeight: 600, color: "#F8FAFC", lineHeight: 1.38, maxWidth: 1680 }}>
              {cue.text}
            </div>
          </div>

          <div style={{ height: 8, padding: "0 16px 4px", display: "flex", gap: 6, boxSizing: "border-box" }}>
            {CHAPTERS.map((ch) => {
              const fill = clamp((clampedTime - ch.startSec) / ch.durationSec, 0, 1)
              return (
                <div
                  key={ch.id}
                  style={{
                    flex: ch.durationSec,
                    height: 4,
                    borderRadius: 999,
                    background: "#1E293B",
                    overflow: "hidden",
                  }}
                >
                  <div style={{ width: `${fill * 100}%`, height: "100%", background: ch.accent }} />
                </div>
              )
            })}
          </div>
        </footer>
      )}
    </div>
  )
}

export function ExplainerStage(props: ExplainerStageProps) {
  const { viewportMode = "responsive" } = props
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    if (viewportMode !== "responsive") return
    const el = containerRef.current
    if (!el || typeof ResizeObserver === "undefined") return

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width && width > 0) {
        setScale(width / STAGE_WIDTH)
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [viewportMode])

  if (viewportMode === "fixed-1080p") {
    return <StageArtboard {...props} scale={1} />
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        aspectRatio: "16 / 9",
        position: "relative",
        overflow: "hidden",
        background: "#090D14",
      }}
    >
      <div style={{ position: "absolute", top: 0, left: 0, width: STAGE_WIDTH, height: STAGE_HEIGHT }}>
        <StageArtboard {...props} scale={scale} />
      </div>
    </div>
  )
}
