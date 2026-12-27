import { useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { Sidebar } from "@sohizi/ui-v2"
import type { SidebarNav, SidebarRecentProject } from "@sohizi/ui-v2"
import { useAccountSidebar } from "@/entities/account"
import { getProjectStatus } from "@/entities/project"
import { listProjectsQueryOptions } from "@/shared/api"
import { useSidebarSize } from "@/shared/lib"

const RECENT_LIMIT = 5

export function AppSidebar({ activeNav }: { activeNav: SidebarNav }) {
  const navigate = useNavigate()
  const sidebar = useSidebarSize()
  const account = useAccountSidebar()

  const projectsQuery = useQuery(listProjectsQueryOptions())

  const recentProjects = useMemo<Array<SidebarRecentProject>>(
    () =>
      [...(projectsQuery.data ?? [])]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT_LIMIT)
        .map((project) => {
          const status = getProjectStatus(project)
          return {
            id: project.id,
            title: project.title,
            status: status.recentStatus,
            state: status.recentState,
            imageUrl: status.imageUrl,
          }
        }),
    [projectsQuery.data],
  )

  return (
    <Sidebar
      size={sidebar.size}
      onToggleCollapse={sidebar.toggle}
      activeNav={activeNav}
      recentProjects={recentProjects}
      {...account}
      onNewProject={() => void navigate({ to: "/" })}
      onNavSelect={(item) => {
        if (item === "Home") void navigate({ to: "/" })
        if (item === "Projects") void navigate({ to: "/projects" })
      }}
      onRecentSelect={(projectId) =>
        void navigate({ to: "/projects/$projectId", params: { projectId } })
      }
    />
  )
}
