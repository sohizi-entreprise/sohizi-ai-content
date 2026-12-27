import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { Koli } from "./koli"
import { cn } from "./lib/utils"

export type ToolStepState = "Queued" | "Running" | "Done" | "Failed"

export interface ToolStepProps {
  className?: string
  label?: string
  meta?: string
  state?: ToolStepState
}

export function ToolStep({
  className,
  label = "Recording the voiceover",
  meta,
  state = "Queued",
}: ToolStepProps) {
  const resolvedMeta =
    meta ??
    (state === "Queued"
      ? "next"
      : state === "Running"
        ? "0:04"
        : state === "Done"
          ? "1.8s"
          : "retry")

  return (
    <div
      className={cn("flex h-8 w-full max-w-75 items-center gap-2.5", className)}
    >
      {state === "Queued" ? (
        <span className="size-2 shrink-0 rounded-full border border-text-tertiary" />
      ) : state === "Running" ? (
        <Icon
          name="loader"
          size={14}
          className="shrink-0 animate-spin text-text-fire"
        />
      ) : state === "Done" ? (
        <Icon
          name="circle-check"
          size={14}
          className="shrink-0 text-status-success"
        />
      ) : (
        <Icon
          name="circle-alert"
          size={14}
          className="shrink-0 text-status-danger"
        />
      )}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5",
          state === "Queued" ? "text-text-tertiary" : "text-text-primary",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "shrink-0 font-mono text-[0.6875rem] leading-4",
          state === "Failed" ? "text-text-fire" : "text-text-tertiary",
        )}
      >
        {resolvedMeta}
      </span>
    </div>
  )
}

export interface ApprovalRequestItem {
  label: string
  cost: string | number
}

export interface ApprovalRequestProps {
  className?: string
  title?: string
  total?: string | number
  items?: Array<ApprovalRequestItem>
  onChangeRequest?: () => void
  onApprove?: () => void
}

export function ApprovalRequest({
  className,
  title = "Approve the draft?",
  total = "240",
  items = [
    { label: "Voice and music", cost: "30" },
    { label: "3 AI stills", cost: "45" },
    { label: "2 AI video shots", cost: "165" },
  ],
  onChangeRequest,
  onApprove,
}: ApprovalRequestProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-81 flex-col items-start gap-3.5 rounded-lg border border-border-koli bg-surface-2 p-4",
        className,
      )}
    >
      <p className="text-[0.875rem] leading-5 font-medium text-text-primary">
        {title}
      </p>
      <div className="flex w-full flex-col gap-2">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex w-full items-center justify-between text-text-secondary"
          >
            <span className="text-[0.8125rem] leading-4.5">{item.label}</span>
            <span className="font-mono text-[0.6875rem] leading-4">
              {item.cost}
            </span>
          </div>
        ))}
        <div className="h-px w-full bg-surface-selected" />
        <div className="flex w-full items-center justify-between">
          <span className="text-[0.75rem] leading-4 font-medium text-text-primary">
            Total credits
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[0.8125rem] leading-4.5 text-text-primary">
            <Icon name="zap" size={12} className="text-text-fire" />
            {total}
          </span>
        </div>
      </div>
      <div className="flex w-full items-center gap-2">
        <Button
          variant="Dark"
          size="S"
          label="Change"
          onClick={onChangeRequest}
        />
        <Button
          variant="Light"
          size="S"
          label={`Approve, ${total} credits`}
          className="flex-1"
          onClick={onApprove}
        />
      </div>
    </div>
  )
}

export interface KoliRailProps {
  className?: string
  onExpand?: () => void
  onHistory?: () => void
}

export function KoliRail({ className, onExpand, onHistory }: KoliRailProps) {
  return (
    <div
      className={cn(
        "flex h-203 w-16 flex-col items-center justify-between rounded-lg bg-surface-1 py-3",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onExpand}
          aria-label="Open Koli chat"
          className="cursor-pointer rounded-full transition-transform hover:scale-105"
        >
          <Koli state="Idle" className="size-10" />
        </button>
        <IconButton
          variant="Ghost"
          size="M"
          iconName="panel-right"
          label="Show chat"
          onClick={onExpand}
        />
      </div>
      <div className="flex flex-col items-center gap-2">
        <IconButton
          variant="Ghost"
          size="M"
          iconName="history"
          label="Chat history"
          onClick={onHistory}
        />
      </div>
    </div>
  )
}
