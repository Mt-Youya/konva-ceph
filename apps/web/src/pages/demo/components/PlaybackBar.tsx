import {
  BookOpen,
  Captions,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react"
import { useState } from "react"
import type { MouseEvent as ReactMouseEvent } from "react"

import { CHAPTERS, formatTimecode, TOTAL_DURATION_SEC } from "@ceph/explainer"
import { Button, cn } from "@ceph/ui"

export interface PlaybackBarProps {
  readonly timeSec: number
  readonly isPlaying: boolean
  readonly speed: number
  readonly showSubtitle: boolean
  readonly voiceEnabled: boolean
  readonly sandboxOpen: boolean
  readonly scriptOpen: boolean
  readonly onTogglePlay: () => void
  readonly onSeek: (nextSec: number) => void
  readonly onSpeedChange: (speed: number) => void
  readonly onToggleSubtitle: () => void
  readonly onToggleVoice: () => void
  readonly onToggleSandbox: () => void
  readonly onToggleScript: () => void
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const

function PlaybackBar({
  timeSec,
  isPlaying,
  speed,
  showSubtitle,
  voiceEnabled,
  sandboxOpen,
  scriptOpen,
  onTogglePlay,
  onSeek,
  onSpeedChange,
  onToggleSubtitle,
  onToggleVoice,
  onToggleSandbox,
  onToggleScript,
}: PlaybackBarProps) {
  const [hoverSec, setHoverSec] = useState<number | null>(null)

  const currentChapterIndex = CHAPTERS.findIndex((ch) => timeSec >= ch.startSec && timeSec < ch.endSec)
  const resolvedIndex = currentChapterIndex === -1 ? CHAPTERS.length - 1 : currentChapterIndex

  function handleTimelineClick(e: ReactMouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    onSeek(ratio * TOTAL_DURATION_SEC)
  }

  function handleTimelineMove(e: ReactMouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setHoverSec(ratio * TOTAL_DURATION_SEC)
  }

  function jumpChapter(delta: number) {
    const nextIdx = Math.max(0, Math.min(CHAPTERS.length - 1, resolvedIndex + delta))
    onSeek(CHAPTERS[nextIdx].startSec)
  }

  const percent = Math.max(0, Math.min(100, (timeSec / TOTAL_DURATION_SEC) * 100))

  return (
    <div className="flex flex-col gap-2.5 border-t border-slate-800 bg-[#0B111D] px-4 py-3 text-slate-100 sm:px-6">
      {/* Interactive 8-Chapter Timeline Scrubber */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="动画播放进度"
        aria-valuemin={0}
        aria-valuemax={TOTAL_DURATION_SEC}
        aria-valuenow={Math.round(timeSec)}
        onClick={handleTimelineClick}
        onMouseMove={handleTimelineMove}
        onMouseLeave={() => setHoverSec(null)}
        className="group relative flex h-5 cursor-pointer items-center"
      >
        <div className="relative flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
          {CHAPTERS.map((ch) => {
            const fill = Math.max(0, Math.min(1, (timeSec - ch.startSec) / ch.durationSec))
            return (
              <div
                key={ch.id}
                style={{ flex: ch.durationSec }}
                className="relative h-full border-r border-[#0B111D] last:border-r-0"
              >
                <div style={{ width: `${fill * 100}%`, backgroundColor: ch.accent }} className="h-full" />
              </div>
            )
          })}
        </div>

        {/* Playhead thumb */}
        <div
          style={{ left: `${percent}%` }}
          className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-sky-300 shadow"
        />

        {hoverSec !== null && (
          <div
            style={{ left: `${(hoverSec / TOTAL_DURATION_SEC) * 100}%` }}
            className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-200 ring-1 ring-slate-700"
          >
            {formatTimecode(hoverSec)}
          </div>
        )}
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="h-8 bg-sky-500 text-slate-950 hover:bg-sky-400"
            onClick={onTogglePlay}
          >
            {isPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
            <span>{isPlaying ? "暂停" : "播放"}</span>
          </Button>

          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="上一章"
            onClick={() => jumpChapter(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="后退 15 秒"
            onClick={() => onSeek(Math.max(0, timeSec - 15))}
          >
            <RotateCcw className="size-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="前进 15 秒"
            onClick={() => onSeek(Math.min(TOTAL_DURATION_SEC, timeSec + 15))}
          >
            <RotateCw className="size-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="下一章"
            onClick={() => jumpChapter(1)}
          >
            <ChevronRight className="size-4" />
          </Button>

          <span className="ml-1 font-mono text-xs text-slate-400 tabular-nums sm:text-sm">
            {formatTimecode(timeSec)} / {formatTimecode(TOTAL_DURATION_SEC)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Speed selector */}
          <div className="flex items-center rounded-md border border-slate-800 bg-slate-900/80 p-0.5">
            {SPEED_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onSpeedChange(option)}
                className={cn(
                  "cursor-pointer rounded px-2 py-1 font-mono text-xs transition-colors",
                  speed === option ? "bg-sky-500/20 font-semibold text-sky-300" : "text-slate-400 hover:text-slate-200",
                )}
              >
                {option}x
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="ghost"
            className={cn(
              "h-8 gap-1.5 text-xs",
              showSubtitle ? "bg-slate-800 text-sky-300" : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
            )}
            onClick={onToggleSubtitle}
          >
            <Captions className="size-3.5" />
            <span>字幕</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            className={cn(
              "h-8 gap-1.5 text-xs",
              voiceEnabled
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
            )}
            onClick={onToggleVoice}
          >
            {voiceEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            <span>语音</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            className={cn(
              "h-8 gap-1.5 text-xs",
              scriptOpen ? "bg-slate-800 text-amber-300" : "text-slate-400 hover:bg-slate-800 hover:text-slate-200",
            )}
            onClick={onToggleScript}
          >
            <BookOpen className="size-3.5" />
            <span>脚本目录</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            className={cn(
              "h-8 gap-1.5 text-xs",
              sandboxOpen
                ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                : "border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15",
            )}
            onClick={onToggleSandbox}
          >
            <FlaskConical className="size-3.5" />
            <span>{sandboxOpen ? "退出实验" : "自由实验"}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

export default PlaybackBar
