import * as React from "react"
import { Button } from "./button"
import { Checkbox } from "./checkbox"
import { Icon } from "./icon"
import { ToolStep } from "./koli-chat"
import { cn } from "./lib/utils"
import type { ToolStepState } from "./koli-chat"

export interface SourceRowProps {
  className?: string
  letter?: string
  title?: string
  site?: string
  href?: string
}

export function SourceRow({
  className,
  letter = "M",
  title = "The Great Fire of London",
  site = "londonmuseum.org.uk",
  href,
}: SourceRowProps) {
  const content = (
    <>
      <div className="flex size-6 shrink-0 items-center justify-center rounded-xs bg-surface-3 text-[0.75rem] leading-4 font-medium text-text-secondary">
        {letter}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 leading-4">
        <span className="w-full truncate text-[0.75rem] font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full truncate font-mono text-[0.6875rem] text-text-tertiary">
          {site}
        </span>
      </div>
    </>
  )

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className={cn(
          "flex w-full max-w-75 items-center gap-2.5 rounded-xs transition-opacity hover:opacity-85",
          className,
        )}
      >
        {content}
      </a>
    )
  }

  return (
    <div className={cn("flex w-full max-w-75 items-center gap-2.5", className)}>
      {content}
    </div>
  )
}

export type WebSearchState = "Searching" | "Done" | "Open" | "Failed"

export interface WebSearchProps {
  className?: string
  state?: WebSearchState
  queries?: Array<string>
  sources?: Array<{ letter: string; title: string; site: string }>
  onRetry?: () => void
}

