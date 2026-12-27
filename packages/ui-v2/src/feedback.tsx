import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export type ToastTone = "Ready" | "Failed"

export interface ToastProps {
  className?: string
  message?: string
  tone?: ToastTone
  actionLabel?: string
  onAction?: () => void
}

export function Toast({
  className,
  message = "Your draft is ready",
  tone = "Ready",
  actionLabel,
  onAction,
}: ToastProps) {
  const isFailed = tone === "Failed"
  const cta = actionLabel ?? (isFailed ? "Retry" : "Watch")

  return (
    <div
      role="status"
      className={cn(
        "glass-thick inline-flex h-12 items-center gap-3 rounded-full border border-glass-edge pr-2 pl-4",
        className,
      )}
    >
      <Icon
        name={isFailed ? "circle-alert" : "circle-check"}
        size={18}
        className={isFailed ? "text-status-danger" : "text-status-success"}
      />
      <span className="text-[0.875rem] leading-5 font-medium whitespace-nowrap text-text-primary">
        {message}
      </span>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex h-8 cursor-pointer items-center rounded-full bg-surface-selected px-3 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary transition-colors hover:bg-border-strong"
      >
        {cta}
      </button>
    </div>
  )
}

export interface TooltipProps {
  className?: string
  label?: string
  children?: React.ReactNode
}

export function Tooltip({
  className,
  label = "Tooltip",
  children,
}: TooltipProps) {
  return (
    <div
      role="tooltip"
      className={cn(
        "shadow-float inline-flex h-7 items-center rounded-sm border border-border-subtle bg-surface-4 px-2.5 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap text-text-primary",
        className,
      )}
    >
      {children ?? label}
    </div>
  )
}

export interface CreditBalanceProps {
  className?: string
  amount?: string | number
  onClick?: () => void
}

export function CreditBalance({
  className,
  amount = "2,450",
  onClick,
}: CreditBalanceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-2 pr-3.5 pl-3 transition-colors hover:border-border-strong",
        className,
      )}
    >
      <Icon name="zap" size={14} className="text-text-fire" />
      <span className="font-mono text-[0.8125rem] leading-4.5 text-text-primary">
        {amount}
      </span>
    </button>
  )
}

export interface AvatarProps {
  className?: string
  initials?: string
  src?: string
  alt?: string
}

export function Avatar({
  className,
  initials = "SO",
  src,
  alt = "",
}: AvatarProps) {
  return (
    <div
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-strong bg-surface-4 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary select-none",
        className,
      )}
    >
      {src ? (
        <img src={src} alt={alt} className="size-full object-cover" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  )
}
