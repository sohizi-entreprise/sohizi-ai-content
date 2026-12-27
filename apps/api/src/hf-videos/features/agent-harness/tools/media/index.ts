import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfAgentVision } from "../../agents/registry"
import type { HfPayer } from "../../llm"
import type { HfToolCallRecord } from "../../model"
import type { JobManager } from "../../runtime/job-manager"
import {
  analyzeStyleFn,
  generateTranscriptFn,
  getAudioMapFn,
  getStyleBlueprintFn,
  previewTimelineFn,
} from "./functions"
import {
  analyzeStyleSchema,
  generateTranscriptSchema,
  getAudioMapSchema,
  getStyleBlueprintSchema,
  previewTimelineSchema,
} from "./schema"

export type MediaToolsOptions = {
  projectId: string
  payer: HfPayer
  recordedToolCalls: HfToolCallRecord[]
  jobManager?: JobManager
  vision?: HfAgentVision
}

export function buildMediaTools<TContext>(
  options: MediaToolsOptions,
): BaseTool<z.ZodType, TContext>[] {
  const { projectId, payer, recordedToolCalls, jobManager, vision } = options
  const base = { projectId, payer, recordedToolCalls, jobManager }
  // The tools are built once per task, so this counts the task's previews.
  let previews = 0
  const maxPreviews = vision?.maxPreviewsPerTask ?? 0

  return [
    buildBaseTool<typeof previewTimelineSchema, TContext>({
      name: "previewTimeline",
      description: previewTimelineSchema.description ?? "Preview the timeline.",
      inputSchema: previewTimelineSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async (input, { toolCallId, abortSignal }) => {
        if (previews >= maxPreviews) {
          return {
            success: false,
            output: `All ${maxPreviews} previews of this task are used. Finish with what you have seen.`,
          }
        }
        previews += 1
        const result = await previewTimelineFn(input, {
          ...base,
          toolCallId,
          abortSignal,
        })
        if (!result.success) previews -= 1
        return result
      },
    }),
    buildBaseTool<typeof getAudioMapSchema, TContext>({
      name: "getAudioMap",
      description: getAudioMapSchema.description ?? "Get an audio map.",
      inputSchema: getAudioMapSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async (input, { toolCallId, abortSignal }) =>
        getAudioMapFn(input, { ...base, toolCallId, abortSignal }),
    }),
    buildBaseTool<typeof generateTranscriptSchema, TContext>({
      name: "generateTranscript",
      description: generateTranscriptSchema.description ?? "Transcribe a file.",
      inputSchema: generateTranscriptSchema,
      classifyAction: (_input, result) => ({
        category: result.success ? "write" : "read",
      }),
      execute: async (input, { toolCallId, abortSignal }) =>
        generateTranscriptFn(input, { ...base, toolCallId, abortSignal }),
    }),
    buildBaseTool<typeof analyzeStyleSchema, TContext>({
      name: "analyzeStyle",
      description: analyzeStyleSchema.description ?? "Analyse a video's style.",
      inputSchema: analyzeStyleSchema,
      classifyAction: (_input, result) => ({
        category: result.success ? "write" : "read",
      }),
      execute: async (input, { toolCallId }) =>
        analyzeStyleFn(input, { ...base, toolCallId }),
    }),
    buildBaseTool<typeof getStyleBlueprintSchema, TContext>({
      name: "getStyleBlueprint",
      description:
        getStyleBlueprintSchema.description ?? "Read a style blueprint.",
      inputSchema: getStyleBlueprintSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async (input, { toolCallId }) =>
        getStyleBlueprintFn(input, { ...base, toolCallId }),
    }),
  ]
}

export * from "./schema"
export * from "./functions"
