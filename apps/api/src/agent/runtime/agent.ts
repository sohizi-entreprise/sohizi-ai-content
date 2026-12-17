import {
  AssistantContent,
  ModelMessage,
  SystemModelMessage,
  ToolModelMessage,
  ToolSet,
  UserModelMessage,
} from "ai"
import type { z } from "zod"
import {
  contextNote,
  restoreSessionMessages,
  withoutSohiziProviderOptions,
} from "./system-persist"
import {
  LlmChunk,
  ProgressUpdate,
  streamEvents,
  ToolCall,
  ToolResultComplete,
} from "./llm-response"
import { v4 as uuidv4 } from "uuid"
import { mergeGenerators } from "./merge-generators"
import { AgentState, CompleteReason, TokenUsage } from "@/type"
import { AgentStateManager } from "./state-manager"
import { Persistence } from "./persistence"
import { estimateInputTokens } from "./estimate-token"
import { ContextManager } from "./context-manager"
import { getErrorMessage } from "@/utils/get-error-message"
import {
  formatLoopStopNote,
  formatLoopWarningNote,
  LoopDetector,
  type ToolCallExecutionInput,
} from "./loop-detector"
import { BaseTool, DefaultCustomChunk, getToolSchemas } from "./tool-definition"
import type {
  AgentChunk,
  AgentConfig,
  AgentHooks,
  LlmStreamRunner,
  ToolExecutionObserver,
} from "./types"

const DEFAULT_OUTPUT_TOKEN_ESTIMATE = 1536
const DEFAULT_MAX_CONTEXT_TOKENS = 300_000

function defaultIsAbortedByUser(
  abortSignal: AbortSignal,
  error?: unknown,
): boolean {
  if (error instanceof Error && error.name === "AbortError") return true
  return abortSignal.aborted
}

export class Agent<TContext = unknown, TCustomChunk = DefaultCustomChunk> {
  public stateManager: AgentStateManager
  private readonly name: string
  private runId: string | null
  private readonly initialRunId: string | undefined
  private readonly context: TContext
  private readonly persistence: Persistence | undefined
  private readonly systemPrompt: string
  private readonly modelId: string
  private readonly llmRunner: LlmStreamRunner
  private readonly toolsByName: Map<
    string,
    BaseTool<z.ZodType, TContext, TCustomChunk>
  >
  private readonly toolSchemas: ToolSet | undefined
  private readonly toolLookup:
    | ((
        name: string,
      ) => BaseTool<z.ZodType, TContext, TCustomChunk> | undefined)
    | undefined
  private readonly contextManager: ContextManager
  private readonly loopDetector: LoopDetector
  private readonly hooks: ReadonlyArray<AgentHooks<TContext, TCustomChunk>>
  private readonly observeToolExecution: ToolExecutionObserver | undefined
  private readonly checkAbortedByUser: (
    abortSignal: AbortSignal,
    error?: unknown,
  ) => boolean
  public artifacts: Map<string, unknown>

  constructor(config: AgentConfig<TContext, TCustomChunk>) {
    this.name = config.name
    this.runId = null
    this.initialRunId = config.runId
    this.context = config.context as TContext
    this.stateManager = new AgentStateManager()
    this.persistence = config.persistence
    this.systemPrompt = config.systemPrompt
    this.modelId = config.modelId
    this.llmRunner = config.llmRunner
    this.toolsByName = new Map()
    if (config.tools) {
      for (const tool of config.tools) {
        this.toolsByName.set(tool.params.name, tool)
      }
      this.toolSchemas =
        config.tools.length > 0 ? getToolSchemas(config.tools) : undefined
    }
    this.toolLookup = config.toolLookup
    this.contextManager = new ContextManager({
      maxContextTokens: config.maxContextTokens ?? DEFAULT_MAX_CONTEXT_TOKENS,
      threshold: config.contextThreshold,
      summarySystemPrompt: config.summarySystemPrompt,
      summarizeRunner: config.summarizeRunner,
      artifactStore: config.artifactStore,
      artifactScope: config.artifactScope,
    })
    this.loopDetector = new LoopDetector(config.loopDetectorConfig)
    this.hooks = config.hooks ?? []
    this.observeToolExecution = config.observeToolExecution
    this.checkAbortedByUser = config.isAbortedByUser ?? defaultIsAbortedByUser
    this.artifacts = new Map()
  }

