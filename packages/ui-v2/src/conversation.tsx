import * as React from "react"
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import type { IconButtonProps } from "./icon-button"

export type ConversationProps = React.ComponentProps<typeof StickToBottom>

export function Conversation({ className, ...props }: ConversationProps) {
  return (
    <StickToBottom
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-hidden",
        className,
      )}
      initial="instant"
      resize="smooth"
      role="log"
      {...props}
    />
  )
}

export type ConversationContentProps = React.ComponentProps<
  typeof StickToBottom.Content
>

export function ConversationContent({
  className,
  ...props
}: ConversationContentProps) {
  return (
    <StickToBottom.Content
      className={cn(
        "flex min-w-0 flex-col gap-5 overflow-x-hidden px-4 pt-2 pb-4",
        className,
      )}
      {...props}
    />
  )
}

export type ConversationScrollButtonProps = IconButtonProps

export function ConversationScrollButton({
  className,
  onClick,
  ...props
}: ConversationScrollButtonProps) {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext()

  const handleScrollToBottom = React.useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      scrollToBottom()
      onClick?.(event)
    },
    [scrollToBottom, onClick],
  )

  if (isAtBottom) {
    return null
  }

  return (
    <IconButton
      variant="Dark"
      size="S"
      iconName="arrow-down"
      label="Scroll to bottom"
      onClick={handleScrollToBottom}
      className={cn(
        "absolute bottom-3 left-1/2 z-10 -translate-x-1/2 shadow-raised",
        className,
      )}
      {...props}
    />
  )
}
