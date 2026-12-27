import type { LlmStreamRunner } from "@/agent/runtime"
import { InsufficientCreditsError } from "@/features/billing/errors"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import type {
  HfAssistantRunMetadata,
  HfChatMessage,
} from "@/hf-videos/features/conversations/model"
import {
  toChatMessages,
  updateConversation,
} from "@/hf-videos/features/conversations/service"
import type { HfProjectBundle } from "@/hf-videos/features/projects/model"
import {
  buildDirectorTurnMessage,
  createHarnessAgent,
  executeWorkerTask,
  getHfAgentDefinition,
  HF_WORKER_AGENT_NAMES,
  loadProjectContextSnapshot,
  MAX_CONCURRENT_SUB_AGENTS_PER_RUN,
  resolveAgentModelId,
  type HfAgentDefinition,
  type SnapshotLoaderFn,
} from "./agents"
import type { HfPayer } from "./llm"
import type {
  ExecuteHfVideoChatTurnOutcome,
  HfAgentTurnEvent,
  HfChatTurnInput,
  HfProjectBundleView,
  HfSubAgentSummary,
  HfToolCallRecord,
} from "./model"
import {
  buildDirectorCheckpointState,
  buildHarnessRunMetadata,
  dbCheckpointStore,
  defaultFetchRequestsBatch,
  defaultPersistAssistantMessage,
  resolveInitialDirectorState,
  snapshotFromBundleFallback,
  TurnUsageCollector,
  type CheckpointPersistenceStore,
} from "./persistence"
import {
  HarnessEventBus,
  JobManager,
  TaskScheduler,
  type ArtifactBatchSaver,
  type FetchRequestsBatchFn,
  type StepSummarizerFn,
} from "./runtime"
import { createLiveToolCallRecorder } from "./tools"

export interface HarnessTurnDependencies {
  checkpointStore: CheckpointPersistenceStore
  loadSnapshot: SnapshotLoaderFn
  createLlmRunner?: (info: {
    agent: HfVideoAgentName
    taskId?: string
    definition: HfAgentDefinition
    modelId: string
  }) => LlmStreamRunner
  saveArtifacts?: ArtifactBatchSaver
  summarizer?: StepSummarizerFn
  fetchRequests?: FetchRequestsBatchFn
  persistMessage?: (input: {
    conversationId: string
    assistantText: string
    toolCalls: HfToolCallRecord[]
    runMetadata: HfAssistantRunMetadata
  }) => Promise<HfChatMessage>
  markConversationDone?: (conversationId: string) => Promise<void>
}

export function toProjectBundleView(
  bundle: HfProjectBundle,
): HfProjectBundleView {
  return { ...bundle, messages: toChatMessages(bundle.messages) }
}

