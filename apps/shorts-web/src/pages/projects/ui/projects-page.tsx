import { useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useMemo, useRef, useState } from "react"
import { Chip, EmptyState, Icon, MediaCard, SearchField } from "@sohizi/ui-v2"
import {
  PROJECT_FILTERS,
  filterProjects,
  sortProjectsByUpdatedAt,
} from "../model/project-filters"
import type { StoryFormat } from "@/entities/project"
import { getProjectStatus } from "@/entities/project"
import { listProjectsQueryOptions } from "@/shared/api"

export function ProjectsPage() {
  const navigate = useNavigate()
  const searchRef = useRef<HTMLInputElement>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [formatFilter, setFormatFilter] = useState<StoryFormat | null>(null)

  const projectsQuery = useQuery(listProjectsQueryOptions())

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping =
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA"
      if (event.key === "/" && !isTyping) {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const allProjects = useMemo(
    () => sortProjectsByUpdatedAt(projectsQuery.data ?? []),
    [projectsQuery.data],
  )

  const projects = useMemo(
    () => filterProjects(allProjects, formatFilter, searchQuery),
    [allProjects, formatFilter, searchQuery],
  )

  const waitingCount = allProjects.filter(
    (project) => getProjectStatus(project).needsYou,
  ).length

  const summary =
    allProjects.length === 1 ? "1 project" : `${allProjects.length} projects`

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-7 overflow-y-auto rounded-lg bg-bg-canvas p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] leading-8.5 font-medium tracking-[-0.035rem] text-text-primary">
            Projects
          </h1>
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            {waitingCount > 0
              ? `${summary}, ${waitingCount} waiting for you`
              : summary}
          </p>
        </div>
        <SearchField
          ref={searchRef}
          placeholder="Search projects"
          aria-label="Search projects"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </header>

      <div
        role="group"
        aria-label="Filter by format"
        className="flex flex-wrap items-center gap-2"
      >
        {PROJECT_FILTERS.map((filter) => (
          <Chip
            key={filter.label}
            label={filter.label}
            selected={formatFilter === filter.format}
            aria-pressed={formatFilter === filter.format}
            onClick={() => setFormatFilter(filter.format)}
          />
        ))}
      </div>

      {projectsQuery.isLoading ? (
        <div className="flex h-60 items-center justify-center gap-2.5 text-[0.875rem] text-text-secondary">
          <Icon
            name="loader"
            size={18}
            className="animate-spin text-text-fire"
          />
          <span>Loading projects</span>
        </div>
      ) : projectsQuery.isError ? (
        <EmptyState
          title="Projects didn't load"
          body="Check your connection and try again."
          primaryLabel="Try again"
          secondAction={false}
          onPrimaryAction={() => void projectsQuery.refetch()}
          className="mx-auto mt-12"
        />
      ) : allProjects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          body="Tell Koli your idea and your first project starts here."
          primaryLabel="Start a project"
          secondAction={false}
          onPrimaryAction={() => void navigate({ to: "/" })}
          className="mx-auto mt-12"
        />
      ) : projects.length === 0 ? (
        <p className="py-12 text-center text-[0.875rem] leading-5.25 text-text-secondary">
          No projects match. Try another filter or search.
        </p>
      ) : (
        <ul className="grid grid-cols-4 gap-4 min-[85rem]:grid-cols-5">
          {projects.map((project) => {
            const status = getProjectStatus(project)
            return (
              <li key={project.id} className="min-w-0">
                <MediaCard
                  kind="Project"
                  title={project.title}
                  subtitle={status.subtitle}
                  statusLabel={status.badgeLabel}
                  statusTone={status.badgeTone}
                  imageUrl={status.imageUrl}
                  className="w-full"
                  onClick={() =>
                    void navigate({
                      to: "/projects/$projectId",
                      params: { projectId: project.id },
                    })
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
