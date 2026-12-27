import type { StoryFormat } from "@/entities/project"
import type { HfProjectListItem } from "@/shared/api"
import { getProjectFormat } from "@/entities/project"

export const PROJECT_FILTERS: ReadonlyArray<{
  label: string
  format: StoryFormat | null
}> = [
  { label: "All", format: null },
  { label: "Documentary", format: "Documentary" },
  { label: "Explainer", format: "Explainer" },
  { label: "Storytime", format: "Storytime" },
  { label: "Ads", format: "Ad or promo" },
  { label: "Product launch", format: "Product launch" },
]

export function sortProjectsByUpdatedAt(
  projects: ReadonlyArray<HfProjectListItem>,
): Array<HfProjectListItem> {
  return [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function filterProjects(
  projects: ReadonlyArray<HfProjectListItem>,
  formatFilter: StoryFormat | null,
  searchQuery: string,
): Array<HfProjectListItem> {
  const query = searchQuery.trim().toLowerCase()
  return projects.filter(
    (project) =>
      (!formatFilter || getProjectFormat(project) === formatFilter) &&
      (!query || project.title.toLowerCase().includes(query)),
  )
}
