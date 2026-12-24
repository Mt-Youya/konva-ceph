import { useEffect, useRef } from "react"

import type { SubtitleCue } from "@ceph/explainer"

interface UseNarrationOptions {
  readonly enabled: boolean
  readonly isPlaying: boolean
  readonly cue: SubtitleCue
  readonly speed: number
}

/**
 * Synchronizes optional browser Web Speech API Chinese narration to the active storyboard cue.
 * Safely degrades to a no-op when `speechSynthesis` is unavailable.
 */
export function useNarration({ enabled, isPlaying, cue, speed }: UseNarrationOptions) {
  const lastCueIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return
    const synth = window.speechSynthesis

    if (!enabled || !isPlaying) {
      synth.cancel()
      lastCueIdRef.current = null
      return
    }

    if (lastCueIdRef.current === cue.id) return
    lastCueIdRef.current = cue.id

    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(cue.text)
    utterance.lang = "zh-CN"
    utterance.rate = Math.max(0.7, Math.min(2, speed))
    synth.speak(utterance)
  }, [cue.id, cue.text, enabled, isPlaying, speed])

  useEffect(
    () => () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel()
      }
    },
    [],
  )
}
