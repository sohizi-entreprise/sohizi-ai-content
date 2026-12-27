import * as React from "react"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export {
  ChatImage,
  type ChatImageItem,
  type ChatImageProps,
  type ChatImageType,
} from "./chat-image"

export {
  ChatCodeBlock,
  ChatHeading,
  ChatInlineCode,
  ChatLink,
  ChatMarkdownListItem,
  DEFAULT_CHAT_MARKDOWN_SPECIMEN,
  SourceTile,
  defaultChatMarkdownComponents,
  deriveSourceLetter,
  extractSourceDomain,
  type ChatCodeBlockProps,
  type ChatCodeBlockState,
  type ChatHeadingLevel,
  type ChatHeadingProps,
  type ChatInlineCodeProps,
  type ChatLinkProps,
  type ChatLinkState,
  type ChatMarkdownListItemLevel,
  type ChatMarkdownListItemProps,
  type ChatMarkdownListItemType,
  type SourceTileProps,
} from "./chat-markdown"

export { ChatCallout } from "./chat-callout"
export type { ChatCalloutProps } from "./chat-callout"
export { ChatTable } from "./chat-table"
export type {
  ChatTableColumn,
  ChatTableProps,
  ChatTableRow,
} from "./chat-table"

export type KoliActivityState = "Working" | "Done"

export interface KoliActivityStep {
  id: string
  icon?: IconName
  label: string
  detail?: string | null
  state?: "done" | "running" | "failed"
}

export interface KoliActivityProps {
  className?: string
  state?: KoliActivityState
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  workingStatus?: string
  doneStatus?: string
  elapsed?: string
  steps?: string
  items?: ReadonlyArray<KoliActivityStep>
}

const DEFAULT_WORKING_STEPS: ReadonlyArray<KoliActivityStep> = [
  { id: "brief", icon: "check", label: "Checked the brief", state: "done" },
  {
    id: "read",
    icon: "file-text",
    label: "Read",
    detail: "script.md  storyboard.md",
    state: "done",
  },
  {
    id: "timeline",
    icon: "loader",
    label: "Reviewing the timeline",
    state: "running",
  },
]

const DEFAULT_DONE_STEPS: ReadonlyArray<KoliActivityStep> = [
  { id: "brief", icon: "check", label: "Checked the brief", state: "done" },
  {
    id: "read",
    icon: "file-text",
    label: "Read",
    detail: "script.md  storyboard.md",
    state: "done",
  },
  {
    id: "timeline",
    icon: "layers",
    label: "Reviewed the timeline",
    detail: "5 scenes · 30s",
    state: "done",
  },
  {
    id: "summary",
    icon: "sparkles",
    label: "Wrote the summary",
    state: "done",
  },
]

