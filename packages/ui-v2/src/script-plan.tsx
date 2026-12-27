import * as React from "react"
import { Button } from "./button"
import { IconButton } from "./icon-button"
import { Koli } from "./koli"
import { cn } from "./lib/utils"
import { VisualType } from "./visual-type"
import type { VisualTypeKind } from "./visual-type"

export interface VoiceTagProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tag?: string
  state?: "Default" | "Selected"
  selected?: boolean
}

export function VoiceTag({
  className,
  tag = "[quiet, close to the mic]",
  state,
  selected,
  type = "button",
  ...props
}: VoiceTagProps) {
  const isSelected = state === "Selected" || Boolean(selected)

  return (
    <button
      type={type}
      className={cn(
        "inline-flex cursor-pointer items-center rounded-xs py-1 font-mono text-[0.8125rem] leading-4.5 whitespace-nowrap text-text-fire transition-colors",
        isSelected
          ? "border border-border-fire px-2.5"
          : "pr-2.5 hover:opacity-85",
        className,
      )}
      {...props}
    >
      {tag}
    </button>
  )
}

export interface PlanRowProps extends React.HTMLAttributes<HTMLDivElement> {
  number?: string | number
  time?: string
  line?: string
  shot?: string
  visualType?: VisualTypeKind
  length?: string
  state?: "Default" | "Playing"
  playing?: boolean
  onPlayToggle?: () => void
}

export function PlanRow({
  className,
  number = "1",
  time = "0:00",
  line = "Line of narration",
  shot = "What we will see",
  visualType = "AI still",
  length = "8s",
  state,
  playing,
  onPlayToggle,
  ...props
}: PlanRowProps) {
  const isPlaying = state === "Playing" || Boolean(playing)

  return (
    <div
      className={cn(
        "flex h-20 w-full max-w-245 items-center gap-4 rounded-md px-4 transition-colors",
        isPlaying ? "bg-surface-selected" : "hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      <div className="flex w-9 shrink-0 flex-col items-start gap-0.5 font-mono">
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {number}
        </span>
        <span className="text-[0.6875rem] leading-4 text-text-tertiary">
          {time}
        </span>
      </div>

      <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-sm border border-dashed border-border-strong bg-surface-2">
        <VisualType type={visualType} size="Icon" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p className="w-full truncate text-[1.0625rem] leading-6.75 text-text-primary">
          {line}
        </p>
        <p className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {shot}
        </p>
      </div>

      <div className="flex w-32 shrink-0 items-center">
        <VisualType type={visualType} size="Full" />
      </div>

      <div className="flex w-8 shrink-0 items-center justify-end font-mono text-[0.8125rem] leading-4.5 text-text-secondary">
        {length}
      </div>

      <IconButton
        variant="Ghost"
        size="S"
        iconName={isPlaying ? "pause" : "play"}
        label={isPlaying ? "Pause" : "Play"}
        onClick={onPlayToggle}
      />
    </div>
  )
}

export interface AutoDockProps {
  className?: string
  question?: string
  cost?: string
  actionLabel?: string
  onAction?: () => void
}

export function AutoDock({
  className,
  question = "Script done. Making the outline now.",
  cost = "Approval is off for this project.",
  actionLabel = "Wait, let me read it",
  onAction,
}: AutoDockProps) {
  return (
    <div
      className={cn(
        "glass-thick relative flex w-full max-w-180 items-center gap-4 rounded-xl border border-glass-edge py-3.5 pr-3.5 pl-4",
        className,
      )}
    >
      <Koli state="Working" className="size-13" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
          {question}
        </span>
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {cost}
        </span>
      </div>
      <Button variant="Dark" size="M" label={actionLabel} onClick={onAction} />
    </div>
  )
}
