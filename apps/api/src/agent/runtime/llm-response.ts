import {
  CompleteReason,
  FilePendingOperation,
  TokenUsage,
  VideoEditorChange,
} from "@/type"

export const streamEvents = {
  textDelta: "text_delta",
  reasoningDelta: "reasoning_delta",
  complete: "complete",
  usage: "usage",
  error: "error",
  abort: "abort",
  toolCall: "tool_call",
  toolCallStart: "tool_call_start",
  toolCallDelta: "tool_call_delta",
  toolCallEnd: "tool_call_end",
  toolResultDelta: "tool_result_delta",
  toolResultComplete: "tool_result_complete",
  operation: "operation",
  videoEditorChange: "video_editor_change",
  progressUpdate: "progress_update",
  contextCompaction: "context_compaction",
} as const

export type ToolResultDelta = {
  type: typeof streamEvents.toolResultDelta
  toolCallId: string
  toolName: string
  chunk: Record<string, unknown>
}

/** An image a tool shows the model next to its text output. */
export type ToolResultImage = { url: string; label: string }

export type ToolResultComplete = {
  type: typeof streamEvents.toolResultComplete
  toolName: string
  toolCallId: string
  success: boolean
  output: string
  usage: Omit<TokenUsage, "modelId">
  metadata?: Record<string, unknown>
  images?: ToolResultImage[]
}

// Emitted by the execute function of tools that run sub-agents
export type AgenticToolChunk = {
  type: typeof streamEvents.toolResultComplete
  success: boolean
  output: string
  usage: Omit<TokenUsage, "modelId">
  metadata?: Record<string, unknown>
}

export type OperationChunk = {
  type: typeof streamEvents.operation
  operation: FilePendingOperation
}

export type VideoEditorChangeChunk = {
  type: typeof streamEvents.videoEditorChange
  change: VideoEditorChange
}

export type DefaultCustomChunk = OperationChunk | VideoEditorChangeChunk

export type ToolResultEvent = ToolResultDelta | ToolResultComplete

export type TextDelta = {
  type: typeof streamEvents.textDelta
  text: string
}

export type ReasoningDelta = {
  type: typeof streamEvents.reasoningDelta
  text: string
}

export type UsageChunk = {
  type: typeof streamEvents.usage
  usage: TokenUsage
  latestRunUsage: TokenUsage | null
}

export type ToolCallDelta = {
  type: typeof streamEvents.toolCallDelta
  toolCallId: string
  input: string
}

export type ToolCallStart = {
  type: typeof streamEvents.toolCallStart
  toolCallId: string
  toolName: string
  input: string
}

export type ToolCallEnd = {
  type: typeof streamEvents.toolCallEnd
  toolCallId: string
}

export type ToolCall = {
  type: typeof streamEvents.toolCall
  toolCallId: string
  toolName: string
  input: unknown
}

export type ProgressUpdate = {
  type: typeof streamEvents.progressUpdate
  toolCallId: string
  text: string
}

export type ContextCompactionChunk = {
  type: typeof streamEvents.contextCompaction
  compactionId: string
  status: "started" | "completed"
}

export type ErrorChunk = {
  type: typeof streamEvents.error
  error: string
}

export type LlmCompleteChunk = {
  type: typeof streamEvents.complete
  text: string
  finishReason: CompleteReason
  usage: TokenUsage
  error?: string
  reasoningText?: string
  vendor?: string
  output?: unknown
  /** The model answered, but not in the requested format. */
  invalidOutput?: true
}

export type LlmChunk =
  | TextDelta
  | ReasoningDelta
  | UsageChunk
  | ToolCallStart
  | ToolCallDelta
  | ToolCallEnd
  | ToolCall
  | ProgressUpdate
  | ContextCompactionChunk
  | ErrorChunk
  | LlmCompleteChunk

export type AgentChunk<TCustomChunk = DefaultCustomChunk> = {
  name: string
  runId: string
} & (LlmChunk | ToolResultComplete | TCustomChunk)
