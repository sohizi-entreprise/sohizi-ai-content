import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export type SaveStatusState = "saved" | "saving" | "failed"

const SAVE_STATUS: Record<
  SaveStatusState,
  { icon: IconName; label: string; className: string; iconClassName?: string }
> = {
  saved: { icon: "check", label: "Saved", className: "text-text-tertiary" },
  saving: {
    icon: "loader",
    label: "Saving…",
    className: "text-text-tertiary",
    iconClassName: "animate-spin",
  },
  failed: {
    icon: "circle-alert",
    label: "Not saved. Retrying…",
    className: "text-text-secondary",
    iconClassName: "text-status-danger",
  },
}

export function SaveStatus({
  state,
  className,
}: {
  state: SaveStatusState
  className?: string
}) {
  const config = SAVE_STATUS[state]
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 px-2 py-1.5 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap",
        config.className,
        className,
      )}
    >
      <Icon
        name={config.icon}
        size={14}
        className={cn("shrink-0", config.iconClassName)}
      />
      {config.label}
    </span>
  )
}

export type VersionKind = "user" | "koli" | "restore"

const VERSION_ICON: Record<VersionKind, IconName> = {
  user: "pencil",
  koli: "sparkles",
  restore: "refresh-cw",
}

export interface VersionRowProps {
  time: string
  author: string
  kind: VersionKind
  latest?: boolean
  selected?: boolean
  onSelect?: () => void
  className?: string
}

export function VersionRow({
  time,
  author,
  kind,
  latest,
  selected,
  onSelect,
  className,
}: VersionRowProps) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire",
        selected ? "bg-surface-selected" : "hover:bg-surface-hover",
        className,
      )}
    >
      <Icon
        name={VERSION_ICON[kind]}
        size={16}
        className="mt-px shrink-0 text-text-primary"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex w-full items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-primary">
            {time}
          </span>
          {latest ? (
            <span className="shrink-0 rounded-full bg-surface-fire px-1.5 py-px text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-fire">
              Latest
            </span>
          ) : null}
        </span>
        <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
          {author}
        </span>
      </span>
    </button>
  )
}

export interface VersionHistoryItem extends Omit<
  VersionRowProps,
  "selected" | "onSelect" | "className"
> {
  id: string
}

export interface VersionHistoryGroup {
  label: string
  versions: Array<VersionHistoryItem>
}

export function VersionHistory({
  groups,
  selectedId,
  loading,
  onSelect,
  onClose,
  className,
}: {
  groups: Array<VersionHistoryGroup>
  selectedId?: string | null
  loading?: boolean
  onSelect?: (id: string) => void
  onClose?: () => void
  className?: string
}) {
  return (
    <div
      role="dialog"
      aria-label="Version history"
      className={cn(
        "glass-thick flex max-h-full w-85 flex-col gap-1 overflow-hidden rounded-xl border border-border-subtle p-3",
        className,
      )}
    >
      <div className="flex w-full shrink-0 items-center pb-1 pl-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 font-medium whitespace-nowrap">
          <p className="text-[0.875rem] leading-5 text-text-primary">
            Version history
          </p>
          <p className="text-[0.75rem] leading-4 tracking-[0.0015rem] text-text-tertiary">
            Saved automatically as you and Koli edit.
          </p>
        </div>
        <IconButton
          variant="Ghost"
          size="S"
          iconName="x"
          label="Close history"
          onClick={onClose}
        />
      </div>

      <div className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1">
        {loading && groups.length === 0 ? (
          <div className="flex items-center gap-2 px-2.5 py-3 text-[0.8125rem] leading-4.5 text-text-tertiary">
            <Icon name="loader" size={14} className="animate-spin" />
            Loading versions…
          </div>
        ) : null}
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <p className="pt-2.5 pb-1 pl-2.5 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
              {group.label}
            </p>
            {group.versions.map(({ id, ...version }) => (
              <VersionRow
                key={id}
                {...version}
                selected={selectedId === id}
                onSelect={() => onSelect?.(id)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function VersionDock({
  title,
  detail,
  restoring,
  onBackToLatest,
  onMakeLatest,
  className,
}: {
  title: string
  detail: string
  restoring?: boolean
  onBackToLatest?: () => void
  onMakeLatest?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        "glass-thick flex w-180 max-w-full items-center gap-4 rounded-xl border border-glass-edge py-3.5 pr-3.5 pl-4",
        className,
      )}
    >
      <span className="flex size-13 shrink-0 items-center justify-center rounded-full bg-surface-3 text-text-primary">
        <Icon name="clock" size={22} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </p>
        <p className="truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {detail}
        </p>
      </div>
      <Button
        variant="Ghost"
        size="M"
        label="Back to latest"
        onClick={onBackToLatest}
      />
      <Button
        variant="Fire"
        size="M"
        label="Make this the latest"
        aria-busy={restoring || undefined}
        lead={
          <Icon
            name={restoring ? "loader" : "refresh-cw"}
            size={16}
            className={restoring ? "animate-spin" : undefined}
          />
        }
        onClick={restoring ? undefined : onMakeLatest}
      />
    </div>
  )
}
