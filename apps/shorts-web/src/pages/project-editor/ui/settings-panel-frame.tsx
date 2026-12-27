import { Button, Icon, IconButton, cn } from "@sohizi/ui-v2"
import type { IconName } from "@sohizi/ui-v2"

export function SettingsPanelFrame({
  title,
  time,
  badge,
  saveFailed,
  action,
  onClose,
  children,
}: {
  title: string
  time: string
  badge: { label: string; iconName: IconName; className: string }
  saveFailed: boolean
  action?: { label: string; disabled?: boolean; onClick: () => void }
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <aside
      aria-label={`Settings for ${title}`}
      className="flex w-80 shrink-0 flex-col gap-4 overflow-hidden rounded-lg bg-surface-1 p-5"
    >
      <header className="flex shrink-0 items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2
            title={title}
            className="truncate text-[1rem] leading-5.5 font-medium text-text-primary"
          >
            {title}
          </h2>
          <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary tabular-nums">
            {time}
          </span>
        </div>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-[0.75rem] leading-4 font-medium whitespace-nowrap",
            badge.className,
          )}
        >
          <Icon name={badge.iconName} size={12} />
          {badge.label}
        </span>
        <IconButton
          variant="Ghost"
          iconName="x"
          label="Close settings"
          className="-mt-1 -mr-2"
          onClick={onClose}
        />
      </header>

      <div className="-mx-5 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-0.5">
        {children}
      </div>

      {saveFailed ? (
        <p
          role="alert"
          className="shrink-0 text-[0.8125rem] leading-4.5 text-status-danger"
        >
          That change didn't save. Try it again.
        </p>
      ) : null}
      {action ? (
        <Button
          variant="Dark"
          label={action.label}
          disabled={action.disabled}
          onClick={action.onClick}
          className="h-10 w-full shrink-0"
        />
      ) : null}
    </aside>
  )
}

export function SettingsGroup({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
        {label}
      </span>
      {children}
    </div>
  )
}
