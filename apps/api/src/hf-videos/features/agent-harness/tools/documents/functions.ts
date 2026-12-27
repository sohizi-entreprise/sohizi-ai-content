import type { ToolResult } from "@/agent/runtime"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import {
  patchDocument,
  readDocument,
  writeDocument,
} from "@/hf-videos/features/documents/service"
import {
  canAgentWriteDocument,
  getHfAgentDefinition,
  isAgentDocumentAppendOnly,
} from "../../agents/registry"
import type { HfToolCallRecord } from "../../model"
import type {
  PatchDocumentInput,
  ReadDocumentInput,
  WriteDocumentInput,
} from "./schema"

export type DocumentToolEnv = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
  agentName?: HfVideoAgentName
}

function record(
  env: DocumentToolEnv,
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
  return err instanceof Error ? err.message : "Document tool failed"
}

function checkWriteOwnership(
  agentName: HfVideoAgentName | undefined,
  docType: WriteDocumentInput["type"],
): string | null {
  if (!agentName) return null
  if (canAgentWriteDocument(agentName, docType)) return null
  const allowed = getHfAgentDefinition(agentName).writes.documents
  const allowedLabel = allowed.length > 0 ? allowed.join(", ") : "none"
  return `Permission denied: agent "${agentName}" cannot write the "${docType}" document (allowed: ${allowedLabel}).`
}

export async function readDocumentFn(
  input: ReadDocumentInput,
  env: DocumentToolEnv,
): Promise<ToolResult> {
  const doc = await readDocument(env.projectId, input.type)
  record(
    env,
    "readDocument",
    { type: input.type },
    doc.exists
      ? `Read ${input.type} document (rev ${doc.revision}, ${doc.content.length} chars)`
      : `Document "${input.type}" does not exist yet`,
    true,
  )
  return { success: true, output: JSON.stringify(doc) }
}

export async function writeDocumentFn(
  input: WriteDocumentInput,
  env: DocumentToolEnv,
): Promise<ToolResult> {
  const denied = checkWriteOwnership(env.agentName, input.type)
  if (denied) {
    record(
      env,
      "writeDocument",
      { type: input.type, strategy: input.strategy },
      denied,
      false,
    )
    return { success: false, output: denied }
  }

  let strategy = input.strategy
  if (
    env.agentName &&
    isAgentDocumentAppendOnly(env.agentName) &&
    strategy === "overwrite"
  ) {
    const existing = await readDocument(env.projectId, input.type)
    if (existing.exists && existing.content.trim().length > 0) {
      const msg = `Agent "${env.agentName}" runs in parallel and can only append to an existing "${input.type}" document. Pass strategy: "append".`
      record(env, "writeDocument", { type: input.type, strategy }, msg, false)
      return { success: false, output: msg }
    }
    strategy = "overwrite"
  }

  const saved = await writeDocument(env.projectId, {
    ...input,
    strategy,
  })
  if (saved.status !== "written") {
    throw new Error("Agent document writes never pass a base revision")
  }
  record(
    env,
    "writeDocument",
    { type: input.type, strategy },
    `Wrote ${input.type} document (rev ${saved.revision}, ${saved.length} chars)`,
    true,
  )
  return { success: true, output: JSON.stringify(saved) }
}

export async function patchDocumentFn(
  input: PatchDocumentInput,
  env: DocumentToolEnv,
): Promise<ToolResult> {
  const denied = checkWriteOwnership(env.agentName, input.type)
  if (denied) {
    record(env, "patchDocument", { type: input.type }, denied, false)
    return { success: false, output: denied }
  }

  if (env.agentName && isAgentDocumentAppendOnly(env.agentName)) {
    const msg = `Agent "${env.agentName}" runs in parallel and is append-only on "${input.type}". Use writeDocument with strategy: "append".`
    record(env, "patchDocument", { type: input.type }, msg, false)
    return { success: false, output: msg }
  }

  try {
    const saved = await patchDocument(env.projectId, input)
    record(
      env,
      "patchDocument",
      { type: input.type, replaceAll: input.replaceAll },
      `Patched ${input.type} document (rev ${saved.revision})`,
      true,
    )
    return { success: true, output: JSON.stringify(saved) }
  } catch (err) {
    const msg = toolError(err)
    record(env, "patchDocument", { type: input.type }, msg, false)
    return { success: false, output: msg }
  }
}
