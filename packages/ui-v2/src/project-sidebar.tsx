import * as React from "react"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { ArtifactsEmptyIllustration, ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import { LogoLockup } from "./logo"
import { NavItem } from "./navigation"
import { Dialog } from "./dialog"
import { AllChatsDialog } from "./all-chats-dialog"
import {
  ProjectSidebarRow,
  ProjectSidebarSection,
  ShowAllRow,
} from "./project-sidebar-parts"
import {
  CreditsCard,
  RailLogo,
  SidebarAccountMenuTrigger,
} from "./sidebar-shared"
import type { ProjectSidebarItem } from "./project-sidebar-parts"
import type { SidebarCredits } from "./sidebar"

export interface ProjectSidebarProps {
  className?: string
  size?: "Full" | "Rail"
  projectTitle?: string
  projectMeta?: string
  projectImageUrl?: string
  chats?: Array<ProjectSidebarItem>
  maxVisibleChats?: number
  showMoreChatsLabel?: string
  onShowMoreChats?: () => void
  documents?: Array<ProjectSidebarItem>
  artifacts?: Array<ProjectSidebarItem>
  assets?: ProjectSidebarItem
  credits?: SidebarCredits | string | number
  userName?: string
  userInitials?: string
  onAllProjects?: () => void
  onNewChat?: () => void
  onToggleCollapse?: () => void
  onExplore?: () => void
  onLibrary?: () => void
  onSettings?: () => void
  onSignOut?: () => void
}

const DEFAULT_VISIBLE_CHATS = 3

export function ProjectSidebar({
  className,
  size = "Full",
  projectTitle = "Untitled project",
  projectMeta,
  projectImageUrl,
  chats = [],
  maxVisibleChats = DEFAULT_VISIBLE_CHATS,
  showMoreChatsLabel = "Show more",
  onShowMoreChats,
  documents,
  artifacts = [],
  assets,
  credits,
  userName = "Sohizi",
  userInitials = "SO",
  onAllProjects,
  onNewChat,
  onToggleCollapse,
  onExplore,
  onLibrary,
  onSettings,
  onSignOut,
}: ProjectSidebarProps) {
  const [allChatsOpen, setAllChatsOpen] = React.useState(false)
  const titleId = React.useId()
  const descId = React.useId()
  const isRail = size === "Rail"

  const visibleChats = React.useMemo(() => {
    if (chats.length <= maxVisibleChats) return chats
    const top = chats.slice(0, maxVisibleChats)
    if (top.some((c) => c.active)) return top
    const activeChat = chats.find((c) => c.active)
    if (!activeChat) return top
    return [...chats.slice(0, Math.max(0, maxVisibleChats - 1)), activeChat]
  }, [chats, maxVisibleChats])

  const hasMoreChats = chats.length > maxVisibleChats

  const resolvedCredits: SidebarCredits | undefined =
    credits === undefined
      ? undefined
      : typeof credits === "object"
        ? credits
        : { amount: credits, progress: 70 }

  const handleOpenAllChats = () => {
    if (onShowMoreChats) {
      onShowMoreChats()
    } else {
      setAllChatsOpen(true)
    }
  }

  const resolvedDocuments = documents ?? artifacts

  const primaryChat: ProjectSidebarItem | undefined =
    chats.find((c) => c.active) ?? chats.at(0)
  const primaryDocument: ProjectSidebarItem | undefined =
    resolvedDocuments.find((d) => d.active) ?? resolvedDocuments.at(0)

  const allChatsModal = (
    <Dialog
      open={allChatsOpen}
      onOpenChange={setAllChatsOpen}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="max-w-none border-none bg-transparent p-0 shadow-none"
    >
      <AllChatsDialog
        titleId={titleId}
        descriptionId={descId}
        projectTitle={projectTitle}
        chats={chats}
        onClose={() => setAllChatsOpen(false)}
      />
    </Dialog>
  )

  if (isRail) {
    return (
      <>
        <aside
          className={cn(
            "flex h-full w-16 shrink-0 flex-col items-center justify-between overflow-hidden rounded-lg bg-surface-1 py-3",
            className,
          )}
        >
          <div className="flex flex-col items-center gap-1.5">
            <RailLogo size={36} onExpand={onToggleCollapse} />
            <NavItem
              size="Rail"
              iconName="chevron-left"
              label="All projects"
              onClick={onAllProjects}
            />
            <div className="h-px w-6 bg-border-subtle" />
            {onNewChat ? (
              <IconButton
                variant="Dark"
                size="M"
                iconName="plus"
                label="New chat"
                onClick={onNewChat}
              />
            ) : null}
            <div className="relative">
              <NavItem
                size="Rail"
                icon={
                  primaryChat?.indicator === "streaming" ? (
                    <Icon
                      name="loader"
                      size={18}
                      className="animate-spin text-text-secondary"
                    />
                  ) : undefined
                }
                iconName="message"
                label={primaryChat?.label ?? "Chats"}
                active={Boolean(primaryChat?.active ?? true)}
                onClick={() => {
                  if (chats.length > 1) {
                    handleOpenAllChats()
                  } else {
                    primaryChat?.onSelect?.()
                  }
                }}
              />
              {primaryChat?.indicator === "unread" ? (
                <span
                  aria-label="Completed"
                  className="pointer-events-none absolute top-2 right-2 size-2 rounded-full bg-fire-400"
                />
              ) : null}
            </div>
            <div className="h-px w-6 bg-border-subtle" />
            <NavItem
              size="Rail"
              iconName="layers"
              label={primaryDocument?.label ?? "Documents"}
              active={Boolean(primaryDocument?.active)}
              onClick={primaryDocument?.onSelect}
            />
            {assets ? (
              <NavItem
                size="Rail"
                iconName="shapes"
                label={assets.label}
                active={assets.active}
                onClick={assets.onSelect}
              />
            ) : null}
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <NavItem
              size="Rail"
              iconName="compass"
              label="Explore"
              onClick={onExplore}
            />
            <NavItem
              size="Rail"
              iconName="images"
              label="Library"
              onClick={onLibrary}
            />
            <SidebarAccountMenuTrigger
              isRail
              userName={userName}
              userInitials={userInitials}
              onSettings={onSettings}
              onSignOut={onSignOut}
            />
          </div>
        </aside>
        {allChatsModal}
      </>
    )
  }

  return (
    <>
      <aside
        className={cn(
          "flex h-full w-58 shrink-0 flex-col items-start justify-between overflow-hidden rounded-lg bg-surface-1 p-3",
          className,
        )}
      >
        <div className="flex min-h-0 w-full flex-col items-start gap-3.5 overflow-y-auto">
          <div className="flex h-10 w-full shrink-0 items-center justify-between px-1.5">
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

          <button
            type="button"
            onClick={onAllProjects}
            className="flex h-9 w-full shrink-0 cursor-pointer items-center gap-3 rounded-full px-3.5 text-[0.875rem] leading-5 font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            <Icon name="chevron-left" size={18} />
            <span>All projects</span>
          </button>

          <div className="flex w-full shrink-0 items-center gap-2.5 px-1.5">
            {projectImageUrl ? (
              <img
                src={projectImageUrl}
                alt=""
                className="size-9 shrink-0 rounded-[0.5rem] object-cover"
              />
            ) : (
              <ProjectPlaceholder
                style="Ember"
                className="size-9 shrink-0 rounded-[0.5rem]"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[0.875rem] leading-5 font-medium text-text-primary">
                {projectTitle}
              </span>
              {projectMeta ? (
                <span className="truncate text-[0.75rem] leading-4.5 text-text-tertiary">
                  {projectMeta}
                </span>
              ) : null}
            </div>
          </div>

          <ProjectSidebarSection
            title="Chats"
            iconName="message"
            action={
              onNewChat ? (
                <IconButton
                  variant="Ghost"
                  size="S"
                  iconName="plus"
                  label="New chat"
                  className="size-6"
                  onClick={onNewChat}
                />
              ) : null
            }
          >
            {visibleChats.map((chat) => (
              <ProjectSidebarRow key={chat.id} item={chat} />
            ))}
            {hasMoreChats ? (
              <ShowAllRow
                label={showMoreChatsLabel}
                onClick={handleOpenAllChats}
              />
            ) : null}
          </ProjectSidebarSection>

          <ProjectSidebarSection title="Documents" iconName="layers">
            {resolvedDocuments.length > 0 ? (
              resolvedDocuments.map((document) => (
                <ProjectSidebarRow key={document.id} item={document} />
              ))
            ) : (
              <div className="flex w-full flex-col items-center gap-2 rounded-md border border-dashed border-border-subtle px-3 py-2.5 text-center">
                <ArtifactsEmptyIllustration className="h-23 w-46" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary">
                    Nothing made yet
                  </span>
                  <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
                    Koli adds your script, outline and video here.
                  </span>
                </div>
              </div>
            )}
          </ProjectSidebarSection>

          {assets ? (
            <ProjectSidebarSection title="Assets" iconName="shapes">
              <ProjectSidebarRow item={assets} />
            </ProjectSidebarSection>
          ) : null}
        </div>

        <div className="flex w-full shrink-0 flex-col items-start gap-0.5">
          <NavItem
            label="Explore"
            iconName="compass"
            size="Full"
            className="h-9 w-full"
            onClick={onExplore}
          />
          <NavItem
            label="Library"
            iconName="images"
            size="Full"
            className="h-9 w-full"
            onClick={onLibrary}
          />
          {resolvedCredits ? (
            <CreditsCard
              amount={resolvedCredits.amount}
              progress={resolvedCredits.progress ?? 70}
              onAdd={resolvedCredits.onAdd}
            />
          ) : null}
          <SidebarAccountMenuTrigger
            isRail={false}
            userName={userName}
            userInitials={userInitials}
            onSettings={onSettings}
            onSignOut={onSignOut}
          />
        </div>
      </aside>
      {allChatsModal}
    </>
  )
}
