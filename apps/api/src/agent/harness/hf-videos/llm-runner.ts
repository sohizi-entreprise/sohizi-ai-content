import { streamText, type LanguageModel } from "ai"
import {
  streamEvents,
  type LlmChunk,
  type LlmStreamRunner,
} from "@/agent/runtime"
import type { CompleteReason, TokenUsage } from "@/type"
import { getErrorMessage } from "@/utils/get-error-message"

export type LanguageModelRunnerOptions = {
  model: LanguageModel
  modelId: string
  providerOptions?: Record<
    string,
    Record<
      string,
      string | number | boolean | Record<string, string | number | boolean>
    >
  >
}

/**
 * A lightweight, billing-free `LlmStreamRunner` backed directly by an AI SDK
 * `LanguageModel`. Ideal for standalone harnesses (like hf-videos), local dev,
 * and unit tests.
 */
export function createLanguageModelStreamRunner(
  options: LanguageModelRunnerOptions,
): LlmStreamRunner {
  const { model, modelId, providerOptions } = options

  return async function* (
    input,
    { signal },
  ): AsyncGenerator<LlmChunk, void, unknown> {
    let finishReason: CompleteReason = "other"
    let error: string | undefined
    let text = ""
    let reasoningText = ""
    let toolDeltaBuffered = ""
    let usage: TokenUsage = {
      input: 0,
      output: 0,
      reasoning: 0,
      cached: 0,
      total: 0,
      modelId,
      cost: 0,
    }

    try {
      const result = streamText({
        model,
        messages: input.messages,
        tools: input.disableTools ? undefined : input.tools,
        abortSignal: signal,
        ...(providerOptions ? { providerOptions } : {}),
      })

      for await (const part of result.fullStream) {
        switch (part.type) {
          case "text-delta":
            text += part.text
            yield {
              type: streamEvents.textDelta,
              text,
            }
            break
          case "reasoning-delta":
            reasoningText += part.text
            yield {
              type: streamEvents.reasoningDelta,
              text: reasoningText,
            }
            break
          case "tool-input-start":
            toolDeltaBuffered = ""
            yield {
              type: streamEvents.toolCallStart,
              toolCallId: part.id,
              toolName: part.toolName,
              input: "",
            }
            break
          case "tool-input-delta":
            toolDeltaBuffered += part.delta
            yield {
              type: streamEvents.toolCallDelta,
              toolCallId: part.id,
              input: toolDeltaBuffered,
            }
            break
          case "tool-input-end":
            yield {
              type: streamEvents.toolCallEnd,
              toolCallId: part.id,
            }
            break
          case "tool-call":
            yield {
              type: streamEvents.toolCall,
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              input: part.input as unknown,
            }
            break
          case "abort":
            if (finishReason !== "error") {
              finishReason = "abort"
            }
            break
          case "error":
            if (signal.aborted) {
              finishReason = "abort"
              break
            }
            error = getErrorMessage(part.error)
            finishReason = "error"
            yield {
              type: streamEvents.error,
              error,
            }
            break
          default:
            break
        }
      }

      if (finishReason === "abort" || signal.aborted) {
        finishReason = "abort"
        error = undefined
      } else {
        const [tokenUsage, finish] = await Promise.all([
          result.usage,
          result.finishReason,
        ])
        finishReason = finish
        usage = {
          input: tokenUsage.inputTokens || 0,
          output: tokenUsage.outputTokens || 0,
          reasoning: tokenUsage.outputTokenDetails?.reasoningTokens || 0,
          cached: tokenUsage.inputTokenDetails?.cacheReadTokens || 0,
          total: tokenUsage.totalTokens || 0,
          modelId,
          cost: 0,
        }
      }
    } catch (e) {
      if (signal.aborted) {
        finishReason = "abort"
        error = undefined
      } else {
        error = getErrorMessage(e)
        finishReason = "error"
        yield {
          type: streamEvents.error,
          error,
        }
      }
    } finally {
      yield {
        type: streamEvents.complete,
        text,
        finishReason,
        error,
        usage,
        reasoningText,
      }
    }
  }
}
