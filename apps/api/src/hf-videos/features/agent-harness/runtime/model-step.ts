import type { AssistantContent, ModelMessage, ToolSet } from "ai"
import type { z } from "zod"
import {
  estimateInputTokens,
  streamEvents,
  withoutSohiziProviderOptions,
  type AgentStateManager,
  type BaseTool,
  type LlmStreamRunner,
  type ToolCall,
  type ToolCallExecutionInput,
} from "@/agent/runtime"
import type { CompleteReason, TokenUsage } from "@/type"
import { InsufficientCreditsError } from "@/features/billing/errors"
import { getErrorMessage } from "@/utils/get-error-message"
import { v4 as uuidv4 } from "uuid"
import type { ScopedAgentEmitter } from "./event-bus"
import {
  StepToolExecutor,
  type OrderedToolExecutionOutcome,
} from "./tool-executor"
import type { ImageResultMode } from "./image-results"

const DEFAULT_OUTPUT_TOKEN_ESTIMATE = 1536
const DRAFT_STATUS_INTERVAL_MS = 2000

export type ModelStepOptions<TContext> = {
  step: number
  modelId: string
  llmRunner: LlmStreamRunner
  toolsByName: ReadonlyMap<string, BaseTool<z.ZodType, TContext>>
  toolSchemas: ToolSet | undefined
  readOnlyToolNames: ReadonlySet<string>
  afterWritesToolNames?: ReadonlySet<string>
  imageResults?: ImageResultMode
  disableTools?: boolean
  context: TContext
  state: AgentStateManager
  artifacts: Map<string, unknown>
  abortSignal: AbortSignal
  emitter: ScopedAgentEmitter
  reasoningStatusMessage?: string
}

export type ModelStepResult = {
  stepText: string
  reasoningText: string
  finishReason: CompleteReason
  stepError: string | null
  /** What was thrown, when the step failed that way. */
  cause?: unknown
  usage: TokenUsage | null
  toolOutcomes: OrderedToolExecutionOutcome[]
  loopInputs: ToolCallExecutionInput[]
  hadToolCalls: boolean
}

function buildAssistantContent(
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
  for (const call of toolCalls) {
    content.push({
      type: "tool-call",
      toolCallId: call.toolCallId,
      toolName: call.toolName,
      input: call.input,
    })
  }
  return content
}

