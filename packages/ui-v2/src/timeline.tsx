import * as React from "react"
import { Icon } from "./icon"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"
import type { VisualTypeKind } from "./visual-type"

export type ClipState = "Default" | "Selected"

export interface ClipProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string
  type?: VisualTypeKind
  state?: ClipState
  selected?: boolean
  thumbnailUrl?: string
  showIcon?: boolean
}

const CLIP_STYLES: Record<
  VisualTypeKind,
  {
    bg: string
    border: string
    icon: IconName
    iconColor: string
    placeholder: "Prism" | "Tide" | "Gold" | "Ember"
  }
> = {
  "Motion graphic": {
    bg: "bg-visual-motion-bg",
    border: "border-visual-motion",
    icon: "shapes",
    iconColor: "text-visual-motion",
    placeholder: "Prism",
  },
  Stock: {
    bg: "bg-visual-stock-bg",
    border: "border-visual-stock",
    icon: "film",
    iconColor: "text-visual-stock",
    placeholder: "Tide",
  },
  "AI still": {
    bg: "bg-visual-still-bg",
    border: "border-visual-still",
    icon: "image",
    iconColor: "text-visual-still",
    placeholder: "Gold",
  },
  "AI video": {
    bg: "bg-visual-video-bg",
    border: "border-visual-video",
    icon: "video",
    iconColor: "text-visual-video",
    placeholder: "Ember",
  },
}

export function Clip({
  className,
  name = "The spread",
  type = "Motion graphic",
  state,
  selected,
  thumbnailUrl,
  showIcon = true,
  ...props
}: ClipProps) {
  const isSelected = state === "Selected" || Boolean(selected)
  const cfg = CLIP_STYLES[type]

  return (
    <div
      className={cn(
        "flex h-14 w-45 shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-sm pr-2.5 pl-1 select-none",
        cfg.bg,
        isSelected ? "border-2 border-text-primary" : cn("border", cfg.border),
        className,
      )}
      {...props}
    >
      <div className="relative h-12 w-8.5 shrink-0 overflow-hidden rounded-[0.4375rem]">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={name}
            className="size-full object-cover"
          />
        ) : (
          <ProjectPlaceholder
            style={cfg.placeholder}
            className="size-full rounded-[0.4375rem]"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="w-full truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary">
          {name}
        </span>
        {showIcon ? (
          <Icon
            name={cfg.icon}
            size={13}
            className={cn("shrink-0", cfg.iconColor)}
          />
        ) : null}
      </div>
    </div>
  )
}

export type AudioClipType = "Voice" | "Music"

export interface AudioClipProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: AudioClipType
  label?: string
}

const VOICE_WAVE = [
  14, 15, 9, 11, 15, 16, 9, 23, 18, 15, 13, 21, 18, 8, 15, 10, 17, 8, 14, 12, 7,
  5, 15, 14, 5, 7, 10, 4, 6, 7, 8, 6, 5, 13, 8, 6, 9, 7, 6, 12, 8, 7, 5, 12, 6,
  11, 7, 5, 8, 6, 8, 7, 4, 5, 6, 4, 4, 7, 9, 8, 11, 6, 6, 6, 6, 8, 6, 7, 6, 6,
  11, 6, 7, 13, 15, 18, 18, 18, 17, 16, 15, 7, 12, 13, 11, 14, 18, 19, 11, 22,
  7, 12, 15, 12, 7, 18,
]

const MUSIC_WAVE = [
  8, 20, 19, 17, 15, 14, 15, 17, 13, 8, 15, 6, 17, 16, 14, 6, 13, 13, 8, 11, 11,
  11, 5, 5, 5, 7, 6, 3, 8, 10, 6, 6, 10, 10, 5, 10, 8, 9, 12, 5, 4, 4, 5, 10, 7,
  9, 7, 6, 7, 7, 6, 3, 5, 4, 6, 4, 8, 4, 6, 7, 7, 7, 5, 6, 6, 4, 4, 11, 8, 8,
  10, 13, 9, 14, 13, 9, 6, 10, 11, 16, 9, 10, 11, 16, 10, 8, 10, 16, 14, 11, 9,
  9, 9, 7, 8, 10,
]

// 2px bars on a 4px pitch, tiled horizontally so the waveform keeps its density at any clip width.
function waveformMask(heights: Array<number>) {
  const bars = heights
    .map(
      (h, i) =>
        `<rect x='${i * 4}' y='${(42 - h) / 2}' width='2' height='${h + 2}' rx='1'/>`,
    )
    .join("")
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${heights.length * 4}' height='44'>${bars}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

const VOICE_MASK = waveformMask(VOICE_WAVE)
const MUSIC_MASK = waveformMask(MUSIC_WAVE)

export function AudioClip({
  className,
  type = "Voice",
  label,
  ...props
}: AudioClipProps) {
  const isMusic = type === "Music"
  const mask = isMusic ? MUSIC_MASK : VOICE_MASK

  return (
    <div
      role="img"
      aria-label={label ?? (isMusic ? "Music" : "Voice")}
      title={label}
      className={cn(
        "relative h-11 w-95 shrink-0 overflow-hidden rounded-sm select-none",
        isMusic ? "bg-track-music-bg" : "bg-track-voice-bg",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 right-0 left-1.75",
          isMusic ? "bg-track-music" : "bg-track-voice",
        )}
        style={{
          maskImage: mask,
          WebkitMaskImage: mask,
          maskRepeat: "repeat-x",
          WebkitMaskRepeat: "repeat-x",
          maskPosition: "left center",
          WebkitMaskPosition: "left center",
        }}
      />
    </div>
  )
}

export interface TrackHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string
  icon?: React.ReactNode
  iconName?: IconName
  muted?: boolean
  locked?: boolean
  onMuteToggle?: () => void
  onLockToggle?: () => void
}

