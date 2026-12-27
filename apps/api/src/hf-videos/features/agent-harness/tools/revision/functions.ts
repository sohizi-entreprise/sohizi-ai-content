import type { ToolResult } from "@/agent/runtime"
import {
  listRevisions,
  restoreRevision,
} from "@/hf-videos/features/revisions/service"
import type { HfToolCallRecord } from "../../model"
import type { ListRevisionsInput, RestoreRevisionInput } from "./schema"

export type RevisionToolEnv = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
}

function record(
  env: RevisionToolEnv,
  toolName: string,
  args: Record<string, unknown>,
  resultSummary: string,
  ok: boolean,
) {
  env.recordedToolCalls.push({
    toolCallId: env.toolCallId || `${toolName}-${Date.now()}`,
    toolName,
    args,
    resultSummary,
    ok,
  })
}

function toolError(err: unknown): string {
  return err instanceof Error ? err.message : "Revision tool failed"
}

export async function listRevisionsFn(
  input: ListRevisionsInput,
  env: RevisionToolEnv,
): Promise<ToolResult> {
  try {
    const listed = await listRevisions(env.projectId, input.limit)
    record(
      env,
      "listRevisions",
      { limit: input.limit },
      `Listed ${listed.revisions.length} revision(s) (current rev #${listed.currentRevision})`,
      true,
    )
    return { success: true, output: JSON.stringify(listed) }
  } catch (err) {
    return { success: false, output: toolError(err) }
  }
}

export async function restoreRevisionFn(
  input: RestoreRevisionInput,
  env: RevisionToolEnv,
): Promise<ToolResult> {
  try {
    const restored = await restoreRevision(env.projectId, input.revisionNumber)
    record(
      env,
      "restoreRevision",
      { revisionNumber: input.revisionNumber },
      `Restored revision #${input.revisionNumber} -> new revision #${restored.currentRevision} (lint ok=${restored.lintSummary.ok})`,
      restored.lintSummary.ok,
    )
    return { success: true, output: JSON.stringify(restored) }
  } catch (err) {
    const message = toolError(err)
    record(
      env,
      "restoreRevision",
      { revisionNumber: input.revisionNumber },
      message,
      false,
    )
    return { success: false, output: message }
  }
}
