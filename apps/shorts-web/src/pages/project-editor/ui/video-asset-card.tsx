import { useRef, useState } from "react"
import { AssetCard, Icon } from "@sohizi/ui-v2"

/** `loading` on video is new, and React's types don't have it yet. */
const LAZY = { loading: "lazy" } as Record<string, string>

export function VideoAssetCard({
  name,
  where,
  src,
  posterUrl,
  action,
}: {
  name: string
  where: React.ReactNode
  src: string
  posterUrl?: string
  action?: React.ReactNode
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  const toggle = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play().catch(() => setPlaying(false))
    else video.pause()
  }

  return (
    <AssetCard
      className="cursor-default"
      name={name}
      where={where}
      action={action}
      media={
        <video
          {...LAZY}
          ref={videoRef}
          src={src}
          poster={posterUrl}
          preload={posterUrl ? "none" : "metadata"}
          width={152}
          height={112}
          playsInline
          loop
          muted
          className="size-full object-cover"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      }
      kind={
        <button
          type="button"
          aria-label={`${playing ? "Pause" : "Play"} ${name}`}
          onClick={toggle}
          className="flex size-full cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire"
        >
          <Icon name={playing ? "pause" : "play"} size={14} />
        </button>
      }
    />
  )
}
