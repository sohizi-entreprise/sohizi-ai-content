import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type {
  HfVideoMarkdownSkillName,
  HfVideoSkillName,
} from "@/hf-videos/catalog/skills"
import type { LlmReasoningEffort } from "@/features/ai/llm/types"
import type { ImageResultMode } from "../runtime/image-results"

/** Every model hf-videos uses. This is the only place to change them. */
export const HF_MODELS = {
  /** All agents, unless their definition below names another. */
  default: "deepseek/deepseek-v4.1-flash-1214",
  /** Shortens long agent conversations. */
  summarizer: "google/gemini-2.5-flash-lite",
  /** Watches an uploaded video for its blueprint. Must accept video. */
  style: "google/gemini-3.1-flash-lite",
  /** Speech to timed words. Must return word timestamps. */
  transcription: "openai/whisper-1",
} as const

export type HfEditableDocumentType =
  "brief" | "research" | "script" | "plan" | "storyboard" | "review"

export type HfWorkerAgentName = Exclude<HfVideoAgentName, "director">

export const HF_WORKER_AGENT_NAMES: readonly HfWorkerAgentName[] = [
  "researcher",
  "script-writer",
  "planner",
  "storyboarder",
  "asset-manager",
  "motion-designer",
  "video-editor",
  "reviewer",
] as const

export const MAX_CONCURRENT_SUB_AGENTS_PER_RUN = 6

export type HfAgentWritePolicy = {
  documents: readonly HfEditableDocumentType[]
  documentMode?: "any" | "append-only"
  timeline: boolean
  assetRequests: boolean
}

export type HfAgentSkillsConfig = {
  preload: readonly (HfVideoMarkdownSkillName | "document-review")[]
  onDemand: readonly HfVideoSkillName[]
}

export type HfAgentVision = {
  /** Set to "none" when the agent's model cannot read images. */
  imageResults: ImageResultMode
  maxPreviewsPerTask: number
}

/** DeepSeek V4.1, the default model, reads images from user messages. */
const PREVIEW_VISION: HfAgentVision = {
  imageResults: "user-message",
  maxPreviewsPerTask: 3,
}

export type HfAgentDefinition = {
  name: HfVideoAgentName
  label: string
  description: string
  model: string
  reasoning: LlmReasoningEffort
  temperature?: number
  maxSteps: number
  maxOutputTokens: number
  contextWindow: number
  compactAt: number
  maxParallel: number
  tools: readonly string[]
  /** Agents without it never receive images. */
  vision?: HfAgentVision
  writes: HfAgentWritePolicy
  skills: HfAgentSkillsConfig
}

export type HfAgentTuningPatch = Partial<
  Omit<HfAgentDefinition, "name" | "writes" | "skills">
> & {
  writes?: Partial<HfAgentWritePolicy>
  skills?: Partial<HfAgentSkillsConfig>
}

export const DEFAULT_HF_AGENT_REGISTRY: Record<
  HfVideoAgentName,
  HfAgentDefinition
