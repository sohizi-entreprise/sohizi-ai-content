import * as React from "react"
import { Button } from "./button"
import { Icon } from "./icon"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import { ProgressBar } from "./progress-bar"

export type AssetCardState = "Ready" | "Selected" | "Making" | "Waiting"

export interface AssetCardProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string
  where?: React.ReactNode
  state?: AssetCardState
  kind?: React.ReactNode
  /** Real picture for the card; without it or `media` a placeholder is drawn. */
  imageUrl?: string | null
  /** Anything else that fills the picture area, such as a video or type sample. */
  media?: React.ReactNode
  /** Control in the top right corner of the picture. */
  action?: React.ReactNode
}

export function AssetCard({
  className,
  name = "Man in the lane",
  where = "Shot 4A, A-roll",
  state = "Ready",
  kind,
  imageUrl,
  media,
  action,
  ...props
}: AssetCardProps) {
  const isMaking = state === "Making"
  const isSelected = state === "Selected"
  const isWaiting = state === "Waiting"

  return (
    <div
      className={cn(
        "flex w-38 cursor-pointer flex-col items-start gap-2",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "relative flex h-28 w-full flex-col items-start justify-between overflow-hidden rounded-md bg-surface-2 p-2",
          isSelected
            ? "border-2 border-border-fire"
            : "border border-border-subtle",
        )}
      >
        {media ? (
          <div className="absolute inset-0 size-full">{media}</div>
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        ) : state === "Ready" || state === "Selected" ? (
          <ProjectPlaceholder
            style="Ember"
            className="pointer-events-none absolute inset-0 size-full opacity-80"
          />
        ) : null}
        <div className="relative z-10 flex w-full items-start justify-between">
          <div className="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-surface-glass-strong text-text-primary">
            {kind ?? <Icon name="clapperboard" size={14} />}
          </div>
          {action}
        </div>
        {isMaking ? (
          <div className="relative z-10 flex w-full flex-col items-start gap-1.5">
            <span className="text-[0.75rem] leading-4 font-medium text-text-primary">
              Making 62%
            </span>
            <ProgressBar value={70} className="w-full" />
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "flex w-full flex-col items-start gap-0.5 overflow-hidden whitespace-nowrap",
          isWaiting && "text-text-secondary",
        )}
      >
        <p
          className={cn(
            "w-full truncate text-[0.875rem] leading-5 font-medium",
            !isWaiting && "text-text-primary",
          )}
        >
          {name}
        </p>
        <p
          className={cn(
            "w-full truncate text-[0.8125rem] leading-4.5",
            !isWaiting && "text-text-secondary",
          )}
        >
          {where}
        </p>
      </div>
    </div>
  )
}

export type SoundAssetState = "Ready" | "Selected" | "Making"

export interface SoundAssetProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string
  where?: React.ReactNode
  length?: string
  state?: SoundAssetState
  /** Audio file; the play button works only when this is set. */
  src?: string
  action?: React.ReactNode
}

let playingAudio: HTMLAudioElement | null = null

function SoundPlayButton({ src, name }: { src: string; name: string }) {
  const audioRef = React.useRef<HTMLAudioElement>(null)
  const [status, setStatus] = React.useState<"paused" | "playing" | "failed">(
    "paused",
  )

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    // Only one sound plays at a time.
    if (playingAudio !== audio) playingAudio?.pause()
    playingAudio = audio
    audio.play().catch((error: unknown) => {
      // Pausing before the file has loaded rejects too, and isn't a failure.
      if (error instanceof DOMException && error.name === "AbortError") return
      setStatus("failed")
    })
  }

  return (
    <>
      <button
        type="button"
        aria-label={
          status === "failed"
            ? `${name} didn't play. Try again`
            : `${status === "playing" ? "Pause" : "Play"} ${name}`
        }
        onClick={toggle}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-3 text-text-primary transition-colors hover:border-border-strong hover:bg-surface-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire"
      >
        <Icon
          name={status === "playing" ? "pause" : "play"}
          size={16}
          className={status === "failed" ? "text-status-danger" : undefined}
        />
      </button>
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onPlay={() => setStatus("playing")}
        onPause={() => setStatus("paused")}
      />
    </>
  )
}

export function SoundAsset({
  className,
  name = "The spread",
  where = "Beat 3, over 4A and 4B",
  length = "0:12",
  state = "Ready",
  src,
  action,
  ...props
}: SoundAssetProps) {
  const isMaking = state === "Making"
  const isSelected = state === "Selected"

  return (
    <div
      className={cn(
        "flex w-77.5 cursor-pointer items-center gap-3 rounded-md border bg-surface-1 px-3 py-2.5",
        isSelected ? "border-border-fire" : "border-border-subtle",
        className,
      )}
      {...props}
    >
      {src && !isMaking ? (
        <SoundPlayButton src={src} name={name} />
      ) : (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-3 text-text-primary">
          {isMaking ? (
            <Icon
              name="loader"
              size={16}
              className="animate-spin text-text-fire"
            />
          ) : (
            <Icon name="play" size={16} />
          )}
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {name}
        </span>
        <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {where}
        </span>
      </div>
      <span className="shrink-0 font-mono text-[0.6875rem] leading-4 text-text-secondary">
        {length}
      </span>
      {action}
    </div>
  )
}

export interface EmptyStateProps {
  className?: string
  title?: string
  body?: string
  icon?: React.ReactNode
  secondAction?: boolean
  primaryLabel?: string
  secondaryLabel?: string
  onPrimaryAction?: () => void
  onSecondaryAction?: () => void
}

export function EmptyState({
  className,
  title = "No script yet",
  body = "Tell Koli your idea, or paste words you already have.",
  icon,
  secondAction = true,
  primaryLabel = "Write with Koli",
  secondaryLabel = "Paste a script",
  onPrimaryAction,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-110 flex-col items-center gap-4",
        className,
      )}
    >
      <div className="flex size-14 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface-2 text-text-secondary">
        {icon ?? <Icon name="file-text" size={24} />}
      </div>
      <div className="flex w-full flex-col items-center gap-1.5 text-center">
        <h3 className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary">
          {title}
        </h3>
        <p className="text-[0.875rem] leading-5.25 text-text-secondary">
          {body}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {secondAction ? (
          <Button
            variant="Dark"
            size="M"
            label={secondaryLabel}
            onClick={onSecondaryAction}
          />
        ) : null}
        <Button
          variant="Fire"
          size="M"
          label={primaryLabel}
          onClick={onPrimaryAction}
        />
      </div>
    </div>
  )
}
