import * as React from "react"
import { cn } from "./lib/utils"

export type ButtonVariant = "Fire" | "Light" | "Dark" | "Ghost" | "Danger"
export type ButtonSize = "S" | "M" | "L"
export type ButtonState = "Default" | "Hover" | "Disabled"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  state?: ButtonState
  label?: string
  lead?: React.ReactNode
  trail?: React.ReactNode
  leadIcon?: boolean
  trailIcon?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "Fire",
      size = "M",
      state,
      disabled,
      label,
      lead,
      trail,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || state === "Disabled")
    const isForcedHover = state === "Hover"

    const sizeStyles: Record<ButtonSize, string> = {
      S: "h-8 px-3 gap-1.5 text-[0.75rem] leading-4 tracking-[0.0015rem]",
      M: "h-10 px-4 gap-2 text-[0.875rem] leading-5",
      L: "h-13 px-6 gap-2 text-[0.875rem] leading-5",
    }

    const iconSizeClass =
      size === "S"
        ? "[&_svg]:size-3.5"
        : size === "M"
          ? "[&_svg]:size-4"
          : "[&_svg]:size-4.5"

    const variantStyles: Record<ButtonVariant, string> = {
      Fire: isDisabled
        ? "bg-surface-2 text-text-disabled"
        : cn(
            "bg-fire-action text-text-on-fire",
            isForcedHover &&
              "bg-(image:--gradient-fire-action-hover) shadow-(--shadow-glow-fire-strong)",
          ),
      Light: isDisabled
        ? "bg-surface-2 text-text-disabled"
        : cn(
            "bg-action-light text-text-on-light hover:bg-track-voice",
            isForcedHover && "bg-track-voice",
          ),
      Dark: isDisabled
        ? "bg-surface-2 text-text-disabled"
        : cn(
            "bevel-control border border-border-subtle bg-surface-3 text-text-primary hover:border-border-strong hover:bg-surface-4",
            isForcedHover && "border-border-strong bg-surface-4",
          ),
      Ghost: isDisabled
        ? "bg-transparent text-text-disabled"
        : cn(
            "bg-transparent text-text-secondary hover:bg-surface-selected hover:text-text-primary",
            isForcedHover && "bg-surface-selected text-text-primary",
          ),
      Danger: isDisabled
        ? "bg-surface-2 text-text-disabled"
        : cn(
            "bevel-control border border-border-danger bg-status-danger-bg text-status-danger hover:bg-status-danger/20",
            isForcedHover && "bg-status-danger/20",
          ),
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-medium whitespace-nowrap transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire disabled:pointer-events-none disabled:cursor-not-allowed",
          sizeStyles[size],
          iconSizeClass,
          variantStyles[variant],
          className,
        )}
        {...props}
      >
        {lead ? <span className="inline-flex shrink-0">{lead}</span> : null}
        {children ?? (label ? <span>{label}</span> : null)}
        {trail ? <span className="inline-flex shrink-0">{trail}</span> : null}
      </button>
    )
  },
)
Button.displayName = "Button"
