import type { ModelMessage, ToolSet } from "ai"
import type { z } from "zod"
import type {
  LlmChunk,
  ProgressUpdate,
  ToolResultComplete,
} from "./llm-response"
import type { BaseTool, DefaultCustomChunk } from "./tool-definition"
import type { AgentStateManager } from "./state-manager"
import type { Persistence } from "./persistence"
import type { LoopDetectorConfig } from "./loop-detector"
import type {
  ContextArtifactScope,
  ContextArtifactStore,
  ContextSummarizerRunner,
} from "./context-manager"

export type AgentChunk<TCustomChunk = DefaultCustomChunk> = {
  name: string
  runId: string
} & (LlmChunk | ToolResultComplete | TCustomChunk)

export type LlmStreamRunnerInput = {
  messages: ModelMessage[]
  tools?: ToolSet
  disableTools?: boolean
  estimatedInputTokens: number
  estimatedOutputTokens: number
}

export type LlmStreamRunnerOptions = {
  signal: AbortSignal
  runId: string
}

export type LlmStreamRunner = (
  input: LlmStreamRunnerInput,
  options: LlmStreamRunnerOptions,
) => AsyncGenerator<LlmChunk, void, unknown>

export type ToolExecutionObserver = <
  T extends { type: string; output?: unknown },
>(
  toolName: string,
  input: unknown,
  generator: AsyncGenerator<T, void, unknown>,
) => AsyncGenerator<T, void, unknown>

export interface AgentHooks<
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
> {
  afterStep?: (ctx: {
    context: TContext
    state: AgentStateManager
    step: number
    abortSignal: AbortSignal
    injectContextNote: (text: string) => void
  }) => AsyncGenerator<TCustomChunk | ProgressUpdate, void, unknown>

  beforeExit?: (ctx: {
    context: TContext
    state: AgentStateManager
    step: number
    abortSignal: AbortSignal
  }) =>
    | Promise<{ preventExit: true; contextNote: string } | void>
    | { preventExit: true; contextNote: string }
    | void

  onRunFinally?: (ctx: {
    context: TContext
    state: AgentStateManager
  }) => Promise<void> | void
}

export type AgentConfig<
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
> = {
  name: string
  systemPrompt: string
  modelId: string
  llmRunner: LlmStreamRunner
  tools?: ReadonlyArray<BaseTool<z.ZodType, TContext, TCustomChunk>>
  toolLookup?: (
    name: string,
  ) => BaseTool<z.ZodType, TContext, TCustomChunk> | undefined
  context?: TContext
  runId?: string
  persistence?: Persistence
  maxContextTokens?: number
  contextThreshold?: number
  summarySystemPrompt?: string
  summarizeRunner?: ContextSummarizerRunner
  artifactStore?: ContextArtifactStore
  artifactScope?: ContextArtifactScope
  loopDetectorConfig?: LoopDetectorConfig
  hooks?: ReadonlyArray<AgentHooks<TContext, TCustomChunk>>
  observeToolExecution?: ToolExecutionObserver
  isAbortedByUser?: (abortSignal: AbortSignal, error?: unknown) => boolean
}