  private resolveTool(
    toolName: string,
  ): BaseTool<z.ZodType, TContext, TCustomChunk> | undefined {
    return this.toolsByName.get(toolName) ?? this.toolLookup?.(toolName)
  }

  async *runLoop(
    ursMsg: UserModelMessage | (UserModelMessage | SystemModelMessage)[],
    abortSignal: AbortSignal,
    maxSteps: number = 25,
  ): AsyncGenerator<AgentChunk<TCustomChunk>, void, unknown> {
    try {
      this.initializeState(this.systemPrompt)
      this.loopDetector.reset()
      this.registerMessage(ursMsg)

      for (let step = 1; step <= maxSteps; step++) {
        if (this.stateManager.isExitStatus) {
          break
        }
        if (abortSignal.aborted) {
          this.stateManager.setFinishReason("abort")
          this.stateManager.finishRun()
          break
        }
        yield* this.runStep(abortSignal, step)
        if (abortSignal.aborted) {
          this.stateManager.setFinishReason("abort")
          this.stateManager.finishRun()
          break
        }

        // Run afterStep hooks (e.g., draining completed background jobs)
        for (const hook of this.hooks) {
          if (hook.afterStep) {
            for await (const chunk of hook.afterStep({
              context: this.context,
              state: this.stateManager,
              step,
              abortSignal,
              injectContextNote: (text) => this.injectContextNote(text),
            })) {
              yield this.buildEvent(chunk)
            }
          }
        }

        const loopVerdict = this.loopDetector.evaluate(step)
        if (loopVerdict.action === "stop") {
          if (!abortSignal.aborted && this.stateManager.status !== "error") {
            this.stateManager.startRun()
            this.stateManager.setFinishReason(null)
            this.registerMessage(contextNote(formatLoopStopNote(loopVerdict)))
            yield* this.runStep(abortSignal, step + 1, {
              disableTools: true,
            })
            if (this.stateManager.isRunning) {
              this.stateManager.finishRun()
            }
          }
          break
        } else if (
          loopVerdict.action === "nudge" &&
          !this.stateManager.isExitStatus
        ) {
          this.registerMessage(contextNote(formatLoopWarningNote(loopVerdict)))
        }

        // Allow beforeExit hooks to prevent premature exit (e.g., pending background jobs)
        if (
          this.stateManager.isExitStatus &&
          this.stateManager.status !== "paused" &&
          !abortSignal.aborted &&
          this.stateManager.status !== "error"
        ) {
          for (const hook of this.hooks) {
            if (!hook.beforeExit) continue
            const decision = await hook.beforeExit({
              context: this.context,
              state: this.stateManager,
              step,
              abortSignal,
            })
            if (decision?.preventExit) {
              this.stateManager.startRun()
              this.stateManager.setFinishReason(null)
              this.injectContextNote(decision.contextNote)
              break
            }
          }
        }

        yield* this.maybeCompressWithEvents(
          this.stateManager.getState().latestRunUsage?.input ?? 0,
          abortSignal,
        )
      }

      if (this.stateManager.isRunning) {
        this.stateManager.finishRun()
      }
    } catch (error) {
      if (this.checkAbortedByUser(abortSignal, error)) {
        this.stateManager.setFinishReason("abort")
        this.stateManager.finishRun()
      } else {
        console.log("runLoop error", error)
        const errorMessage = this.captureStepError(error)
        yield this.buildErrorEvent(errorMessage)
      }
    } finally {
      for (const hook of this.hooks) {
        await hook.onRunFinally?.({
          context: this.context,
          state: this.stateManager,
        })
      }
      await this.persistence?.persist(
        this.stateManager.getState(),
        this.stateManager.fulfilledVendor,
        this.stateManager.usageThisRun,
      )
      yield this.buildUsageEvent()
    }
  }

