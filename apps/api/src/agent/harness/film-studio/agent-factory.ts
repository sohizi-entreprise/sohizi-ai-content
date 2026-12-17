import {
  getResolvedTextModel,
  type ResolvedTextModel,
} from "@/features/models/repo"
import { Agent, type Persistence } from "@/agent/runtime"
import {
  createBilledContextSummarizer,
  createBilledLlmStreamRunner,
  isAbortedByUser,
  type ModelConfig,
} from "./llm-client"
import {
  getAgentDefinition,
  type AgentDefinition,
  type AgentName,
} from "./agent-registry"
import type { Session } from "./session"
import { drizzleContextArtifactStore } from "./context-artifacts"
import { createFilmStudioJobsHook } from "./hooks/jobs-hook"
import { createFilmStudioTodosHook } from "./hooks/todos-hook"
import { observeToolExecution } from "./tracing"
import { getTool } from "./tools/tool-registry"

const DEFAULT_CONTEXT_WINDOW = 300_000

export type CreateAgentFromDefinitionOptions = {
  agentName: AgentName
  session: Session
  model?: ResolvedTextModel
  systemPrompt?: string
  buildSystemPrompt?: (
    baseSystemPrompt: string,
    definition: AgentDefinition,
  ) => string
  persistence?: Persistence
  modelConfig?: Partial<ModelConfig>
}

export async function createAgentFromDefinition(
  options: CreateAgentFromDefinitionOptions,
): Promise<Agent<Session>> {
  const { agentName, session, persistence } = options

  const definition = getAgentDefinition(agentName)
  if (!definition) {
    throw new Error(`Agent definition not found: ${agentName}`)
  }

  const model =
    options.model ?? (await getResolvedTextModel(definition.modelId))
  if (!model) {
    throw new Error(
      `Model not found for agent ${agentName}: ${definition.modelId}`,
    )
  }

  const systemPrompt = options.buildSystemPrompt
    ? options.buildSystemPrompt(definition.baseSystemPrompt, definition)
    : (options.systemPrompt ?? definition.baseSystemPrompt)

  const mergedModelConfig: ModelConfig = {
    ...definition.modelConfig,
    ...options.modelConfig,
  }

  return new Agent<Session>({
    name: definition.name,
    systemPrompt,
    modelId: model.id,
    context: session,
    runId: session.runId,
    tools: definition.tools,
    toolLookup: getTool,
    llmRunner: createBilledLlmStreamRunner({
      model,
      modelConfig: mergedModelConfig,
      session,
    }),
    persistence,
    maxContextTokens: model.contextWindow ?? DEFAULT_CONTEXT_WINDOW,
    contextThreshold: definition.contextThreshold,
    summarizeRunner: createBilledContextSummarizer({
      session,
      summaryModelId: definition.summaryModelId,
    }),
    artifactStore: drizzleContextArtifactStore,
    artifactScope: {
      projectId: session.projectId,
      conversationId: session.conversationId ?? null,
      sessionId: session.id,
    },
    hooks: [createFilmStudioJobsHook(), createFilmStudioTodosHook()],
    observeToolExecution,
    isAbortedByUser,
  })
}
