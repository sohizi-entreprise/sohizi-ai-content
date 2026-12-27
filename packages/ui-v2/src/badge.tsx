import * as React from "react"
import { cn } from "./lib/utils"

export type BadgeTone = "Neutral" | "Working" | "Ready" | "Failed" | "Koli"

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  label?: string
  dot?: boolean
}

const TONE_STYLES: Record<
  BadgeTone,
  { bg: string; text: string; dot: string }
> = {
  Neutral: {
    bg: "bg-surface-4",
    text: "text-text-secondary",
    dot: "bg-text-secondary",
  },
  Working: {
    bg: "bg-surface-fire",
    text: "text-text-fire",
    dot: "bg-text-fire",
  },
  Ready: {
    bg: "bg-status-success-bg",
    text: "text-status-success",
    dot: "bg-status-success",
  },
  Failed: {
    bg: "bg-status-danger-bg",
    text: "text-status-danger",
    dot: "bg-status-danger",
  },
  Koli: {
    bg: "bg-surface-koli",
    text: "text-text-koli",
    dot: "bg-text-koli",
  },
}

export function Badge({
  className,
  tone = "Neutral",
  label,
  dot = true,
  children,
  ...props
}: BadgeProps) {
  const style = TONE_STYLES[tone]
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap",
        style.bg,
        style.text,
        className,
      )}
      {...props}
    >
      {dot ? (
        <span className={cn("size-1.5 shrink-0 rounded-full", style.dot)} />
      ) : null}
      <span>{children ?? label ?? tone}</span>
    </span>
  )
}