export async function executeModelStep<TContext>(
  options: ModelStepOptions<TContext>,
): Promise<ModelStepResult> {
  const runId = uuidv4()
  const disableTools = options.disableTools === true
  const stateMessages: ModelMessage[] = withoutSohiziProviderOptions(
    options.state.getState().messages,
  )

  const executor = new StepToolExecutor<TContext>({
    toolsByName: options.toolsByName,
    readOnlyToolNames: options.readOnlyToolNames,
    afterWritesToolNames: options.afterWritesToolNames,
    imageResults: options.imageResults,
    context: options.context,
    state: options.state,
    artifacts: options.artifacts,
    abortSignal: options.abortSignal,
    runId,
    emitter: options.emitter,
  })

  const draftNameByCallId = new Map<string, string>()
  let lastDraftStatusAt = 0
  let sentReasoningStatus = false
  let prevCumulativeText = ""
  let stepText = ""
  let reasoningText = ""
  let finishReason: CompleteReason = "other"
  let stepError: string | null = null
  let stepUsage: TokenUsage | null = null
  let assistantRegistered = false

  const registerAssistantOnce = () => {
    if (assistantRegistered) return
    assistantRegistered = true
    const content = buildAssistantContent(
      reasoningText,
      stepText,
      executor.toolCalls,
    )
    if (content.length > 0) {
      options.state.appendMessages([{ role: "assistant", content }])
    }
  }

  try {
    const stream = options.llmRunner(
      {
        messages: stateMessages,
        tools: disableTools ? undefined : options.toolSchemas,
        disableTools,
        estimatedInputTokens: estimateInputTokens(stateMessages, 1.05),
        estimatedOutputTokens: DEFAULT_OUTPUT_TOKEN_ESTIMATE,
      },
      {
        signal: options.abortSignal,
        runId,
      },
    )

    for await (const chunk of stream) {
      switch (chunk.type) {
        case streamEvents.textDelta: {
          const delta = chunk.text.startsWith(prevCumulativeText)
            ? chunk.text.slice(prevCumulativeText.length)
            : chunk.text
          prevCumulativeText = chunk.text
          stepText = chunk.text
          if (delta) {
            options.emitter.textDelta(delta)
          }
          break
        }

        case streamEvents.reasoningDelta:
          reasoningText = chunk.text
          if (!sentReasoningStatus && options.reasoningStatusMessage) {
            sentReasoningStatus = true
            options.emitter.status(options.reasoningStatusMessage)
          }
          break

        case streamEvents.toolCallStart:
          if (disableTools) break
          draftNameByCallId.set(chunk.toolCallId, chunk.toolName)
          lastDraftStatusAt = Date.now()
          options.emitter.status(`Drafting ${chunk.toolName}…`)
          break

        case streamEvents.toolCallDelta: {
          if (disableTools) break
          const now = Date.now()
          const draftName = draftNameByCallId.get(chunk.toolCallId)
          if (
            draftName &&
            now - lastDraftStatusAt >= DRAFT_STATUS_INTERVAL_MS
          ) {
            lastDraftStatusAt = now
            const kb = (chunk.input.length / 1024).toFixed(1)
            options.emitter.status(`Drafting ${draftName} (${kb} KB)…`)
          }
          break
        }

        case streamEvents.toolCallEnd:
          draftNameByCallId.delete(chunk.toolCallId)
          break

        case streamEvents.toolCall:
          if (disableTools) break
          draftNameByCallId.delete(chunk.toolCallId)
          executor.enqueueStreamingCall(chunk)
          break

        case streamEvents.error:
          if (!options.abortSignal.aborted) {
            stepError = chunk.error
          }
          break

        case streamEvents.complete: {
          stepUsage = chunk.usage
          options.state.recordModelStepUsage(chunk.usage)
          if (chunk.vendor) {
            options.state.recordVendor(chunk.vendor)
          }
          finishReason =
            options.abortSignal.aborted && chunk.finishReason === "error"
              ? "abort"
              : chunk.finishReason
          stepText = chunk.text || stepText
          reasoningText = chunk.reasoningText ?? reasoningText
          if (finishReason === "error") {
            stepError = chunk.error ?? stepError ?? "Unknown model error"
          }
          break
        }

        default:
          break
      }
    }

    registerAssistantOnce()

    if (options.abortSignal.aborted || finishReason === "abort") {
      finishReason = "abort"
      if (executor.callCount > 0) {
        const abortedMsgs = executor.buildAbortedToolMessages(
          "Tool call was cancelled because the run was aborted.",
        )
        options.state.appendMessages(abortedMsgs)
      }
      options.state.setFinishReason("abort")
      options.state.finishRun()
      return {
        stepText,
        reasoningText,
        finishReason: "abort",
        stepError: null,
        usage: stepUsage,
        toolOutcomes: [],
        loopInputs: [],
        hadToolCalls: executor.callCount > 0,
      }
    }

    if (stepError) {
      if (executor.callCount > 0) {
        options.state.appendMessages(
          executor.buildAbortedToolMessages(
            `Tool call skipped because the model step failed: ${stepError}`,
          ),
        )
      }
      options.state.setError(stepError)
      options.state.setFinishReason("error")
      return {
        stepText,
        reasoningText,
        finishReason: "error",
        stepError,
        usage: stepUsage,
        toolOutcomes: [],
        loopInputs: [],
        hadToolCalls: executor.callCount > 0,
      }
    }

    if (executor.callCount > 0) {
      const { outcomes, toolMessages, imageMessage, loopInputs } =
        await executor.finalizeAndAwaitAll()
      options.state.appendMessages(
        imageMessage ? [...toolMessages, imageMessage] : toolMessages,
      )
      options.state.setFinishReason(finishReason)
      return {
        stepText,
        reasoningText,
        finishReason,
        stepError: null,
        usage: stepUsage,
        toolOutcomes: outcomes,
        loopInputs,
        hadToolCalls: true,
      }
    }

    options.state.setFinishReason(finishReason)
    return {
      stepText,
      reasoningText,
      finishReason,
      stepError: null,
      usage: stepUsage,
      toolOutcomes: [],
      loopInputs: [],
      hadToolCalls: false,
    }
  } catch (err) {
    registerAssistantOnce()
    if (options.abortSignal.aborted) {
      if (executor.callCount > 0) {
        options.state.appendMessages(
          executor.buildAbortedToolMessages(
            "Tool call was cancelled because the run was aborted.",
          ),
        )
      }
      options.state.setFinishReason("abort")
      options.state.finishRun()
      return {
        stepText,
        reasoningText,
        finishReason: "abort",
        stepError: null,
        usage: stepUsage,
        toolOutcomes: [],
        loopInputs: [],
        hadToolCalls: executor.callCount > 0,
      }
    }

    // The original message names the organization, which nobody needs to read.
    const message =
      err instanceof InsufficientCreditsError
        ? "Out of credits"
        : getErrorMessage(err, "Model step failed")
    if (executor.callCount > 0) {
      options.state.appendMessages(
        executor.buildAbortedToolMessages(
          `Tool call skipped because the model step failed: ${message}`,
        ),
      )
    }
    options.state.setError(message)
    options.state.setFinishReason("error")
    return {
      stepText,
      reasoningText,
      finishReason: "error",
      stepError: message,
      cause: err,
      usage: stepUsage,
      toolOutcomes: [],
      loopInputs: [],
      hadToolCalls: executor.callCount > 0,
    }
  }
}
