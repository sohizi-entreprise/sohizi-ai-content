import { z } from "zod"
import type { MsgContent, TodoItem, TokenUsage } from "@/type"
import { hfConversations, hfMessages } from "@/db/schema"
import type { HfSubAgentSummary } from "../agent-harness/model"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"

export type HfConversationStatus = "running" | "done" | "need_approval"

export type HfVideoMessageRole = "user" | "assistant" | "system" | "tool"

export type HfConversationMetadata = {
  usage?: TokenUsage | null
  latestRunUsage?: TokenUsage | null
}

export type HfRunUsageSummary = {
  inputTokens: number
  outputTokens: number
  reasoningTokens?: number
  cachedInputTokens?: number
  cacheWriteInputTokens?: number
  totalTokens: number
  costUsd?: number
  modelId?: string
}

export type HfAssistantRunMetadata = {
  modelId: string
  provider?: string
  latencyMs: number
  finishReason?: string
  usage: HfRunUsageSummary
  agentUsage?: Record<string, HfRunUsageSummary>
  subAgents?: HfSubAgentSummary[]
  todos?: TodoItem[]
}

export type HfConversationRow = typeof hfConversations.$inferSelect
export type HfMessageRow = typeof hfMessages.$inferSelect

export type HfChatMessage = {
  id: string
  conversationId: string
  role: "user" | "assistant"
  content: string
  toolCalls: Array<{
    toolCallId: string
    toolName: string
    args: Record<string, unknown>
    resultSummary: string
    ok: boolean
    taskId?: string
    agent?: HfVideoAgentName
  }>
  subAgents?: HfSubAgentSummary[]
  todos?: TodoItem[]
  createdAt: Date
}

export const chatHfProjectInputSchema = z.object({
  message: z.string().min(1).max(10000),
  modelId: z.string().optional(),
  conversationId: z.string().uuid().optional(),
})

export type ChatHfProjectInput = z.infer<typeof chatHfProjectInputSchema>

export type StoredMessageContent = MsgContent
