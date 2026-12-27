import { renderStoredArtifact, type ToolResult } from "@/agent/runtime"
import { getArtifact } from "@/hf-videos/features/artifacts/service"
import type { HfToolCallRecord } from "../../model"
import type { GetArtifactInput } from "./schema"

export type ArtifactToolEnv = {
  projectId: string
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
  now?: Date
}

export async function getArtifactFn(
  input: GetArtifactInput,
  env: ArtifactToolEnv,
): Promise<ToolResult> {
  try {
    const artifact = await getArtifact({
      projectId: env.projectId,
      artifactId: input.artifactId,
      now: env.now,
    })
    const rendered = renderStoredArtifact(artifact.data)
    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `artifact-${Date.now()}`,
      toolName: "getArtifact",
      args: { artifactId: input.artifactId },
      resultSummary: `Read artifact ${artifact.id} (${artifact.type})`,
      ok: true,
    })
    return { success: true, output: rendered }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Artifact lookup failed"
    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `artifact-${Date.now()}`,
      toolName: "getArtifact",
      args: { artifactId: input.artifactId },
      resultSummary: message,
      ok: false,
    })
    return { success: false, output: message }
  }
}
