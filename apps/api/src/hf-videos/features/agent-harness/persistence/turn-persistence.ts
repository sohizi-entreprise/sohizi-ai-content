import type { ModelMessage } from "ai"
import type { AgentState } from "@/type"
import type {
  HfAssistantRunMetadata,
  HfChatMessage,
} from "@/hf-videos/features/conversations/model"
import { listMediaJobsByIds } from "@/hf-videos/features/media-analysis/repository"
import {
  buildAssistantMessageContent,
  insertMessage,
  toChatMessages,
} from "@/hf-videos/features/conversations/service"
import type { HfProjectBundle } from "@/hf-videos/features/projects/model"
import { listHfRequestsWithAssetsByIds } from "@/hf-videos/features/requests/repository"
import type { ProjectContextSnapshot } from "../agents/context"
import type { HfAgentCheckpointState, HfToolCallRecord } from "../model"
import type { FetchRequestsBatchFn } from "../runtime/job-manager"
import { sanitizeRestoredMessages } from "./checkpoint"

export async function defaultPersistAssistantMessage(input: {
  conversationId: string
  assistantText: string
  toolCalls: HfToolCallRecord[]
  runMetadata: HfAssistantRunMetadata
}): Promise<HfChatMessage> {
  const { assistant, tool } = buildAssistantMessageContent(
    input.assistantText,
    input.toolCalls,
  )
  const saved = await insertMessage({
    conversationId: input.conversationId,
    role: "assistant",
    content: assistant,
    runMetadata: input.runMetadata,
  })
  if (tool) {
    await insertMessage({
      conversationId: input.conversationId,
      role: "tool",
      content: tool,
    })
  }
  return {
    id: saved.id,
    conversationId: input.conversationId,
    role: "assistant",
    content: input.assistantText,
    toolCalls: input.toolCalls,
    ...(input.runMetadata.subAgents
      ? { subAgents: input.runMetadata.subAgents }
      : {}),
    ...(input.runMetadata.todos ? { todos: input.runMetadata.todos } : {}),
    createdAt: saved.createdAt,
  }
}

export function snapshotFromBundleFallback(
  bundle: HfProjectBundle,
): ProjectContextSnapshot {
  return {
    project: bundle.project,
    composition: bundle.composition,
    tracks: bundle.tracks,
    clips: bundle.clips,
    documents: bundle.brief ? { brief: bundle.brief } : {},
    assets: [],
    references: [],
  }
}

export const defaultFetchRequestsBatch: FetchRequestsBatchFn = async (
  projectId,
  requestIds,
) => {
  const [rows, mediaJobs] = await Promise.all([
    listHfRequestsWithAssetsByIds(projectId, requestIds),
    listMediaJobsByIds(projectId, requestIds),
  ])
  const requests = rows.map(({ request, assets }) => ({
    requestId: request.id,
    assetType: request.assetType,
    status: request.status,
    error: request.error ?? null,
    assets: assets.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      url: a.url,
    })),
  }))
  const analyses = mediaJobs.map((job) => ({
    requestId: job.id,
    assetType: job.kind,
    status: job.status,
    error: job.error,
    assets: [],
  }))
  return [...requests, ...analyses]
}

export function resolveInitialDirectorState(
  checkpoint: HfAgentCheckpointState | null,
  bundle: HfProjectBundle,
): AgentState | null {
  if (checkpoint) {
    return {
      status: "idle",
      jobs: [],
      error: null,
      finishReason: null,
      todos: checkpoint.todos,
      messages: sanitizeRestoredMessages(checkpoint.messages),
      usage: checkpoint.usage,
      latestRunUsage: checkpoint.latestRunUsage,
    }
  }
  if (bundle.messages.length > 0) {
    const priorChat = toChatMessages(bundle.messages).slice(0, -1).slice(-10)
    const msgs: ModelMessage[] = []
    for (const m of priorChat) {
      if (m.role === "user") {
        msgs.push({ role: "user", content: m.content })
      } else if (m.content.trim()) {
        msgs.push({
          role: "assistant",
          content: [{ type: "text", text: m.content }],
        })
      }
    }
    if (msgs.length > 0) {
      return {
        status: "idle",
        jobs: [],
        error: null,
        finishReason: null,
        todos: [],
        messages: msgs,
        usage: null,
        latestRunUsage: null,
      }
    }
  }
  return null
}
