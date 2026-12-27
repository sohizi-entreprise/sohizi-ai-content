import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { Avatar } from "./feedback"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import { LogoMark } from "./logo"
import { ProgressBar } from "./progress-bar"

export function RailLogo({
  size,
  onExpand,
}: {
  size: 36 | 40
  onExpand?: () => void
}) {
  const sizeClass = size === 40 ? "size-10" : "size-9"
  if (!onExpand) return <LogoMark style="Fire" className={sizeClass} />

  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label="Expand sidebar"
      title="Expand sidebar"
      className={cn(
        "group relative flex shrink-0 cursor-pointer items-center justify-center rounded-full outline-none",
        sizeClass,
      )}
    >
      <LogoMark
        style="Fire"
        className={cn(
          sizeClass,
          "transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0",
        )}
      />
      <span className="absolute inset-0 flex items-center justify-center rounded-full text-text-primary opacity-0 transition-opacity group-hover:bg-surface-selected group-hover:opacity-100 group-focus-visible:bg-surface-selected group-focus-visible:opacity-100">
        <Icon name="panel-left" size={18} />
      </span>
    </button>
  )
}

export interface CreditsCardProps {
  className?: string
  amount?: string | number
  progress?: number
  onAdd?: () => void
}

export function CreditsCard({
  className,
  amount = "2,450",
  progress = 70,
  onAdd,
}: CreditsCardProps) {
  return (
    <div
      className={cn(
        "flex h-16 w-full flex-col items-start gap-2.5 rounded-lg border border-border-subtle bg-surface-2 p-3.5",
        className,
      )}
    >
      <div className="flex w-full items-center justify-between whitespace-nowrap">
        <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
          {amount} credits
        </span>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add credits"
          className="cursor-pointer text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-fire hover:underline"
        >
          Add
        </button>
      </div>
      <ProgressBar value={progress} className="w-full" />
    </div>
  )
}

export function SidebarAccountMenuTrigger({
  isRail,
  userName,
  userInitials,
  onSettings,
  onSignOut,
}: {
  isRail: boolean
  userName: string
  userInitials: string
  onSettings?: () => void
  onSignOut?: () => void
}) {
  return (
    <DropdownMenu.Root>
      {isRail ? (
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            title="Account menu"
            className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-fire"
          >
            <Avatar initials={userInitials} />
          </button>
        </DropdownMenu.Trigger>
      ) : (
        <div className="flex h-11 w-full items-center gap-2.5 px-2">
          <Avatar initials={userInitials} />
          <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5 font-medium text-text-primary">
            {userName}
          </span>
          <DropdownMenu.Trigger asChild>
            <IconButton
              variant="Ghost"
              size="S"
              iconName="ellipsis"
              label="Account menu"
              className="data-[state=open]:bg-surface-selected data-[state=open]:text-text-primary"
            />
          </DropdownMenu.Trigger>
        </div>
      )}
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={isRail ? "right" : "top"}
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="shadow-float z-50 flex w-55 flex-col items-start gap-1 rounded-[1rem] border border-border-strong bg-surface-3 p-1.5 text-text-primary"
        >
          <DropdownMenu.Item
            onSelect={() => onSettings?.()}
            className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-[0.875rem] leading-5.25 text-text-primary outline-none select-none data-highlighted:bg-surface-selected"
          >
            <Icon name="settings" size={16} />
            <span className="min-w-0 flex-1 truncate">Settings</span>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="h-px w-full bg-border-strong" />
          <DropdownMenu.Item
            onSelect={() => onSignOut?.()}
            className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-[0.875rem] leading-5.25 text-text-primary outline-none select-none data-highlighted:bg-surface-selected"
          >
            <Icon name="log-out" size={16} />
            <span className="min-w-0 flex-1 truncate">Sign out</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
