import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfToolCallRecord } from "../../model"
import { patchDocumentFn, readDocumentFn, writeDocumentFn } from "./functions"
import {
  patchDocumentSchema,
  readDocumentSchema,
  writeDocumentSchema,
} from "./schema"

export type DocumentToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  agentName?: HfVideoAgentName
}

export function buildDocumentTools<TContext extends DocumentToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
  agentName?: HfVideoAgentName,
): BaseTool<z.ZodType, TContext>[] {
  const readDocumentTool = buildBaseTool<typeof readDocumentSchema, TContext>({
    name: "readDocument",
    description: readDocumentSchema.description ?? "Read a project document.",
    inputSchema: readDocumentSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { context, toolCallId }) =>
      readDocumentFn(input, {
        projectId,
        recordedToolCalls,
        toolCallId,
        agentName: agentName ?? context?.agentName,
      }),
  })

  const writeDocumentTool = buildBaseTool<typeof writeDocumentSchema, TContext>(
    {
      name: "writeDocument",
      description:
        writeDocumentSchema.description ?? "Write a project document.",
      inputSchema: writeDocumentSchema,
      classifyAction: (_input, res) => ({
        category: res.success ? "write" : "read",
      }),
      execute: async (input, { context, toolCallId }) =>
        writeDocumentFn(input, {
          projectId,
          recordedToolCalls,
          toolCallId,
          agentName: agentName ?? context?.agentName,
        }),
    },
  )

  const patchDocumentTool = buildBaseTool<typeof patchDocumentSchema, TContext>(
    {
      name: "patchDocument",
      description:
        patchDocumentSchema.description ?? "Patch a project document.",
      inputSchema: patchDocumentSchema,
      classifyAction: (_input, res) => ({
        category: res.success ? "write" : "read",
      }),
      execute: async (input, { context, toolCallId }) =>
        patchDocumentFn(input, {
          projectId,
          recordedToolCalls,
          toolCallId,
          agentName: agentName ?? context?.agentName,
        }),
    },
  )

  return [readDocumentTool, writeDocumentTool, patchDocumentTool]
}

export * from "./schema"
export * from "./functions"
