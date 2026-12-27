import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import { listReferencesFn, searchAssetsFn } from "./functions"
import { listReferencesSchema, searchAssetsSchema } from "./schema"

export type AssetToolsContext = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
}

export function buildAssetTools<TContext extends AssetToolsContext>(
  projectId: string,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const searchAssetsTool = buildBaseTool<typeof searchAssetsSchema, TContext>({
    name: "searchAssets",
    description: searchAssetsSchema.description ?? "Search project assets.",
    inputSchema: searchAssetsSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { toolCallId }) =>
      searchAssetsFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  const listReferencesTool = buildBaseTool<
    typeof listReferencesSchema,
    TContext
  >({
    name: "listReferences",
    description: listReferencesSchema.description ?? "List project references.",
    inputSchema: listReferencesSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { toolCallId }) =>
      listReferencesFn(input, { projectId, recordedToolCalls, toolCallId }),
  })

  return [searchAssetsTool, listReferencesTool]
}

export * from "./schema"
export * from "./functions"
