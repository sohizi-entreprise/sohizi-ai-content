import * as React from "react"
import { cn } from "./lib/utils"

export interface ToggleProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onChange"
> {
  checked?: boolean
  state?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function Toggle({
  className,
  checked,
  state,
  onCheckedChange,
  onClick,
  ...props
}: ToggleProps) {
  const [internal, setInternal] = React.useState(false)
  const isOn = checked ?? state ?? internal

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={(e) => {
        const next = !isOn
        setInternal(next)
        onCheckedChange?.(next)
        onClick?.(e)
      }}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.75 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire",
        isOn ? "bg-fire-action" : "border border-border-subtle bg-surface-3",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "shadow-raised block size-4.5 rounded-full bg-text-primary transition-transform duration-150",
          isOn ? "translate-x-4" : "translate-x-0",
        )}
      />
    </button>
  )
}