  async *runStep(
    abortSignal: AbortSignal,
    step: number,
    options?: { disableTools?: boolean },
  ): AsyncGenerator<AgentChunk<TCustomChunk>, void, unknown> {
    this.runId = uuidv4()
    const disableTools = options?.disableTools === true
    const tool_calls: ToolCall[] = []
    const progressExtractorsByCallId = new Map<
      string,
      (partialInput: unknown) => string | null
    >()
    let reasoning_text = ""
    let text = ""
    let stepError: string | null = null
    let assistantMessageRegistered = false
    let toolCallsStarted = false

    yield* this.maybeCompressWithEvents(
      estimateInputTokens(this.stateManager.getState().messages, 1.15),
      abortSignal,
    )
    const stateMessages = this.modelMessages()

    const stream = this.llmRunner(
      {
        messages: stateMessages,
        tools: disableTools ? undefined : this.toolSchemas,
        disableTools,
        estimatedInputTokens: estimateInputTokens(stateMessages, 1.05),
        estimatedOutputTokens: DEFAULT_OUTPUT_TOKEN_ESTIMATE,
      },
      {
        signal: abortSignal,
        runId: this.runId,
      },
    )

    const registerAssistantMessage = () => {
      if (assistantMessageRegistered) return

      const content = this.buildAssistantContent(
        reasoning_text,
        text,
        tool_calls,
      )
      if (content.length > 0) {
        this.registerMessage({
          role: "assistant",
          content,
        })
      }
      assistantMessageRegistered = true
    }

    try {
      for await (const chunk of stream) {
        switch (chunk.type) {
          case streamEvents.textDelta:
            text = chunk.text
            yield this.buildEvent(chunk)
            break
          case streamEvents.reasoningDelta:
            reasoning_text = chunk.text
            yield this.buildEvent(chunk)
            break
          case streamEvents.error:
            if (!this.checkAbortedByUser(abortSignal)) {
              yield this.buildEvent(chunk)
            }
            break
          case streamEvents.complete: {
            this.stateManager.recordModelStepUsage(chunk.usage)
            if (chunk.vendor) this.stateManager.recordVendor(chunk.vendor)
            const finishReason =
              this.checkAbortedByUser(abortSignal) &&
              chunk.finishReason === "error"
                ? "abort"
                : chunk.finishReason
            const finishError =
              finishReason === "abort" ? undefined : chunk.error
            this.updateStatus(finishReason, finishError)
            text = chunk.text || text
            reasoning_text = chunk.reasoningText ?? reasoning_text
            if (finishReason === "error") {
              stepError = finishError ?? "Unknown agent error"
              this.captureStepError(stepError)
            }
            yield this.buildUsageEvent()
            break
          }
          case streamEvents.toolCallStart: {
            if (disableTools) break
            const tool = this.resolveTool(chunk.toolName)
            if (tool?.params.extractProgressMessage) {
              progressExtractorsByCallId.set(
                chunk.toolCallId,
                tool.params.extractProgressMessage,
              )
            } else {
              yield this.buildEvent(chunk)
            }
            break
          }
          case streamEvents.toolCallDelta: {
            if (disableTools) break
            const extractor = progressExtractorsByCallId.get(chunk.toolCallId)
            if (extractor) {
              const message = extractor(chunk.input)
              if (message !== null) {
                yield this.buildEvent({
                  type: streamEvents.progressUpdate,
                  toolCallId: chunk.toolCallId,
                  text: message,
                })
              }
            } else {
              yield this.buildEvent(chunk)
            }
            break
          }
          case streamEvents.toolCallEnd:
            if (disableTools) break
            if (!progressExtractorsByCallId.has(chunk.toolCallId)) {
              yield this.buildEvent(chunk)
            }
            break
          case streamEvents.toolCall: {
            if (disableTools) break
            tool_calls.push(chunk)
            const tool = this.resolveTool(chunk.toolName)
            const extractor =
              progressExtractorsByCallId.get(chunk.toolCallId) ??
              tool?.params.extractProgressMessage
            if (extractor) {
              progressExtractorsByCallId.set(chunk.toolCallId, extractor)
              const message = extractor(chunk.input)
              if (message !== null) {
                yield this.buildEvent({
                  type: streamEvents.progressUpdate,
                  toolCallId: chunk.toolCallId,
                  text: message,
                })
              }
            } else {
              yield this.buildEvent(chunk)
            }
            break
          }
          default:
            yield this.buildEvent(chunk)
        }
      }

      registerAssistantMessage()

      if (
        this.checkAbortedByUser(abortSignal) ||
        this.stateManager.finishReason === "abort"
      ) {
        this.stateManager.setFinishReason("abort")
        this.stateManager.finishRun()
      } else if (tool_calls.length > 0 && !stepError) {
        toolCallsStarted = true
        yield* this.runToolCalls(tool_calls, abortSignal, step)
      } else if (!stepError && !this.stateManager.isExitStatus) {
        this.stateManager.finishRun()
      }
    } catch (error) {
      if (this.checkAbortedByUser(abortSignal, error)) {
        this.stateManager.setFinishReason("abort")
        this.stateManager.finishRun()
      } else {
        console.log("runStep error", error)
        stepError = this.captureStepError(error)
        yield this.buildErrorEvent(stepError)
      }
    } finally {
      registerAssistantMessage()
      if (
        tool_calls.length > 0 &&
        !toolCallsStarted &&
        (stepError || this.stateManager.finishReason === "abort")
      ) {
        const reason = stepError
          ? `Tool call was not executed because the step failed: ${stepError}`
          : "Tool call was not executed because the run was cancelled."
        this.appendToolCallErrors(tool_calls, reason)
      }
    }
  }