> = {
  director: {
    name: "director",
    label: "Director",
    description:
      "Owns the brief, plans and dispatches parallel worker tasks, and speaks with the user.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 16,
    maxOutputTokens: 4096,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 1,
    tools: [
      "delegateTasks",
      "checkTasks",
      "cancelTask",
      "manageTask",
      "getProjectState",
      "getCompositionState",
      "getClipDetail",
      "queryTimelineAtTime",
      "readDocument",
      "writeDocument",
      "patchDocument",
      "searchAssets",
      "listReferences",
      "listRevisions",
      "analyzeStyle",
      "getStyleBlueprint",
      "getArtifact",
    ],
    writes: {
      documents: ["brief"],
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "chat-markdown", "document-brief"],
      onDemand: [],
    },
  },

  researcher: {
    name: "researcher",
    label: "Researcher",
    description:
      "Searches the live web, extracts cited pages, and appends sourced claims to research.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 8,
    maxOutputTokens: 4096,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 3,
    tools: [
      "webSearch",
      "webExtract",
      "readDocument",
      "writeDocument",
      "searchAssets",
      "getArtifact",
      "submitReceipt",
    ],
    writes: {
      documents: ["research"],
      documentMode: "append-only",
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "document-research"],
      onDemand: [],
    },
  },

  "script-writer": {
    name: "script-writer",
    label: "Script writer",
    description:
      "Writes and revises the cast list and ordered spoken beats in the script document.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 8,
    maxOutputTokens: 6000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 1,
    tools: [
      "readDocument",
      "writeDocument",
      "patchDocument",
      "searchAssets",
      "listReferences",
      "getArtifact",
      "submitReceipt",
    ],
    writes: {
      documents: ["script"],
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "document-script"],
      onDemand: [],
    },
  },

  planner: {
    name: "planner",
    label: "Planner",
    description:
      "Turns the brief and script into ordered scenes, durations, and asset requirements in the plan.",
    model: HF_MODELS.default,
    reasoning: "medium",
    maxSteps: 10,
    maxOutputTokens: 6000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 1,
    tools: [
      "readDocument",
      "writeDocument",
      "patchDocument",
      "searchAssets",
      "listReferences",
      "getCompositionState",
      "getArtifact",
      "getAudioMap",
      "generateTranscript",
      "getStyleBlueprint",
      "submitReceipt",
    ],
    writes: {
      documents: ["plan"],
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "document-plan"],
      onDemand: [],
    },
  },

  storyboarder: {
    name: "storyboarder",
    label: "Storyboarder",
    description:
      "Designs shot framing, action, camera choreography, and generation prompts in the storyboard.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 8,
    maxOutputTokens: 6000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 1,
    tools: [
      "readDocument",
      "writeDocument",
      "patchDocument",
      "listReferences",
      "searchAssets",
      "getArtifact",
      "getAudioMap",
      "generateTranscript",
      "getStyleBlueprint",
      "submitReceipt",
    ],
    writes: {
      documents: ["storyboard"],
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "document-storyboard"],
      onDemand: [],
    },
  },

  "asset-manager": {
    name: "asset-manager",
    label: "Asset manager",
    description:
      "Searches existing project assets and submits non-blocking stock or AI generation requests.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 8,
    maxOutputTokens: 3000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 4,
    tools: [
      "searchAssets",
      "listReferences",
      "createAssetRequest",
      "getRequestStatus",
      "readDocument",
      "getArtifact",
      "submitReceipt",
    ],
    writes: {
      documents: [],
      timeline: false,
      assetRequests: true,
    },
    skills: {
      preload: ["koli-markdown"],
      onDemand: [],
    },
  },

  "motion-designer": {
    name: "motion-designer",
    label: "Motion designer",
    description:
      "Creates and updates HyperFrames motion-graphic and Three.js 3D scene clips on the timeline.",
    model: HF_MODELS.default,
    reasoning: "medium",
    maxSteps: 12,
    maxOutputTokens: 8000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 4,
    tools: [
      "loadSkill",
      "getCompositionState",
      "getClipDetail",
      "queryTimelineAtTime",
      "upsertClips",
      "patchClip",
      "manageTracks",
      "readDocument",
      "searchAssets",
      "listReferences",
      "getArtifact",
      "getAudioMap",
      "generateTranscript",
      "getStyleBlueprint",
      "previewTimeline",
      "submitReceipt",
    ],
    vision: PREVIEW_VISION,
    writes: {
      documents: [],
      timeline: true,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown"],
      onDemand: [
        "hyperframes-best-practices",
        "motion-graphics-and-media",
        "threejs-and-webgl",
        "cinematography-and-camera",
      ],
    },
  },

  "video-editor": {
    name: "video-editor",
    label: "Video editor",
    description:
      "Assembles, trims, choreographs camera and transitions, and validates timeline segments.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 12,
    maxOutputTokens: 8000,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 4,
    tools: [
      "loadSkill",
      "getProjectState",
      "getCompositionState",
      "getClipDetail",
      "queryTimelineAtTime",
      "updateCompositionSettings",
      "upsertClips",
      "patchClip",
      "deleteClips",
      "splitClip",
      "rippleShiftTimeline",
      "manageTracks",
      "batchTimelineOperations",
      "listRevisions",
      "restoreRevision",
      "readDocument",
      "searchAssets",
      "listReferences",
      "getArtifact",
      "getAudioMap",
      "generateTranscript",
      "getStyleBlueprint",
      "previewTimeline",
      "submitReceipt",
    ],
    vision: PREVIEW_VISION,
    writes: {
      documents: [],
      timeline: true,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown"],
      onDemand: [
        "cinematography-and-camera",
        "hyperframes-best-practices",
        "motion-graphics-and-media",
      ],
    },
  },

  reviewer: {
    name: "reviewer",
    label: "Reviewer",
    description:
      "Watches preview frames and audits timeline structure, lint findings, pacing, and brief coverage, writing review notes.",
    model: HF_MODELS.default,
    reasoning: "low",
    maxSteps: 10,
    maxOutputTokens: 4096,
    contextWindow: 128_000,
    compactAt: 0.7,
    maxParallel: 1,
    tools: [
      "getProjectState",
      "getCompositionState",
      "getClipDetail",
      "queryTimelineAtTime",
      "readDocument",
      "writeDocument",
      "patchDocument",
      "searchAssets",
      "listReferences",
      "getArtifact",
      "getAudioMap",
      "previewTimeline",
      "submitReceipt",
    ],
    vision: PREVIEW_VISION,
    writes: {
      documents: ["review"],
      timeline: false,
      assetRequests: false,
    },
    skills: {
      preload: ["koli-markdown", "document-review"],
      onDemand: [],
    },
  },
}