export async function executeHfVideoChatTurn(options: {
  input: HfChatTurnInput
  conversationId: string
  bundle: HfProjectBundle
  payer: HfPayer
  runId?: string
  signal: AbortSignal
  emit: (event: HfAgentTurnEvent) => void
  deps?: Partial<HarnessTurnDependencies>
}): Promise<ExecuteHfVideoChatTurnOutcome> {
  const { input, conversationId, bundle, payer, runId, signal, emit } = options
  const projectId = bundle.project.id
  const startedAt = Date.now()

  const checkpointStore = options.deps?.checkpointStore ?? dbCheckpointStore
  const loadSnapshot: SnapshotLoaderFn =
    options.deps?.loadSnapshot ??
    (async (pid) => {
      try {
        return await loadProjectContextSnapshot(pid)
      } catch {
        return snapshotFromBundleFallback(bundle)
      }
    })
  const persistMessage =
    options.deps?.persistMessage ?? defaultPersistAssistantMessage
  const markDone =
    options.deps?.markConversationDone ??
    (async (cid: string) => {
      await updateConversation(cid, { status: "done" })
    })

  const recordedToolCalls: HfToolCallRecord[] = []
  const subAgentSummaries = new Map<string, HfSubAgentSummary>()
  const usageCollector = new TurnUsageCollector()
  let assistantText = ""
  let directorNeedsStepBreak = false

  const eventBus = new HarnessEventBus()
  eventBus.subscribe((ev) => {
    switch (ev.type) {
      case "agent-status":
        if (!ev.taskId && ev.agent === "director") {
          emit({ type: "status", message: ev.message })
        } else if (ev.taskId) {
          emit({
            type: "agent-status",
            taskId: ev.taskId,
            agent: ev.agent as HfVideoAgentName,
            message: ev.message,
          })
        }
        break
      case "agent-text-delta":
        if (!ev.taskId && ev.agent === "director") {
          const delta =
            directorNeedsStepBreak && ev.textDelta && !/^\s/.test(ev.textDelta)
              ? `\n\n${ev.textDelta}`
              : ev.textDelta
          directorNeedsStepBreak = false
          assistantText += delta
          emit({ type: "text-delta", textDelta: delta })
        } else if (ev.taskId) {
          emit({
            type: "agent-text-delta",
            taskId: ev.taskId,
            agent: ev.agent as HfVideoAgentName,
            textDelta: ev.textDelta,
          })
        }
        break
      case "agent-started":
        emit({
          type: "agent-started",
          taskId: ev.taskId,
          agent: ev.agent as HfVideoAgentName,
          label: ev.label,
          goal: ev.goal,
          startedAt: Date.now(),
        })
        break
      case "agent-finished": {
        const existing = subAgentSummaries.get(ev.taskId)
        if (existing) {
          subAgentSummaries.set(ev.taskId, {
            ...existing,
            status: ev.status,
            summary: ev.summary || existing.summary,
            changed: ev.changed.length > 0 ? ev.changed : existing.changed,
            ...(ev.needs.length > 0 ? { needs: ev.needs } : {}),
            durationMs: ev.durationMs,
          })
        }
        emit({
          type: "agent-finished",
          taskId: ev.taskId,
          agent: ev.agent as HfVideoAgentName,
          status: ev.status,
          receipt: {
            taskId: ev.taskId,
            status: ev.status === "cancelled" ? "failed" : ev.status,
            changed: ev.changed,
            summary: ev.summary,
            needs: ev.needs,
          },
          durationMs: ev.durationMs,
        })
        break
      }
      case "tool-call":
        emit({
          type: "tool-call",
          ...(ev.taskId ? { taskId: ev.taskId } : {}),
          agent: ev.agent as HfVideoAgentName,
          toolCall: ev.toolCall as HfToolCallRecord,
        })
        break
      case "todos-updated":
        emit({ type: "todos-updated", todos: ev.todos })
        break
      case "bundle-updated":
        emit({ type: "bundle-updated" })
        break
      case "compaction":
        break
    }
  })

  const checkpoint = await checkpointStore
    .load(projectId, conversationId)
    .catch(() => null)

  const jobManager = new JobManager({
    projectId,
    initialJobs: checkpoint?.requestJobs,
    fetchBatch: options.deps?.fetchRequests ?? defaultFetchRequestsBatch,
  })

  const scheduler = new TaskScheduler({
    allowedAgents: new Set(HF_WORKER_AGENT_NAMES),
    agentLabel: (agent) =>
      getHfAgentDefinition(agent as HfVideoAgentName).label,
    roleMaxParallel: (agent) =>
      getHfAgentDefinition(agent as HfVideoAgentName).maxParallel,
    globalMaxParallel: MAX_CONCURRENT_SUB_AGENTS_PER_RUN,
    rootSignal: signal,
    eventBus,
    runWorker: ({ task, signal: workerSignal }) =>
      executeWorkerTask({
        task,
        signal: workerSignal,
        projectId,
        conversationId,
        payer,
        runId,
        loadSnapshot,
        recordedToolCalls,
        subAgentSummaries,
        usageCollector,
        eventBus,
        jobManager,
        createLlmRunner: options.deps?.createLlmRunner,
        saveArtifacts: options.deps?.saveArtifacts,
        summarizer: options.deps?.summarizer,
      }),
    initialTasks: checkpoint?.tasks,
  })

  const directorRecorder = createLiveToolCallRecorder({
    store: recordedToolCalls,
    agent: "director",
    eventBus,
  })

  let directorModelId = resolveAgentModelId({
    agent: "director",
    configuredModel: getHfAgentDefinition("director").model,
    directorModelOverride: input.modelId,
  })
  let provider: string | null = null
  let directorFinishReason: string | null = null

  const buildRunMetadata = (
    todosSnapshot: HfAssistantRunMetadata["todos"] = [],
  ): HfAssistantRunMetadata =>
    buildHarnessRunMetadata({
      directorModelId,
      provider,
      latencyMs: Date.now() - startedAt,
      finishReason: directorFinishReason,
      collector: usageCollector,
      subAgents: Array.from(subAgentSummaries.values()),
      todos: todosSnapshot ?? [],
    })

  try {
    emit({
      type: "status",
      message: "Understanding request & checking project state…",
    })

    const tryFastPathReceiptReply = (
      stateManager: ReturnType<
        typeof createHarnessAgent
      >["loop"]["stateManager"],
    ): string | null => {
      const fastTaskId = scheduler.pendingReplyWithReceiptTaskId
      if (!fastTaskId || scheduler.hasActiveTasks()) return null
      const taskRec = scheduler.getTask(fastTaskId)
      if (taskRec?.status !== "done" || !taskRec.receipt?.summary) return null

      scheduler.clearReplyWithReceipt()
      const reply = taskRec.receipt.summary
      if (!assistantText.trim()) {
        assistantText = reply
        emit({ type: "text-delta", textDelta: reply })
        stateManager.appendMessages([
          { role: "assistant", content: [{ type: "text", text: reply }] },
        ])
      }
      return assistantText
    }

    const saveCheckpoint = async (
      stateManager: ReturnType<
        typeof createHarnessAgent
      >["loop"]["stateManager"],
    ) => {
      const state = buildDirectorCheckpointState({
        directorState: stateManager,
        scheduler,
        jobManager,
      })
      await checkpointStore
        .save(projectId, conversationId, state)
        .catch(() => undefined)
    }

    const initialState = resolveInitialDirectorState(checkpoint, bundle)
    if (checkpoint && checkpoint.todos.length > 0) {
      emit({ type: "todos-updated", todos: checkpoint.todos })
    }

    const created = createHarnessAgent({
      agentName: "director",
      projectId,
      conversationId,
      payer,
      runId,
      initialState,
      directorModelOverride: input.modelId,
      context: {
        projectId,
        userId: payer.userId,
        agentName: "director",
        recordedToolCalls: directorRecorder,
        scheduler,
        jobManager,
      },
      eventBus,
      scheduler,
      jobManager,
      createLlmRunner: options.deps?.createLlmRunner,
      saveArtifacts: options.deps?.saveArtifacts,
      summarizer: options.deps?.summarizer,
      onUsageRecorded: (key, u) => usageCollector.record(key, u),
      hooks: {
        beforeStep: async ({ injectContextNote }) => {
          if (assistantText.length > 0 && !assistantText.endsWith("\n")) {
            directorNeedsStepBreak = true
          }
          const reqNote = await jobManager.refreshAndDrainNotes()
          if (reqNote) {
            injectContextNote(reqNote)
          }
        },
        afterStep: async ({ state }) => {
          await saveCheckpoint(state)
          const fastReply = tryFastPathReceiptReply(state)
          if (fastReply !== null) {
            await saveCheckpoint(state)
            return { stopLoop: true, finalTextOverride: fastReply }
          }
          return undefined
        },
        onIdle: async ({ state, abortSignal: loopSignal }) => {
          const fastReply = tryFastPathReceiptReply(state)
          if (fastReply !== null) {
            await saveCheckpoint(state)
            return { action: "exit", finalTextOverride: fastReply }
          }
          if (
            !scheduler.hasActiveTasks() &&
            !scheduler.hasUnnotifiedSettledTasks()
          ) {
            return { action: "exit" }
          }

          if (scheduler.hasActiveTasks()) {
            emit({
              type: "status",
              message: "Sub-agents working in parallel…",
            })
            await scheduler.waitForWake(loopSignal)
          }
          if (loopSignal.aborted) {
            return { action: "exit" }
          }

          const postWakeFastReply = tryFastPathReceiptReply(state)
          if (postWakeFastReply !== null) {
            await saveCheckpoint(state)
            return { action: "exit", finalTextOverride: postWakeFastReply }
          }

          const notes: string[] = []
          const taskNote = scheduler.drainWakeNotes()
          if (taskNote) notes.push(taskNote)

          const reqNote = await jobManager.refreshAndDrainNotes()
          if (reqNote) notes.push(reqNote)

          await saveCheckpoint(state)
          if (notes.length === 0 && !scheduler.hasActiveTasks()) {
            return { action: "exit" }
          }
          return {
            action: "wake",
            contextNote:
              notes.join("\n\n") ||
              "Sub-agent update received. Review task statuses and continue.",
          }
        },
      },
    })

    directorModelId = created.modelId
    const directorLoop = created.loop

    const initialSnapshot = await loadSnapshot(projectId)
    const turnUserPrompt = buildDirectorTurnMessage({
      snapshot: initialSnapshot,
      userPrompt: input.userPrompt,
      scheduler,
      jobManager,
    })

    const directorResult = await directorLoop.run(
      { role: "user", content: turnUserPrompt },
      signal,
    )
    directorFinishReason = directorResult.finishReason
    provider = directorLoop.stateManager.fulfilledVendor
    usageCollector.record("director", directorResult.usage)

    if (signal.aborted || directorResult.status === "aborted") {
      await scheduler.drainAll()
      await saveCheckpoint(directorLoop.stateManager)
      let partialMessage: HfChatMessage | undefined
      if (
        assistantText.trim() ||
        recordedToolCalls.length > 0 ||
        subAgentSummaries.size > 0
      ) {
        partialMessage = await persistMessage({
          conversationId,
          assistantText: assistantText.trim(),
          toolCalls: recordedToolCalls,
          runMetadata: buildRunMetadata(directorLoop.stateManager.todos),
        })
      }
      await markDone(conversationId)
      return {
        status: "cancelled",
        ...(partialMessage ? { assistantMessage: partialMessage } : {}),
      }
    }

    await scheduler.drainAll()
    await saveCheckpoint(directorLoop.stateManager)

    const hasWork =
      Boolean(assistantText.trim()) || recordedToolCalls.length > 0
    if (directorResult.cause instanceof InsufficientCreditsError) {
      // Keep what was finished, then report why the run stopped.
      if (hasWork) {
        await persistMessage({
          conversationId,
          assistantText: assistantText.trim(),
          toolCalls: recordedToolCalls,
          runMetadata: buildRunMetadata(directorLoop.stateManager.todos),
        })
      }
      throw directorResult.cause
    }
    if (directorResult.error && !hasWork) {
      throw new Error(directorResult.error)
    }

    if (!assistantText.trim()) {
      const doneSummaries = Array.from(subAgentSummaries.values())
        .filter((s) => s.status === "done" && s.summary)
        .map((s) => `- **${s.label}**: ${s.summary}`)
      assistantText =
        doneSummaries.length > 0
          ? doneSummaries.join("\n")
          : "Updated the project and verified state."
      emit({ type: "text-delta", textDelta: assistantText })
    }

    const assistantMessage = await persistMessage({
      conversationId,
      assistantText,
      toolCalls: recordedToolCalls,
      runMetadata: buildRunMetadata(directorLoop.stateManager.todos),
    })
    await markDone(conversationId)

    return {
      status: "done",
      assistantMessage,
    }
  } catch (err) {
    await scheduler.drainAll().catch(() => undefined)
    if (signal.aborted) {
      let partialMessage: HfChatMessage | undefined
      if (
        assistantText.trim() ||
        recordedToolCalls.length > 0 ||
        subAgentSummaries.size > 0
      ) {
        partialMessage = await persistMessage({
          conversationId,
          assistantText: assistantText.trim(),
          toolCalls: recordedToolCalls,
          runMetadata: buildRunMetadata(),
        }).catch(() => undefined)
      }
      await markDone(conversationId).catch(() => undefined)
      return {
        status: "cancelled",
        ...(partialMessage ? { assistantMessage: partialMessage } : {}),
      }
    }
    await markDone(conversationId).catch(() => undefined)
    throw err
  }
}