  private updateStatus(finishReason: CompleteReason, error?: string) {
    this.stateManager.setFinishReason(finishReason)
    switch (finishReason) {
      case "abort":
        this.stateManager.finishRun()
        break
      case "error":
        this.stateManager.setError(error ?? "Unknown agent error")
        break
      default:
        break
    }
  }

  private initializeState(systemPrompt: string) {
    const existingState = this.persistence?.getInitialState()
    let state: AgentState = {
      messages: [{ role: "system", content: systemPrompt }],
      finishReason: null,
      error: null,
      status: "idle",
      todos: [],
      jobs: [],
      usage: null,
      latestRunUsage: null,
    }
    if (existingState) {
      state = {
        ...existingState,
        status: "idle",
        error: null,
        finishReason: null,
        jobs: existingState.jobs ?? [],
        latestRunUsage: existingState.latestRunUsage ?? null,
        messages: restoreSessionMessages(systemPrompt, existingState.messages),
      }
    }

    this.stateManager.setState(state)
    this.stateManager.startRun()
  }

  private async *runToolCalls(
    tool_calls: ToolCall[],
    abortSignal: AbortSignal,
    step: number,
  ): AsyncGenerator<AgentChunk<TCustomChunk>, void, unknown> {
    const generators: AsyncGenerator<
      ToolResultComplete | AgentChunk<TCustomChunk> | TCustomChunk,
      void,
      unknown
    >[] = []
    const invalidTools: { toolCallId: string; toolName: string }[] = []
    const validToolCalls: ToolCall[] = []
    const completedToolCallIds = new Set<string>()
    const resultsByCallId = new Map<
      string,
      { success: boolean; output: string }
    >()
    for (const tool_call of tool_calls) {
      const tool = this.resolveTool(tool_call.toolName)
      if (!tool) {
        invalidTools.push({
          toolCallId: tool_call.toolCallId,
          toolName: tool_call.toolName,
        })
        resultsByCallId.set(tool_call.toolCallId, {
          success: false,
          output: `Invalid tool name: ${tool_call.toolName}`,
        })
        continue
      }
      validToolCalls.push(tool_call)
      const rawExecution = tool.execute(tool_call, {
        context: this.context,
        session: this.context,
        state: this.stateManager,
        abortSignal,
        artifacts: this.artifacts,
        runId: this.ensureRunId(),
      })
      generators.push(
        this.observeToolExecution
          ? (this.observeToolExecution(
              tool_call.toolName,
              tool_call.input,
              rawExecution as AsyncGenerator<
                { type: string; output?: unknown },
                void,
                unknown
              >,
            ) as AsyncGenerator<
              ToolResultComplete | AgentChunk<TCustomChunk> | TCustomChunk,
              void,
              unknown
            >)
          : rawExecution,
      )
    }

    if (invalidTools.length > 0) {
      this.appendBadToolNames(invalidTools)
    }

    try {
      for await (const chunk of mergeGenerators(...generators)) {
        if (
          typeof chunk === "object" &&
          chunk !== null &&
          "type" in chunk &&
          chunk.type === streamEvents.toolResultComplete
        ) {
          const completeChunk = chunk as ToolResultComplete
          completedToolCallIds.add(completeChunk.toolCallId)
          resultsByCallId.set(completeChunk.toolCallId, {
            success: completeChunk.success,
            output: completeChunk.output,
          })
          this.updateToolResults(completeChunk)
        }
        yield this.buildEvent(chunk)
      }
    } catch (error) {
      const errorMessage = getErrorMessage(error)
      const incompleteToolCalls = validToolCalls.filter(
        (toolCall) => !completedToolCallIds.has(toolCall.toolCallId),
      )
      for (const toolCall of incompleteToolCalls) {
        resultsByCallId.set(toolCall.toolCallId, {
          success: false,
          output: errorMessage,
        })
      }
      this.appendToolCallErrors(incompleteToolCalls, errorMessage)
    }

    const executions: ToolCallExecutionInput[] = []
    for (const toolCall of tool_calls) {
      const result = resultsByCallId.get(toolCall.toolCallId)
      if (result) {
        const tool = this.resolveTool(toolCall.toolName)
        executions.push({
          toolCallId: toolCall.toolCallId,
          toolName: toolCall.toolName,
          input: toolCall.input,
          success: result.success,
          output: result.output,
          classification: tool?.params.classifyAction?.(toolCall.input, result),
        })
      }
    }
    this.loopDetector.recordStep(step, executions)
  }

