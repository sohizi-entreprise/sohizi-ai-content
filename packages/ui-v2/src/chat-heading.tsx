import * as React from "react"
import { cn } from "./lib/utils"

export type ChatHeadingLevel = "H1" | "H2" | "H3" | "H4" | "H5" | "H6"

export interface ChatHeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level?: ChatHeadingLevel
  text?: string
}

const HEADING_STYLES: Record<
  ChatHeadingLevel,
  {
    tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
    paddingClass: string
    textClass: string
  }
> = {
  H1: {
    tag: "h1",
    paddingClass: "pt-2",
    textClass:
      "text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary",
  },
  H2: {
    tag: "h2",
    paddingClass: "pt-2",
    textClass:
      "text-[1rem] leading-5.5 font-medium tracking-[-0.005rem] text-text-primary",
  },
  H3: {
    tag: "h3",
    paddingClass: "pt-1",
    textClass: "text-[0.875rem] leading-5 font-medium text-text-primary",
  },
  H4: {
    tag: "h4",
    paddingClass: "pt-1",
    textClass:
      "text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary",
  },
  H5: {
    tag: "h5",
    paddingClass: "pt-0.5",
    textClass:
      "text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary",
  },
  H6: {
    tag: "h6",
    paddingClass: "pt-0.5",
    textClass:
      "font-mono text-[0.6875rem] leading-4 font-normal tracking-[0.055rem] text-text-tertiary uppercase",
  },
}

export function ChatHeading({
  className,
  level = "H1",
  text = "The Pudding Lane fire",
  children,
  ...props
}: ChatHeadingProps) {
  const config = HEADING_STYLES[level]
  const Tag = config.tag

  return (
    <Tag
      className={cn(
        "m-0 w-full max-w-85 min-w-0 wrap-break-word",
        config.paddingClass,
        config.textClass,
        className,
      )}
      {...props}
    >
      {children ?? text}
    </Tag>
  )
}
