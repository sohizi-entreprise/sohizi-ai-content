import {
  renderAgentContextPrompt,
  type HfVideoAgentName,
} from "@/hf-videos/catalog/prompts"
import type { ManagedTaskRecord } from "../../runtime/task-graph"
import {
  formatAssetDigest,
  formatLintResults,
  formatReferencesDigest,
  formatTimelineDigest,
  resolveBriefText,
  truncateSection,
  type ProjectContextSnapshot,
} from "./snapshot"

function formatTaskAssignmentFooter(task: ManagedTaskRecord): string {
  const lines = [
    "## Assigned task",
    "",
    `- Task ID: \`${task.id}\``,
    `- Role: \`${task.agent}\``,
    `- Goal: ${task.goal}`,
  ]
  if (task.scope && Object.keys(task.scope).length > 0) {
    lines.push(`- Scope: \`${JSON.stringify(task.scope)}\``)
  }
  if (task.doneWhen) {
    lines.push(`- Done when: ${task.doneWhen}`)
  }
  lines.push(
    "",
    "Execute this task using your tools and conclude by calling `submitReceipt`.",
  )
  return lines.join("\n")
}

export function buildWorkerInitialUserMessage(options: {
  agent: Exclude<HfVideoAgentName, "director">
  task: ManagedTaskRecord
  snapshot: ProjectContextSnapshot
}): string {
  const { agent, task, snapshot } = options
  const brief = resolveBriefText(snapshot)
  const research = truncateSection(snapshot.documents.research?.content ?? "")
  const script = truncateSection(snapshot.documents.script?.content ?? "")
  const plan = truncateSection(snapshot.documents.plan?.content ?? "")
  const storyboard = truncateSection(
    snapshot.documents.storyboard?.content ?? "",
  )

  let contextBlock: string
  switch (agent) {
    case "researcher":
      contextBlock = renderAgentContextPrompt("researcher", {
        BRIEF: brief,
        RESEARCH_QUESTIONS: task.goal,
      })
      break

    case "script-writer":
      contextBlock = renderAgentContextPrompt("script-writer", {
        BRIEF: brief,
        RESEARCH_CLAIMS: research,
        SCRIPT: script,
      })
      break

    case "planner":
      contextBlock = renderAgentContextPrompt("planner", {
        BRIEF: brief,
        SCRIPT: script,
        ASSET_DIGEST: formatAssetDigest(snapshot.assets),
        REFERENCES: formatReferencesDigest(snapshot.references),
        PLAN: plan,
      })
      break

    case "storyboarder":
      contextBlock = renderAgentContextPrompt("storyboarder", {
        BRIEF_DIGEST: truncateSection(brief, 2000),
        ASSIGNED_SCENES: plan,
        BEATS: script,
        REFERENCES: formatReferencesDigest(snapshot.references),
        NEIGHBOURING_SCENES:
          storyboard !== "(none)"
            ? storyboard
            : "(no existing storyboard shots yet)",
      })
      break

    case "asset-manager":
      contextBlock = renderAgentContextPrompt("asset-manager", {
        ASSET_REQUIREMENTS: plan !== "(none)" ? plan : brief,
        MATCHING_SHOTS_OR_BEATS: storyboard !== "(none)" ? storyboard : script,
        EXISTING_ASSETS: formatAssetDigest(snapshot.assets, 40),
        REFERENCES: formatReferencesDigest(snapshot.references),
      })
      break

    case "motion-designer":
      contextBlock = renderAgentContextPrompt("motion-designer", {
        ASSIGNED_SHOTS: storyboard !== "(none)" ? storyboard : plan,
        SCENE_DURATIONS: plan !== "(none)" ? plan : brief,
        BRAND_REFERENCES: formatReferencesDigest(snapshot.references, [
          "brand",
          "font",
          "object",
        ]),
        COMPOSITION_DIGEST: formatTimelineDigest(snapshot, task.scope?.clips),
      })
      break

    case "video-editor":
      contextBlock = renderAgentContextPrompt("video-editor", {
        PLAN_SCENES: plan,
        SHOTS: storyboard,
        BEATS_WITH_TIMINGS: script,
        ASSET_DIGEST: formatAssetDigest(snapshot.assets, 40),
        TIMELINE_SEGMENT: formatTimelineDigest(snapshot, task.scope?.clips),
      })
      break

    case "reviewer":
      contextBlock = renderAgentContextPrompt("reviewer", {
        BRIEF: brief,
        PLAN_DIGEST: plan,
        TIMELINE_DIGEST: formatTimelineDigest(snapshot),
        LINT_RESULTS: formatLintResults(snapshot.composition),
      })
      break
  }

  return `${contextBlock}\n\n${formatTaskAssignmentFooter(task)}`
}
