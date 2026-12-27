import * as React from "react"
import {
  Image as ImageIcon,
  Maximize,
  Pause,
  Play,
  Video,
  Volume2,
} from "lucide-react"
import { cn } from "../lib/utils"
import { formatTime } from "./directive-grammar"
import { youtubeEmbedId, youtubeThumbnail } from "./model"
import {
  KoliCard,
  KoliEditableText,
  attr,
  useAttributeEditor,
  waveformBars,
} from "./parts"
import { MONO_SM } from "./list-editing"
import type { KoliDirectiveProps } from "./parts"

export type KoliMediaVariant = "block" | "tile"

export interface KoliMediaProps extends KoliDirectiveProps {
  variant?: KoliMediaVariant
}

function MediaPlaceholder({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-center rounded-md bg-surface-3 text-text-tertiary",
        className,
      )}
    >
      <ImageIcon className="size-6" aria-hidden />
    </div>
  )
}

function MediaCaption({
  icon: IconComponent,
  label,
  onLabelChange,
  trailing,
}: {
  icon: typeof ImageIcon
  label: string
  onLabelChange?: (value: string) => void
  trailing?: React.ReactNode
}) {
  return (
    <figcaption className="flex w-full items-center gap-2.5 text-[0.8125rem] leading-4.5 text-text-secondary">
      <IconComponent
        className="size-3.5 shrink-0 text-text-tertiary"
        aria-hidden
      />
      <KoliEditableText
        value={label}
        onChange={onLabelChange}
        placeholder="Describe the media"
        block
        className="min-w-0 flex-1"
      />
      {trailing}
    </figcaption>
  )
}

function SourceField({
  value,
  onChange,
}: {
  value: string
  onChange?: (value: string) => void
}) {
  if (!onChange) return null
  return (
    <KoliEditableText
      value={value}
      onChange={onChange}
      placeholder="https://…"
      block
      className={cn(MONO_SM, "text-text-tertiary")}
      aria-label="Source URL"
    />
  )
}

function TileCaption({ label }: { label: string }) {
  if (!label) return null
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-surface-glass-strong px-2.5 py-2 text-[0.75rem] leading-4 font-medium text-text-primary opacity-0 transition-opacity group-hover/tile:opacity-100">
      {label}
    </span>
  )
}

export function KoliImage({
  label,
  attributes,
  variant = "block",
  onLabelChange,
  onAttributeChange,
  className,
}: KoliMediaProps) {
  const src = attr(attributes, "src")
  const text = label ?? ""
  const edit = useAttributeEditor(onAttributeChange)

  if (variant === "tile") {
    return (
      <figure
        className={cn(
          "group/tile relative m-0 h-42.5 overflow-hidden rounded-sm bg-surface-3",
          className,
        )}
      >
        {src ? (
          <img src={src} alt={text} className="size-full object-cover" />
        ) : (
          <MediaPlaceholder className="h-full rounded-sm" />
        )}
        <TileCaption label={text} />
      </figure>
    )
  }

  return (
    <figure className={cn("m-0 flex w-full flex-col gap-2.5", className)}>
      {src ? (
        <img
          src={src}
          alt={text}
          className="h-98 w-full rounded-md object-cover"
        />
      ) : (
        <MediaPlaceholder className="h-98" />
      )}
      <MediaCaption
        icon={ImageIcon}
        label={text}
        onLabelChange={onLabelChange}
      />
      <SourceField value={src} onChange={edit("src")} />
    </figure>
  )
}

