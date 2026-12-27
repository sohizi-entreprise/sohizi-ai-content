import type { AssistantContent, JSONValue, ToolContent } from "ai"
import type { MsgContent } from "@/type"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfToolCallRecord } from "../agent-harness/model"
import type {
  HfAssistantRunMetadata,
  HfChatMessage,
  HfConversationMetadata,
  HfConversationRow,
  HfConversationStatus,
  HfMessageRow,
  HfVideoMessageRole,
} from "./model"
import * as conversationsRepo from "./repository"

type ToolResultValue = {
  resultSummary: string
  ok: boolean
  taskId?: string
  agent?: HfVideoAgentName
}

export async function getProjectConversation(
  projectId: string,
  conversationId?: string | null,
) {
  return conversationsRepo.getProjectConversation(projectId, conversationId)
}

export async function listProjectConversations(
  projectId: string,
  userId?: string | null,
) {
  return conversationsRepo.listProjectConversations(projectId, userId)
}

export async function createConversation(input: {
  projectId: string
  userId?: string | null
  title?: string
}) {
  return conversationsRepo.createConversation(input)
}

export async function updateConversation(
  conversationId: string,
  patch: Partial<{
    title: string
    status: HfConversationStatus
    metadata: HfConversationMetadata | null
  }>,
) {
  return conversationsRepo.updateConversation(conversationId, patch)
}

export async function listMessages(conversationId: string) {
  return conversationsRepo.listMessages(conversationId)
}

export async function insertMessage(input: {
  conversationId: string
  role: HfVideoMessageRole
  content: MsgContent
  runMetadata?: HfAssistantRunMetadata | null
}) {
  return conversationsRepo.insertMessageRow(input)
}

export function buildAssistantMessageContent(
  text: string,
  toolCalls: HfToolCallRecord[],
): { assistant: AssistantContent; tool: ToolContent | null } {
  const assistant: AssistantContent = [
    ...toolCalls.map((tc) => ({
      type: "tool-call" as const,
      toolCallId: tc.toolCallId,
      toolName: tc.toolName,
      input: tc.args,
    })),
    { type: "text" as const, text },
  ]

  const tool: ToolContent | null =
    toolCalls.length > 0
      ? toolCalls.map((tc) => ({
          type: "tool-result" as const,
          toolCallId: tc.toolCallId,
          toolName: tc.toolName,
          output: {
            type: "json" as const,
            value: {
              resultSummary: tc.resultSummary,
              ok: tc.ok,
              ...(tc.taskId ? { taskId: tc.taskId } : {}),
              ...(tc.agent ? { agent: tc.agent } : {}),
            } satisfies ToolResultValue as JSONValue,
          },
        }))
      : null

  return { assistant, tool }
}

export function messageText(content: MsgContent): string {
  if (typeof content === "string") return content
  return content
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("")
}

function readToolResult(output: unknown): ToolResultValue | null {
  if (!output || typeof output !== "object" || !("value" in output)) {
    return null
  }
  const value = output.value as Partial<ToolResultValue> | null
  if (!value || typeof value.resultSummary !== "string") return null
  return {
    resultSummary: value.resultSummary,
    ok: value.ok !== false,
    ...(typeof value.taskId === "string" ? { taskId: value.taskId } : {}),
    ...(typeof value.agent === "string"
      ? { agent: value.agent as HfVideoAgentName }
      : {}),
  }
}

export function toChatMessages(messages: HfMessageRow[]): HfChatMessage[] {
  const results = new Map<string, ToolResultValue>()
  for (const msg of messages) {
    if (msg.role !== "tool" || typeof msg.content === "string") continue
    for (const part of msg.content) {
      if (part.type !== "tool-result") continue
      const result = readToolResult(part.output)
      if (result) results.set(part.toolCallId, result)
    }
  }

  return messages.flatMap((msg): HfChatMessage[] => {
    if (msg.role !== "user" && msg.role !== "assistant") return []

    const toolCalls: HfToolCallRecord[] =
      typeof msg.content === "string"
        ? []
        : msg.content.flatMap((part) => {
            if (part.type !== "tool-call") return []
            const result = results.get(part.toolCallId)
            return [
              {
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                args: (part.input ?? {}) as Record<string, unknown>,
                resultSummary: result?.resultSummary ?? part.toolName,
                ok: result?.ok ?? true,
                ...(result?.taskId ? { taskId: result.taskId } : {}),
                ...(result?.agent ? { agent: result.agent } : {}),
              },
            ]
          })

    const subAgents = msg.runMetadata?.subAgents
    const todos = msg.runMetadata?.todos

    return [
      {
        id: msg.id,
        conversationId: msg.conversationId,
        role: msg.role,
        content: messageText(msg.content),
        toolCalls,
        ...(subAgents && subAgents.length > 0 ? { subAgents } : {}),
        ...(todos && todos.length > 0 ? { todos } : {}),
        createdAt: msg.createdAt,
      },
    ]
  })
}

export type { HfConversationRow }
