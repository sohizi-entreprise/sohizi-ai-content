import * as React from "react"
import { cn } from "./lib/utils"

export interface SourceTileProps extends React.HTMLAttributes<HTMLSpanElement> {
  letter?: string
  size?: "S" | "M"
}

export function SourceTile({
  className,
  letter = "YT",
  size = "M",
  ...props
}: SourceTileProps) {
  const isSmall = size === "S"
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border-surface-2 bg-surface-4 font-mono font-normal whitespace-nowrap text-text-secondary select-none",
        isSmall
          ? "size-4 rounded-[0.3rem] border-[1.2px] text-[0.4rem] leading-[0.8rem]"
          : "size-5 rounded-xs border-[1.5px] text-[0.5rem] leading-4",
        className,
      )}
      {...props}
    >
      {letter}
    </span>
  )
}

export function extractSourceDomain(hrefOrDomain: string): string {
  const trimmed = hrefOrDomain.trim()
  if (!trimmed) return "web"
  try {
    const parsed = new URL(
      trimmed.includes("://") ? trimmed : `https://${trimmed}`,
    )
    return parsed.hostname.replace(/^www\./i, "") || trimmed
  } catch {
    return (
      trimmed.replace(/^(https?:\/\/)?(www\.)?/i, "").split("/")[0] || "web"
    )
  }
}

export function deriveSourceLetter(domainOrHref: string): string {
  const host = extractSourceDomain(domainOrHref).toLowerCase()
  if (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtu.be"
  ) {
    return "YT"
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    return "TT"
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return "IG"
  }
  if (
    host === "x.com" ||
    host.endsWith(".x.com") ||
    host === "twitter.com" ||
    host.endsWith(".twitter.com")
  ) {
    return "X"
  }
  if (
    host === "reddit.com" ||
    host.endsWith(".reddit.com") ||
    host === "redd.it"
  ) {
    return "R"
  }
  const firstAlpha = host.match(/[a-z0-9]/i)?.[0]
  return firstAlpha ? firstAlpha.toUpperCase() : "W"
}

export type ChatLinkState = "Default" | "Hover" | "Visited" | "Source chip"

export interface ChatLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  state?: ChatLinkState
  text?: string
  domain?: string
  letter?: string
}

export function ChatLink({
  className,
  state = "Default",
  text = "Museum of London",
  domain = "museumoflondon.org.uk",
  letter,
  href,
  children,
  ...props
}: ChatLinkProps) {
  const isSourceChip = state === "Source chip"
  const resolvedDomain =
    domain || (href ? extractSourceDomain(href) : "museumoflondon.org.uk")
  const resolvedLetter = letter ?? deriveSourceLetter(resolvedDomain)
  const resolvedHref =
    href ?? (isSourceChip ? `https://${resolvedDomain}` : undefined)

  if (isSourceChip) {
    return (
      <a
        href={resolvedHref}
        target="_blank"
        rel="noreferrer"
        title={href ?? resolvedHref}
        className={cn(
          "inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-surface-selected py-0.75 pr-2 pl-1 align-middle no-underline transition-colors hover:bg-surface-4",
          className,
        )}
        {...props}
      >
        <SourceTile size="S" letter={resolvedLetter} />
        <span className="truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap text-text-secondary">
          {resolvedDomain}
        </span>
      </a>
    )
  }

  const stateClass =
    state === "Hover"
      ? "text-fire-400 decoration-fire-400"
      : state === "Visited"
        ? "text-text-secondary decoration-text-secondary/40"
        : "text-fire-300 decoration-text-secondary/40 hover:text-fire-400 hover:decoration-fire-400 visited:text-text-secondary visited:decoration-text-secondary/40"

  return (
    <a
      href={resolvedHref}
      target="_blank"
      rel="noreferrer"
      title={href}
      className={cn(
        "inline text-[0.875rem] leading-5.25 font-normal underline decoration-solid decoration-1 underline-offset-[3px] wrap-anywhere transition-colors",
        stateClass,
        className,
      )}
      {...props}
    >
      {children ?? text}
    </a>
  )
}
