import { z, toJSONSchema } from "zod"
import {
  AgenticToolChunk,
  streamEvents,
  ToolCall,
  ToolResultComplete,
  ToolResultImage,
  type AgentChunk,
  type DefaultCustomChunk,
} from "./llm-response"
import { FilePendingOperation, VideoEditorChange } from "@/type"
import { Tool, ToolSet } from "ai"
import { AgentStateManager } from "./state-manager"
import { getErrorMessage } from "@/utils/get-error-message"
import type { ActionClassification } from "./loop-detector"

export type { AgentChunk, DefaultCustomChunk }

export type ToolResult<TCustomChunk = DefaultCustomChunk> = {
  success: boolean
  output: string
  metadata?: Record<string, unknown>
  /** Only shown by agents whose model and loop support images. */
  images?: ToolResultImage[]
  events?: TCustomChunk[]
  operation?: FilePendingOperation[]
  videoEditorChanges?: VideoEditorChange[]
}

export type AgenticToolResult<TCustomChunk = DefaultCustomChunk> =
  AgentChunk<TCustomChunk> | AgenticToolChunk | TCustomChunk

export type ToolExecutionOptions<TContext = unknown> = {
  context: TContext
  /** Alias for `context` so existing tools destructuring `{ session }` continue to work */
  session: TContext
  state: AgentStateManager
  abortSignal: AbortSignal
  artifacts: Map<string, unknown>
  toolCallId: string
  runId: string
}

export interface BaseToolDefinition<
  T extends z.ZodType,
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
> {
  name: string
  description: string
  inputSchema: T
  /**
   * When provided, streaming tool Call deltas for this tool are converted into
   * `progress_update` stream events instead of raw `tool_call` events.
   */
  extractProgressMessage?: (partialInput: unknown) => string | null
  /**
   * Optional per-tool classifier for the loop detector.
   */
  classifyAction?: (
    input: z.infer<T>,
    result: { success: boolean; output: string },
  ) => ActionClassification
  execute: (
    input: z.infer<T>,
    options: ToolExecutionOptions<TContext>,
  ) =>
    | Promise<ToolResult<TCustomChunk>>
    | AsyncGenerator<AgenticToolResult<TCustomChunk>, void, unknown>
}

export class BaseTool<
  T extends z.ZodType = z.ZodType,
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
> {
  public readonly params: BaseToolDefinition<T, TContext, TCustomChunk>

  constructor(params: BaseToolDefinition<T, TContext, TCustomChunk>) {
    this.params = params
  }

  get schema(): Tool {
    return {
      title: this.params.name,
      description: this.params.description,
      inputSchema: this.params.inputSchema,
    }
  }

  async *execute(
    toolCall: ToolCall,
    options: Omit<ToolExecutionOptions<TContext>, "toolCallId">,
  ): AsyncGenerator<
    ToolResultComplete | AgentChunk<TCustomChunk> | TCustomChunk,
    void,
    unknown
  > {
    try {
      const args = this.validateInput(toolCall.input as z.infer<T>)
      const isGenerator =
        this.params.execute.constructor.name === "AsyncGeneratorFunction"
      const result = await this.params.execute(args, {
        ...options,
        toolCallId: toolCall.toolCallId,
      })
      if (isGenerator) {
        for await (const chunk of result as AsyncGenerator<
          AgenticToolResult<TCustomChunk>,
          void,
          unknown
        >) {
          if (
            typeof chunk === "object" &&
            chunk !== null &&
            "type" in chunk &&
            chunk.type === streamEvents.toolResultComplete
          ) {
            const completeChunk = chunk as AgenticToolChunk
            yield {
              type: streamEvents.toolResultComplete,
              toolName: toolCall.toolName,
              toolCallId: toolCall.toolCallId,
              success: completeChunk.success,
              output: completeChunk.output,
              usage: completeChunk.usage,
            }
          } else {
            yield chunk as AgentChunk<TCustomChunk> | TCustomChunk
          }
        }
      } else {
        const plainResult = result as ToolResult<TCustomChunk>
        if (plainResult.events) {
          for (const event of plainResult.events) {
            yield event
          }
        }
        if ("operation" in plainResult && plainResult.operation) {
          const operations = plainResult.operation.map((operation) => ({
            type: streamEvents.operation,
            operation,
          }))
          for (const operation of operations) {
            yield operation as unknown as TCustomChunk
          }
        }
        if (
          "videoEditorChanges" in plainResult &&
          plainResult.videoEditorChanges
        ) {
          for (const change of plainResult.videoEditorChanges) {
            yield {
              type: streamEvents.videoEditorChange,
              change,
            } as unknown as TCustomChunk
          }
        }
        const event = this.buildEvent(toolCall, plainResult)
        yield event
      }
    } catch (error) {
      const errorMsg = getErrorMessage(error)
      const event = this.buildEvent(toolCall, {
        success: false,
        output: errorMsg,
      })
      yield event
    }
  }

  validateInput(input: z.infer<T>): z.core.output<T> {
    const validated = this.params.inputSchema.safeParse(input)
    if (!validated.success) {
      throw new Error(
        `Your input is invalid: ${validated.error.message}. The expected input is:\n ${JSON.stringify(toJSONSchema(this.params.inputSchema))}.`,
      )
    }
    return validated.data
  }

  private buildEvent(
    toolCall: ToolCall,
    result: ToolResult<TCustomChunk>,
  ): ToolResultComplete {
    return {
      type: streamEvents.toolResultComplete,
      toolName: toolCall.toolName,
      toolCallId: toolCall.toolCallId,
      success: result.success,
      output: result.output,
      usage: {
        input: 0,
        output: 0,
        reasoning: 0,
        cached: 0,
        total: 0,
        cost: 0,
      },
      metadata: result.metadata,
      ...(result.images ? { images: result.images } : {}),
    }
  }
}

export const buildBaseTool = <
  T extends z.ZodType,
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
>(
  params: BaseToolDefinition<T, TContext, TCustomChunk>,
): BaseTool<T, TContext, TCustomChunk> => {
  return new BaseTool(params)
}

export const getToolSchemas = <
  TContext = unknown,
  TCustomChunk = DefaultCustomChunk,
>(
  tools: ReadonlyArray<BaseTool<z.ZodType, TContext, TCustomChunk>>,
): ToolSet => {
  const result: ToolSet = {}
  for (const tool of tools) {
    result[tool.params.name] = tool.schema
  }
  return result
}
