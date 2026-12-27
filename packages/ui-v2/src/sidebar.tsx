import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import { LogoLockup } from "./logo"
import { NavItem } from "./navigation"
import { RecentProject } from "./project-cards"
import {
  CreditsCard,
  RailLogo,
  SidebarAccountMenuTrigger,
} from "./sidebar-shared"
import type { IconName } from "./icon"
import type { RecentProjectProps } from "./project-cards"

export type { CreditsCardProps } from "./sidebar-shared"
export { CreditsCard } from "./sidebar-shared"

export type SidebarNav =
  "Home" | "Projects" | "Explore" | "Library" | "Settings"

export interface SidebarRecentProject extends RecentProjectProps {
  id: string
}

export interface SidebarCredits {
  amount: string | number
  note?: string
  progress?: number
  onAdd?: () => void
}

export interface SidebarProps {
  className?: string
  size?: "Full" | "Rail"
  activeNav?: SidebarNav
  recentProjects?: Array<SidebarRecentProject>
  credits?: SidebarCredits
  userName?: string
  userInitials?: string
  onNavSelect?: (item: SidebarNav) => void
  onRecentSelect?: (id: string) => void
  onNewProject?: () => void
  onToggleCollapse?: () => void
  onSettings?: () => void
  onSignOut?: () => void
}

const MAIN_NAV: Array<{ id: SidebarNav; icon: IconName }> = [
  { id: "Home", icon: "house" },
  { id: "Projects", icon: "folder" },
  { id: "Explore", icon: "compass" },
  { id: "Library", icon: "images" },
]

export function Sidebar({
  className,
  size = "Full",
  activeNav = "Home",
  recentProjects = [],
  credits,
  userName = "Sohizi",
  userInitials = "SO",
  onNavSelect,
  onRecentSelect,
  onNewProject,
  onToggleCollapse,
  onSettings,
  onSignOut,
}: SidebarProps) {
  const isRail = size === "Rail"

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col justify-between overflow-hidden rounded-lg bg-surface-1",
        isRail ? "w-18 items-center py-3" : "w-58 items-start p-3",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-h-0 flex-col gap-5",
          isRail ? "items-center" : "w-full items-start",
        )}
      >
        {isRail ? (
          <>
            <RailLogo size={40} onExpand={onToggleCollapse} />
            <IconButton
              variant="Light"
              size="M"
              iconName="plus"
              label="New project"
              onClick={onNewProject}
            />
          </>
        ) : (
          <>
            <div className="flex h-10 w-full items-center justify-between px-1.5">
              <LogoLockup style="Fire" className="h-7.5 w-28" />
              {onToggleCollapse ? (
                <IconButton
                  variant="Ghost"
                  size="S"
                  iconName="panel-left"
                  label="Collapse sidebar"
                  onClick={onToggleCollapse}
                />
              ) : null}
            </div>
            <Button
              variant="Light"
              size="M"
              label="New project"
              lead={<Icon name="plus" size={16} />}
              className="w-full"
              onClick={onNewProject}
            />
          </>
        )}

        <nav
          aria-label="Main"
          className={cn("flex flex-col", isRail ? "gap-1" : "w-full gap-0.5")}
        >
          {MAIN_NAV.map((item) => (
            <NavItem
              key={item.id}
              label={item.id}
              iconName={item.icon}
              size={size}
              active={activeNav === item.id}
              aria-current={activeNav === item.id ? "page" : undefined}
              onClick={() => onNavSelect?.(item.id)}
              className={isRail ? undefined : "w-full"}
            />
          ))}
        </nav>

        {!isRail && recentProjects.length > 0 ? (
          <div className="flex min-h-0 w-full flex-col gap-1">
            <div className="px-3.5 py-2">
              <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
                Continue
              </span>
            </div>
            {recentProjects.map(({ id, ...recent }) => (
              <RecentProject
                key={id}
                {...recent}
                className="w-full"
                onClick={() => onRecentSelect?.(id)}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "flex shrink-0 flex-col gap-2",
          isRail ? "items-center" : "w-full items-start",
        )}
      >
        {!isRail && credits ? (
          <CreditsCard
            amount={credits.amount}
            progress={credits.progress ?? 70}
            onAdd={credits.onAdd}
          />
        ) : null}

        <SidebarAccountMenuTrigger
          isRail={isRail}
          userName={userName}
          userInitials={userInitials}
          onSettings={onSettings ?? (() => onNavSelect?.("Settings"))}
          onSignOut={onSignOut}
        />
      </div>
    </aside>
  )
}