function cloneRegistry(
  source: Record<HfVideoAgentName, HfAgentDefinition>,
): Map<HfVideoAgentName, HfAgentDefinition> {
  const map = new Map<HfVideoAgentName, HfAgentDefinition>()
  for (const [key, def] of Object.entries(source) as Array<
    [HfVideoAgentName, HfAgentDefinition]
  >) {
    map.set(key, {
      ...def,
      tools: [...def.tools],
      writes: {
        ...def.writes,
        documents: [...def.writes.documents],
      },
      skills: {
        preload: [...def.skills.preload],
        onDemand: [...def.skills.onDemand],
      },
    })
  }
  return map
}

let activeRegistry = cloneRegistry(DEFAULT_HF_AGENT_REGISTRY)

export function getHfAgentDefinition(
  name: HfVideoAgentName,
): HfAgentDefinition {
  const def = activeRegistry.get(name)
  if (!def) {
    throw new Error(`Unknown HF video agent: ${name}`)
  }
  return def
}

export function listHfAgentDefinitions(): HfAgentDefinition[] {
  return Array.from(activeRegistry.values())
}

export function tuneHfAgent(
  name: HfVideoAgentName,
  patch: HfAgentTuningPatch,
): HfAgentDefinition {
  const current = getHfAgentDefinition(name)
  const updated: HfAgentDefinition = {
    ...current,
    ...patch,
    name,
    tools: patch.tools ? [...patch.tools] : current.tools,
    writes: patch.writes
      ? {
          ...current.writes,
          ...patch.writes,
          documents: patch.writes.documents
            ? [...patch.writes.documents]
            : current.writes.documents,
        }
      : current.writes,
    skills: patch.skills
      ? {
          preload: patch.skills.preload
            ? [...patch.skills.preload]
            : current.skills.preload,
          onDemand: patch.skills.onDemand
            ? [...patch.skills.onDemand]
            : current.skills.onDemand,
        }
      : current.skills,
  }
  activeRegistry.set(name, updated)
  return updated
}

export function resetHfAgentRegistry(): void {
  activeRegistry = cloneRegistry(DEFAULT_HF_AGENT_REGISTRY)
}

export function canAgentWriteDocument(
  agent: HfVideoAgentName,
  docType: HfEditableDocumentType,
): boolean {
  const def = getHfAgentDefinition(agent)
  return def.writes.documents.includes(docType)
}

export function isAgentDocumentAppendOnly(agent: HfVideoAgentName): boolean {
  const def = getHfAgentDefinition(agent)
  return def.writes.documentMode === "append-only"
}
