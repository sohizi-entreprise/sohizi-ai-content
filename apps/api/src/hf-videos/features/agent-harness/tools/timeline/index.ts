import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import {
  batchTimelineOperationsFn,
  deleteClipsFn,
  getClipDetailFn,
  getCompositionStateFn,
  getProjectStateFn,
  manageTracksFn,
  patchClipFn,
  queryTimelineAtTimeFn,
  rippleShiftTimelineFn,
  splitClipFn,
  updateCompositionSettingsFn,
  upsertClipsFn,
} from "./functions"
import {
  batchTimelineOperationsSchema,
  deleteClipsSchema,
  getClipDetailSchema,
  getCompositionStateSchema,
  getProjectStateSchema,
  manageTracksSchema,
  patchClipSchema,
  queryTimelineAtTimeSchema,
  rippleShiftTimelineSchema,
  splitClipSchema,
  updateCompositionSettingsSchema,
  upsertClipsSchema,
} from "./schema"

export type TimelineToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildTimelineTools<TContext extends TimelineToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const getProjectStateTool = buildBaseTool<
    typeof getProjectStateSchema,
    TContext
  >({
    name: "getProjectState",
    description:
      getProjectStateSchema.description ?? "Get basic project state.",
    inputSchema: getProjectStateSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (_input, { toolCallId }) =>
      getProjectStateFn({ projectId, recordedToolCalls, toolCallId }),
  })

  const getCompositionStateTool = buildBaseTool<
    typeof getCompositionStateSchema,
    TContext
  >({
    name: "getCompositionState",
    description:
      getCompositionStateSchema.description ?? "Get composition state.",
    inputSchema: getCompositionStateSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (_input, { toolCallId }) =>
      getCompositionStateFn({ projectId, recordedToolCalls, toolCallId }),
  })

  const updateCompositionSettingsTool = buildBaseTool<
    typeof updateCompositionSettingsSchema,
    TContext
  >({
    name: "updateCompositionSettings",
    description:
      updateCompositionSettingsSchema.description ??
      "Update composition settings.",
    inputSchema: updateCompositionSettingsSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      updateCompositionSettingsFn(input, {
        projectId,
        recordedToolCalls,
        toolCallId,
      }),
  })

  const upsertClipsTool = buildBaseTool<typeof upsertClipsSchema, TContext>({
    name: "upsertClips",
    description: upsertClipsSchema.description ?? "Upsert timeline clips.",
    inputSchema: upsertClipsSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      upsertClipsFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const deleteClipsTool = buildBaseTool<typeof deleteClipsSchema, TContext>({
    name: "deleteClips",
    description: deleteClipsSchema.description ?? "Delete timeline clips.",
    inputSchema: deleteClipsSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      deleteClipsFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const getClipDetailTool = buildBaseTool<typeof getClipDetailSchema, TContext>(
    {
      name: "getClipDetail",
      description: getClipDetailSchema.description ?? "Get clip details.",
      inputSchema: getClipDetailSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async (input, { toolCallId }) =>
        getClipDetailFn(input, { projectId, recordedToolCalls, toolCallId }),
    },
  )

  const queryTimelineAtTimeTool = buildBaseTool<
    typeof queryTimelineAtTimeSchema,
    TContext
  >({
    name: "queryTimelineAtTime",
    description:
      queryTimelineAtTimeSchema.description ?? "Query timeline at time.",
    inputSchema: queryTimelineAtTimeSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { toolCallId }) =>
      queryTimelineAtTimeFn(input, {
        projectId,
        recordedToolCalls,
        toolCallId,
      }),
  })

  const patchClipTool = buildBaseTool<typeof patchClipSchema, TContext>({
    name: "patchClip",
    description: patchClipSchema.description ?? "Patch a timeline clip.",
    inputSchema: patchClipSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      patchClipFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const splitClipTool = buildBaseTool<typeof splitClipSchema, TContext>({
    name: "splitClip",
    description: splitClipSchema.description ?? "Split a timeline clip.",
    inputSchema: splitClipSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      splitClipFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const rippleShiftTimelineTool = buildBaseTool<
    typeof rippleShiftTimelineSchema,
    TContext
  >({
    name: "rippleShiftTimeline",
    description:
      rippleShiftTimelineSchema.description ?? "Ripple shift timeline.",
    inputSchema: rippleShiftTimelineSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      rippleShiftTimelineFn(input, {
        projectId,
        recordedToolCalls,
        toolCallId,
      }),
  })

  const manageTracksTool = buildBaseTool<typeof manageTracksSchema, TContext>({
    name: "manageTracks",
    description: manageTracksSchema.description ?? "Manage timeline tracks.",
    inputSchema: manageTracksSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      manageTracksFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const batchTimelineOperationsTool = buildBaseTool<
    typeof batchTimelineOperationsSchema,
    TContext
  >({
    name: "batchTimelineOperations",
    description:
      batchTimelineOperationsSchema.description ??
      "Execute batch timeline operations in a transaction.",
    inputSchema: batchTimelineOperationsSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      batchTimelineOperationsFn(input, {
        projectId,
        recordedToolCalls,
        toolCallId,
      }),
  })

  return [
    getProjectStateTool,
    getCompositionStateTool,
    updateCompositionSettingsTool,
    upsertClipsTool,
    deleteClipsTool,
    getClipDetailTool,
    queryTimelineAtTimeTool,
    patchClipTool,
    splitClipTool,
    rippleShiftTimelineTool,
    manageTracksTool,
    batchTimelineOperationsTool,
  ]
}

export * from "./schema"
export * from "./functions"
