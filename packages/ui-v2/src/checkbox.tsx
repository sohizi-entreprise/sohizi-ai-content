import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export interface CheckboxProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onChange"
> {
  checked?: boolean
  state?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function Checkbox({
  className,
  checked,
  state,
  onCheckedChange,
  onClick,
  ...props
}: CheckboxProps) {
  const [internal, setInternal] = React.useState(false)
  const isChecked = checked ?? state ?? internal

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      onClick={(e) => {
        const next = !isChecked
        setInternal(next)
        onCheckedChange?.(next)
        onClick?.(e)
      }}
      className={cn(
        "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-xs transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire",
        isChecked
          ? "bg-fire-action text-text-on-fire"
          : "border border-border-strong bg-surface-2 hover:border-text-secondary",
        className,
      )}
      {...props}
    >
      {isChecked ? <Icon name="check" size={14} strokeWidth={2.5} /> : null}
    </button>
  )
}
