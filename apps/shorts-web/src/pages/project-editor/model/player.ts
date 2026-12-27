import { useEffect, useRef, useState } from "react"

export type HyperframesPlayerElement = HTMLElement & {
  iframeElement: HTMLIFrameElement
  currentTime: number
  duration: number
  paused: boolean
  muted: boolean
  ready: boolean
  play?: () => Promise<void> | void
  pause?: () => void
}

export function useHyperframesPlayer(
  compiledHtml: string | null,
  durationSeconds: number,
) {
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [playerBlobUrl, setPlayerBlobUrl] = useState<string | null>(null)

  const playerRef = useRef<HyperframesPlayerElement | null>(null)
  const videoFrameRef = useRef<HTMLDivElement | null>(null)
  // Every edit recompiles the video, which reloads the player from the start.
  const resumeRef = useRef<{
    url: string
    time: number
    playing: boolean
  } | null>(null)

  useEffect(() => {
    void import("@hyperframes/player")
  }, [])

  useEffect(() => {
    if (!compiledHtml) {
      setPlayerBlobUrl(null)
      return
    }
    const url = URL.createObjectURL(
      new Blob([compiledHtml], { type: "text/html" }),
    )
    const el = playerRef.current
    const pending = resumeRef.current
    resumeRef.current = pending
      ? { ...pending, url }
      : el
        ? { url, time: el.currentTime, playing: !el.paused }
        : null
    setPlayerBlobUrl(url)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [compiledHtml])

  useEffect(() => {
    let rafId = 0
    const syncLoop = () => {
      const el = playerRef.current
      const resume = resumeRef.current
      if (el && resume && el.ready && el.getAttribute("src") === resume.url) {
        resumeRef.current = null
        el.currentTime = resume.time
        if (resume.playing) void el.play?.()
      }
      if (el && !resumeRef.current) {
        if (
          typeof el.currentTime === "number" &&
          !Number.isNaN(el.currentTime)
        ) {
          setCurrentTime(el.currentTime)
        }
        if (typeof el.paused === "boolean") {
          setIsPlaying(!el.paused)
        }
      }
      rafId = requestAnimationFrame(syncLoop)
    }
    rafId = requestAnimationFrame(syncLoop)
    return () => cancelAnimationFrame(rafId)
  }, [playerBlobUrl])

  const seekTo = (timeSec: number) => {
    const clamped = Math.max(0, Math.min(durationSeconds, timeSec))
    setCurrentTime(clamped)
    if (resumeRef.current) {
      resumeRef.current.time = clamped
      return
    }
    const el = playerRef.current
    if (el) {
      el.currentTime = clamped
    }
  }

  const togglePlay = () => {
    const el = playerRef.current
    if (!el) return
    if (resumeRef.current) {
      resumeRef.current.playing = !resumeRef.current.playing
      setIsPlaying(resumeRef.current.playing)
      return
    }
    if (el.paused) {
      void el.play?.()
      setIsPlaying(true)
    } else {
      el.pause?.()
      setIsPlaying(false)
    }
  }

  const toggleMute = () => {
    const next = !isMuted
    setIsMuted(next)
    if (playerRef.current) playerRef.current.muted = next
  }

  const openFullscreen = () => {
    void videoFrameRef.current?.requestFullscreen()
  }

  return {
    playerRef,
    videoFrameRef,
    playerBlobUrl,
    currentTime,
    isPlaying,
    isMuted,
    seekTo,
    togglePlay,
    toggleMute,
    openFullscreen,
  }
}
