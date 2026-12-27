import type { CompleteReason, MsgContent, TodoItem, TokenUsage } from "@/type"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfAssetType, HfRequestStatus } from "../requests/model"
import type { HfChatMessage, HfVideoMessageRole } from "../conversations/model"
import type { HfProjectBundle } from "../projects/model"
import type { ManagedTaskRecord, WorkerReceipt } from "./runtime/task-graph"
import type { TrackedRequestJob } from "./runtime/job-manager"

export type HfToolCallRecord = {
  toolCallId: string
  toolName: string
  args: Record<string, unknown>
  resultSummary: string
  ok: boolean
  taskId?: string
  agent?: HfVideoAgentName
}

export type HfSubAgentRunStatus =
  | "queued"
  | "running"
  | "done"
  | "blocked"
  | "failed"
  | "cancelled"
  | "interrupted"

export type HfSubAgentSummary = {
  taskId: string
  agent: HfVideoAgentName
  label: string
  goal: string
  status: HfSubAgentRunStatus
  summary: string
  changed: string[]
  needs?: string[]
  text?: string
  toolCalls: HfToolCallRecord[]
  startedAt: number
  finishedAt?: number
  durationMs: number
  usage?: TokenUsage | null
}

export type HfAgentJob = {
  requestId: string
  assetType: HfAssetType
  status: HfRequestStatus
  toolCallId: string
  label: string
  result?: string
  error?: string
  notified?: boolean
}

export type HfAgentCheckpointState = {
  version?: 2
  jobs: HfAgentJob[]
  requestJobs?: TrackedRequestJob[]
  tasks?: ManagedTaskRecord[]
  messages: Array<{
    role: HfVideoMessageRole
    content: MsgContent
  }>
  usage: TokenUsage | null
  latestRunUsage: TokenUsage | null
  status: "idle" | "running" | "finished" | "error" | "paused"
  finishReason: CompleteReason | "need-approval" | null
  error: string | null
  todos: TodoItem[]
}

export interface RunHfVideoAgentResult {
  assistantMessage: HfChatMessage
  bundle: HfProjectBundleView
}

export type HfProjectBundleView = Omit<HfProjectBundle, "messages"> & {
  messages: HfChatMessage[]
}

export type HfChatTurnInput = {
  projectId: string
  conversationId?: string
  userPrompt: string
  modelId?: string
}

export type HfAgentTurnEvent =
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

export type ExecuteHfVideoChatTurnOutcome =
  | {
      status: "done"
      assistantMessage: HfChatMessage
    }
  | {
      status: "cancelled"
      assistantMessage?: HfChatMessage
    }