export function TrackHeader({
  className,
  label = "Visuals",
  icon,
  iconName = "film",
  muted = false,
  locked = false,
  onMuteToggle,
  onLockToggle,
  ...props
}: TrackHeaderProps) {
  const hasControls = Boolean(onMuteToggle || onLockToggle)

  return (
    <div
      className={cn("flex h-11 w-28 shrink-0 items-center gap-2", className)}
      {...props}
    >
      <span className="inline-flex shrink-0 text-text-secondary">
        {icon ?? <Icon name={iconName} size={16} />}
      </span>
      <span className="min-w-0 flex-1 truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary">
        {label}
      </span>
      {hasControls ? (
        <div className="flex shrink-0 items-center gap-1.5">
          {onMuteToggle ? (
            <button
              type="button"
              aria-label={muted ? "Unmute track" : "Mute track"}
              onClick={onMuteToggle}
              className="text-text-tertiary hover:text-text-primary"
            >
              <Icon name={muted ? "volume-x" : "volume-2"} size={14} />
            </button>
          ) : null}
          {onLockToggle ? (
            <button
              type="button"
              aria-label={locked ? "Unlock track" : "Lock track"}
              onClick={onLockToggle}
              className="text-text-tertiary hover:text-text-primary"
            >
              <Icon name={locked ? "lock" : "unlock"} size={14} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export interface CaptionClipProps extends React.HTMLAttributes<HTMLDivElement> {
  words?: string
}

export function CaptionClip({
  className,
  words = "a warehouse of pitch and brandy",
  ...props
}: CaptionClipProps) {
  return (
    <div
      className={cn(
        "flex h-8 w-35 shrink-0 items-center rounded-xs border border-border-subtle bg-surface-4 px-2.5",
        className,
      )}
      {...props}
    >
      <p className="min-w-0 flex-1 truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary">
        {words}
      </p>
    </div>
  )
}

export interface PlayheadProps extends React.HTMLAttributes<HTMLDivElement> {
  height?: number | string
  time?: string
}

export function Playhead({
  className,
  height = 180,
  time = "0:33",
  style,
  ...props
}: PlayheadProps) {
  return (
    <div
      style={{ height, ...style }}
      className={cn(
        "pointer-events-none flex flex-col items-center",
        className,
      )}
      {...props}
    >
      <div className="flex h-5 shrink-0 items-center rounded-full bg-(image:--gradient-fire-action) px-2">
        <span className="font-mono text-[0.6875rem] leading-4 whitespace-nowrap text-text-on-fire tabular-nums">
          {time}
        </span>
      </div>
      <div className="min-h-0 w-0.5 flex-1 bg-action-fire" />
    </div>
  )
}

export interface TransitionClipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  iconName?: IconName
  /** Length as shown under the name, e.g. "0.8s". */
  length?: string
  selected?: boolean
}

/** A transition sitting on the cut between two clips. */
export function TransitionClip({
  className,
  label,
  iconName = "blend",
  length,
  selected = false,
  ...props
}: TransitionClipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "relative flex h-10.5 min-w-15 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xs border bg-bg-void px-2 text-text-primary select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-fire",
        selected
          ? "border-text-primary"
          : "border-border-strong hover:border-text-secondary",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="absolute inset-0 bg-text-primary/12 [clip-path:polygon(100%_0,100%_100%,0_100%)]"
      />
      <span className="relative flex items-center gap-1 text-[0.75rem] leading-4 font-medium whitespace-nowrap">
        <Icon name={iconName} size={12} />
        {label}
      </span>
      {length ? (
        <span className="relative font-mono text-[0.6875rem] leading-4 text-text-secondary tabular-nums">
          {length}
        </span>
      ) : null}
    </button>
  )
}

export interface CutMarkerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
}

/** A plain cut between two clips, with nothing blending them yet. */
export function CutMarker({
  className,
  selected = false,
  ...props
}: CutMarkerProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "relative flex size-4.5 cursor-pointer items-center justify-center rounded-full border bg-bg-void text-text-primary select-none before:absolute before:-inset-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-border-fire",
        selected
          ? "border-text-primary"
          : "border-border-strong hover:border-text-secondary",
        className,
      )}
      {...props}
    >
      <Icon name="cut" size={10} />
    </button>
  )
}
