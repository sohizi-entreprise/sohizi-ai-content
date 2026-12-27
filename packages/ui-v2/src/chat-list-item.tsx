import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export type ChatMarkdownListItemType =
  "Bullet" | "Numbered" | "Task open" | "Task done"

export type ChatMarkdownListItemLevel = "1" | "2"

export interface ChatMarkdownListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: ChatMarkdownListItemType
  level?: ChatMarkdownListItemLevel
  text?: string
  task?: string
  marker?: string
}

export function ChatMarkdownListItem({
  className,
  type = "Bullet",
  level = "1",
  text = "Ember orange on near-black, 9:16 for Reels",
  task = "Record the narration",
  marker,
  children,
  ...props
}: ChatMarkdownListItemProps) {
  const isBullet = type === "Bullet"
  const isNumbered = type === "Numbered"
  const isTaskOpen = type === "Task open"
  const isTaskDone = type === "Task done"
  const isTask = isTaskOpen || isTaskDone
  const isLevel2 = level === "2"

  const resolvedMarker = marker ?? (isLevel2 ? "a." : "1.")
  const resolvedContent = children ?? (isTask ? task : text)

  return (
    <div
      className={cn(
        "flex w-full max-w-85 min-w-0 items-start gap-2",
        isLevel2 && "pl-5.5",
        className,
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className={cn(
          "relative h-5.25 w-3.5 shrink-0",
          isTask && "flex items-center justify-center",
          isNumbered && "flex items-center justify-end overflow-hidden",
          isBullet && "text-text-tertiary",
        )}
      >
        {isBullet ? (
          isLevel2 ? (
            <svg
              width="14"
              height="21"
              viewBox="0 0 14 21"
              fill="none"
              className="block"
            >
              <circle cx="7" cy="10.5" r="1.5" stroke="currentColor" />
            </svg>
          ) : (
            <svg
              width="14"
              height="21"
              viewBox="0 0 14 21"
              fill="none"
              className="block"
            >
              <circle cx="7" cy="10.5" r="2.5" fill="currentColor" />
            </svg>
          )
        ) : null}

        {isNumbered ? (
          <span className="text-[0.875rem] leading-5.25 font-normal whitespace-nowrap text-text-tertiary">
            {resolvedMarker}
          </span>
        ) : null}

        {isTask ? (
          <span
            className={cn(
              "inline-flex size-3.5 shrink-0 items-center justify-center rounded-[0.2625rem]",
              isTaskDone
                ? "bg-(image:--gradient-fire-action) text-text-on-fire"
                : "border-[0.7px] border-border-strong bg-surface-2",
            )}
          >
            {isTaskDone ? (
              <Icon name="check" size={10} strokeWidth={2.5} />
            ) : null}
          </span>
        ) : null}
      </div>

      <div
        className={cn(
          "min-w-0 flex-1 text-[0.875rem] leading-5.25 font-normal wrap-break-word [&>p]:m-0 [&>p]:inline",
          isTaskDone ? "text-text-tertiary" : "text-text-primary",
        )}
      >
        {resolvedContent}
      </div>
    </div>
  )
}
