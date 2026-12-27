import * as React from "react"
import { Badge } from "./badge"
import { Icon } from "./icon"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import { ProgressBar } from "./progress-bar"
import type { IconName } from "./icon"
import type { ProjectPlaceholderStyle } from "./illustrations"

export type FormatCardState = "Default" | "Hover" | "Selected"

export interface FormatCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title?: string
  hint?: string
  iconName?: IconName
  state?: FormatCardState
  selected?: boolean
}

export function FormatCard({
  className,
  title = "Documentary",
  hint = "Real events, retold",
  iconName = "landmark",
  state,
  selected,
  type = "button",
  ...props
}: FormatCardProps) {
  const effectiveState: FormatCardState =
    state ?? (selected ? "Selected" : "Default")
  const isSelected = effectiveState === "Selected"
  const isHover = effectiveState === "Hover"

  return (
    <button
      type={type}
      aria-pressed={isSelected}
      className={cn(
        "flex min-w-0 cursor-pointer flex-col items-start gap-4 rounded-lg border p-4 text-left transition-colors select-none",
        isSelected
          ? "bg-fire-ember border-border-fire"
          : isHover
            ? "border-border-strong bg-surface-3"
            : "border-border-subtle bg-surface-2 hover:border-border-strong hover:bg-surface-3",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-md",
          isSelected
            ? "bg-fire-action text-text-on-fire"
            : "bg-surface-4 text-text-primary",
        )}
      >
        <Icon name={iconName} size={20} />
      </span>
      <span className="flex w-full min-w-0 flex-col items-start gap-0.5">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {hint}
        </span>
      </span>
    </button>
  )
}

export type MediaCardKind = "Project" | "Template"
export type MediaCardState = "Default" | "Hover"

export interface MediaCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: MediaCardKind
  state?: MediaCardState
  title?: string
  subtitle?: string
  duration?: string
  statusLabel?: string
  statusTone?: "Neutral" | "Working" | "Ready" | "Failed" | "Koli"
  imageUrl?: string
  placeholderStyle?: ProjectPlaceholderStyle
}

export function MediaCard({
  className,
  kind = "Project",
  state = "Default",
  title = "The bakery that burned London",
  subtitle = "Documentary, 1:30",
  duration = "1:30",
  statusLabel = "Ready",
  statusTone = "Ready",
  imageUrl,
  placeholderStyle = "Ember",
  type = "button",
  ...props
}: MediaCardProps) {
  const isHover = state === "Hover"

  const media = imageUrl ? (
    <img
      src={imageUrl}
      alt=""
      loading="lazy"
      decoding="async"
      className="absolute inset-0 size-full object-cover"
    />
  ) : (
    <ProjectPlaceholder
      style={placeholderStyle}
      className="absolute inset-0 size-full"
    />
  )

  if (kind === "Template") {
    return (
      <button
        type={type}
        className={cn(
          "group flex min-w-0 cursor-pointer flex-col items-start gap-3 text-left",
          className,
        )}
        {...props}
      >
        <span
          className={cn(
            "relative block h-59 w-full overflow-hidden rounded-lg border bg-bg-canvas transition-colors",
            isHover
              ? "border-border-strong"
              : "border-border-subtle group-hover:border-border-strong",
          )}
        >
          {media}
          <span className="glass-thick absolute top-3 left-3 flex h-6 items-center rounded-full px-2 font-mono text-[0.6875rem] leading-4 text-text-primary">
            {duration}
          </span>
        </span>
        <span className="flex w-full min-w-0 flex-col items-start gap-0.5">
          <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
            {title}
          </span>
          <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
            {subtitle}
          </span>
        </span>
      </button>
    )
  }

  return (
    <button
      type={type}
      className={cn(
        "group relative flex h-75 min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-lg border bg-bg-canvas text-left transition-colors",
        isHover
          ? "border-border-strong"
          : "border-border-subtle hover:border-border-strong",
        className,
      )}
      {...props}
    >
      {media}
      <span className="relative flex w-full items-start justify-between p-3">
        <Badge tone={statusTone} label={statusLabel} />
        <span
          aria-hidden
          className={cn(
            "glass-thin flex size-10 items-center justify-center rounded-full border border-glass-edge text-text-primary transition-opacity",
            isHover
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
          )}
        >
          <Icon name="play" size={18} />
        </span>
      </span>
      <span className="bg-scrim-bottom relative flex w-full flex-col items-start gap-0.5 px-3.5 pt-10 pb-3.5">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full truncate text-[0.8125rem] leading-4.5 text-track-voice">
          {subtitle}
        </span>
      </span>
    </button>
  )
}

export type RecentProjectState =
  "Waiting" | "Working" | "Idle" | "Failed" | "Hover"

export interface RecentProjectProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title?: string
  status?: string
  state?: RecentProjectState
  imageUrl?: string
  placeholderStyle?: ProjectPlaceholderStyle
}

