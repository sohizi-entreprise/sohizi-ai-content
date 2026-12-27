import type { ContextSummarizerRunner, LlmStreamRunner } from "@/agent/runtime"
import {
  createBilledContextSummarizer as createContextSummarizer,
  createBilledLlmStreamRunner as createLlmStreamRunner,
  type LlmBillingScope,
  type ModelConfig,
} from "@/features/ai/llm/client"
import type { ResolvedTextModel } from "@/features/models/repo"
import type { Session } from "./session"

export * from "@/features/ai/llm/client"

function sessionScope(session: Session): LlmBillingScope {
  return {
    organizationId: session.organizationId,
    userId: session.userId,
    metadata: {
      sessionId: session.id,
      conversationId: session.conversationId,
      conversationRunId: session.runId,
    },
  }
}

/** The shared billed runner, charged to the session's organization. */
export function createBilledLlmStreamRunner(options: {
  model: ResolvedTextModel
  modelConfig: ModelConfig
  session: Session
}): LlmStreamRunner {
  const { model, modelConfig, session } = options
  return createLlmStreamRunner({
    model,
    modelConfig,
    scope: sessionScope(session),
  })
}

/** The shared billed summarizer, charged to the session's organization. */
export function createBilledContextSummarizer(options: {
  session: Session
  summaryModelId: string
}): ContextSummarizerRunner {
  const { session, summaryModelId } = options
  return createContextSummarizer({
    resolveModel: () => session.resolveModel(summaryModelId),
    scope: sessionScope(session),
  })
}
