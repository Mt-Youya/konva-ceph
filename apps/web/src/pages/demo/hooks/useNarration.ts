import { useEffect, useRef } from "react"

import type { SubtitleCue } from "@ceph/explainer"

interface UseNarrationOptions {
  readonly enabled: boolean
  readonly isPlaying: boolean
  readonly cue: SubtitleCue
  readonly speed: number
}

const VOICEOVER_BASE_URL = "/audio/voiceover"

/**
 * Plays pre-generated neural voiceover MP3 clips synchronized to the active storyboard cue.
 */
export function useNarration({ enabled, isPlaying, cue, speed }: UseNarrationOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const clampedSpeed = Math.max(0.5, Math.min(2.5, speed))

  useEffect(() => {
    const audio = new Audio(`${VOICEOVER_BASE_URL}/${cue.id}.mp3`)
    audio.preload = "auto"
    audioRef.current = audio

    return () => {
      audio.pause()
      audio.src = ""
      if (audioRef.current === audio) {
        audioRef.current = null
      }
    }
  }, [cue.id])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.playbackRate = clampedSpeed
  }, [clampedSpeed, cue.id])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!enabled || !isPlaying) {
      audio.pause()
      return
    }
    void audio.play().catch(() => {
      // Autoplay policies or missing assets degrade silently.
    })
  }, [cue.id, enabled, isPlaying])
}
