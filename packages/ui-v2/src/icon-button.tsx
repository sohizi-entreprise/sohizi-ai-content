import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export type IconButtonVariant = "Dark" | "Ghost" | "Glass" | "Light" | "Fire"
export type IconButtonSize = "S" | "M"
export type IconButtonState = "Default" | "Hover"

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant
  size?: IconButtonSize
  state?: IconButtonState
  icon?: React.ReactNode
  iconName?: IconName
  label?: string
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant = "Dark",
      size = "S",
      state = "Default",
      icon,
      iconName = "plus",
      label,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isHover = state === "Hover"
    const sizeClass = size === "M" ? "size-10" : "size-8"
    const iconPx = size === "M" ? 18 : 16

    const variantStyles: Record<IconButtonVariant, string> = {
      Dark: cn(
        "bevel-control border border-border-subtle bg-surface-3 text-text-primary hover:border-border-strong hover:bg-surface-4",
        isHover && "border-border-strong bg-surface-4",
      ),
      Ghost: cn(
        "bg-transparent text-text-secondary hover:bg-surface-selected hover:text-text-primary",
        isHover && "bg-surface-selected text-text-primary",
      ),
      Glass: cn(
        "glass-thin border border-glass-edge text-text-primary hover:bg-surface-glass-strong",
        isHover && "bg-surface-glass-strong",
      ),
      Light: cn(
        "bg-action-light text-text-on-light hover:bg-track-voice",
        isHover && "bg-track-voice",
      ),
      Fire: cn(
        "bg-fire-action text-text-on-fire",
        isHover &&
          "bg-(image:--gradient-fire-action-hover) shadow-(--shadow-glow-fire-strong)",
      ),
    }

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label ?? props["aria-label"] ?? iconName}
        title={label ?? props.title}
        className={cn(
          "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire disabled:pointer-events-none disabled:opacity-45",
          sizeClass,
          variantStyles[variant],
          className,
        )}
        {...props}
      >
        {children ?? icon ?? <Icon name={iconName} size={iconPx} />}
      </button>
    )
  },
)
IconButton.displayName = "IconButton"
