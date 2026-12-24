import { Link } from "@tanstack/react-router"
import { ArrowLeft, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import type { LandmarkId, Point2D } from "@ceph/algorithms"
import {
  CHAPTERS,
  evaluateSandbox,
  ExplainerStage,
  formatTimecode,
  getChapterAtTime,
  getCueAtTime,
  INITIAL_SANDBOX_STATE,
  SUBTITLE_CUES,
  TOTAL_DURATION_SEC,
} from "@ceph/explainer"
import type { SandboxState } from "@ceph/explainer"
import { Button, cn } from "@ceph/ui"

import PlaybackBar from "./components/PlaybackBar"
import SandboxPanel from "./components/SandboxPanel"
import { useNarration } from "./hooks/useNarration"

function DemoPage() {
  const [timeSec, setTimeSec] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [showSubtitle, setShowSubtitle] = useState(true)
  const [voiceEnabled, setVoiceEnabled] = useState(false)
  const [sandboxOpen, setSandboxOpen] = useState(false)
  const [scriptOpen, setScriptOpen] = useState(false)
  const [sandbox, setSandbox] = useState<SandboxState>(INITIAL_SANDBOX_STATE)

  const lastTickRef = useRef<number | null>(null)

  const activeChapter = getChapterAtTime(timeSec)
  const activeCue = getCueAtTime(timeSec)
  const sandboxSnapshot = evaluateSandbox(sandbox)

  useNarration({
    enabled: voiceEnabled,
    isPlaying,
    cue: activeCue,
    speed,
  })

  // Deterministic requestAnimationFrame timeline clock
  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null
      return
    }

    let rafId = 0
    function tick(now: number) {
      const prev = lastTickRef.current ?? now
      lastTickRef.current = now
      const dtSec = Math.min(0.1, (now - prev) / 1000) * speed

      setTimeSec((curr) => {
        const next = curr + dtSec
        if (next >= TOTAL_DURATION_SEC) {
          setIsPlaying(false)
          return TOTAL_DURATION_SEC
        }
        return next
      })
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, speed])

  // Keyboard playback shortcuts (Space = play/pause, Left/Right = ±5s)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return

      if (e.code === "Space") {
        e.preventDefault()
        setIsPlaying((prev) => !prev)
      } else if (e.code === "ArrowRight") {
        e.preventDefault()
        setTimeSec((curr) => Math.min(TOTAL_DURATION_SEC, curr + 5))
      } else if (e.code === "ArrowLeft") {
        e.preventDefault()
        setTimeSec((curr) => Math.max(0, curr - 5))
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  function handleSeek(nextSec: number) {
    setTimeSec(Math.max(0, Math.min(TOTAL_DURATION_SEC, nextSec)))
  }

  function handleTogglePlay() {
    if (timeSec >= TOTAL_DURATION_SEC - 0.1) {
      setTimeSec(0)
      setIsPlaying(true)
      return
    }
    setIsPlaying((prev) => !prev)
  }

  function handleToggleSandbox() {
    setSandboxOpen((prev) => {
      const next = !prev
      if (next) {
        setIsPlaying(false)
        setTimeSec(650)
      }
      return next
    })
  }

  function handleLandmarkDrag(id: LandmarkId, pos: Point2D) {
    setSandbox((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [id]: pos,
      },
    }))
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#06090F] text-slate-100">
      {/* Top Theater Navigation Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0B111D] px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400 hover:text-sky-300"
          >
            <ArrowLeft className="size-3.5" />
            <span>返回工作台</span>
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold text-slate-100 sm:text-base">@ceph/algorithms 原理科普剧场</h1>
            <span className="hidden rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-300 sm:inline-block">
              11:30 · 8 章节 · 零医学基础可读
            </span>
          </div>
        </div>

        {/* Chapter Quick-Jump Strip */}
        <nav aria-label="章节跳转" className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5">
          {CHAPTERS.map((ch) => {
            const active = ch.id === activeChapter.id
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSeek(ch.startSec)}
                className={cn(
                  "shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "bg-slate-800 text-white ring-1 ring-sky-400/70"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200",
                )}
              >
                <span className="mr-1 font-mono text-[11px] opacity-70">{ch.index}</span>
                {ch.shortTitle}
              </button>
            )
          })}
        </nav>
      </header>

      {/* Main Stage + Optional Script / Sandbox Side Panels */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {scriptOpen && (
          <aside className="flex h-64 w-full flex-col border-b border-slate-800 bg-[#0D1422] lg:h-full lg:w-80 lg:shrink-0 lg:border-r lg:border-b-0">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <span className="text-xs font-bold text-amber-300">完整解说脚本（点击跳转）</span>
              <Button size="icon" variant="ghost" className="size-6" onClick={() => setScriptOpen(false)}>
                <X className="size-3.5" />
              </Button>
            </div>
            <div className="flex-1 divide-y divide-slate-800/60 overflow-y-auto">
              {SUBTITLE_CUES.map((cue) => {
                const isCurrent = cue.id === activeCue.id
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => handleSeek(cue.startSec)}
                    className={cn(
                      "flex w-full cursor-pointer flex-col gap-1 px-4 py-2.5 text-left transition-colors",
                      isCurrent ? "bg-sky-500/15" : "hover:bg-slate-800/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-200">{cue.headline}</span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">
                        {formatTimecode(cue.startSec)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-400">{cue.text}</p>
                  </button>
                )
              })}
            </div>
          </aside>
        )}

        <main className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3 sm:p-5">
          <div className="w-full max-w-[1440px] overflow-hidden rounded-xl border border-slate-800 shadow-2xl">
            <ExplainerStage
              timeSec={timeSec}
              viewportMode="responsive"
              showSubtitle={showSubtitle}
              interactive={sandboxOpen}
              sandboxSnapshot={sandboxSnapshot}
              onLandmarkDrag={handleLandmarkDrag}
              activeMethodId={sandbox.methodId}
              activeNormSetId={sandbox.normSetId}
            />
          </div>
        </main>

        {sandboxOpen && <SandboxPanel state={sandbox} snapshot={sandboxSnapshot} onChange={setSandbox} />}
      </div>

      <PlaybackBar
        timeSec={timeSec}
        isPlaying={isPlaying}
        speed={speed}
        showSubtitle={showSubtitle}
        voiceEnabled={voiceEnabled}
        sandboxOpen={sandboxOpen}
        scriptOpen={scriptOpen}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onSpeedChange={setSpeed}
        onToggleSubtitle={() => setShowSubtitle((prev) => !prev)}
        onToggleVoice={() => setVoiceEnabled((prev) => !prev)}
        onToggleSandbox={handleToggleSandbox}
        onToggleScript={() => setScriptOpen((prev) => !prev)}
      />
    </div>
  )
}

export default DemoPage
