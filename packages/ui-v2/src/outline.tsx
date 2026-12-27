import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import { VisualType } from "./visual-type"
import type { VisualTypeKind } from "./visual-type"

export type RollTagRole = "A-roll" | "B-roll"

export interface RollTagProps {
  className?: string
  role?: RollTagRole
}

export function RollTag({ className, role = "A-roll" }: RollTagProps) {
  const isBRoll = role === "B-roll"
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-xs border px-2 py-1 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap",
        isBRoll
          ? "border-border-strong text-text-secondary"
          : "border-surface-4 bg-surface-4 text-text-primary",
        className,
      )}
    >
      {role}
    </span>
  )
}

export interface ShotRowProps {
  className?: string
  number?: string
  role?: RollTagRole
  whatHappens?: string
  visualType?: VisualTypeKind
  length?: string
}

export function ShotRow({
  className,
  number = "4A",
  role = "A-roll",
  whatHappens = "A man runs through a narrow lane, fire behind him.",
  visualType = "AI video",
  length = "8s",
}: ShotRowProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-205 items-center gap-3 px-3 py-2.5",
        className,
      )}
    >
      <span className="w-6.5 shrink-0 font-mono text-[0.8125rem] leading-4.5 text-text-secondary">
        {number}
      </span>
      <RollTag role={role} />
      <p className="min-w-0 flex-1 text-[0.875rem] leading-5.25 text-text-primary">
        {whatHappens}
      </p>
      <VisualType type={visualType} size="Full" />
      <span className="w-6.5 shrink-0 text-right font-mono text-[0.8125rem] leading-4.5 text-text-secondary">
        {length}
      </span>
    </div>
  )
}

export interface SoundCueProps {
  className?: string
  label?: string
  cue?: string
  icon?: React.ReactNode
  canChange?: boolean
  state?: "Default" | "Open"
  onChangeClick?: () => void
}

export function SoundCue({
  className,
  label = "Music",
  cue = "Drums double, strings climb",
  icon,
  canChange = true,
  state = "Default",
  onChangeClick,
}: SoundCueProps) {
  const isOpen = state === "Open"

  return (
    <div
      className={cn(
        "flex w-70 flex-col items-start gap-1.5 rounded-md border bg-surface-2 p-3",
        isOpen ? "border-border-strong" : "border-border-subtle",
        className,
      )}
    >
      <div className="flex w-full items-center gap-1.5">
        <span className="inline-flex shrink-0 text-text-secondary">
          {icon ?? <Icon name="music" size={14} />}
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {label}
        </span>
        {canChange ? (
          <button
            type="button"
            onClick={onChangeClick}
            className="cursor-pointer text-[0.75rem] leading-4 font-medium text-text-fire"
          >
            Change
          </button>
        ) : null}
      </div>
      <p className="w-full text-[0.875rem] leading-5.25 text-text-primary">
        {cue}
      </p>
    </div>
  )
}

export interface BeatHeaderProps {
  className?: string
  beat?: string
  time?: string
  goal?: string
  count?: string
  state?: "Folded" | "Open"
  onToggle?: () => void
}

export function BeatHeader({
  className,
  beat = "The spread",
  time = "0:28 to 0:40",
  goal = "Make the danger feel fast",
  count = "1 scene, 2 shots",
  state = "Folded",
  onToggle,
}: BeatHeaderProps) {
  const isOpen = state === "Open"

  return (
    <div
      onClick={onToggle}
      className={cn(
        "flex w-full max-w-225 cursor-pointer items-center gap-4 px-4 py-3",
        !isOpen && "rounded-lg border border-border-subtle bg-surface-1",
        className,
      )}
    >
      <div className="flex w-28 shrink-0 flex-col items-start gap-0.5">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {beat}
        </span>
        <span className="w-full font-mono text-[0.6875rem] leading-4 text-text-secondary">
          {time}
        </span>
      </div>

      {!isOpen ? (
        <p className="min-w-0 flex-1 truncate text-[0.875rem] leading-5.25 text-text-secondary">
          {goal}
        </p>
      ) : (
        <div className="flex-1" />
      )}

      <span className="shrink-0 text-[0.8125rem] leading-4.5 text-text-secondary">
        {count}
      </span>
      <Icon
        name={isOpen ? "chevron-up" : "chevron-down"}
        size={16}
        className="shrink-0 text-text-tertiary"
      />
    </div>
  )
}
