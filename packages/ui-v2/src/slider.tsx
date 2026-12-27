import * as React from "react"
import { cn } from "./lib/utils"

export interface SliderProps {
  className?: string
  value?: number | "20" | "50" | "80"
  min?: number
  max?: number
  step?: number
  /** Name for screen readers, when no visible label points at the slider. */
  label?: string
  id?: string
  /** The value as people read it, e.g. "0.8 seconds". */
  valueText?: string
  disabled?: boolean
  onValueChange?: (value: number) => void
}

export function Slider({
  className,
  value = 50,
  min = 0,
  max = 100,
  step = 1,
  label,
  id,
  valueText,
  disabled,
  onValueChange,
}: SliderProps) {
  const numericVal = typeof value === "string" ? Number(value) : value
  const [internal, setInternal] = React.useState(numericVal)
  const current = typeof value === "number" ? value : internal
  const pct = Math.max(0, Math.min(100, ((current - min) / (max - min)) * 100))

  return (
    <div
      className={cn(
        "group relative flex h-4 w-60 items-center select-none",
        className,
      )}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-surface-4">
        <div
          className="bg-fire-progress h-full rounded-[0.125rem]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        className="shadow-raised pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg-canvas bg-text-primary group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-border-fire"
        style={{ left: `${pct}%` }}
      />
      <input
        type="range"
        id={id}
        aria-label={label}
        aria-valuetext={valueText}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => {
          const next = Number(e.target.value)
          setInternal(next)
          onValueChange?.(next)
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </div>
  )
}
