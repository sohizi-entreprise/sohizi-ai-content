import * as React from "react"
import { MessageActions } from "./chat-stream"
import { Icon } from "./icon"
import { Koli } from "./koli"
import { cn } from "./lib/utils"
import { SelectedText } from "./writing"
import { MessageResponse } from "./message-response"

export interface KoliMessageProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string
  isAnimating?: boolean
  showActions?: boolean
  onCopyMessage?: () => void
  onRetryMessage?: () => void
  onFeedbackMessage?: (rating: "up" | "down") => void
}

export function KoliMessage({
  className,
  message = "I wrote a 90-second script in 8 scenes. Two need AI video, the rest uses stock, stills and motion graphics, so the draft stays cheap.",
  isAnimating = false,
  showActions = false,
  onCopyMessage,
  onRetryMessage,
  onFeedbackMessage,
  children,
  ...props
}: KoliMessageProps) {
  const content = children ?? message

  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col items-start gap-2",
        className,
      )}
      {...props}
    >
      <div className="w-full min-w-0 text-[0.875rem] leading-5.25 wrap-break-word text-text-primary">
        {typeof content === "string" ? (
          <MessageResponse isAnimating={isAnimating}>{content}</MessageResponse>
        ) : (
          content
        )}
      </div>
      {showActions && !isAnimating ? (
        <MessageActions
          copyText={typeof content === "string" ? content : undefined}
          onCopy={onCopyMessage}
          onRetry={onRetryMessage}
          onFeedback={onFeedbackMessage}
        />
      ) : null}
    </div>
  )
}

export interface UserMessageProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string
  selection?: { title: string; quote: string } | null
}

export function UserMessage({
  className,
  message = "Make it feel like a Fern documentary.",
  selection,
  children,
  ...props
}: UserMessageProps) {
  const content = children ?? message

  return (
    <div
      className={cn("flex w-full min-w-0 items-center justify-end", className)}
      {...props}
    >
      <div
        className={cn(
          "min-w-0 overflow-hidden rounded-lg bg-surface-3 text-[0.875rem] leading-5.25 wrap-break-word text-text-primary",
          selection
            ? "flex w-74 max-w-full flex-col gap-2 p-1.5"
            : "max-w-[min(15.625rem,100%)] px-3.5 py-2.5",
        )}
      >
        {selection ? (
          <SelectedText
            part={selection.title}
            quote={selection.quote}
            className="w-full pr-3"
          />
        ) : null}
        {content ? (
          <div className={selection ? "px-2 pb-1" : undefined}>
            {typeof content === "string" ? (
              <MessageResponse>{content}</MessageResponse>
            ) : (
              content
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export interface ChatListItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title?: string
  lastMessage?: string
  time?: string
}

export function ChatListItem({
  className,
  title = "Tighter opening",
  lastMessage = "Koli cut scene 1 to 8 seconds",
  time = "2m",
  type = "button",
  ...props
}: ChatListItemProps) {
  return (
    <button
      type={type}
      className={cn(
        "flex w-full max-w-81 cursor-pointer items-center gap-3 rounded-md bg-surface-hover px-3 py-2.5 text-left transition-colors hover:bg-surface-selected",
        className,
      )}
      {...props}
    >
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-koli">
        <Koli state="Happy" className="size-6.5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-tertiary">
          {lastMessage}
        </span>
      </div>
      <span className="shrink-0 font-mono text-[0.6875rem] leading-4 text-text-tertiary">
        {time}
      </span>
    </button>
  )
}

export interface ReasoningProps {
  className?: string
  label?: string
  trace?: string
  state?: "Collapsed" | "Expanded"
  defaultExpanded?: boolean
}

export function Reasoning({
  className,
  label = "Thought for 12 seconds",
  trace = "A 90-second documentary needs a hook in the first 8 seconds. The fire is the strongest image, so it goes first, then back to the oven that started it.",
  state,
  defaultExpanded = false,
}: ReasoningProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultExpanded)
  const isExpanded = state ? state === "Expanded" : internalOpen

  return (
    <div
      className={cn(
        "flex w-full max-w-81 flex-col items-start gap-2.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setInternalOpen((v) => !v)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-[0.8125rem] leading-4.5 text-text-secondary hover:text-text-primary"
      >
        <Icon name="brain" size={14} />
        <span>{label}</span>
        <Icon name={isExpanded ? "chevron-up" : "chevron-down"} size={14} />
      </button>
      {isExpanded ? (
        <div className="flex w-full items-start gap-3 pl-1.5">
          <div className="w-px self-stretch bg-border-strong" />
          <div className="min-w-0 flex-1 text-[0.8125rem] leading-4.5 text-text-secondary">
            <MessageResponse>{trace}</MessageResponse>
          </div>
        </div>
      ) : null}
    </div>
  )
}
