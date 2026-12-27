import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import {
  createAssetRequestFn,
  getRequestStatusFn,
  waitRequestFn,
} from "./functions"
import {
  createAssetRequestSchema,
  getRequestStatusSchema,
  waitRequestSchema,
} from "./schema"

export type RequestToolsContext = {
  projectId: string
  userId?: string | null
  recordedToolCalls: HfToolCallRecord[]
  jobManager?: import("../../runtime/job-manager").JobManager
}

export function buildRequestTools<TContext extends RequestToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
  jobManager?: import("../../runtime/job-manager").JobManager,
): BaseTool<z.ZodType, TContext>[] {
  const createAssetRequestTool = buildBaseTool<
    typeof createAssetRequestSchema,
    TContext
  >({
    name: "createAssetRequest",
    description:
      createAssetRequestSchema.description ??
      "Create an asset generation or stock search request.",
    inputSchema: createAssetRequestSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { context, state, toolCallId }) =>
      createAssetRequestFn(input, {
        projectId,
        userId: context?.userId ?? null,
        recordedToolCalls,
        state,
        jobManager: jobManager ?? context?.jobManager,
        toolCallId,
      }),
  })

  const getRequestStatusTool = buildBaseTool<
    typeof getRequestStatusSchema,
    TContext
  >({
    name: "getRequestStatus",
    description:
      getRequestStatusSchema.description ??
      "Get the status of a submitted asset request.",
    inputSchema: getRequestStatusSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { state, toolCallId }) =>
      getRequestStatusFn(input, {
        projectId,
        recordedToolCalls,
        state,
        toolCallId,
      }),
  })

  const waitRequestTool = buildBaseTool<typeof waitRequestSchema, TContext>({
    name: "waitRequest",
    description:
      waitRequestSchema.description ??
      "Wait for a submitted asset request to finish.",
    inputSchema: waitRequestSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { state, abortSignal, toolCallId }) =>
      waitRequestFn(input, {
        projectId,
        recordedToolCalls,
        state,
        abortSignal,
        toolCallId,
      }),
  })

  return [createAssetRequestTool, getRequestStatusTool, waitRequestTool]
}

export * from "./schema"
export * from "./functions"
