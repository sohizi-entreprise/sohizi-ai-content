import { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import {
  HF_VIDEO_SKILL_NAMES,
  loadHfVideoSkill,
  type HfVideoSkillName,
} from "@/hf-videos/catalog/skills"
import { getHfAgentDefinition } from "../agents/registry"
import type { HfPayer } from "../llm"
import type { HfToolCallRecord } from "../model"
import type { HarnessEventBus } from "../runtime/event-bus"
import type { JobManager } from "../runtime/job-manager"
import type { TaskScheduler } from "../runtime/task-scheduler"
import { buildArtifactTools } from "./artifacts"
import { buildAssetTools } from "./assets"
import { buildDelegationTools } from "./delegation"
import { buildDocumentTools } from "./documents"
import { buildMediaTools } from "./media"
import { buildReceiptTools, type ReceiptHolder } from "./receipt"
import { buildRequestTools } from "./requests"
import { buildRevisionTools } from "./revision"
import { buildTaskTools } from "./task"
import { buildTimelineTools } from "./timeline"
import { buildWebTools } from "./web"

export type HfVideoAgentContext = {
  projectId: string
  userId?: string | null
  agentName?: HfVideoAgentName
  taskId?: string
  recordedToolCalls: HfToolCallRecord[]
  scheduler?: TaskScheduler
  jobManager?: JobManager
}

export const HF_READ_ONLY_TOOL_NAMES: ReadonlySet<string> = new Set([
  "loadSkill",
  "getProjectState",
  "getCompositionState",
  "getClipDetail",
  "queryTimelineAtTime",
  "readDocument",
  "getArtifact",
  "getRequestStatus",
  "searchAssets",
  "listReferences",
  "webSearch",
  "webExtract",
  "listRevisions",
  "checkTasks",
  "getAudioMap",
  "getStyleBlueprint",
])

/** These look at the timeline, so they wait for the step's edits. */
export const HF_AFTER_WRITES_TOOL_NAMES: ReadonlySet<string> = new Set([
  "previewTimeline",
])

export const HF_BUNDLE_MUTATING_TOOL_NAMES: ReadonlySet<string> = new Set([
  "updateCompositionSettings",
  "upsertClips",
  "deleteClips",
  "patchClip",
  "splitClip",
  "rippleShiftTimeline",
  "manageTracks",
  "batchTimelineOperations",
  "writeDocument",
  "patchDocument",
  "createAssetRequest",
  "restoreRevision",
])

export function createLiveToolCallRecorder(options: {
  store: HfToolCallRecord[]
  localStore?: HfToolCallRecord[]
  agent: HfVideoAgentName
  taskId?: string
  eventBus?: HarnessEventBus
}): HfToolCallRecord[] {
  const { store, localStore, agent, taskId, eventBus } = options
  const backing: HfToolCallRecord[] = []

  return new Proxy(backing, {
    get(target, prop, receiver) {
      if (prop === "push") {
        return (...items: HfToolCallRecord[]) => {
          const tagged = items.map((item) => ({
            ...item,
            agent,
            ...(taskId ? { taskId } : {}),
          }))
          const len = target.push(...tagged)
          store.push(...tagged)
          localStore?.push(...tagged)
          if (eventBus) {
            for (const tc of tagged) {
              eventBus.emit({
                type: "tool-call",
                agent,
                ...(taskId ? { taskId } : {}),
                toolCall: tc,
              })
              if (tc.ok && HF_BUNDLE_MUTATING_TOOL_NAMES.has(tc.toolName)) {
                eventBus.emit({ type: "bundle-updated" })
              }
            }
          }
          return len
        }
      }
      return Reflect.get(target, prop, receiver)
    },
  })
}

function buildLoadSkillTool(
  allowedSkills: readonly HfVideoSkillName[],
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, HfVideoAgentContext> {
  const skillValues =
    allowedSkills.length > 0 ? allowedSkills : HF_VIDEO_SKILL_NAMES
  const loadSkillSchema = z.object({
    skillName: z.enum(skillValues as [HfVideoSkillName, ...HfVideoSkillName[]]),
  })

  return buildBaseTool<typeof loadSkillSchema, HfVideoAgentContext>({
    name: "loadSkill",
    description:
      "Load a specialized HyperFrames skill guide (best practices, camera choreography, Three.js 3D scenes, or motion graphics & video media) before designing complex scenes.",
    inputSchema: loadSkillSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async ({ skillName }, { toolCallId }) => {
      const content = loadHfVideoSkill(skillName)
      recordedToolCalls.push({
        toolCallId: toolCallId || `skill-${Date.now()}`,
        toolName: "loadSkill",
        args: { skillName },
        resultSummary: `Loaded skill: ${skillName}`,
        ok: true,
      })
      return {
        success: true,
        output: JSON.stringify({ skillName, content }),
      }
    },
  })
}

export function buildHfVideoRuntimeTools(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, HfVideoAgentContext>[] {
  return [
    buildLoadSkillTool(HF_VIDEO_SKILL_NAMES, recordedToolCalls),
    ...buildTimelineTools<HfVideoAgentContext>(projectId, recordedToolCalls),
    ...buildDocumentTools<HfVideoAgentContext>(projectId, recordedToolCalls),
    ...buildArtifactTools<HfVideoAgentContext>(projectId, recordedToolCalls),
    ...buildRequestTools<HfVideoAgentContext>(projectId, recordedToolCalls),
    ...buildWebTools<HfVideoAgentContext>(recordedToolCalls),
    ...buildRevisionTools<HfVideoAgentContext>(projectId, recordedToolCalls),
  ]
}

export type BuildAgentToolsForRoleOptions = {
  agentName: HfVideoAgentName
  projectId: string
  payer: HfPayer
  recordedToolCalls: HfToolCallRecord[]
  scheduler?: TaskScheduler
  jobManager?: JobManager
  receiptHolder?: ReceiptHolder
}

export function buildAgentToolsForRole(
  options: BuildAgentToolsForRoleOptions,
): {
  tools: BaseTool<z.ZodType, HfVideoAgentContext>[]
  readOnlyToolNames: ReadonlySet<string>
  afterWritesToolNames: ReadonlySet<string>
} {
  const def = getHfAgentDefinition(options.agentName)
  const allowedNames = new Set(def.tools)

  const candidates: BaseTool<z.ZodType, HfVideoAgentContext>[] = [
    ...buildTimelineTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
    ),
    ...buildDocumentTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
      options.agentName,
    ),
    ...buildArtifactTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
    ),
    ...buildAssetTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
    ),
    ...buildRequestTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
      options.jobManager,
    ),
    ...buildWebTools<HfVideoAgentContext>(options.recordedToolCalls),
    ...buildRevisionTools<HfVideoAgentContext>(
      options.projectId,
      options.recordedToolCalls,
    ),
    ...buildTaskTools<HfVideoAgentContext>(options.recordedToolCalls),
    ...buildMediaTools<HfVideoAgentContext>({
      projectId: options.projectId,
      payer: options.payer,
      recordedToolCalls: options.recordedToolCalls,
      jobManager: options.jobManager,
      vision: def.vision,
    }),
  ]

  if (allowedNames.has("loadSkill") && def.skills.onDemand.length > 0) {
    candidates.push(
      buildLoadSkillTool(def.skills.onDemand, options.recordedToolCalls),
    )
  }

  if (options.scheduler) {
    candidates.push(
      ...buildDelegationTools<HfVideoAgentContext>(
        options.scheduler,
        options.recordedToolCalls,
      ),
    )
  }

  if (options.receiptHolder) {
    candidates.push(
      ...buildReceiptTools<HfVideoAgentContext>(options.receiptHolder),
    )
  }

  const byName = new Map(candidates.map((tool) => [tool.params.name, tool]))
  const tools: BaseTool<z.ZodType, HfVideoAgentContext>[] = []

  for (const toolName of def.tools) {
    const matched = byName.get(toolName)
    if (matched) {
      tools.push(matched)
    }
  }

  const readOnlyToolNames = new Set(
    tools
      .map((t) => t.params.name)
      .filter((name) => HF_READ_ONLY_TOOL_NAMES.has(name)),
  )

  return {
    tools,
    readOnlyToolNames,
    afterWritesToolNames: HF_AFTER_WRITES_TOOL_NAMES,
  }
}

export * from "./timeline"
export * from "./documents"
export * from "./artifacts"
export * from "./assets"
export * from "./delegation"
export * from "./media"
export * from "./receipt"
export * from "./requests"
export * from "./task"
export * from "./web"
export * from "./revision"
