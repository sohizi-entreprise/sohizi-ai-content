import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import { listRevisionsFn, restoreRevisionFn } from "./functions"
import { listRevisionsSchema, restoreRevisionSchema } from "./schema"

export type RevisionToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildRevisionTools<TContext extends RevisionToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const listRevisionsTool = buildBaseTool<typeof listRevisionsSchema, TContext>(
    {
      name: "listRevisions",
      description:
        listRevisionsSchema.description ?? "List saved composition revisions.",
      inputSchema: listRevisionsSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async (input, { toolCallId }) =>
        listRevisionsFn(input, { projectId, recordedToolCalls, toolCallId }),
    },
  )

  const restoreRevisionTool = buildBaseTool<
    typeof restoreRevisionSchema,
    TContext
  >({
    name: "restoreRevision",
    description:
      restoreRevisionSchema.description ??
      "Restore the composition to a saved revision number.",
    inputSchema: restoreRevisionSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      restoreRevisionFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  return [listRevisionsTool, restoreRevisionTool]
}

export * from "./schema"
export * from "./functions"
