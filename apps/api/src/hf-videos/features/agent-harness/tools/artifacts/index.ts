import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import { getArtifactFn } from "./functions"
import { getArtifactSchema } from "./schema"

export type ArtifactToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildArtifactTools<TContext extends ArtifactToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const getArtifactTool = buildBaseTool<typeof getArtifactSchema, TContext>({
    name: "getArtifact",
    description:
      getArtifactSchema.description ?? "Read a stored project artifact by id.",
    inputSchema: getArtifactSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { toolCallId }) =>
      getArtifactFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  return [getArtifactTool]
}

export * from "./schema"
export * from "./functions"
