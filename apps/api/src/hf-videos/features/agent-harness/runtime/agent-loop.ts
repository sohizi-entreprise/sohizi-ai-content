import type { ModelMessage, ToolSet } from "ai"
import type { z } from "zod"
import {
  AgentStateManager,
  contextNote,
  estimateInputTokens,
  formatLoopStopNote,
  formatLoopWarningNote,
  getToolSchemas,
  LoopDetector,
  restoreSessionMessages,
  type BaseTool,
  type LlmStreamRunner,
  type LoopDetectorConfig,
} from "@/agent/runtime"
import type { AgentState, TokenUsage } from "@/type"
import { HarnessEventBus, type ScopedAgentEmitter } from "./event-bus"
import type { ImageResultMode } from "./image-results"
import { executeModelStep, type ModelStepResult } from "./model-step"

export interface StepCompactor {
  maybeCompact(input: {
    state: AgentStateManager
    inputTokens: number
    abortSignal: AbortSignal
    emitter: ScopedAgentEmitter
  }): Promise<boolean>
}

export type LoopIdleDecision =
  | { action: "exit"; finalTextOverride?: string }
  | { action: "wake"; contextNote: string }

export type LoopHookContext<TContext> = {
  step: number
  context: TContext
  state: AgentStateManager
  abortSignal: AbortSignal
  emitter: ScopedAgentEmitter
  injectContextNote: (note: string) => void
}

export type LoopHooks<TContext> = {
  beforeStep?: (ctx: LoopHookContext<TContext>) => Promise<void> | void
  afterStep?: (
    ctx: LoopHookContext<TContext> & { stepResult: ModelStepResult },
  ) => Promise<{ stopLoop?: boolean; finalTextOverride?: string } | void>
  onIdle?: (
    ctx: LoopHookContext<TContext> & { lastStepText: string },
  ) => Promise<LoopIdleDecision> | LoopIdleDecision
  onFinally?: (ctx: {
    context: TContext
    state: AgentStateManager
  }) => Promise<void> | void
}

export type HarnessAgentLoopConfig<TContext> = {
  name: string
  taskId?: string | null
  systemPrompt: string
  initialState?: AgentState | null
  modelId: string
  llmRunner: LlmStreamRunner
  tools: ReadonlyArray<BaseTool<z.ZodType, TContext>>
  readOnlyToolNames?: ReadonlySet<string>
  afterWritesToolNames?: ReadonlySet<string>
  imageResults?: ImageResultMode
  context: TContext
  maxSteps: number
  compactor?: StepCompactor
  loopDetectorConfig?: LoopDetectorConfig
  eventBus?: HarnessEventBus
  hooks?: LoopHooks<TContext>
  reasoningStatusMessage?: string
}

export type HarnessAgentLoopResult = {
  status: "done" | "aborted" | "error"
  finalText: string
  fullText: string
  stepsExecuted: number
  error: string | null
  /** What the failing step threw, if it threw. */
  cause?: unknown
  finishReason: AgentState["finishReason"]
  usage: TokenUsage | null
  state: AgentState
}

function deriveReadOnlyTools<TContext>(
  tools: ReadonlyArray<BaseTool<z.ZodType, TContext>>,
  explicit?: ReadonlySet<string>,
): ReadonlySet<string> {
  if (explicit) return explicit
  const set = new Set<string>()
  for (const tool of tools) {
    const classify = tool.params.classifyAction
    if (!classify) continue
    try {
      const probe = classify({} as never, { success: true, output: "" })
      if (probe.category === "read") {
        set.add(tool.params.name)
      }
    } catch {
      // Tool classifier inspects input; treat as non-read-only unless explicitly listed.
    }
  }
  return set
}

export class HarnessAgentLoop<TContext = unknown> {
  public readonly stateManager: AgentStateManager
  public readonly artifacts = new Map<string, unknown>()
  private readonly config: HarnessAgentLoopConfig<TContext>
  private readonly toolsByName = new Map<
    string,
    BaseTool<z.ZodType, TContext>
  >()
  private readonly toolSchemas: ToolSet | undefined
  private readonly readOnlyToolNames: ReadonlySet<string>
  private readonly loopDetector: LoopDetector
  private readonly emitter: ScopedAgentEmitter

