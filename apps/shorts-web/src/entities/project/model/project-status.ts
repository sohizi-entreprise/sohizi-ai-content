import type { IconName, RecentProjectState } from "@sohizi/ui-v2"
import type { HfCompositionSummary, HfVideoProject } from "@/shared/api"
import { formatClock, formatRelativeTime } from "@/shared/lib"

export const STORY_FORMATS = [
  {
    id: "Storytime",
    hint: "A true story, narrated",
    iconName: "book-open",
  },
  {
    id: "Explainer",
    hint: "One idea made clear",
    iconName: "lightbulb",
  },
  {
    id: "Documentary",
    hint: "Real events, retold",
    iconName: "landmark",
  },
  {
    id: "Ad or promo",
    hint: "Sell it in seconds",
    iconName: "megaphone",
  },
  {
    id: "Product launch",
    hint: "Show what you built",
    iconName: "sparkles",
  },
] as const satisfies ReadonlyArray<{
  id: string
  hint: string
  iconName: IconName
}>

export type StoryFormat = (typeof STORY_FORMATS)[number]["id"]

export const PLACEHOLDER_NEW = "/placeholders/project-new.jpg"
export const PLACEHOLDER_WORKING = "/placeholders/project-working.jpg"

export function getProjectFormat(project: HfVideoProject): StoryFormat | null {
  const match = STORY_FORMATS.find(
    (format) => format.id === project.brief.format?.trim(),
  )
  return match?.id ?? null
}

export interface ProjectStatusInput extends HfVideoProject {
  composition: HfCompositionSummary | null
  clipCount: number
}

export interface ProjectStatusView {
  badgeLabel: string
  badgeTone: "Neutral" | "Working" | "Ready" | "Failed" | "Koli"
  recentState: RecentProjectState
  recentStatus: string
  subtitle: string
  imageUrl: string
  needsYou: boolean
}

export function getProjectStatus(
  project: ProjectStatusInput,
): ProjectStatusView {
  const { composition, clipCount } = project
  const aspectRatio = composition?.aspectRatio ?? project.brief.aspectRatio
  const durationSeconds =
    composition?.durationSeconds ?? project.brief.targetDurationSeconds ?? 0
  const label = `${getProjectFormat(project) ?? aspectRatio ?? "Video"}, ${formatClock(durationSeconds)}`
  const hasLintErrors = composition?.lintSummary.ok === false

  if (project.status === "failed" || hasLintErrors) {
    return {
      badgeLabel: "Needs a fix",
      badgeTone: "Failed",
      recentState: "Failed",
      recentStatus: "Needs a fix",
      subtitle: label,
      imageUrl: PLACEHOLDER_NEW,
      needsYou: true,
    }
  }

  if (project.status === "generating") {
    return {
      badgeLabel: "Making video",
      badgeTone: "Koli",
      recentState: "Working",
      recentStatus: "Making the video",
      subtitle: label,
      imageUrl: PLACEHOLDER_WORKING,
      needsYou: false,
    }
  }

  if (clipCount === 0) {
    return {
      badgeLabel: "New",
      badgeTone: "Neutral",
      recentState: "Waiting",
      recentStatus: "Waiting for your idea",
      subtitle: "New, nothing made yet",
      imageUrl: PLACEHOLDER_NEW,
      needsYou: true,
    }
  }

  return {
    badgeLabel: "Ready",
    badgeTone: "Ready",
    recentState: "Idle",
    recentStatus: `Ready, ${formatRelativeTime(project.updatedAt)} ago`,
    subtitle: label,
    imageUrl: PLACEHOLDER_NEW,
    needsYou: false,
  }
}
