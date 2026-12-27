import {
  getHfToolDescriptor,
  getNumber,
  getString,
  getStringArray,
  humanizeIdentifier,
} from "./tool-descriptor"
import type { HfToolCategory, HfToolDescriptor } from "./tool-descriptor"
import type { IconName } from "@sohizi/ui-v2"
import type { HfToolCallRecord } from "@/shared/api"

export { getHfToolDescriptor }
export type { HfToolCategory, HfToolDescriptor }

export interface HfActivityStep extends HfToolDescriptor {
  id: string
  toolName: string
  repaired: boolean
  mergedCount: number
}

export interface HfToolActivitySummary {
  summary: string
  primaryIcon: IconName
  stepCount: number
  rawCount: number
  unresolvedFailedCount: number
  hasUnresolvedFailure: boolean
}

const TIMELINE_MUTATION_TOOLS = new Set([
  "upsertClips",
  "patchClip",
  "deleteClips",
  "splitClip",
  "rippleShiftTimeline",
  "manageTracks",
  "batchTimelineOperations",
  "updateCompositionSettings",
])

const COALESCIBLE_READ_TOOLS = new Set([
  "loadSkill",
  "getClipDetail",
  "readDocument",
  "getRequestStatus",
])

const MUTATION_CATEGORIES = new Set<HfToolCategory>([
  "edit-clips",
  "edit-composition",
  "edit-timeline",
  "write-doc",
  "media",
  "history",
])

