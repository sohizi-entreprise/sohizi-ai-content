import * as React from "react"
import { cn } from "./lib/utils"

export interface SegmentProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
  state?: "Default" | "Selected"
  selected?: boolean
}

export function Segment({
  className,
  label = "Segment",
  state,
  selected,
  children,
  type = "button",
  ...props
}: SegmentProps) {
  const isSelected = state === "Selected" || Boolean(selected)

  return (
    <button
      type={type}
      className={cn(
        "relative inline-flex h-7.5 shrink-0 cursor-pointer items-center justify-center rounded-full px-3.5 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap transition-colors select-none",
        isSelected
          ? "bevel-control bg-surface-4 text-text-primary"
          : "text-text-tertiary hover:text-text-primary",
        className,
      )}
      {...props}
    >
      {children ?? label}
    </button>
  )
}

export interface SegmentedControlOption<T extends string = string> {
  value: T
  label: string
}

export interface SegmentedControlProps<T extends string = string> {
  className?: string
  options: Array<SegmentedControlOption<T>>
  value: T
  onValueChange?: (value: T) => void
}

export function SegmentedControl<T extends string = string>({
  className,
  options,
  value,
  onValueChange,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-border-subtle bg-surface-2 p-0.75",
        className,
      )}
    >
      {options.map((opt) => (
        <Segment
          key={opt.value}
          label={opt.label}
          selected={opt.value === value}
          aria-pressed={opt.value === value}
          onClick={() => onValueChange?.(opt.value)}
        />
      ))}
    </div>
  )
}
