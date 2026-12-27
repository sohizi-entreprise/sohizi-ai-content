import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export type ProjectSidebarItemIndicator = "streaming" | "unread"

export interface ProjectSidebarItem {
  id: string
  label: string
  meta?: string
  updatedAt?: string
  iconName?: IconName
  active?: boolean
  indicator?: ProjectSidebarItemIndicator
  onSelect?: () => void
}

export interface ShowAllRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string
}

export function ShowAllRow({
  className,
  label = "Show more",
  type = "button",
  ...props
}: ShowAllRowProps) {
  return (
    <button
      type={type}
      className={cn(
        "flex h-7.5 w-full cursor-pointer items-center gap-1 rounded-[0.5rem] px-2.5 text-left text-[0.8125rem] leading-4.5 text-text-tertiary transition-colors hover:bg-surface-hover hover:text-text-secondary",
        className,
      )}
      {...props}
    >
      <span>{label}</span>
      <Icon name="arrow-right" size={14} />
    </button>
  )
}

export function ProjectSidebarRow({
  item,
  showIcon = false,
}: {
  item: ProjectSidebarItem
  showIcon?: boolean
}) {
  return (
    <button
      type="button"
      onClick={item.onSelect}
      aria-current={item.active ? "true" : undefined}
      className={cn(
        "flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left transition-colors",
        item.active
          ? "bg-surface-selected text-text-primary"
          : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
      )}
    >
      {item.indicator === "streaming" ? (
        <Icon
          name="loader"
          size={14}
          className="shrink-0 animate-spin text-text-secondary"
        />
      ) : showIcon ? (
        <Icon name={item.iconName ?? "file-text"} size={16} />
      ) : null}
      <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5">
        {item.label}
      </span>
      {item.indicator === "unread" ? (
        <span
          aria-label="Completed"
          className="size-2 shrink-0 rounded-full bg-fire-400"
        />
      ) : item.meta ? (
        <span className="shrink-0 text-[0.75rem] leading-4.5 text-text-tertiary">
          {item.meta}
        </span>
      ) : null}
    </button>
  )
}

export function ProjectSidebarSection({
  title,
  iconName,
  action,
  children,
}: {
  title: string
  iconName: IconName
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex w-full flex-col gap-0.5">
      <div className="flex h-7 w-full items-center gap-2 py-1 pr-1 pl-2.5">
        <Icon name={iconName} size={14} className="text-text-tertiary" />
        <span className="min-w-0 flex-1 truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
          {title}
        </span>
        {action}
      </div>
      {children}
    </div>
  )
}
