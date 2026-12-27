import type { ToolModelMessage, UserModelMessage } from "ai"
import type { z } from "zod"
import {
  streamEvents,
  type AgentStateManager,
  type BaseTool,
  type ToolCall,
  type ToolCallExecutionInput,
  type ToolResultComplete,
  type ToolResultImage,
} from "@/agent/runtime"
import { getErrorMessage } from "@/utils/get-error-message"
import type { ScopedAgentEmitter } from "./event-bus"
import {
  buildImageMessage,
  buildImageToolOutput,
  type ImageResultMode,
} from "./image-results"

export type OrderedToolExecutionOutcome = {
  toolCall: ToolCall
  success: boolean
  output: string
  metadata?: Record<string, unknown>
  images?: ToolResultImage[]
}

export type StepToolExecutorOptions<TContext> = {
  toolsByName: ReadonlyMap<string, BaseTool<z.ZodType, TContext>>
  readOnlyToolNames: ReadonlySet<string>
  /** Tools that look at the result of this step's writes. */
  afterWritesToolNames?: ReadonlySet<string>
  imageResults?: ImageResultMode
  context: TContext
  state: AgentStateManager
  artifacts: Map<string, unknown>
  abortSignal: AbortSignal
  runId: string
  emitter: ScopedAgentEmitter
}

type PendingCallEntry = {
  index: number
  toolCall: ToolCall
  isReadOnly: boolean
  promise?: Promise<OrderedToolExecutionOutcome>
}

/**
 * Executes tool calls for a single model step.
 * - Read-only tools launch immediately while the LLM is still streaming later
 *   tool calls or text.
 * - Mutating tools wait until the model step completes, then run concurrently.
 * - After-writes tools run last, so a preview requested beside an edit shows it.
 * - All results are returned in exact call order so message history stays
 *   deterministic and prompt-cache friendly.
 */
export class StepToolExecutor<TContext = unknown> {
  private readonly options: StepToolExecutorOptions<TContext>
  private readonly entries: PendingCallEntry[] = []
  private readonly seenCallIds = new Set<string>()

  constructor(options: StepToolExecutorOptions<TContext>) {
    this.options = options
  }

  get callCount(): number {
    return this.entries.length
  }

  get toolCalls(): ToolCall[] {
    return this.entries.map((entry) => entry.toolCall)
  }

  enqueueStreamingCall(toolCall: ToolCall): void {
    if (this.seenCallIds.has(toolCall.toolCallId)) return
    this.seenCallIds.add(toolCall.toolCallId)

    const isReadOnly = this.options.readOnlyToolNames.has(toolCall.toolName)
    const entry: PendingCallEntry = {
      index: this.entries.length,
      toolCall,
      isReadOnly,
    }

    if (isReadOnly && !this.options.abortSignal.aborted) {
      this.options.emitter.status(`Running ${toolCall.toolName}…`)
      entry.promise = this.runSingleTool(toolCall)
    }

    this.entries.push(entry)
  }

  async finalizeAndAwaitAll(): Promise<{
    outcomes: OrderedToolExecutionOutcome[]
    toolMessages: ToolModelMessage[]
    imageMessage: UserModelMessage | null
    loopInputs: ToolCallExecutionInput[]
  }> {
    if (this.entries.length === 0) {
      return {
        outcomes: [],
        toolMessages: [],
        imageMessage: null,
        loopInputs: [],
      }
    }

    const waiting = this.entries.filter((entry) => !entry.promise)
    const runsLast = (entry: PendingCallEntry) =>
      this.options.afterWritesToolNames?.has(entry.toolCall.toolName) ?? false
    const writes = waiting.filter((entry) => !runsLast(entry))
    this.launch(writes)
    await Promise.all(writes.map((entry) => entry.promise))
    this.launch(waiting.filter(runsLast))

    const outcomes = await Promise.all(
      this.entries.map((entry) =>
        entry.promise
          ? entry.promise
          : Promise.resolve<OrderedToolExecutionOutcome>({
              toolCall: entry.toolCall,
              success: false,
              output: "Tool call cancelled before execution.",
            }),
      ),
    )

    const imageResults = this.options.imageResults ?? "none"
    const toolMessages: ToolModelMessage[] = outcomes.map((outcome) => ({
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: outcome.toolCall.toolCallId,
          toolName: outcome.toolCall.toolName,
          output:
            imageResults === "tool-result" && outcome.images?.length
              ? buildImageToolOutput(outcome.output, outcome.images)
              : {
                  type: outcome.success ? "text" : "error-text",
                  value: outcome.output,
                },
        },
      ],
    }))

    const loopInputs: ToolCallExecutionInput[] = outcomes.map((outcome) => {
      const tool = this.options.toolsByName.get(outcome.toolCall.toolName)
      return {
        toolCallId: outcome.toolCall.toolCallId,
        toolName: outcome.toolCall.toolName,
        input: outcome.toolCall.input,
        success: outcome.success,
        output: outcome.output,
        classification: tool?.params.classifyAction?.(outcome.toolCall.input, {
          success: outcome.success,
          output: outcome.output,
        }),
      }
    })

    const imageMessage =
      imageResults === "user-message" ? buildImageMessage(outcomes) : null
    return { outcomes, toolMessages, imageMessage, loopInputs }
  }

  private launch(entries: PendingCallEntry[]): void {
    if (entries.length === 0 || this.options.abortSignal.aborted) return
    this.options.emitter.status(
      entries.length === 1
        ? `Running ${entries[0]!.toolCall.toolName}…`
        : `Running ${entries.length} actions…`,
    )
    for (const entry of entries) {
      entry.promise = this.runSingleTool(entry.toolCall)
    }
  }

  buildAbortedToolMessages(reason: string): ToolModelMessage[] {
    return this.entries.map((entry) => ({
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: entry.toolCall.toolCallId,
          toolName: entry.toolCall.toolName,
          output: {
            type: "error-text",
            value: reason,
          },
        },
      ],
    }))
  }

  private async runSingleTool(
    toolCall: ToolCall,
  ): Promise<OrderedToolExecutionOutcome> {
    const tool = this.options.toolsByName.get(toolCall.toolName)
    if (!tool) {
      return {
        toolCall,
        success: false,
        output: `Invalid tool name: ${toolCall.toolName}`,
      }
    }

    try {
      let completed: ToolResultComplete | null = null
      const generator = tool.execute(toolCall, {
        context: this.options.context,
        session: this.options.context,
        state: this.options.state,
        abortSignal: this.options.abortSignal,
        artifacts: this.options.artifacts,
        runId: this.options.runId,
      })

      for await (const chunk of generator) {
        if (
          typeof chunk === "object" &&
          chunk !== null &&
          "type" in chunk &&
          chunk.type === streamEvents.toolResultComplete
        ) {
          completed = chunk as ToolResultComplete
        } else if (
          typeof chunk === "object" &&
          chunk !== null &&
          "type" in chunk &&
          chunk.type === streamEvents.progressUpdate &&
          "text" in chunk &&
          typeof chunk.text === "string"
        ) {
          this.options.emitter.status(chunk.text)
        }
      }

      if (!completed) {
        return {
          toolCall,
          success: false,
          output: `Tool ${toolCall.toolName} finished without returning a result.`,
        }
      }

      return {
        toolCall,
        success: completed.success,
        output: completed.output,
        metadata: completed.metadata,
        ...(completed.images ? { images: completed.images } : {}),
      }
    } catch (err) {
      return {
        toolCall,
        success: false,
        output: getErrorMessage(err, `Tool ${toolCall.toolName} failed`),
      }
    }
  }
}
