import { randomUUID } from "node:crypto"
import type { LlmStreamRunner } from "@/agent/runtime"
import { InsufficientCreditsError } from "@/features/billing/errors"
import {
  createBilledContextSummarizer,
  createBilledLlmStreamRunner,
  type LlmBillingScope,
} from "@/features/ai/llm/client"
import { BadRequest } from "@/features/error"
import {
  getResolvedTextModel,
  type ResolvedTextModel,
} from "@/features/models/repo"
import { HF_MODELS, type HfAgentDefinition } from "./agents/registry"
import {
  STEP_SUMMARIZER_SYSTEM_PROMPT,
  type StepSummarizerFn,
} from "./runtime/summarizer"

/** The organization charged for a model call, and who asked for it. */
export type HfPayer = {
  organizationId: string
  userId: string | null
}

const SUMMARY_OUTPUT_TOKENS = 1400

/** A model from `HF_MODELS`, as the catalog knows it. */
export async function requireHfModel(
  modelId: string,
): Promise<ResolvedTextModel> {
  const model = await getResolvedTextModel(modelId)
  if (!model?.enabled) {
    throw new Error(
      `The model ${modelId} is not in the catalog. Run catalog:populate.`,
    )
  }
  return model
}

/** The model a person picked in the chat. */
export async function assertChatModel(modelId: string): Promise<void> {
  const model = await getResolvedTextModel(modelId)
  if (!model?.enabled || model.pricing?.unit !== "per_1m_tokens") {
    throw new BadRequest(`Unknown model: ${modelId}`)
  }
}

export function createHfLlmRunner(options: {
  modelId: string
  definition: Pick<
    HfAgentDefinition,
    "reasoning" | "maxOutputTokens" | "temperature"
  >
  scope: LlmBillingScope
}): LlmStreamRunner {
  const { modelId, definition, scope } = options
  let runner: LlmStreamRunner | undefined

  return async function* (input, runOptions) {
    runner ??= createBilledLlmStreamRunner({
      model: await requireHfModel(modelId),
      modelConfig: {
        reasoningEffort: definition.reasoning,
        maxOutputTokens: definition.maxOutputTokens,
        temperature: definition.temperature,
      },
      scope,
    })
    yield* runner(input, runOptions)
  }
}

function buildSummaryRequest(input: Parameters<StepSummarizerFn>[0]): string {
  return [
    "Summarize these older working steps while preserving all exact IDs and decisions:",
    "",
    "<older_steps>",
    input.transcript,
    "</older_steps>",
    ...(input.todosSummary
      ? ["", "<active_todos>", input.todosSummary, "</active_todos>"]
      : []),
    ...(input.openTasksSummary
      ? ["", "<delegated_tasks>", input.openTasksSummary, "</delegated_tasks>"]
      : []),
  ].join("\n")
}

export function createHfStepSummarizer(
  scope: LlmBillingScope,
): StepSummarizerFn {
  const summarize = createBilledContextSummarizer({
    resolveModel: () => requireHfModel(HF_MODELS.summarizer),
    modelConfig: {
      reasoningEffort: undefined,
      maxOutputTokens: SUMMARY_OUTPUT_TOKENS,
    },
    scope,
  })

  return async (input) => {
    if (!input.transcript.trim()) return null
    try {
      const result = await summarize({
        systemPrompt: STEP_SUMMARIZER_SYSTEM_PROMPT,
        transcript: buildSummaryRequest(input),
        abortSignal: input.abortSignal,
        runId: randomUUID(),
      })
      if (!result || typeof result === "string") return null
      const summary = result.text.trim()
      return summary ? { summary, usage: result.usage } : null
    } catch (error) {
      // The next model call reports an empty balance; a summary is optional.
      if (!(error instanceof InsufficientCreditsError)) {
        console.error("[hf-videos] could not summarize older steps:", error)
      }
      return null
    }
  }
}
