import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import { webExtractFn, webSearchFn } from "./functions"
import { webExtractSchema, webSearchSchema } from "./schema"

export type WebToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildWebTools<TContext extends WebToolsContext>(
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const webSearchTool = buildBaseTool<typeof webSearchSchema, TContext>({
    name: "webSearch",
    description:
      webSearchSchema.description ??
      "Search the live web for facts and images.",
    inputSchema: webSearchSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { abortSignal, toolCallId }) =>
      webSearchFn(input, { recordedToolCalls, abortSignal, toolCallId }),
  })

  const webExtractTool = buildBaseTool<typeof webExtractSchema, TContext>({
    name: "webExtract",
    description:
      webExtractSchema.description ??
      "Extract markdown content and image previews from web URLs.",
    inputSchema: webExtractSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { abortSignal, toolCallId }) =>
      webExtractFn(input, { recordedToolCalls, abortSignal, toolCallId }),
  })

  return [webSearchTool, webExtractTool]
}

export * from "./schema"
export * from "./functions"
