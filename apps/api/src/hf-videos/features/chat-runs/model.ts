import { z } from "zod"
import type { TodoItem } from "@/type"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfToolCallRecord } from "../agent-harness/model"
import type { WorkerReceipt } from "../agent-harness/runtime/task-graph"
import type {
  HfChatMessage,
  HfConversationStatus,
} from "../conversations/model"

export const MAX_CONCURRENT_RUNS_PER_CHANNEL = 5
export const RUN_STREAM_MAX_LEN = 5000
export const RUN_STREAM_TTL_SECONDS = 1800
export const COMPLETED_RUN_STREAM_TTL_SECONDS = 10
export const ACTIVE_HASH_TTL_SECONDS = 1800
export const SIGNAL_STREAM_MAX_LEN = 100
export const SIGNAL_STREAM_TTL_SECONDS = 1800
export const COALESCE_FLUSH_INTERVAL_MS = 50
export const WORKER_COALESCE_FLUSH_INTERVAL_MS = 200
export const SUBSCRIBER_BLOCK_MS = 15_000
export const SUBSCRIBER_XREAD_COUNT = 100
export const DEFAULT_MAX_EVENT_STREAMS = 200

export type HfChatRunEvent =
  | {
      type: "run-started"
      userMessage: HfChatMessage
    }
  | {
      type: "status"
      message: string
    }
  | {
      type: "text-delta"
      textDelta: string
    }
  | {
      type: "tool-call"
      taskId?: string
      agent?: HfVideoAgentName
      toolCall: HfToolCallRecord
    }
  | {
      type: "agent-started"
      taskId: string
      agent: HfVideoAgentName
      label: string
      goal: string
      startedAt: number
    }
  | {
      type: "agent-status"
      taskId: string
      agent: HfVideoAgentName
      message: string
    }
  | {
      type: "agent-text-delta"
      taskId: string
      agent: HfVideoAgentName
      textDelta: string
    }
  | {
      type: "agent-finished"
      taskId: string
      agent: HfVideoAgentName
      status: "done" | "blocked" | "failed" | "cancelled"
      receipt?: WorkerReceipt
      error?: string
      durationMs: number
    }
  | {
      type: "todos-updated"
      todos: TodoItem[]
    }
  | {
      type: "bundle-updated"
    }
  | {
      type: "done"
      assistantMessage: HfChatMessage
    }
  | {
      type: "error"
      message: string
      code?: "insufficient_credits"
    }
  | {
      type: "cancelled"
      assistantMessage?: HfChatMessage
    }

export type HfChatRunTerminalEventType = "done" | "error" | "cancelled"

export function isTerminalChatRunEvent(
  event: HfChatRunEvent,
): event is Extract<HfChatRunEvent, { type: HfChatRunTerminalEventType }> {
  return (
    event.type === "done" ||
    event.type === "error" ||
    event.type === "cancelled"
  )
}

export type HfChatRunEnvelope = HfChatRunEvent & {
  runId: string
  conversationId: string
}

export type ActiveRunRecord = {
  runId: string
  conversationId: string
}

export type ChannelSignalEntry = {
  type: "run-started"
  runId: string
  conversationId: string
}

export type HfChannelSseFrame =
  | {
      event: "ready"
      id?: string
      data: {
        activeRuns: ActiveRunRecord[]
      }
    }
  | {
      event: "chat-event"
      id: string
      data: HfChatRunEnvelope
    }
  | {
      event: "ping"
      id?: string
      data: {
        timestamp: number
      }
    }
  | {
      event: "idle"
      id?: string
      data: {
        reason: "no-active-runs"
      }
    }

export type HfConversationListItem = {
  id: string
  projectId: string
  title: string
  status: HfConversationStatus
  activeRunId: string | null
  createdAt: Date
  updatedAt: Date
}

export const startChatRunInputSchema = z.object({
  message: z.string().min(1).max(10000),
  modelId: z.string().optional(),
  conversationId: z.string().uuid().optional(),
})

export type StartChatRunInput = z.infer<typeof startChatRunInputSchema>

export type StartChatRunResult = {
  runId: string
  conversationId: string
}
