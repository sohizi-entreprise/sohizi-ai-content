import type { IconName } from "@sohizi/ui-v2"
import type { HfToolCallRecord } from "@/shared/api"

export type HfToolCategory =
  | "load-skill"
  | "read-project"
  | "read-timeline"
  | "edit-composition"
  | "edit-clips"
  | "edit-timeline"
  | "read-doc"
  | "write-doc"
  | "media"
  | "web"
  | "history"
  | "other"

export interface HfToolDescriptor {
  icon: IconName
  category: HfToolCategory
  verb: string
  text: string
  tags: Array<string>
  detail: string | null
  errorText: string | null
  ok: boolean
}

const SKILL_LABELS: Record<string, { label: string; tag: string }> = {
  "hyperframes-best-practices": {
    label: "HyperFrames guide",
    tag: "HyperFrames",
  },
  "cinematography-and-camera": {
    label: "camera choreography guide",
    tag: "Camera",
  },
  "threejs-and-webgl": {
    label: "3D & WebGL guide",
    tag: "3D & WebGL",
  },
  "motion-graphics-and-media": {
    label: "motion graphics guide",
    tag: "Motion graphics",
  },
}

const STATIC_TOOLS: Partial<
  Record<
    string,
    { icon: IconName; category: HfToolCategory; verb: string; text: string }
  >
> = {
  getProjectState: {
    icon: "folder",
    category: "read-project",
    verb: "Checked",
    text: "Checked project brief",
  },
  manageTracks: {
    icon: "layers",
    category: "edit-timeline",
    verb: "Organized",
    text: "Organized timeline tracks",
  },
  getRequestStatus: {
    icon: "sparkles",
    category: "media",
    verb: "Checked",
    text: "Checked media progress",
  },
  listRevisions: {
    icon: "history",
    category: "history",
    verb: "Checked",
    text: "Checked version history",
  },
  getArtifact: {
    icon: "file-text",
    category: "read-project",
    verb: "Reviewed",
    text: "Reviewed earlier work",
  },
  checkTasks: {
    icon: "list",
    category: "read-project",
    verb: "Checked",
    text: "Checked sub-agent progress",
  },
  listReferences: {
    icon: "palette",
    category: "read-project",
    verb: "Checked",
    text: "Checked project references",
  },
  submitReceipt: {
    icon: "circle-check",
    category: "other",
    verb: "Completed",
    text: "Submitted task receipt",
  },
}

export function getString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null
}

export function getNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

export function getStringArray(value: unknown): Array<string> {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => getString(item))
    .filter((item): item is string => item !== null)
}

export function humanizeIdentifier(raw: string): string {
  const spaced = raw
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : "Action"
}

function extractHostname(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "")
  } catch {
    return null
  }
}

function stripTechnicalNoise(summary: string): string {
  return summary
    .replace(/\s*\(lint[^)]*\)/gi, "")
    .replace(/\s*\([0-9a-f]{8}-[0-9a-f-]{27}\)/gi, "")
    .trim()
}

function extractParentheticalStats(summary: string): string | null {
  const match = /\(([^)]+)\)/.exec(stripTechnicalNoise(summary))
  const inner = match?.[1]?.trim()
  return inner && !/^lint\b/i.test(inner) ? inner : null
}

function cleanErrorDetail(summary: string): string | null {
  const cleaned = summary.trim()
  if (!cleaned) return null
  const lintMatch = /\(lint errors:\s*(\d+)\)/i.exec(cleaned)
  if (lintMatch?.[1]) {
    const count = Number(lintMatch[1])
    return count === 1 ? "1 validation issue" : `${count} validation issues`
  }
  if (/lint ok=false/i.test(cleaned)) return "Needs scene adjustment"
  return stripTechnicalNoise(cleaned)
}

function extractClipKeysFromSummary(summary: string): Array<string> {
  const colonIdx = summary.indexOf(":")
  if (colonIdx === -1) return []
  return stripTechnicalNoise(summary.slice(colonIdx + 1))
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part.length <= 48)
}