export function WebSearch({
  className,
  state = "Searching",
  queries = [
    "When did the Great Fire start",
    "Thomas Farriner, Pudding Lane",
    "Houses burned in London, 1666",
  ],
  sources = [
    {
      letter: "L",
      title: "The Great Fire of London",
      site: "londonmuseum.org.uk",
    },
    {
      letter: "N",
      title: "Records of the fire, 1666",
      site: "nationalarchives.gov.uk",
    },
    {
      letter: "M",
      title: "Why the Monument was built",
      site: "themonument.org.uk",
    },
  ],
  onRetry,
}: WebSearchProps) {
  const [internalOpen, setInternalOpen] = React.useState(state === "Open")
  const effectiveState: WebSearchState =
    state === "Done" && internalOpen
      ? "Open"
      : state === "Open" && !internalOpen
        ? "Done"
        : state

  const isFailed = effectiveState === "Failed"
  const isDoneOrOpen = effectiveState === "Done" || effectiveState === "Open"

  return (
    <div
      className={cn(
        "flex w-full max-w-81 flex-col items-start gap-1.5",
        className,
      )}
    >
      <div
        onClick={() => {
          if (isDoneOrOpen) setInternalOpen((v) => !v)
        }}
        className={cn(
          "flex h-8 w-full items-center gap-2.5",
          isDoneOrOpen && "cursor-pointer",
        )}
      >
        {isFailed ? (
          <Icon
            name="circle-alert"
            size={14}
            className="shrink-0 text-status-danger"
          />
        ) : isDoneOrOpen ? (
          <Icon
            name="globe"
            size={14}
            className="shrink-0 text-text-secondary"
          />
        ) : (
          <Icon
            name="loader"
            size={14}
            className="shrink-0 animate-spin text-text-fire"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-primary">
          {isFailed
            ? "The search did not go through"
            : isDoneOrOpen
              ? "Searched the web"
              : "Searching the web"}
        </span>
        {isFailed ? (
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer font-mono text-[0.6875rem] leading-4 text-text-fire"
          >
            Try again
          </button>
        ) : (
          <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
            {isDoneOrOpen ? `${sources.length} sources` : "0:04"}
          </span>
        )}
        {isDoneOrOpen ? (
          <Icon
            name={effectiveState === "Open" ? "chevron-up" : "chevron-down"}
            size={14}
            className="text-text-tertiary"
          />
        ) : null}
      </div>

      {effectiveState === "Searching" || effectiveState === "Open" ? (
        <div className="flex w-full items-start gap-3 pl-1.5">
          <div className="w-px self-stretch bg-border-strong" />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            {effectiveState === "Searching"
              ? queries.map((q) => (
                  <div key={q} className="flex w-full items-center gap-2">
                    <Icon
                      name="search"
                      size={12}
                      className="shrink-0 text-text-tertiary"
                    />
                    <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-secondary">
                      {q}
                    </span>
                  </div>
                ))
              : sources.map((s) => (
                  <SourceRow
                    key={s.site}
                    letter={s.letter}
                    title={s.title}
                    site={s.site}
                    className="w-full"
                  />
                ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export type TaskStepsState = "Working" | "Folded" | "Done"

export interface TaskStepsProps {
  className?: string
  state?: TaskStepsState
  steps?: Array<{ label: string; meta?: string; state: ToolStepState }>
}

export function TaskSteps({
  className,
  state = "Working",
  steps = [
    { label: "Check the facts", meta: "0:06", state: "Done" },
    { label: "Choose the angle", meta: "0:02", state: "Done" },
    { label: "Write five parts", meta: "0:11", state: "Running" },
    { label: "Add the voice tags", meta: "next", state: "Queued" },
    { label: "Time it to 90 seconds", meta: "", state: "Queued" },
  ],
}: TaskStepsProps) {
  const [internalOpen, setInternalOpen] = React.useState(state === "Working")
  const isDone = state === "Done"
  const isFolded = state === "Folded" || (!internalOpen && state === "Working")
  const showSteps = state === "Working" && internalOpen

  return (
    <div
      className={cn(
        "flex w-full max-w-81 flex-col items-start gap-1 rounded-lg border border-border-subtle bg-surface-2 px-4 py-2.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setInternalOpen((v) => !v)}
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 text-left"
      >
        {isDone ? (
          <Icon
            name="circle-check"
            size={14}
            className="shrink-0 text-status-success"
          />
        ) : isFolded ? (
          <Icon
            name="loader"
            size={14}
            className="shrink-0 animate-spin text-text-fire"
          />
        ) : (
          <Icon
            name="list-ordered"
            size={14}
            className="shrink-0 text-text-secondary"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-primary">
          {isDone
            ? `All ${steps.length} steps done`
            : isFolded
              ? "Write five parts"
              : "Steps"}
        </span>
        <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
          {isDone ? "0:31" : "3 of 5"}
        </span>
        <Icon
          name={showSteps ? "chevron-up" : "chevron-down"}
          size={14}
          className="text-text-tertiary"
        />
      </button>

      {showSteps
        ? steps.map((step) => (
            <ToolStep
              key={step.label}
              label={step.label}
              meta={step.meta}
              state={step.state}
              className="w-full max-w-none"
            />
          ))
        : null}
    </div>
  )
}

export interface QuestionOptionProps {
  className?: string
  title?: string
  helper?: string
  pick?: "One" | "Several"
  state?: "Default" | "Selected"
  selected?: boolean
  onSelect?: () => void
}

export function QuestionOption({
  className,
  title = "The baker",
  helper = "Follow Thomas Farriner",
  pick = "One",
  state,
  selected,
  onSelect,
}: QuestionOptionProps) {
  const isSelected = state === "Selected" || Boolean(selected)

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full max-w-73 cursor-pointer items-start gap-2.5 rounded-md border bg-surface-3 px-3 py-2 text-left transition-colors",
        isSelected
          ? "border-border-fire"
          : "border-border-subtle hover:border-border-strong",
        className,
      )}
    >
      {pick === "Several" ? (
        <Checkbox checked={isSelected} className="pointer-events-none mt-0.5" />
      ) : (
        <span
          className={cn(
            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
            isSelected
              ? "bg-fire-action"
              : "border-[1.5px] border-border-strong",
          )}
        >
          {isSelected ? (
            <span className="size-2 rounded-full bg-text-on-fire" />
          ) : null}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="w-full text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full text-[0.8125rem] leading-4.5 text-text-secondary">
          {helper}
        </span>
      </div>
    </button>
  )
}

export type QuestionState = "Open" | "Picked" | "Several" | "Answered"

export interface QuestionProps {
  className?: string
  question?: string
  state?: QuestionState
  answerText?: string
  onLetKoliDecide?: () => void
  onSubmitAnswer?: (selected: Array<string>) => void
}

export function Question({
  className,
  question = "Whose story is it?",
  state = "Open",
  answerText = "The baker",
  onLetKoliDecide,
  onSubmitAnswer,
}: QuestionProps) {
  const isAnswered = state === "Answered"
  const isSeveral = state === "Several"
  const isPicked = state === "Picked"

  if (isAnswered) {
    return (
      <div
        className={cn("flex w-full max-w-81 items-center gap-2.5", className)}
      >
        <Icon
          name="circle-check"
          size={14}
          className="shrink-0 text-status-success"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[0.8125rem] leading-4.5">
          <span className="text-text-secondary">{question}</span>
          <span className="text-text-primary">{answerText}</span>
        </div>
        <Icon name="pencil" size={14} className="shrink-0 text-text-tertiary" />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "flex w-full max-w-81 flex-col items-start gap-3 rounded-lg border border-border-koli bg-surface-2 p-4",
        className,
      )}
    >
      <div className="flex w-full flex-col gap-0.5">
        <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
          {isSeveral ? "What must be in it?" : question}
        </span>
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {isSeveral
            ? "Pick as many as you like."
            : "It changes how I write the hook."}
        </span>
      </div>

      <div className="flex w-full flex-col gap-1.5">
        <QuestionOption
          title={isSeveral ? "How it started" : "The baker"}
          helper={
            isSeveral ? "The oven on Pudding Lane" : "Follow Thomas Farriner"
          }
          pick={isSeveral ? "Several" : "One"}
          selected={isPicked || isSeveral}
          className="max-w-none"
        />
        <QuestionOption
          title={isSeveral ? "How it spread" : "The city"}
          helper={
            isSeveral
              ? "Timber, pitch and an east wind"
              : "Street by street as it burns"
          }
          pick={isSeveral ? "Several" : "One"}
          selected={isSeveral}
          className="max-w-none"
        />
        <QuestionOption
          title={isSeveral ? "What it cost" : "A witness"}
          helper={
            isSeveral
              ? "13,200 houses, 87 churches"
              : "A family out on the river"
          }
          pick={isSeveral ? "Several" : "One"}
          className="max-w-none"
        />
        <div className="flex w-full items-center rounded-md border border-border-subtle bg-surface-1 px-3 py-2.5">
          <input
            type="text"
            placeholder="Or say it in your own words"
            className="w-full bg-transparent text-[0.8125rem] leading-4.5 text-text-primary placeholder:text-text-secondary focus:outline-none"
          />
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <Button
          variant="Dark"
          size="S"
          label="You decide"
          onClick={onLetKoliDecide}
        />
        <Button
          variant="Light"
          size="S"
          label="Answer"
          state={state === "Open" ? "Disabled" : "Default"}
          className="flex-1"
          onClick={() => onSubmitAnswer?.([answerText])}
        />
      </div>
    </div>
  )
}
