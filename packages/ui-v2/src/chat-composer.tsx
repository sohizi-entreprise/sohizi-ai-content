import * as React from "react"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"

export type ChatComposerState =
  "Empty" | "Typing" | "Working" | "Working 2" | "Working 3" | "Working 4"

export interface ChatComposerProps {
  className?: string
  state?: ChatComposerState
  text?: string
  value?: string
  onValueChange?: (value: string) => void
  onSubmit?: (value: string) => void
  onStop?: () => void
  selectedText?: boolean
  selectedTextTitle?: string
  selectedTextQuote?: string
  onClearSelectedText?: () => void
}

export function ChatComposer({
  className,
  state = "Empty",
  text = "Ask Koli to change anything",
  value,
  onValueChange,
  onSubmit,
  onStop,
  selectedText = false,
  selectedTextTitle = "The spread, 0:32",
  selectedTextQuote = "The houses were timber, sealed with pitch, close enough to touch.",
  onClearSelectedText,
}: ChatComposerProps) {
  const [internalVal, setInternalVal] = React.useState("")
  const currentVal = value ?? internalVal
  const isWorking = state.startsWith("Working")
  const isTyping = state === "Typing" || currentVal.trim().length > 0
  const workingLightRotationClass =
    state === "Working 2"
      ? "rotate-90"
      : state === "Working 3"
        ? "rotate-180"
        : state === "Working 4"
          ? "-rotate-90"
          : "animate-[spin_3.6s_linear_infinite] motion-reduce:animate-[spin_12s_linear_infinite]"

  return (
    <div
      className={cn(
        "relative flex w-full max-w-81 flex-col items-start gap-4 overflow-hidden rounded-lg bg-surface-2 pt-3.5 pr-2.5 pb-2.5 pl-4",
        isWorking
          ? "isolate"
          : isTyping
            ? "border border-border-strong"
            : "border border-border-subtle",
        className,
      )}
    >
      {isWorking ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 -z-20 aspect-square w-[max(23.625rem,125%)] -translate-x-1/2 -translate-y-1/2"
          >
            <div
              className={cn(
                "bg-koli-border-light size-full rounded-full",
                workingLightRotationClass,
              )}
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-px -z-10 rounded-[calc(var(--radius-lg)-1px)] bg-surface-2"
          />
        </>
      ) : null}

      {selectedText ? (
        <div className="flex w-full items-start gap-2 rounded-md bg-surface-koli py-2 pr-1 pl-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-koli">
              {selectedTextTitle}
            </span>
            <p className="line-clamp-2 text-[0.8125rem] leading-4.5 wrap-break-word text-text-primary">
              {selectedTextQuote}
            </p>
          </div>
          <IconButton
            variant="Ghost"
            size="S"
            iconName="x"
            label="Remove selection"
            onClick={onClearSelectedText}
          />
        </div>
      ) : null}

      {onValueChange || onSubmit ? (
        <textarea
          rows={2}
          value={currentVal}
          onChange={(e) => {
            setInternalVal(e.target.value)
            onValueChange?.(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              if (currentVal.trim()) {
                onSubmit?.(currentVal)
                setInternalVal("")
              }
            }
          }}
          placeholder={text}
          className="w-full resize-none bg-transparent pr-1.5 text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
      ) : (
        <p
          className={cn(
            "w-full text-[0.875rem] leading-5.25",
            state === "Typing" ? "text-text-primary" : "text-text-tertiary",
          )}
        >
          {text}
        </p>
      )}

      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-1">
          <IconButton
            variant="Ghost"
            size="S"
            iconName="paperclip"
            label="Attach"
          />
          <IconButton
            variant="Ghost"
            size="S"
            iconName="mic"
            label="Voice input"
          />
        </div>
        {isWorking ? (
          <IconButton
            variant="Dark"
            size="S"
            iconName="pause"
            label="Stop"
            onClick={onStop}
          />
        ) : isTyping ? (
          <IconButton
            variant="Fire"
            size="S"
            iconName="arrow-up"
            label="Send"
            onClick={() => {
              if (currentVal.trim()) {
                onSubmit?.(currentVal)
                setInternalVal("")
              } else {
                onSubmit?.(text)
              }
            }}
          />
        ) : (
          <IconButton
            variant="Dark"
            size="S"
            iconName="arrow-up"
            label="Send"
          />
        )}
      </div>
    </div>
  )
}
