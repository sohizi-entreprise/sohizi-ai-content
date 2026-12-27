import { cn } from "./lib/utils"

export interface ProgressBarProps {
  className?: string
  value?: number | "0" | "35" | "70" | "100"
}

export function ProgressBar({ className, value = 35 }: ProgressBarProps) {
  const pct = Math.max(
    0,
    Math.min(100, typeof value === "string" ? Number(value) : value),
  )

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "relative h-1 w-50 overflow-hidden rounded-full bg-surface-4",
        className,
      )}
    >
      {pct > 0 ? (
        <div
          className="bg-fire-progress h-full rounded-[0.125rem] transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      ) : null}
    </div>
  )
}
