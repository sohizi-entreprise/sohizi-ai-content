import { renderAgentContextPrompt } from "@/hf-videos/catalog/prompts"
import type { HfDocumentType } from "@/hf-videos/features/documents/model"
import type { JobManager } from "../../runtime/job-manager"
import type { TaskScheduler } from "../../runtime/task-scheduler"
import {
  formatAssetDigest,
  formatReferencesDigest,
  formatTimelineDigest,
  resolveBriefText,
  type ProjectContextSnapshot,
} from "./snapshot"

const DOC_TYPES_ORDER: readonly HfDocumentType[] = [
  "brief",
  "research",
  "script",
  "plan",
  "storyboard",
  "review",
]

export function buildProjectOverviewDigest(
  snapshot: ProjectContextSnapshot,
): string {
  const docLines = DOC_TYPES_ORDER.map((type) => {
    const doc = snapshot.documents[type]
    if (!doc) return `- \`${type}\`: (not created)`
    const preview = doc.content.replace(/\s+/g, " ").trim().slice(0, 140)
    return `- \`${type}\` (rev ${doc.revision}, ${doc.content.length} chars): ${preview}${doc.content.length > 140 ? "..." : ""}`
  })

  return [
    `Project: "${snapshot.project.title}" (status: ${snapshot.project.status})`,
    "",
    "#### Documents",
    ...docLines,
    "",
    "#### Timeline",
    formatTimelineDigest(snapshot),
    "",
    "#### Assets",
    formatAssetDigest(snapshot.assets, 15),
    "",
    "#### References",
    formatReferencesDigest(snapshot.references),
  ].join("\n")
}

export function buildOpenTasksAndJobsDigest(options: {
  scheduler?: TaskScheduler
  jobManager?: JobManager
}): string {
  const sections: string[] = []

  const taskDigest = options.scheduler?.formatOpenTasksDigest() ?? "None."
  sections.push(`Sub-agent tasks:\n${taskDigest}`)

  const reqJobs = options.jobManager?.listPendingJobs() ?? []
  if (reqJobs.length === 0) {
    sections.push("Pending media requests: None.")
  } else {
    const reqLines = reqJobs.map(
      (j) => `- \`${j.requestId}\` [${j.assetType}] "${j.label}": ${j.status}`,
    )
    sections.push(`Pending media requests:\n${reqLines.join("\n")}`)
  }

  return sections.join("\n\n")
}

export function buildDirectorTurnMessage(options: {
  snapshot: ProjectContextSnapshot
  userPrompt: string
  scheduler?: TaskScheduler
  jobManager?: JobManager
  includeFullProjectContext?: boolean
}): string {
  if (options.includeFullProjectContext === false) {
    return options.userPrompt
  }

  const contextBlock = renderAgentContextPrompt("director", {
    BRIEF: resolveBriefText(options.snapshot),
    PROJECT_DIGEST: buildProjectOverviewDigest(options.snapshot),
    OPEN_TASKS: buildOpenTasksAndJobsDigest({
      scheduler: options.scheduler,
      jobManager: options.jobManager,
    }),
  })

  return `${contextBlock}\n\n## User message\n\n${options.userPrompt}`
}