const ICON_PRIORITY: Array<HfToolCategory> = [
  "edit-clips",
  "edit-composition",
  "edit-timeline",
  "write-doc",
  "media",
  "web",
  "history",
  "read-timeline",
  "read-doc",
  "load-skill",
  "read-project",
  "other",
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function mergeCoalescedStep(
  prev: HfActivityStep,
  next: HfToolDescriptor,
): HfActivityStep {
  const mergedCount = prev.mergedCount + 1
  const tags = Array.from(new Set([...prev.tags, ...next.tags])).slice(0, 4)

  if (prev.toolName === "loadSkill") {
    return {
      ...prev,
      text: `Reviewed ${mergedCount} guides`,
      tags,
      mergedCount,
    }
  }
  if (prev.toolName === "getClipDetail") {
    return {
      ...prev,
      text: `Inspected ${mergedCount} scenes`,
      tags,
      detail: null,
      mergedCount,
    }
  }
  if (prev.toolName === "readDocument") {
    return {
      ...prev,
      text: `Read ${mergedCount} documents`,
      tags,
      mergedCount,
    }
  }
  return { ...prev, tags, mergedCount }
}

export function buildActivitySteps(
  toolCalls: ReadonlyArray<HfToolCallRecord>,
): Array<HfActivityStep> {
  if (toolCalls.length === 0) return []

  let lastSucceededTimelineIndex = -1
  for (let i = toolCalls.length - 1; i >= 0; i--) {
    const tc = toolCalls[i]
    if (tc.ok && TIMELINE_MUTATION_TOOLS.has(tc.toolName)) {
      lastSucceededTimelineIndex = i
      break
    }
  }

  const steps: Array<HfActivityStep> = []
  toolCalls.forEach((tc, index) => {
    const descriptor = getHfToolDescriptor(tc)
    const repaired =
      !tc.ok &&
      TIMELINE_MUTATION_TOOLS.has(tc.toolName) &&
      lastSucceededTimelineIndex > index

    const prev = steps.at(-1)
    if (
      prev &&
      tc.ok &&
      prev.ok &&
      prev.toolName === tc.toolName &&
      COALESCIBLE_READ_TOOLS.has(tc.toolName)
    ) {
      steps[steps.length - 1] = mergeCoalescedStep(prev, descriptor)
      return
    }

    steps.push({
      ...descriptor,
      id: tc.toolCallId || `${tc.toolName}-${index}`,
      toolName: tc.toolName,
      repaired,
      mergedCount: 1,
    })
  })

  return steps
}

function getCategoryPhrase(
  category: HfToolCategory,
  toolCalls: ReadonlyArray<HfToolCallRecord>,
): string {
  const matching = toolCalls.filter(
    (tc) => getHfToolDescriptor(tc).category === category,
  )
  const count = matching.length

  switch (category) {
    case "load-skill":
      return count > 1 ? "reviewed guides" : "reviewed a guide"
    case "read-project":
      return "checked brief"
    case "read-timeline":
      return "reviewed timeline"
    case "edit-composition": {
      const hasCamera = matching.some(
        (tc) =>
          isRecord(tc.args) &&
          (tc.args.cameraRig !== undefined ||
            (Array.isArray(tc.args.transitions) &&
              tc.args.transitions.length > 0)),
      )
      return hasCamera ? "adjusted camera" : "updated video settings"
    }
    case "edit-clips": {
      const clipKeys = new Set<string>()
      let explicitCount = 0
      for (const tc of matching) {
        const keys = getStringArray(tc.args.clipKeys)
        if (keys.length > 0) {
          keys.forEach((k) => clipKeys.add(k))
        } else {
          const singleKey = getString(tc.args.clipKey)
          if (singleKey) clipKeys.add(singleKey)
          else explicitCount += getNumber(tc.args.count) ?? 1
        }
      }
      const total = clipKeys.size + explicitCount
      if (matching.every((tc) => tc.toolName === "deleteClips") && total > 0) {
        return total === 1 ? "removed a scene" : `removed ${total} scenes`
      }
      return total <= 1 ? "updated a scene" : `updated ${total} scenes`
    }
    case "edit-timeline":
      return "adjusted timeline"
    case "read-doc": {
      const docType = getString(matching[0]?.args.type)
      return count === 1 && docType ? `read ${docType}` : "read documents"
    }
    case "write-doc": {
      const docTypes = Array.from(
        new Set(
          matching
            .map((tc) => getString(tc.args.type))
            .filter((t): t is string => t !== null),
        ),
      )
      return docTypes.length === 1
        ? `wrote ${docTypes[0]}`
        : "updated documents"
    }
    case "media":
      return "generated media"
    case "web":
      return "searched the web"
    case "history":
      return matching.some((tc) => tc.toolName === "restoreRevision")
        ? "restored version"
        : "checked history"
    case "other":
      return count > 1 ? "ran actions" : "ran an action"
  }
}

function selectPrimaryIcon(steps: ReadonlyArray<HfActivityStep>): IconName {
  for (const category of ICON_PRIORITY) {
    const match = steps.find((step) => step.category === category)
    if (match) return match.icon
  }
  return steps[0]?.icon ?? "sparkles"
}

export function summarizeHfToolCalls(
  toolCalls: ReadonlyArray<HfToolCallRecord>,
): HfToolActivitySummary {
  const steps = buildActivitySteps(toolCalls)
  const unresolvedFailedCount = steps.filter(
    (step) => !step.ok && !step.repaired,
  ).length

  if (steps.length === 0) {
    return {
      summary: "Worked on your video",
      primaryIcon: "sparkles",
      stepCount: 0,
      rawCount: 0,
      unresolvedFailedCount: 0,
      hasUnresolvedFailure: false,
    }
  }

  const firstStep = steps[0]
  if (steps.length === 1) {
    let singleSummary = firstStep.text
    const firstTag = firstStep.tags[0]
    if (
      firstStep.tags.length === 1 &&
      firstTag &&
      singleSummary.length + firstTag.length <= 36
    ) {
      if (firstStep.toolName === "webSearch") {
        singleSummary = `${firstStep.text} for "${firstTag}"`
      } else if (
        firstStep.toolName === "patchClip" ||
        firstStep.toolName === "getClipDetail" ||
        firstStep.toolName === "upsertClips"
      ) {
        singleSummary = `${firstStep.text} "${firstTag}"`
      }
    }

    return {
      summary: singleSummary,
      primaryIcon: firstStep.icon,
      stepCount: 1,
      rawCount: toolCalls.length,
      unresolvedFailedCount,
      hasUnresolvedFailure: unresolvedFailedCount > 0,
    }
  }

  const orderedCategories: Array<HfToolCategory> = []
  for (const tc of toolCalls) {
    const cat = getHfToolDescriptor(tc).category
    if (!orderedCategories.includes(cat)) orderedCategories.push(cat)
  }

  const mutationCount = orderedCategories.filter((cat) =>
    MUTATION_CATEGORIES.has(cat),
  ).length

  const categoriesToSummarize =
    mutationCount >= 2
      ? orderedCategories.filter(
          (cat) => MUTATION_CATEGORIES.has(cat) || cat === "web",
        )
      : orderedCategories

  const phrases = categoriesToSummarize
    .slice(0, 3)
    .map((cat) => getCategoryPhrase(cat, toolCalls))

  const joined = phrases.join(", ")
  const summary = joined
    ? joined.charAt(0).toUpperCase() + joined.slice(1)
    : "Updated your video"

  return {
    summary,
    primaryIcon: selectPrimaryIcon(steps),
    stepCount: steps.length,
    rawCount: toolCalls.length,
    unresolvedFailedCount,
    hasUnresolvedFailure: unresolvedFailedCount > 0,
  }
}

const DRAFTING_TOOL_STATUS: Record<string, string> = {
  loadSkill: "Checking scene guides…",
  getProjectState: "Checking project brief…",
  getCompositionState: "Reviewing timeline…",
  getClipDetail: "Inspecting scene…",
  queryTimelineAtTime: "Checking timeline window…",
  updateCompositionSettings: "Designing camera & video settings…",
  upsertClips: "Designing scenes…",
  patchClip: "Refining scene…",
  deleteClips: "Removing scenes…",
  splitClip: "Splitting scene…",
  rippleShiftTimeline: "Adjusting timeline timing…",
  manageTracks: "Organizing tracks…",
  batchTimelineOperations: "Preparing timeline changes…",
  readDocument: "Reading document…",
  writeDocument: "Drafting document…",
  patchDocument: "Updating document…",
  createAssetRequest: "Preparing media request…",
  getRequestStatus: "Checking media progress…",
  waitRequest: "Waiting for media assets…",
  webSearch: "Searching the web…",
  webExtract: "Reading web sources…",
  listRevisions: "Checking version history…",
  restoreRevision: "Restoring version…",
  getArtifact: "Reviewing earlier work…",
  delegateTasks: "Coordinating specialists…",
  checkTasks: "Checking specialist progress…",
  cancelTask: "Stopping task…",
  manageTask: "Updating checklist…",
  searchAssets: "Searching project assets…",
  listReferences: "Checking references…",
  previewTimeline: "Looking at the video…",
  getAudioMap: "Listening for beats…",
  generateTranscript: "Transcribing the speech…",
  analyzeStyle: "Studying the video's style…",
  submitReceipt: "Wrapping up task…",
}

const RUNNING_TOOL_STATUS: Record<string, string> = {
  loadSkill: "Loading scene guide…",
  getProjectState: "Reading project brief…",
  getCompositionState: "Reading timeline…",
  getClipDetail: "Reading scene details…",
  queryTimelineAtTime: "Checking timeline window…",
  updateCompositionSettings: "Applying camera & video settings…",
  upsertClips: "Adding scenes to the timeline…",
  patchClip: "Updating scene…",
  deleteClips: "Removing scenes…",
  splitClip: "Splitting scene…",
  rippleShiftTimeline: "Shifting timeline timing…",
  manageTracks: "Updating timeline tracks…",
  batchTimelineOperations: "Applying timeline changes…",
  readDocument: "Reading document…",
  writeDocument: "Saving document…",
  patchDocument: "Saving document changes…",
  createAssetRequest: "Starting media generation…",
  getRequestStatus: "Checking media progress…",
  waitRequest: "Waiting for media assets…",
  webSearch: "Searching the web…",
  webExtract: "Reading web sources…",
  listRevisions: "Checking version history…",
  restoreRevision: "Restoring version…",
  getArtifact: "Loading earlier work…",
  delegateTasks: "Dispatching specialists…",
  checkTasks: "Checking specialist progress…",
  cancelTask: "Cancelling task…",
  manageTask: "Updating checklist…",
  searchAssets: "Searching project assets…",
  listReferences: "Reading references…",
  previewTimeline: "Looking at the video…",
  getAudioMap: "Listening for beats…",
  generateTranscript: "Transcribing the speech…",
  analyzeStyle: "Studying the video's style…",
  submitReceipt: "Submitting task summary…",
}

export function humanizeStreamingStatus(
  status: string | null,
  streamingToolCalls: ReadonlyArray<HfToolCallRecord> = [],
): string | null {
  if (!status || !status.trim()) return null
  const trimmed = status.trim()

  if (/^Koli is planning the scene/i.test(trimmed)) {
    return "Planning the scene…"
  }

  const draftingMatch = /^Drafting\s+([A-Za-z0-9_-]+)/i.exec(trimmed)
  if (draftingMatch?.[1]) {
    const toolName = draftingMatch[1]
    return (
      DRAFTING_TOOL_STATUS[toolName] ??
      `Preparing ${humanizeIdentifier(toolName).toLowerCase()}…`
    )
  }

  const runningMatch = /^Running\s+([A-Za-z0-9_-]+)/i.exec(trimmed)
  if (runningMatch?.[1]) {
    const toolName = runningMatch[1]
    const lastCompleted = streamingToolCalls.at(-1)
    if (lastCompleted && lastCompleted.toolName === toolName) {
      return "Reviewing changes…"
    }
    return (
      RUNNING_TOOL_STATUS[toolName] ??
      `Running ${humanizeIdentifier(toolName).toLowerCase()}…`
    )
  }

  return trimmed
}

export function getActiveChatHeaderStatus({
  streamingStatus,
  streamingToolCalls,
  hasStreamingText,
}: {
  streamingStatus: string | null
  streamingToolCalls: ReadonlyArray<HfToolCallRecord>
  hasStreamingText: boolean
}): string {
  if (hasStreamingText) return "Responding…"
  return (
    humanizeStreamingStatus(streamingStatus, streamingToolCalls) ??
    "Working on your video…"
  )
}

export function computeTurnDurationSeconds(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): number | null {
  if (!startIso || !endIso) return null
  const startMs = Date.parse(startIso)
  const endMs = Date.parse(endIso)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return null
  }
  return Math.max(1, Math.round((endMs - startMs) / 1000))
}

export function formatElapsedDuration(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds))
  if (safe < 60) return `${safe}s`
  const minutes = Math.floor(safe / 60)
  const remainder = safe % 60
  return remainder > 0 ? `${minutes}m ${remainder}s` : `${minutes}m`
}