export function RecentProject({
  className,
  title = "The bakery that burned London",
  status,
  state = "Waiting",
  imageUrl,
  placeholderStyle,
  type = "button",
  ...props
}: RecentProjectProps) {
  const isWaiting = state === "Waiting"
  const isWorking = state === "Working"
  const isFailed = state === "Failed"
  const isHover = state === "Hover"

  const defaultStatus = isWaiting
    ? "Waiting for you"
    : isWorking
      ? "Making the video"
      : isFailed
        ? "Needs a fix"
        : "Make the opening tighter"

  const defaultPlaceholder: ProjectPlaceholderStyle =
    placeholderStyle ??
    (isWaiting ? "Ember" : isWorking ? "Dusk" : isHover ? "Gold" : "Tide")

  return (
    <button
      type={type}
      className={cn(
        "flex h-12 w-52 cursor-pointer items-center gap-2.5 rounded-[0.75rem] border px-2 py-1.75 text-left transition-colors select-none",
        isWaiting
          ? "border-border-strong bg-surface-hover"
          : isHover
            ? "border-transparent bg-surface-hover"
            : "border-transparent hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="size-8.5 shrink-0 rounded-[0.5rem] object-cover"
        />
      ) : (
        <ProjectPlaceholder
          style={defaultPlaceholder}
          className="size-8.5 shrink-0 rounded-[0.5rem]"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span
          className={cn(
            "flex w-full min-w-0 items-center gap-1.5 text-[0.75rem] leading-4.5",
            isWaiting
              ? "text-fire-400"
              : isWorking
                ? "text-text-secondary"
                : isFailed
                  ? "text-status-danger"
                  : "text-text-tertiary",
          )}
        >
          {isWaiting ? (
            <span className="size-1.5 shrink-0 rounded-full bg-fire-400" />
          ) : isWorking ? (
            <Icon name="loader" size={12} className="shrink-0 animate-spin" />
          ) : null}
          <span className="min-w-0 flex-1 truncate">
            {status ?? defaultStatus}
          </span>
        </span>
      </span>
    </button>
  )
}

export type ProjectRowState = "Waiting" | "Working" | "Idle" | "Done" | "Hover"

export interface ProjectRowProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  meta?: string
  statusText?: string
  time?: string
  progress?: number
  state?: ProjectRowState
  placeholderStyle?: ProjectPlaceholderStyle
}

export function ProjectRow({
  className,
  title = "The Great Fire of 1666",
  meta = "9:16  ·  1:28  ·  8 scenes",
  statusText,
  time = "2m ago",
  progress = 35,
  state = "Waiting",
  placeholderStyle,
  ...props
}: ProjectRowProps) {
  const isWaiting = state === "Waiting"
  const isWorking = state === "Working"
  const isDone = state === "Done"
  const isHover = state === "Hover"

  const resolvedStatus =
    statusText ??
    (isWaiting
      ? "Waiting for approval"
      : isWorking
        ? "Making scene 4 of 8"
        : isDone
          ? "Ready"
          : "Make the opening tighter")

  const defaultPlaceholder: ProjectPlaceholderStyle =
    placeholderStyle ??
    (isWaiting
      ? "Ember"
      : isWorking
        ? "Dusk"
        : isDone
          ? "Prism"
          : isHover
            ? "Gold"
            : "Tide")

  return (
    <div
      className={cn(
        "flex w-full max-w-190 cursor-pointer items-center gap-3.5 rounded-md py-2.5 pr-3 pl-2.5 transition-colors",
        isHover ? "bg-surface-hover" : "hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      <ProjectPlaceholder
        style={defaultPlaceholder}
        className="h-13 w-10 shrink-0 rounded-[0.5rem]"
      />

      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <p className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </p>
        <p className="w-full truncate text-[0.8125rem] leading-4.5 text-text-tertiary">
          {meta}
        </p>
      </div>

      {isWaiting ? (
        <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-surface-fire px-2.5 text-[0.75rem] leading-4 font-medium text-text-fire">
          <span className="size-1.5 rounded-full bg-text-fire" />
          {resolvedStatus}
        </span>
      ) : isWorking ? (
        <div className="flex shrink-0 items-center gap-2">
          <Icon
            name="loader"
            size={12}
            className="animate-spin text-text-fire"
          />
          <span className="text-[0.75rem] leading-4 font-medium text-text-fire">
            {resolvedStatus}
          </span>
          <ProgressBar value={progress} className="w-14" />
        </div>
      ) : isDone ? (
        <Badge tone="Ready" label={resolvedStatus} />
      ) : (
        <span className="max-w-50 truncate text-[0.8125rem] leading-4.5 text-text-tertiary">
          {resolvedStatus}
        </span>
      )}

      <span className="w-14 shrink-0 text-right font-mono text-[0.6875rem] leading-4 text-text-tertiary">
        {time}
      </span>

      <button
        type="button"
        aria-label="More options"
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-text-tertiary hover:bg-surface-selected hover:text-text-primary"
      >
        <Icon name="ellipsis" size={16} />
      </button>
    </div>
  )
}