function describeCompositionSettings(
  args: Record<string, unknown>,
  ok: boolean,
  errorText: string | null,
): HfToolDescriptor {
  const hasCamera = args.cameraRig !== undefined
  const transitions = Array.isArray(args.transitions) ? args.transitions : []
  const hasTransitions = transitions.length > 0
  const duration = getNumber(args.durationSeconds)
  const aspect = getString(args.aspectRatio)

  let text = "Updated video settings"
  let icon: IconName = "sliders"
  if (hasCamera && hasTransitions) {
    text = "Updated camera & transitions"
    icon = "clapperboard"
  } else if (hasCamera) {
    text = "Updated camera choreography"
    icon = "clapperboard"
  } else if (hasTransitions) {
    text = "Updated scene transitions"
    icon = "wand-sparkles"
  } else if (
    duration !== null &&
    aspect === null &&
    args.backgroundColor === undefined &&
    args.variables === undefined
  ) {
    text = `Set duration to ${duration}s`
    icon = "clock"
  }

  const tags: Array<string> = []
  if (aspect) tags.push(aspect)
  if (duration !== null && !text.includes(`${duration}s`)) {
    tags.push(`${duration}s`)
  }
  if (hasTransitions) {
    tags.push(
      `${transitions.length} transition${transitions.length === 1 ? "" : "s"}`,
    )
  }

  return {
    icon,
    category: "edit-composition",
    verb: "Updated",
    text,
    tags,
    detail: null,
    errorText,
    ok,
  }
}