export function KoliActivity({
  className,
  state = "Working",
  open,
  defaultOpen = false,
  onOpenChange,
  workingStatus = "Reviewing the timeline",
  doneStatus = "Worked for 4s",
  elapsed = "12s",
  steps = "4 steps",
  items,
}: KoliActivityProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen)
  const isOpen = open ?? internalOpen
  const isWorking = state === "Working"

  const resolvedItems =
    items ?? (isWorking ? DEFAULT_WORKING_STEPS : DEFAULT_DONE_STEPS)

  const handleToggle = () => {
    const next = !isOpen
    setInternalOpen(next)
    onOpenChange?.(next)
  }

  return (
    <div
      className={cn(
        "flex w-full max-w-85 min-w-0 flex-col items-start",
        isOpen && "gap-1.5",
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className="group/activity inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-xs py-0.75 text-left select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire"
      >
        {isWorking ? (
          <>
            <Icon name="loader" size={13} className="shrink-0 text-text-koli" />
            <span className="text-shimmer min-w-0 truncate text-[0.8125rem] leading-4.5">
              {isOpen ? "Working" : workingStatus}
            </span>
            {elapsed ? (
              <span className="shrink-0 font-mono text-[0.6875rem] leading-4 text-text-tertiary opacity-70">
                {elapsed}
              </span>
            ) : null}
          </>
        ) : (
          <>
            <span className="min-w-0 truncate text-[0.8125rem] leading-4.5 text-text-tertiary transition-colors group-hover/activity:text-text-secondary">
              {doneStatus}
            </span>
            {steps ? (
              <span className="shrink-0 font-mono text-[0.6875rem] leading-4 text-text-tertiary opacity-70">
                {steps}
              </span>
            ) : null}
          </>
        )}
        <Icon
          name={isOpen ? "chevron-down" : "chevron-right"}
          size={12}
          className="shrink-0 text-text-tertiary opacity-70"
        />
      </button>

      {isOpen && resolvedItems.length > 0 ? (
        <div
          className={cn(
            "flex w-full min-w-0 flex-col items-start gap-1.5 border-l border-border-subtle py-1 pl-3.5",
            resolvedItems.length > 6 && "max-h-52 overflow-y-auto pr-1",
          )}
        >
          {resolvedItems.map((item) => {
            const isItemRunning = item.state === "running"
            const isItemFailed = item.state === "failed"

            return (
              <div
                key={item.id}
                className="flex w-full min-w-0 items-center gap-2"
              >
                {isItemRunning ? (
                  <Icon
                    name="loader"
                    size={12}
                    className="shrink-0 text-text-koli"
                  />
                ) : isItemFailed ? (
                  <Icon
                    name="circle-alert"
                    size={12}
                    className="shrink-0 text-status-danger"
                  />
                ) : (
                  <Icon
                    name={item.icon ?? "check"}
                    size={12}
                    className="shrink-0 text-text-tertiary"
                  />
                )}

                <span
                  className={cn(
                    "text-[0.8125rem] leading-4.5",
                    isItemRunning
                      ? "text-shimmer min-w-0 truncate"
                      : isItemFailed
                        ? "min-w-0 truncate text-status-danger"
                        : item.detail
                          ? "shrink-0 text-text-tertiary"
                          : "min-w-0 truncate text-text-tertiary",
                  )}
                >
                  {item.label}
                </span>

                {item.detail ? (
                  <span className="min-w-0 truncate font-mono text-[0.6875rem] leading-4 whitespace-pre text-text-secondary">
                    {item.detail}
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export interface MessageActionsProps {
  className?: string
  copyText?: string
  onCopy?: () => void
  onRetry?: () => void
  onFeedback?: (rating: "up" | "down") => void
}

export function MessageActions({
  className,
  copyText,
  onCopy,
  onRetry,
  onFeedback,
}: MessageActionsProps) {
  const [copied, setCopied] = React.useState(false)
  const [rating, setRating] = React.useState<"up" | "down" | null>(null)

  const handleCopy = () => {
    onCopy?.()
    if (copyText && typeof navigator !== "undefined") {
      void navigator.clipboard.writeText(copyText)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const handleRate = (next: "up" | "down") => {
    setRating((prev) => (prev === next ? null : next))
    onFeedback?.(next)
  }

  return (
    <div className={cn("inline-flex items-center", className)}>
      <IconButton
        variant="Ghost"
        size="S"
        iconName={copied ? "check" : "copy"}
        label="Copy"
        onClick={handleCopy}
        className="opacity-70 hover:opacity-100"
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="refresh-cw"
        label="Try again"
        onClick={onRetry}
        className="opacity-70 hover:opacity-100"
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="thumbs-up"
        label="Good answer"
        aria-pressed={rating === "up"}
        onClick={() => handleRate("up")}
        className={cn(
          "opacity-70 hover:opacity-100",
          rating === "up" && "text-text-koli opacity-100",
        )}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="thumbs-down"
        label="Bad answer"
        aria-pressed={rating === "down"}
        onClick={() => handleRate("down")}
        className={cn(
          "opacity-70 hover:opacity-100",
          rating === "down" && "text-status-danger opacity-100",
        )}
      />
    </div>
  )
}