  private buildAssistantContent(
    reasoningText: string,
    text: string,
    toolCalls: ToolCall[],
  ): AssistantContent {
    const content: AssistantContent = []
    if (reasoningText) {
      content.push({ type: "reasoning", text: reasoningText })
    }
    if (text) {
      content.push({ type: "text", text })
    }
    for (const tool_call of toolCalls) {
      content.push({
        type: "tool-call",
        toolName: tool_call.toolName,
        input: tool_call.input,
        toolCallId: tool_call.toolCallId,
      })
    }
    return content
  }

  private captureStepError(error: unknown): string {
    const message = getErrorMessage(error)
    let isAborted = false
    if (error instanceof Error && error.name === "AbortError") {
      isAborted = true
    }
    this.stateManager.setError(message)
    this.stateManager.setFinishReason(isAborted ? "abort" : "error")

    return message
  }

  private appendToolCallErrors(toolCalls: ToolCall[], errorMessage: string) {
    if (toolCalls.length === 0) return

    const msgs: ToolModelMessage[] = toolCalls.map((toolCall) => ({
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: toolCall.toolCallId,
          toolName: toolCall.toolName,
          output: {
            type: "error-text",
            value: errorMessage,
          },
        },
      ],
    }))
    this.registerMessage(msgs)
  }

  private updateToolResults(result: ToolResultComplete) {
    const msg: ToolModelMessage = {
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: result.toolCallId,
          toolName: result.toolName,
          output: {
            type: result.success ? "text" : "error-text",
            value: result.output,
          },
        },
      ],
    }

    this.registerMessage(msg)
    this.stateManager.incrementUsage({
      ...result.usage,
      modelId: this.modelId,
    })
  }

  private appendBadToolNames(data: { toolCallId: string; toolName: string }[]) {
    const msgs: ToolModelMessage[] = data.map((item) => ({
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: item.toolCallId,
          toolName: item.toolName,
          output: {
            type: "error-text",
            value: `Invalid tool name: ${item.toolName}`,
          },
        },
      ],
    }))
    this.registerMessage(msgs)
  }

  private async *maybeCompressWithEvents(
    inputTokens: number,
    abortSignal: AbortSignal,
  ): AsyncGenerator<AgentChunk<TCustomChunk>, void, unknown> {
    if (
      abortSignal.aborted ||
      this.stateManager.status === "error" ||
      this.stateManager.status === "paused"
    ) {
      return
    }
    const consumption = this.contextManager.getConsumption(inputTokens)
    if (!consumption.exceeded) {
      return
    }

    const compactionId = uuidv4()
    const runId = this.ensureRunId()
    yield this.buildEvent({
      type: streamEvents.contextCompaction,
      compactionId,
      status: "started",
    })

    const didCompress = await this.contextManager.maybeCompress(
      this.stateManager,
      inputTokens,
      abortSignal,
      runId,
    )

    yield this.buildEvent({
      type: streamEvents.contextCompaction,
      compactionId,
      status: "completed",
    })

    if (didCompress) {
      this.persistence?.registerMessage([
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: compactionId,
              toolName: "contextCompaction",
              input: {},
            },
          ],
        },
        {
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId: compactionId,
              toolName: "contextCompaction",
              output: {
                type: "text",
                value: "Context automatically compacted",
              },
            },
          ],
        },
      ])
    }
  }

  public injectContextNote(text: string) {
    this.registerMessage(contextNote(text))
  }

  private modelMessages(): ModelMessage[] {
    return withoutSohiziProviderOptions(this.stateManager.getState().messages)
  }

  private registerMessage(
    message: ModelMessage | ModelMessage[],
    stateOnly: boolean = false,
  ) {
    const messages = Array.isArray(message) ? message : [message]
    this.stateManager.appendMessages(messages)
    if (!stateOnly) {
      this.persistence?.registerMessage(messages)
    }
  }

  private buildEvent(
    chunk:
      | LlmChunk
      | ToolResultComplete
      | ProgressUpdate
      | TCustomChunk
      | AgentChunk<TCustomChunk>,
  ): AgentChunk<TCustomChunk> {
    return {
      ...(chunk as object),
      name: this.name,
      runId: this.ensureRunId(),
    } as AgentChunk<TCustomChunk>
  }

  private buildErrorEvent(error: string): AgentChunk<TCustomChunk> {
    return this.buildEvent({
      type: streamEvents.error,
      error,
    })
  }

  private buildUsageEvent(): AgentChunk<TCustomChunk> {
    const usage = this.stateManager.getState().usage
    return this.buildEvent({
      type: streamEvents.usage,
      usage: usage ?? this.emptyUsage(),
      latestRunUsage: this.stateManager.getState().latestRunUsage,
    })
  }

  private emptyUsage(): TokenUsage {
    return {
      input: 0,
      output: 0,
      reasoning: 0,
      cached: 0,
      total: 0,
      modelId: this.modelId,
      cost: 0,
    }
  }

  private ensureRunId(): string {
    if (!this.runId) {
      this.runId = this.initialRunId ?? uuidv4()
    }
    return this.runId
  }
}

export type { AgentChunk, AgentConfig, AgentHooks, LlmStreamRunner }