  constructor(config: HarnessAgentLoopConfig<TContext>) {
    this.config = config
    this.stateManager = new AgentStateManager()
    for (const tool of config.tools) {
      this.toolsByName.set(tool.params.name, tool)
    }
    this.toolSchemas =
      config.tools.length > 0 ? getToolSchemas(config.tools) : undefined
    this.readOnlyToolNames = deriveReadOnlyTools(
      config.tools,
      config.readOnlyToolNames,
    )
    this.loopDetector = new LoopDetector(config.loopDetectorConfig)
    const bus = config.eventBus ?? new HarnessEventBus()
    this.emitter = bus.scope(config.name, config.taskId ?? null)
  }

  injectContextNote(text: string): void {
    if (!text.trim()) return
    this.stateManager.appendMessages([contextNote(text)])
  }

  async run(
    inputMessages: ModelMessage | ModelMessage[],
    abortSignal: AbortSignal,
  ): Promise<HarnessAgentLoopResult> {
    this.initializeState(this.config.systemPrompt, this.config.initialState)
    this.loopDetector.reset()

    const initialBatch = Array.isArray(inputMessages)
      ? inputMessages
      : [inputMessages]
    if (initialBatch.length > 0) {
      this.stateManager.appendMessages(initialBatch)
    }

    let fullText = ""
    let lastStepText = ""
    let finalTextOverride: string | undefined
    let stepsExecuted = 0
    let cause: unknown
    let prevTodosSnapshot = JSON.stringify(this.stateManager.todos)

    const emitTodosIfChanged = () => {
      if (this.config.taskId) return
      const nextSnapshot = JSON.stringify(this.stateManager.todos)
      if (nextSnapshot !== prevTodosSnapshot) {
        prevTodosSnapshot = nextSnapshot
        this.emitter.raw({
          type: "todos-updated",
          todos: [...this.stateManager.todos],
        })
      }
    }

    try {
      for (let step = 1; step <= this.config.maxSteps; step++) {
        if (abortSignal.aborted) {
          this.stateManager.setFinishReason("abort")
          this.stateManager.finishRun()
          break
        }

        const hookCtx: LoopHookContext<TContext> = {
          step,
          context: this.config.context,
          state: this.stateManager,
          abortSignal,
          emitter: this.emitter,
          injectContextNote: (note) => this.injectContextNote(note),
        }

        await this.config.hooks?.beforeStep?.(hookCtx)

        if (this.config.compactor) {
          const estimated = estimateInputTokens(
            this.stateManager.getState().messages,
            1.1,
          )
          await this.config.compactor.maybeCompact({
            state: this.stateManager,
            inputTokens: estimated,
            abortSignal,
            emitter: this.emitter,
          })
        }

        stepsExecuted = step
        const stepResult = await executeModelStep({
          step,
          modelId: this.config.modelId,
          llmRunner: this.config.llmRunner,
          toolsByName: this.toolsByName,
          toolSchemas: this.toolSchemas,
          readOnlyToolNames: this.readOnlyToolNames,
          afterWritesToolNames: this.config.afterWritesToolNames,
          imageResults: this.config.imageResults,
          context: this.config.context,
          state: this.stateManager,
          artifacts: this.artifacts,
          abortSignal,
          emitter: this.emitter,
          reasoningStatusMessage: this.config.reasoningStatusMessage,
        })

        if (stepResult.stepText) {
          lastStepText = stepResult.stepText
          fullText += stepResult.stepText
        }

        emitTodosIfChanged()

        if (abortSignal.aborted || stepResult.finishReason === "abort") {
          this.stateManager.setFinishReason("abort")
          this.stateManager.finishRun()
          break
        }

        if (stepResult.stepError) {
          cause = stepResult.cause
          break
        }

        const afterDecision = await this.config.hooks?.afterStep?.({
          ...hookCtx,
          stepResult,
        })
        emitTodosIfChanged()

        if (afterDecision?.finalTextOverride !== undefined) {
          finalTextOverride = afterDecision.finalTextOverride
        }
        if (afterDecision?.stopLoop) {
          this.stateManager.finishRun()
          break
        }

        if (stepResult.hadToolCalls) {
          this.loopDetector.recordStep(step, stepResult.loopInputs)
          const verdict = this.loopDetector.evaluate(step)

          if (verdict.action === "stop") {
            if (!this.config.taskId && !abortSignal.aborted) {
              this.injectContextNote(formatLoopStopNote(verdict))
              const closing = await executeModelStep({
                step: step + 1,
                modelId: this.config.modelId,
                llmRunner: this.config.llmRunner,
                toolsByName: this.toolsByName,
                toolSchemas: this.toolSchemas,
                readOnlyToolNames: this.readOnlyToolNames,
                disableTools: true,
                context: this.config.context,
                state: this.stateManager,
                artifacts: this.artifacts,
                abortSignal,
                emitter: this.emitter,
              })
              if (closing.stepText) {
                lastStepText = closing.stepText
                fullText += closing.stepText
              }
            }
            this.stateManager.finishRun()
            break
          }

          if (verdict.action === "nudge") {
            this.injectContextNote(formatLoopWarningNote(verdict))
          }

          if (this.config.compactor && stepResult.usage?.input) {
            await this.config.compactor.maybeCompact({
              state: this.stateManager,
              inputTokens: stepResult.usage.input,
              abortSignal,
              emitter: this.emitter,
            })
          }
          continue
        }

        // Model finished without calling tools — check if we should sleep for background work
        if (this.config.hooks?.onIdle) {
          const idleDecision = await this.config.hooks.onIdle({
            ...hookCtx,
            lastStepText,
          })
          if (abortSignal.aborted) {
            this.stateManager.setFinishReason("abort")
            this.stateManager.finishRun()
            break
          }
          if (idleDecision.action === "wake") {
            this.injectContextNote(idleDecision.contextNote)
            continue
          }
          if (idleDecision.finalTextOverride !== undefined) {
            finalTextOverride = idleDecision.finalTextOverride
          }
        }

        this.stateManager.finishRun()
        break
      }

      if (this.stateManager.isRunning) {
        this.stateManager.finishRun()
      }
    } finally {
      await this.config.hooks?.onFinally?.({
        context: this.config.context,
        state: this.stateManager,
      })
    }

    const finalState = this.stateManager.getState()
    const isAborted = abortSignal.aborted || finalState.finishReason === "abort"
    const isError = !isAborted && finalState.status === "error"

    return {
      status: isAborted ? "aborted" : isError ? "error" : "done",
      finalText: finalTextOverride ?? (lastStepText || fullText),
      fullText: finalTextOverride ?? fullText,
      stepsExecuted,
      error: finalState.error,
      ...(cause === undefined ? {} : { cause }),
      finishReason: finalState.finishReason,
      usage: this.stateManager.usageThisRun,
      state: finalState,
    }
  }

  private initializeState(
    systemPrompt: string,
    initialState?: AgentState | null,
  ): void {
    if (initialState && initialState.messages.length > 0) {
      this.stateManager.setState({
        ...initialState,
        status: "idle",
        error: null,
        finishReason: null,
        jobs: initialState.jobs ?? [],
        todos: initialState.todos ?? [],
        latestRunUsage: initialState.latestRunUsage ?? null,
        messages: restoreSessionMessages(systemPrompt, initialState.messages),
      })
    } else {
      this.stateManager.setState({
        messages: [{ role: "system", content: systemPrompt }],
        finishReason: null,
        error: null,
        status: "idle",
        todos: initialState?.todos ?? [],
        jobs: initialState?.jobs ?? [],
        usage: initialState?.usage ?? null,
        latestRunUsage: null,
      })
    }
    this.stateManager.startRun()
  }
}
