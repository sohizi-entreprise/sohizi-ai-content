import { foldAgentEvent } from "./fold-agent-event"
import type { InFlightSubAgent } from "./fold-agent-event"
import type {
  HfChatRunEvent,
  HfTodoItem,
  HfToolCallRecord,
  HfVideoMessage,
} from "@/shared/api"

export type InFlightChatPhase = "streaming" | "done" | "error" | "cancelled"

export interface InFlightChat {
  runId: string
  conversationId: string
  phase: InFlightChatPhase
  pendingUserMessage: string | null
  userMessage: HfVideoMessage | null
  streamingStatus: string | null
  streamingText: string
  streamingToolCalls: Array<HfToolCallRecord>
  subAgentsById: Record<string, InFlightSubAgent>
  subAgentOrder: Array<string>
  streamingTodos: Array<HfTodoItem>
  assistantMessage: HfVideoMessage | null
  errorMessage: string | null
  outOfCredits: boolean
}

export function createInitialInFlightChat(input: {
  runId: string
  conversationId: string
  pendingUserMessage?: string | null
}): InFlightChat {
  return {
    runId: input.runId,
    conversationId: input.conversationId,
    phase: "streaming",
    pendingUserMessage: input.pendingUserMessage ?? null,
    userMessage: null,
    streamingStatus: "Koli is planning the scene…",
    streamingText: "",
    streamingToolCalls: [],
    subAgentsById: {},
    subAgentOrder: [],
    streamingTodos: [],
    assistantMessage: null,
    errorMessage: null,
    outOfCredits: false,
  }
}

export function listOrderedSubAgents(
  chat: Pick<InFlightChat, "subAgentsById" | "subAgentOrder"> | undefined,
): Array<InFlightSubAgent> {
  if (!chat) return []
  return chat.subAgentOrder
    .map((id) => chat.subAgentsById[id])
    .filter((entry): entry is InFlightSubAgent => Boolean(entry))
}

function finalizeRunningSubAgents(
  byId: Record<string, InFlightSubAgent>,
  terminalStatus: "done" | "cancelled" | "failed",
): Record<string, InFlightSubAgent> {
  const next: Record<string, InFlightSubAgent> = {}
  for (const [id, agent] of Object.entries(byId)) {
    if (agent.status === "running" || agent.status === "queued") {
      next[id] = {
        ...agent,
        status: terminalStatus,
        liveStatus: null,
        durationMs:
          agent.durationMs ?? Math.max(0, Date.now() - agent.startedAt),
      }
    } else {
      next[id] = agent
    }
  }
  return next
}

export function foldChatEvent(
  current: InFlightChat | undefined,
  input: {
    runId: string
    conversationId: string
    event: HfChatRunEvent
  },
): InFlightChat {
  const base =
    current && current.runId === input.runId
      ? current
      : createInitialInFlightChat({
          runId: input.runId,
          conversationId: input.conversationId,
        })

  const { event } = input

  const agentFold = foldAgentEvent(
    base.subAgentsById,
    base.subAgentOrder,
    event,
  )
  if (agentFold.handled) {
    return {
      ...base,
      subAgentsById: agentFold.subAgentsById,
      subAgentOrder: agentFold.subAgentOrder,
    }
  }

  switch (event.type) {
    case "run-started":
      return {
        ...base,
        phase: "streaming",
        userMessage: event.userMessage,
        pendingUserMessage:
          event.userMessage.content || base.pendingUserMessage,
      }

    case "status":
      return {
        ...base,
        streamingStatus: event.message,
      }

    case "text-delta":
      return {
        ...base,
        streamingText: base.streamingText + event.textDelta,
      }

    case "tool-call": {
      const exists = base.streamingToolCalls.some(
        (tc) => tc.toolCallId === event.toolCall.toolCallId,
      )
      return {
        ...base,
        streamingToolCalls: exists
          ? base.streamingToolCalls
          : [...base.streamingToolCalls, event.toolCall],
      }
    }

    case "todos-updated":
      return {
        ...base,
        streamingTodos: event.todos,
      }

    case "bundle-updated":
    case "agent-started":
    case "agent-status":
    case "agent-text-delta":
    case "agent-finished":
      return base

    case "done":
      return {
        ...base,
        phase: "done",
        streamingStatus: null,
        subAgentsById: finalizeRunningSubAgents(base.subAgentsById, "done"),
        assistantMessage: event.assistantMessage,
      }

    case "error":
      return {
        ...base,
        phase: "error",
        streamingStatus: null,
        subAgentsById: finalizeRunningSubAgents(base.subAgentsById, "failed"),
        errorMessage: event.message,
        outOfCredits: event.code === "insufficient_credits",
      }

    case "cancelled":
      return {
        ...base,
        phase: "cancelled",
        streamingStatus: null,
        subAgentsById: finalizeRunningSubAgents(
          base.subAgentsById,
          "cancelled",
        ),
        assistantMessage: event.assistantMessage ?? base.assistantMessage,
      }
  }
}