function useMediaPlayback<T extends HTMLMediaElement>() {
  const ref = React.useRef<T>(null)
  const [playing, setPlaying] = React.useState(false)
  const [current, setCurrent] = React.useState(0)
  const [duration, setDuration] = React.useState(0)

  const toggle = React.useCallback(() => {
    const media = ref.current
    if (!media) return
    if (media.paused) void media.play().catch(() => setPlaying(false))
    else media.pause()
  }, [])

  const seek = React.useCallback((ratio: number) => {
    const media = ref.current
    if (!media || !Number.isFinite(media.duration)) return
    media.currentTime = Math.max(0, Math.min(1, ratio)) * media.duration
  }, [])

  const mediaProps = {
    ref,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: (event: React.SyntheticEvent<T>) =>
      setCurrent(event.currentTarget.currentTime),
    onLoadedMetadata: (event: React.SyntheticEvent<T>) =>
      setDuration(event.currentTarget.duration || 0),
  }

  const progress = duration > 0 ? current / duration : 0
  return { ref, playing, current, duration, progress, toggle, seek, mediaProps }
}

function seekRatio(event: React.MouseEvent<HTMLElement>): number {
  const rect = event.currentTarget.getBoundingClientRect()
  return rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0
}

export function KoliVideo({
  label,
  attributes,
  variant = "block",
  onLabelChange,
  onAttributeChange,
  className,
}: KoliMediaProps) {
  const src = attr(attributes, "src")
  const text = label ?? ""
  const edit = useAttributeEditor(onAttributeChange)
  const playback = useMediaPlayback<HTMLVideoElement>()

  if (variant === "tile") {
    return (
      <figure
        className={cn(
          "group/tile relative m-0 h-42.5 overflow-hidden rounded-sm bg-surface-3",
          className,
        )}
      >
        {src ? (
          <video
            src={src}
            muted
            playsInline
            preload="metadata"
            className="size-full object-cover"
          />
        ) : (
          <MediaPlaceholder className="h-full rounded-sm" />
        )}
        <span className="absolute bottom-2 left-2 flex size-7 items-center justify-center rounded-full border border-border-strong bg-surface-glass-strong backdrop-blur-sm">
          <Play className="size-3 fill-current text-text-primary" aria-hidden />
        </span>
        <TileCaption label={text} />
      </figure>
    )
  }

  return (
    <figure className={cn("m-0 flex w-full flex-col gap-2.5", className)}>
      <div className="relative h-98 w-full overflow-hidden rounded-md bg-surface-3">
        {src ? (
          <video
            {...playback.mediaProps}
            src={src}
            playsInline
            preload="metadata"
            className="size-full object-cover"
            aria-label={text}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-30 bg-linear-to-b from-transparent to-bg-void/75" />
        {!playback.playing ? (
          <button
            type="button"
            onClick={playback.toggle}
            aria-label="Play video"
            className="absolute top-1/2 left-1/2 flex size-16 -translate-1/2 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-surface-glass-strong backdrop-blur-md"
          >
            <Play
              className="size-6 fill-current text-text-primary"
              aria-hidden
            />
          </button>
        ) : null}
        <div className="absolute inset-x-0 bottom-3 flex items-center gap-3 px-4 text-text-primary">
          <button
            type="button"
            onClick={playback.toggle}
            aria-label={playback.playing ? "Pause" : "Play"}
            className="cursor-pointer"
          >
            {playback.playing ? (
              <Pause className="size-4 fill-current" aria-hidden />
            ) : (
              <Play className="size-4 fill-current" aria-hidden />
            )}
          </button>
          <span className={MONO_SM}>{formatTime(playback.current)}</span>
          <span
            role="presentation"
            onClick={(event) => playback.seek(seekRatio(event))}
            className="relative h-1 flex-1 cursor-pointer overflow-hidden rounded-full bg-border-strong"
          >
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-action-fire"
              style={{ width: `${playback.progress * 100}%` }}
            />
          </span>
          <span className={cn(MONO_SM, "text-text-secondary")}>
            {formatTime(playback.duration)}
          </span>
          <Volume2 className="size-4" aria-hidden />
          <button
            type="button"
            aria-label="Full screen"
            className="cursor-pointer"
            onClick={() => void playback.ref.current?.requestFullscreen()}
          >
            <Maximize className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <MediaCaption
        icon={Video}
        label={text}
        onLabelChange={onLabelChange}
        trailing={
          playback.duration ? (
            <span className={cn(MONO_SM, "text-text-tertiary")}>
              {formatTime(playback.duration)}
            </span>
          ) : null
        }
      />
      <SourceField value={src} onChange={edit("src")} />
    </figure>
  )
}

export function KoliAudio({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliDirectiveProps) {
  const src = attr(attributes, "src")
  const edit = useAttributeEditor(onAttributeChange)
  const playback = useMediaPlayback<HTMLAudioElement>()
  const bars = React.useMemo(
    () => waveformBars(src || label || "audio", 58),
    [src, label],
  )
  const playedBars = Math.round(playback.progress * bars.length)

  return (
    <KoliCard className={cn("flex flex-col gap-2 p-3", className)}>
      <div className="flex w-full items-center gap-3.5">
        {src ? (
          <audio {...playback.mediaProps} src={src} preload="metadata" />
        ) : null}
        <button
          type="button"
          onClick={playback.toggle}
          aria-label={playback.playing ? "Pause audio" : "Play audio"}
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-action-light text-text-on-light"
        >
          {playback.playing ? (
            <Pause className="size-4.5 fill-current" aria-hidden />
          ) : (
            <Play className="size-4.5 fill-current" aria-hidden />
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <KoliEditableText
            value={label ?? ""}
            onChange={onLabelChange}
            placeholder="Audio label"
            block
            className="truncate text-[0.875rem] leading-5 font-medium text-text-primary"
          />
          <span
            role="presentation"
            onClick={(event) => playback.seek(seekRatio(event))}
            className="flex h-6 cursor-pointer items-center gap-0.5 overflow-hidden"
          >
            {bars.map((height, index) => (
              <span
                key={index}
                className={cn(
                  "w-0.75 shrink-0 rounded-[0.09375rem]",
                  index < playedBars ? "bg-action-fire" : "bg-border-strong",
                )}
                style={{ height: `${height * 100}%` }}
              />
            ))}
          </span>
        </div>
        <span className={cn(MONO_SM, "shrink-0 text-text-tertiary")}>
          {formatTime(playback.current)} / {formatTime(playback.duration)}
        </span>
      </div>
      <SourceField value={src} onChange={edit("src")} />
    </KoliCard>
  )
}

export function KoliYoutube({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliDirectiveProps) {
  const src = attr(attributes, "src")
  const text = label ?? ""
  const edit = useAttributeEditor(onAttributeChange)
  const [playing, setPlaying] = React.useState(false)
  const embedId = youtubeEmbedId(src)
  const thumbnail = youtubeThumbnail(src)

  return (
    <figure className={cn("m-0 flex w-full flex-col gap-2.5", className)}>
      <div className="relative h-98 w-full overflow-hidden rounded-md bg-surface-3">
        {playing && embedId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${embedId}?autoplay=1`}
            title={text || "YouTube video"}
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="size-full border-0"
          />
        ) : (
          <>
            {thumbnail ? (
              <img
                src={thumbnail}
                alt={text}
                className="size-full object-cover"
              />
            ) : null}
            <button
              type="button"
              onClick={() => setPlaying(true)}
              disabled={!embedId}
              aria-label="Play on YouTube"
              className="absolute top-1/2 left-1/2 flex h-13 w-18 -translate-1/2 cursor-pointer items-center justify-center rounded-md bg-brand-youtube text-text-primary disabled:cursor-default"
            >
              <Play className="size-6 fill-current" aria-hidden />
            </button>
          </>
        )}
      </div>
      <MediaCaption
        icon={Video}
        label={text}
        onLabelChange={onLabelChange}
        trailing={
          <span className={cn(MONO_SM, "text-text-tertiary")}>youtube.com</span>
        }
      />
      <SourceField value={src} onChange={edit("src")} />
    </figure>
  )
}