export function getHfToolDescriptor(
  toolCall: HfToolCallRecord,
): HfToolDescriptor {
  const { toolName, args, resultSummary, ok } = toolCall
  const errorText = ok ? null : cleanErrorDetail(resultSummary)
  const staticEntry = STATIC_TOOLS[toolName]
  if (staticEntry) {
    return { ...staticEntry, tags: [], detail: null, errorText, ok }
  }

  switch (toolName) {
    case "loadSkill": {
      const skillName = getString(args.skillName)
      const entry = skillName ? SKILL_LABELS[skillName] : undefined
      const label =
        entry?.label ??
        (skillName
          ? `${humanizeIdentifier(skillName).toLowerCase()} guide`
          : "scene guide")
      return {
        icon: "book-open",
        category: "load-skill",
        verb: "Reviewed",
        text: `Reviewed ${label}`,
        tags: entry ? [entry.tag] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "getCompositionState":
      return {
        icon: "eye",
        category: "read-timeline",
        verb: "Reviewed",
        text: "Reviewed timeline",
        tags: [],
        detail: extractParentheticalStats(resultSummary),
        errorText,
        ok,
      }

    case "getClipDetail": {
      const clipKey = getString(args.clipKey)
      return {
        icon: "eye",
        category: "read-timeline",
        verb: "Inspected",
        text: "Inspected scene",
        tags: clipKey ? [clipKey] : [],
        detail: extractParentheticalStats(resultSummary),
        errorText,
        ok,
      }
    }

    case "queryTimelineAtTime": {
      const start = getNumber(args.startTime)
      const end = getNumber(args.endTime)
      const range =
        start !== null && end !== null
          ? `${start}s–${end}s`
          : start !== null
            ? `${start}s`
            : null
      return {
        icon: "search",
        category: "read-timeline",
        verb: "Checked",
        text: "Checked timeline window",
        tags: range ? [range] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "updateCompositionSettings":
      return describeCompositionSettings(args, ok, errorText)

    case "upsertClips": {
      const argKeys = getStringArray(args.clipKeys)
      const clipKeys =
        argKeys.length > 0 ? argKeys : extractClipKeysFromSummary(resultSummary)
      const count =
        clipKeys.length > 0 ? clipKeys.length : (getNumber(args.count) ?? 1)
      const tags = clipKeys.slice(0, 4)
      const overflow = clipKeys.length - tags.length
      return {
        icon: "film",
        category: "edit-clips",
        verb: "Updated",
        text: count === 1 ? "Updated scene" : `Updated ${count} scenes`,
        tags,
        detail: overflow > 0 ? `+${overflow} more` : null,
        errorText,
        ok,
      }
    }

    case "patchClip": {
      const clipKey = getString(args.clipKey)
      return {
        icon: "scissors",
        category: "edit-clips",
        verb: "Edited",
        text: "Edited scene",
        tags: clipKey ? [clipKey] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "deleteClips": {
      const clipKeys = getStringArray(args.clipKeys)
      const count = clipKeys.length || 1
      return {
        icon: "scissors",
        category: "edit-clips",
        verb: "Removed",
        text: count === 1 ? "Removed scene" : `Removed ${count} scenes`,
        tags: clipKeys.slice(0, 4),
        detail: null,
        errorText,
        ok,
      }
    }

    case "splitClip": {
      const clipKey = getString(args.clipKey)
      const splitTime = getNumber(args.splitTime)
      return {
        icon: "scissors",
        category: "edit-clips",
        verb: "Split",
        text: "Split scene",
        tags: clipKey ? [clipKey] : [],
        detail: splitTime !== null ? `at ${splitTime}s` : null,
        errorText,
        ok,
      }
    }

    case "rippleShiftTimeline": {
      const fromTime = getNumber(args.fromTime)
      const delta = getNumber(args.deltaSeconds)
      const deltaTag =
        delta !== null ? `${delta > 0 ? "+" : ""}${delta}s` : null
      return {
        icon: "clock",
        category: "edit-timeline",
        verb: "Shifted",
        text: "Shifted timeline timing",
        tags: deltaTag ? [deltaTag] : [],
        detail: fromTime !== null ? `from ${fromTime}s` : null,
        errorText,
        ok,
      }
    }

    case "batchTimelineOperations": {
      const count = getNumber(args.operationCount) ?? 1
      return {
        icon: "layers",
        category: "edit-timeline",
        verb: "Applied",
        text:
          count === 1
            ? "Applied timeline change"
            : `Applied ${count} timeline changes`,
        tags: [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "readDocument":
    case "writeDocument":
    case "patchDocument": {
      const docType = getString(args.type) ?? "document"
      const verb =
        toolName === "readDocument"
          ? "Read"
          : toolName === "writeDocument"
            ? "Wrote"
            : "Edited"
      return {
        icon: toolName === "readDocument" ? "file-text" : "pencil",
        category: toolName === "readDocument" ? "read-doc" : "write-doc",
        verb,
        text: `${verb} ${docType}`,
        tags: [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "createAssetRequest": {
      const assetType = getString(args.assetType) ?? "media"
      const label = getString(args.label)
      const icon: IconName =
        assetType === "video"
          ? "video"
          : assetType === "audio"
            ? "music"
            : "image"
      return {
        icon,
        category: "media",
        verb: "Requested",
        text: `Requested ${assetType}`,
        tags: label ? [label] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "waitRequest":
      return {
        icon: "sparkles",
        category: "media",
        verb: ok ? "Generated" : "Failed",
        text: ok ? "Media asset ready" : "Media generation failed",
        tags: [],
        detail: null,
        errorText,
        ok,
      }

    case "webSearch": {
      const query = getString(args.query)
      return {
        icon: "globe",
        category: "web",
        verb: "Searched",
        text: "Searched the web",
        tags: query ? [query] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "webExtract": {
      const urls = getStringArray(args.urls)
      const firstHost = urls[0] ? extractHostname(urls[0]) : null
      return {
        icon: "globe",
        category: "web",
        verb: "Read",
        text:
          urls.length > 1
            ? `Read ${urls.length} web sources`
            : "Read web source",
        tags: firstHost ? [firstHost] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "restoreRevision": {
      const rev = getNumber(args.revisionNumber)
      return {
        icon: "history",
        category: "history",
        verb: "Restored",
        text: "Restored version",
        tags: rev !== null ? [`#${rev}`] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "delegateTasks": {
      const agents = getStringArray(args.agents)
      const count = agents.length || 1
      return {
        icon: "users",
        category: "other",
        verb: "Dispatched",
        text:
          count === 1
            ? "Dispatched specialist"
            : `Dispatched ${count} specialists`,
        tags: Array.from(new Set(agents)).slice(0, 4),
        detail: null,
        errorText,
        ok,
      }
    }

    case "cancelTask": {
      const taskId = getString(args.taskId)
      return {
        icon: "x",
        category: "other",
        verb: "Cancelled",
        text: "Cancelled sub-agent task",
        tags: taskId ? [taskId] : [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "manageTask": {
      const action = getString(args.action)
      const count = getNumber(args.count)
      return {
        icon: "list-ordered",
        category: "other",
        verb: action === "set" ? "Planned" : "Updated",
        text:
          action === "set" && count !== null
            ? `Planned ${count} step${count === 1 ? "" : "s"}`
            : "Updated task checklist",
        tags: [],
        detail: null,
        errorText,
        ok,
      }
    }

    case "searchAssets": {
      const query = getString(args.query)
      const type = getString(args.type)
      return {
        icon: "images",
        category: "media",
        verb: "Searched",
        text: "Searched project assets",
        tags: [query, type].filter((v): v is string => Boolean(v)),
        detail: null,
        errorText,
        ok,
      }
    }

    default:
      return {
        icon: "wand",
        category: "other",
        verb: "Completed",
        text: humanizeIdentifier(toolName),
        tags: [],
        detail: null,
        errorText,
        ok,
      }
  }
}
