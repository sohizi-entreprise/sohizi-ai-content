import type { LlmStreamRunner } from "@/agent/runtime"
import type { TokenUsage } from "@/type"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type { HfVideoSkillName } from "@/hf-videos/catalog/skills"
import type { HfPayer } from "../llm"
import type { HfSubAgentSummary, HfToolCallRecord } from "../model"
import type { TurnUsageCollector } from "../persistence"
import type {
  ArtifactBatchSaver,
  HarnessEventBus,
  JobManager,
  ManagedTaskRecord,
  StepSummarizerFn,
  WorkerReceipt,
} from "../runtime"
import { createLiveToolCallRecorder, type ReceiptHolder } from "../tools"
import { buildWorkerInitialUserMessage, type SnapshotLoaderFn } from "./context"
import { createHarnessAgent } from "./create-agent"
import { getHfAgentDefinition, type HfAgentDefinition } from "./registry"

export interface ExecuteWorkerTaskOptions {
  task: ManagedTaskRecord
  signal: AbortSignal
  projectId: string
  conversationId: string
  payer: HfPayer
  runId?: string
  loadSnapshot: SnapshotLoaderFn
  recordedToolCalls: HfToolCallRecord[]
  subAgentSummaries: Map<string, HfSubAgentSummary>
  usageCollector: TurnUsageCollector
  eventBus: HarnessEventBus
  jobManager: JobManager
  createLlmRunner?: (info: {
    agent: HfVideoAgentName
    taskId?: string
    definition: HfAgentDefinition
    modelId: string
  }) => LlmStreamRunner
  saveArtifacts?: ArtifactBatchSaver
  summarizer?: StepSummarizerFn
}

export async function executeWorkerTask(
  options: ExecuteWorkerTaskOptions,
): Promise<{ receipt: WorkerReceipt; usage: TokenUsage | null }> {
  const {
    task,
    signal,
    projectId,
    conversationId,
    payer,
    loadSnapshot,
    recordedToolCalls,
    subAgentSummaries,
    usageCollector,
    eventBus,
    jobManager,
  } = options

  const agentRole = task.agent as Exclude<HfVideoAgentName, "director">
  const def = getHfAgentDefinition(agentRole)
  const workerStartedAt = task.startedAt ?? Date.now()
  const workerToolCalls: HfToolCallRecord[] = []
  const receiptHolder: ReceiptHolder = { taskId: task.id, receipt: null }

  subAgentSummaries.set(task.id, {
    taskId: task.id,
    agent: agentRole,
    label: def.label,
    goal: task.goal,
    status: "running",
    summary: "",
    changed: [],
    toolCalls: workerToolCalls,
    startedAt: workerStartedAt,
    durationMs: 0,
    usage: null,
  })

  const workerSnapshot = await loadSnapshot(projectId)
  const recorder = createLiveToolCallRecorder({
    store: recordedToolCalls,
    localStore: workerToolCalls,
    agent: agentRole,
    taskId: task.id,
    eventBus,
  })

  const { loop: workerLoop } = createHarnessAgent({
    agentName: agentRole,
    taskId: task.id,
    projectId,
    conversationId,
    payer,
    runId: options.runId,
    extraSkills: task.skills as HfVideoSkillName[],
    context: {
      projectId,
      userId: payer.userId,
      agentName: agentRole,
      taskId: task.id,
      recordedToolCalls: recorder,
      jobManager,
    },
    eventBus,
    jobManager,
    receiptHolder,
    createLlmRunner: options.createLlmRunner,
    saveArtifacts: options.saveArtifacts,
    summarizer: options.summarizer,
    onUsageRecorded: (key, u) => usageCollector.record(key, u),
    hooks: {
      afterStep: async () => {
        if (receiptHolder.receipt) {
          return { stopLoop: true }
        }
        return undefined
      },
    },
  })

  const workerUserPrompt = buildWorkerInitialUserMessage({
    agent: agentRole,
    task,
    snapshot: workerSnapshot,
  })
  const result = await workerLoop.run(
    { role: "user", content: workerUserPrompt },
    signal,
  )
  usageCollector.record(agentRole, result.usage)

  const finalReceipt: WorkerReceipt = receiptHolder.receipt ?? {
    taskId: task.id,
    status: result.status === "error" ? "failed" : "done",
    summary:
      result.finalText.trim().slice(0, 400) ||
      (result.error
        ? `Failed: ${result.error}`
        : `Completed ${def.label} task.`),
    changed: [],
    needs: [],
  }

  const finishedAt = Date.now()
  subAgentSummaries.set(task.id, {
    taskId: task.id,
    agent: agentRole,
    label: def.label,
    goal: task.goal,
    status: signal.aborted ? "cancelled" : finalReceipt.status,
    summary: finalReceipt.summary,
    changed: finalReceipt.changed,
    ...(finalReceipt.needs.length > 0 ? { needs: finalReceipt.needs } : {}),
    ...(result.fullText.trim() ? { text: result.fullText.trim() } : {}),
    toolCalls: workerToolCalls,
    startedAt: workerStartedAt,
    finishedAt,
    durationMs: Math.max(0, finishedAt - workerStartedAt),
    usage: result.usage,
  })

  return { receipt: finalReceipt, usage: result.usage }
}
