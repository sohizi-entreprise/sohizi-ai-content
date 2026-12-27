import type { LlmStreamRunner } from "@/agent/runtime"
import type { AgentState, TokenUsage } from "@/type"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfVideoSkillName } from "@/hf-videos/catalog/skills"
import { saveToolOutputArtifacts } from "@/hf-videos/features/artifacts/service"
import { createHfLlmRunner, createHfStepSummarizer, type HfPayer } from "../llm"
import { HarnessAgentLoop, type LoopHooks } from "../runtime/agent-loop"
import { HarnessCompactor, type ArtifactBatchSaver } from "../runtime/compactor"
import type { HarnessEventBus } from "../runtime/event-bus"
import type { JobManager } from "../runtime/job-manager"
import type { StepSummarizerFn } from "../runtime/summarizer"
import type { TaskScheduler } from "../runtime/task-scheduler"
import {
  buildAgentToolsForRole,
  type HfVideoAgentContext,
  type ReceiptHolder,
} from "../tools"
import { buildStableAgentSystemPrompt } from "./context"
import { getHfAgentDefinition, type HfAgentDefinition } from "./registry"

export interface CreateHarnessAgentOptions {
  agentName: HfVideoAgentName
  taskId?: string | null
  projectId: string
  conversationId?: string | null
  payer: HfPayer
  runId?: string
  initialState?: AgentState | null
  extraSkills?: readonly HfVideoSkillName[]
  context: HfVideoAgentContext
  eventBus: HarnessEventBus
  scheduler?: TaskScheduler
  jobManager?: JobManager
  receiptHolder?: ReceiptHolder
  hooks?: LoopHooks<HfVideoAgentContext>
  directorModelOverride?: string
  createLlmRunner?: (info: {
    agent: HfVideoAgentName
    taskId?: string
    definition: HfAgentDefinition
    modelId: string
  }) => LlmStreamRunner
  saveArtifacts?: ArtifactBatchSaver
  summarizer?: StepSummarizerFn
  onUsageRecorded?: (key: string, usage: TokenUsage) => void
}

/** The model picked in the chat applies to the Director only. */
export function resolveAgentModelId(options: {
  agent: HfVideoAgentName
  configuredModel: string
  directorModelOverride?: string
}): string {
  const { agent, configuredModel, directorModelOverride } = options
  const override = agent === "director" && directorModelOverride?.trim()
  return override || configuredModel
}

export function createHarnessAgent(options: CreateHarnessAgentOptions): {
  loop: HarnessAgentLoop<HfVideoAgentContext>
  definition: HfAgentDefinition
  modelId: string
} {
  const definition = getHfAgentDefinition(options.agentName)

  const modelId = resolveAgentModelId({
    agent: options.agentName,
    configuredModel: definition.model,
    directorModelOverride: options.directorModelOverride,
  })
  const scope = {
    ...options.payer,
    metadata: {
      hfProjectId: options.projectId,
      hfConversationId: options.conversationId ?? null,
      hfRunId: options.runId ?? null,
      agent: options.agentName,
      ...(options.taskId ? { taskId: options.taskId } : {}),
    },
  }
  const llmRunner =
    options.createLlmRunner?.({
      agent: options.agentName,
      ...(options.taskId ? { taskId: options.taskId } : {}),
      definition,
      modelId,
    }) ?? createHfLlmRunner({ modelId, definition, scope })

  const { tools, readOnlyToolNames, afterWritesToolNames } =
    buildAgentToolsForRole({
      agentName: options.agentName,
      projectId: options.projectId,
      payer: options.payer,
      recordedToolCalls: options.context.recordedToolCalls,
      scheduler: options.scheduler,
      jobManager: options.jobManager,
      receiptHolder: options.receiptHolder,
    })

  const summarize = options.summarizer ?? createHfStepSummarizer(scope)
  const summarizer: StepSummarizerFn = async (input) => {
    const result = await summarize(input)
    if (result?.usage) options.onUsageRecorded?.("summarizer", result.usage)
    return result
  }

  const defaultSaveArtifacts: ArtifactBatchSaver = (items) =>
    saveToolOutputArtifacts({
      projectId: options.projectId,
      conversationId: options.conversationId ?? null,
      items,
    })

  const compactor = new HarnessCompactor({
    contextWindow: definition.contextWindow,
    compactAt: definition.compactAt,
    saveArtifacts: options.saveArtifacts ?? defaultSaveArtifacts,
    summarizer,
    getOpenTasksSummary: () => options.scheduler?.formatOpenTasksDigest() ?? "",
  })

  const systemPrompt = buildStableAgentSystemPrompt(
    options.agentName,
    options.extraSkills,
  )

  const loop = new HarnessAgentLoop<HfVideoAgentContext>({
    name: options.agentName,
    taskId: options.taskId ?? null,
    systemPrompt,
    initialState: options.initialState,
    modelId,
    maxSteps: definition.maxSteps,
    llmRunner,
    tools,
    readOnlyToolNames,
    afterWritesToolNames,
    imageResults: definition.vision?.imageResults ?? "none",
    context: options.context,
    eventBus: options.eventBus,
    compactor,
    hooks: options.hooks,
  })

  return { loop, definition, modelId }
}
