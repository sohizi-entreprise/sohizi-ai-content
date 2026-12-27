import * as React from "react"
import { cn } from "./lib/utils"

export interface ChatInlineCodeProps extends React.HTMLAttributes<HTMLElement> {
  text?: string
}

export function ChatInlineCode({
  className,
  text = "script.md",
  children,
  ...props
}: ChatInlineCodeProps) {
  return (
    <code
      className={cn(
        "inline rounded-[0.3125rem] border border-border-subtle bg-surface-selected box-decoration-clone px-1.25 py-px font-mono text-[0.8125rem] leading-4.5 font-normal wrap-anywhere text-text-primary",
        className,
      )}
      {...props}
    >
      {children ?? text}
    </code>
  )
}
