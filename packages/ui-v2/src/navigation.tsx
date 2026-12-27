import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export type NavItemSize = "Full" | "Rail"
export type NavItemState = "Default" | "Hover" | "Active"

export interface NavItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
  icon?: React.ReactNode
  iconName?: IconName
  size?: NavItemSize
  state?: NavItemState
  active?: boolean
}

export function NavItem({
  className,
  label = "Home",
  icon,
  iconName = "house",
  size = "Full",
  state,
  active,
  type = "button",
  ...props
}: NavItemProps) {
  const effectiveState: NavItemState = state ?? (active ? "Active" : "Default")
  const isActive = effectiveState === "Active"
  const isHover = effectiveState === "Hover"

  return (
    <button
      type={type}
      title={size === "Rail" ? label : undefined}
      className={cn(
        "relative inline-flex cursor-pointer items-center gap-3 rounded-full transition-colors select-none",
        size === "Rail" ? "size-11 justify-center" : "h-11 w-52 px-3.5",
        isActive
          ? "bevel-control bg-surface-3 text-text-primary"
          : isHover
            ? "bg-surface-hover text-text-primary"
            : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
        className,
      )}
      {...props}
    >
      <span className="inline-flex shrink-0 [&_svg]:size-4.5">
        {icon ?? <Icon name={iconName} size={18} />}
      </span>
      {size === "Full" ? (
        <span className="min-w-0 flex-1 truncate text-left text-[0.875rem] leading-5 font-medium">
          {label}
        </span>
      ) : null}
    </button>
  )
}

export type StageStepState = "Done" | "Current" | "Next"

export interface StageStepProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
  number?: string | number
  state?: StageStepState
}

export function StageStep({
  className,
  label = "Step",
  number = "2",
  state = "Done",
  type = "button",
  ...props
}: StageStepProps) {
  const isCurrent = state === "Current"
  const isDone = state === "Done"

  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3.5 pl-2 transition-colors select-none",
        isCurrent ? "bg-surface-3" : "hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[0.75rem] leading-4 font-medium",
          isCurrent
            ? "bg-fire-action text-text-on-fire"
            : "bg-surface-4 text-text-tertiary",
        )}
      >
        {isDone ? (
          <Icon name="check" size={12} className="text-text-primary" />
        ) : (
          number
        )}
      </span>
      <span
        className={cn(
          "text-[0.875rem] leading-5 font-medium whitespace-nowrap",
          isCurrent
            ? "text-text-primary"
            : isDone
              ? "text-text-secondary"
              : "text-text-tertiary",
        )}
      >
        {label}
      </span>
    </button>
  )
}

export type MenuItemState = "Default" | "Hover" | "Danger"

export interface MenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
  icon?: React.ReactNode
  iconName?: IconName
  shortcut?: string | boolean
  state?: MenuItemState
}

export function MenuItem({
  className,
  label = "Menu item",
  icon,
  iconName,
  shortcut = false,
  state = "Default",
  type = "button",
  ...props
}: MenuItemProps) {
  const isDanger = state === "Danger"
  const isHover = state === "Hover"
  const defaultIcon: IconName = isDanger ? "trash" : (iconName ?? "copy")
  const shortcutText =
    typeof shortcut === "string" ? shortcut : shortcut ? "⌘D" : null

  return (
    <button
      type={type}
      className={cn(
        "flex h-9 w-52 cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left transition-colors select-none",
        isHover && "bg-surface-selected",
        isDanger
          ? "text-status-danger hover:bg-status-danger-bg"
          : "text-text-primary hover:bg-surface-selected",
        className,
      )}
      {...props}
    >
      <span className="inline-flex shrink-0 [&_svg]:size-4">
        {icon ?? <Icon name={defaultIcon} size={16} />}
      </span>
      <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5.25">
        {label}
      </span>
      {shortcutText ? (
        <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
          {shortcutText}
        </span>
      ) : null}
    </button>
  )
}

export type DocTabState = "Active" | "Default" | "Hover"

export interface DocTabProps {
  className?: string
  label?: string
  icon?: React.ReactNode
  iconName?: IconName
  state?: DocTabState
  active?: boolean
  onSelect?: () => void
  onClose?: () => void
}

export function DocTab({
  className,
  label = "Script",
  icon,
  iconName = "file-text",
  state,
  active,
  onSelect,
  onClose,
}: DocTabProps) {
  const effectiveState: DocTabState = state ?? (active ? "Active" : "Default")

  return (
    <div
      onClick={onSelect}
      className={cn(
        "inline-flex h-8 w-30 cursor-pointer items-center gap-2 rounded-sm pr-2 pl-2.5 transition-colors select-none",
        effectiveState === "Active"
          ? "bg-surface-selected text-text-primary"
          : effectiveState === "Hover"
            ? "bg-surface-hover text-text-primary"
            : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
        className,
      )}
    >
      <span className="inline-flex shrink-0 [&_svg]:size-3.5">
        {icon ?? <Icon name={iconName} size={14} />}
      </span>
      <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5 font-medium">
        {label}
      </span>
      <button
        type="button"
        aria-label={`Close ${label}`}
        onClick={(e) => {
          e.stopPropagation()
          onClose?.()
        }}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded text-text-tertiary hover:text-text-primary"
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  )
}
