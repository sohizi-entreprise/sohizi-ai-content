import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export type ChipState = "Default" | "Hover" | "Selected"

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
  state?: ChipState
  selected?: boolean
  icon?: React.ReactNode
  opensMenu?: boolean
}

export function Chip({
  className,
  label = "Chip",
  state,
  selected,
  icon,
  opensMenu = false,
  children,
  type = "button",
  ...props
}: ChipProps) {
  const effectiveState: ChipState = state ?? (selected ? "Selected" : "Default")

  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap transition-colors select-none",
        effectiveState === "Selected"
          ? "bg-action-light text-text-on-light"
          : effectiveState === "Hover"
            ? "border border-border-strong bg-surface-3 text-text-primary"
            : "border border-border-subtle bg-surface-2 text-text-secondary hover:border-border-strong hover:bg-surface-3 hover:text-text-primary",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span className="inline-flex shrink-0 [&_svg]:size-3.5">{icon}</span>
      ) : null}
      <span>{children ?? label}</span>
      {opensMenu ? <Icon name="chevron-down" size={14} /> : null}
    </button>
  )
}
