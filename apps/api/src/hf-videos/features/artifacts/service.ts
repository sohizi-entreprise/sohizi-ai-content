import { NotFound } from "@/features/error"
import type { HfArtifactMetadata } from "./model"
import * as artifactsRepo from "./repository"

export async function getArtifact(input: {
  projectId: string
  artifactId: string
  now?: Date
}) {
  const artifact = await artifactsRepo.getHfArtifactById(input.artifactId)
  const now = input.now ?? new Date()

  if (!artifact || artifact.projectId !== input.projectId) {
    throw new NotFound("Artifact not found.")
  }

  if (artifact.expireAt.getTime() <= now.getTime()) {
    throw new NotFound("Artifact expired.")
  }

  return artifact
}

export async function saveToolOutputArtifacts(input: {
  projectId: string
  conversationId?: string | null
  items: ReadonlyArray<{
    toolName: string
    toolCallId: string
    output: unknown
  }>
}): Promise<string[]> {
  if (input.items.length === 0) return []
  return artifactsRepo.insertHfArtifactsBatch(
    input.items.map((item) => {
      const metadata: HfArtifactMetadata = {
        projectId: input.projectId,
        conversationId: input.conversationId ?? null,
        toolName: item.toolName,
        toolCallId: item.toolCallId,
      }
      return {
        projectId: input.projectId,
        conversationId: input.conversationId ?? null,
        type: "tool_result",
        metadata,
        data: { output: item.output },
      }
    }),
  )
}
