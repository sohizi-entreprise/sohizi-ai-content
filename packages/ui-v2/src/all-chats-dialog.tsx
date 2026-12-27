import * as React from "react"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import { SearchField } from "./search-field"
import { ProjectSidebarRow } from "./project-sidebar-parts"
import type { ProjectSidebarItem } from "./project-sidebar-parts"

export type ChatHistoryGroupKey = "Today" | "This week" | "Earlier"

function getChatHistoryGroup(item: ProjectSidebarItem): ChatHistoryGroupKey {
  if (item.updatedAt) {
    const diffMs = Date.now() - new Date(item.updatedAt).getTime()
    if (!Number.isNaN(diffMs)) {
      const hours = diffMs / 3_600_000
      if (hours < 24) return "Today"
      const days = hours / 24
      if (days < 7) return "This week"
      return "Earlier"
    }
  }
  const meta = (item.meta ?? "").trim().toLowerCase()
  if (
    !meta ||
    meta === "now" ||
    meta === "running" ||
    meta.endsWith("m") ||
    meta.endsWith("h")
  ) {
    return "Today"
  }
  if (meta.endsWith("d")) {
    const days = Number.parseInt(meta, 10)
    if (!Number.isNaN(days) && days < 7) return "This week"
  }
  return "Earlier"
}

export interface AllChatsDialogProps {
  className?: string
  projectTitle?: string
  chats?: Array<ProjectSidebarItem>
  onClose?: () => void
  onSelectChat?: (chat: ProjectSidebarItem) => void
  titleId?: string
  descriptionId?: string
}

const GROUP_ORDER: Array<ChatHistoryGroupKey> = [
  "Today",
  "This week",
  "Earlier",
]

export function AllChatsDialog({
  className,
  projectTitle = "The bakery that burned London",
  chats = [],
  onClose,
  onSelectChat,
  titleId,
  descriptionId,
}: AllChatsDialogProps) {
  const [query, setQuery] = React.useState("")
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  const filteredChats = React.useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return chats
    return chats.filter((chat) => chat.label.toLowerCase().includes(trimmed))
  }, [chats, query])

  const groupedChats = React.useMemo(() => {
    const groups: Record<ChatHistoryGroupKey, Array<ProjectSidebarItem>> = {
      Today: [],
      "This week": [],
      Earlier: [],
    }
    for (const chat of filteredChats) {
      groups[getChatHistoryGroup(chat)].push(chat)
    }
    return GROUP_ORDER.map((group) => ({
      group,
      items: groups[group],
    })).filter((entry) => entry.items.length > 0)
  }, [filteredChats])

  const totalCount = chats.length
  const countLabel = `${totalCount} ${totalCount === 1 ? "chat" : "chats"}`

  return (
    <div
      onKeyDown={(e) => {
        if (
          e.key === "/" &&
          document.activeElement !== searchInputRef.current
        ) {
          e.preventDefault()
          searchInputRef.current?.focus()
        }
      }}
      className={cn(
        "shadow-float flex w-full max-w-120 flex-col items-start gap-4 rounded-xl border border-glass-edge bg-surface-1 p-6 text-text-primary",
        className,
      )}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden whitespace-nowrap">
          <h2
            id={titleId}
            className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary"
          >
            All chats
          </h2>
          <p
            id={descriptionId}
            className="truncate text-[0.8125rem] leading-4.5 text-text-tertiary"
          >
            {projectTitle} · {countLabel}
          </p>
        </div>
        <IconButton
          variant="Ghost"
          size="S"
          iconName="x"
          label="Close"
          onClick={onClose}
        />
      </div>

      <SearchField
        ref={searchInputRef}
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search chats"
        aria-label="Search chats"
        className="w-full"
      />

      <div className="flex h-95 w-full flex-col items-start gap-0.5 overflow-y-auto">
        {groupedChats.length > 0 ? (
          groupedChats.map((section, idx) => (
            <React.Fragment key={section.group}>
              <div
                className={cn(
                  "flex items-start pb-1 pl-2.5",
                  idx > 0 && "pt-3",
                )}
              >
                <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
                  {section.group}
                </span>
              </div>
              {section.items.map((chat) => (
                <ProjectSidebarRow
                  key={chat.id}
                  item={{
                    ...chat,
                    onSelect: () => {
                      chat.onSelect?.()
                      onSelectChat?.(chat)
                      onClose?.()
                    },
                  }}
                />
              ))}
            </React.Fragment>
          ))
        ) : (
          <div className="flex flex-1 w-full items-center justify-center text-[0.8125rem] leading-4.5 text-text-tertiary">
            No matching chats
          </div>
        )}
      </div>
    </div>
  )
}
