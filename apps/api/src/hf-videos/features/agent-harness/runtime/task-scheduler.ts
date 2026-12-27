import type { TokenUsage } from "@/type"
import { getErrorMessage } from "@/utils/get-error-message"
import type { HarnessEventBus } from "./event-bus"
import {
  advanceTaskGraph,
  isTerminalTaskStatus,
  validateTaskGraph,
  type ManagedTaskRecord,
  type TaskSpec,
  type WorkerReceipt,
} from "./task-graph"

export type WorkerExecutionResult = {
  receipt: WorkerReceipt
  usage: TokenUsage | null
}

export type WorkerRunnerFn = (input: {
  task: ManagedTaskRecord
  signal: AbortSignal
}) => Promise<WorkerExecutionResult>

export type TaskSchedulerOptions = {
  allowedAgents: ReadonlySet<string>
  agentLabel: (agent: string) => string
  roleMaxParallel: (agent: string) => number
  globalMaxParallel: number
  rootSignal: AbortSignal
  eventBus: HarnessEventBus
  runWorker: WorkerRunnerFn
  initialTasks?: ReadonlyArray<ManagedTaskRecord>
}

/**
 * Non-blocking DAG scheduler for parallel sub-agent tasks.
 * - `enqueueGraph` validates dependencies, starts ready tasks in the background,
 *   and returns immediately so the Director is never blocked.
 * - Wakes sleeping waiters immediately on `failed` / `blocked`, or when all
 *   active tasks settle.
 */
export class TaskScheduler {
  private readonly options: TaskSchedulerOptions
  private readonly tasks = new Map<string, ManagedTaskRecord>()
  private readonly controllers = new Map<string, AbortController>()
  private readonly runningPromises = new Set<Promise<void>>()
  private readonly wakeWaiters = new Set<() => void>()
  private replyWithReceiptTaskId: string | null = null
  private disposed = false

  constructor(options: TaskSchedulerOptions) {
    this.options = options
    if (options.initialTasks) {
      for (const task of options.initialTasks) {
        // Any task that was left running or queued in a prior crashed process is marked interrupted
        const recoveredStatus =
          task.status === "running" || task.status === "queued"
            ? "interrupted"
            : task.status
        this.tasks.set(task.id, {
          ...task,
          status: recoveredStatus,
          notified: recoveredStatus === "interrupted" ? false : task.notified,
        })
      }
    }

    if (options.rootSignal.aborted) {
      this.abortAllRunning()
    } else {
      options.rootSignal.addEventListener(
        "abort",
        () => {
          this.abortAllRunning()
          this.notifyWakeWaiters()
        },
        { once: true },
      )
    }
  }

  get pendingReplyWithReceiptTaskId(): string | null {
    return this.replyWithReceiptTaskId
  }

  clearReplyWithReceipt(): void {
    this.replyWithReceiptTaskId = null
  }

  listTasks(): ManagedTaskRecord[] {
    return Array.from(this.tasks.values())
  }

  getTask(taskId: string): ManagedTaskRecord | undefined {
    return this.tasks.get(taskId)
  }

  hasActiveTasks(): boolean {
    for (const task of this.tasks.values()) {
      if (task.status === "queued" || task.status === "running") {
        return true
      }
    }
    return false
  }

  hasUrgentUnnotifiedEvent(): boolean {
    for (const task of this.tasks.values()) {
      if (
        !task.notified &&
        (task.status === "failed" || task.status === "blocked")
      ) {
        return true
      }
    }
    return false
  }

  hasUnnotifiedSettledTasks(): boolean {
    for (const task of this.tasks.values()) {
      if (!task.notified && isTerminalTaskStatus(task.status)) {
        return true
      }
    }
    return false
  }

  enqueueGraph(
    specs: readonly TaskSpec[],
    options?: { replyWithReceipt?: boolean },
  ):
    | { ok: true; queuedIds: string[]; startedIds: string[] }
    | { ok: false; error: string } {
    const validation = validateTaskGraph(
      specs,
      this.tasks,
      this.options.allowedAgents,
    )
    if (!validation.ok) {
      return validation
    }

    const queuedIds: string[] = []
    for (const spec of specs) {
      const id = spec.id.trim()
      const record: ManagedTaskRecord = {
        id,
        agent: spec.agent,
        label: this.options.agentLabel(spec.agent),
        goal: spec.goal.trim(),
        scope: spec.scope,
        dependsOn: [...(spec.dependsOn ?? [])],
        doneWhen: spec.doneWhen?.trim(),
        skills: [...(spec.skills ?? [])],
        status: "queued",
        notified: false,
      }
      this.tasks.set(id, record)
      queuedIds.push(id)
    }

    if (
      options?.replyWithReceipt &&
      specs.length === 1 &&
      !this.hasOtherActiveTasks(specs[0]!.id.trim())
    ) {
      this.replyWithReceiptTaskId = specs[0]!.id.trim()
    } else {
      this.replyWithReceiptTaskId = null
    }

    const startedIds = this.pump()
    return { ok: true, queuedIds, startedIds }
  }

  cancelTask(taskId: string): {
    cancelled: boolean
    record?: ManagedTaskRecord
  } {
    const record = this.tasks.get(taskId)
    if (!record) return { cancelled: false }
    if (isTerminalTaskStatus(record.status)) {
      return { cancelled: false, record }
    }

    const now = Date.now()
    record.status = "cancelled"
    record.completedAt = now
    record.notified = true
    record.receipt = {
      taskId: record.id,
      status: "failed",
      changed: [],
      summary: "Cancelled by Director.",
      needs: [],
    }

    const controller = this.controllers.get(taskId)
    if (controller) {
      controller.abort()
      this.controllers.delete(taskId)
    }

    this.options.eventBus.emit({
      type: "agent-finished",
      taskId: record.id,
      agent: record.agent,
      status: "cancelled",
      summary: "Task cancelled",
      changed: [],
      needs: [],
      durationMs: record.startedAt ? Math.max(0, now - record.startedAt) : 0,
    })

    if (this.replyWithReceiptTaskId === taskId) {
      this.replyWithReceiptTaskId = null
    }

    this.pump()
    this.maybeWakeListeners()
    return { cancelled: true, record }
  }

  /**
   * Sleeps with zero LLM calls until:
   * - any unnotified task fails or becomes blocked, OR
   * - all active tasks in the graph have settled, OR
   * - the abort signal fires.
   */
  async waitForWake(signal: AbortSignal): Promise<void> {
    if (
      signal.aborted ||
      this.hasUrgentUnnotifiedEvent() ||
      !this.hasActiveTasks()
    ) {
      return
    }

    await new Promise<void>((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done)
        this.wakeWaiters.delete(done)
        resolve()
      }
      this.wakeWaiters.add(done)
      signal.addEventListener("abort", done, { once: true })
    })
  }

  drainWakeNotes(): string | null {
    const settled: ManagedTaskRecord[] = []
    for (const task of this.tasks.values()) {
      if (!task.notified && isTerminalTaskStatus(task.status)) {
        task.notified = true
        settled.push(task)
      }
    }
    if (settled.length === 0) return null

    const lines = settled.map((task) => {
      const receipt = task.receipt
      const changed =
        receipt && receipt.changed.length > 0
          ? ` | changed: ${receipt.changed.join(", ")}`
          : ""
      const needs =
        receipt && receipt.needs.length > 0
          ? ` | needs: ${receipt.needs.join("; ")}`
          : ""
      const summary =
        receipt?.summary ??
        task.error ??
        (task.status === "interrupted"
          ? "Interrupted in an earlier server run; re-delegate if still needed."
          : `Ended with status ${task.status}.`)
      return `- [${task.id}] (${task.agent}) -> ${task.status.toUpperCase()}: ${summary}${changed}${needs}`
    })

    const activeCount = this.listTasks().filter(
      (t) => t.status === "queued" || t.status === "running",
    ).length
    const footer =
      activeCount > 0
        ? `\n${activeCount} task(s) are still running in the background.`
        : "\nAll delegated tasks have settled."

    return `<task_updates>\n${lines.join("\n")}${footer}\n</task_updates>`
  }

  formatOpenTasksDigest(): string {
    const all = this.listTasks()
    if (all.length === 0) return "None."
    return all
      .map((task) => {
        const summary = task.receipt?.summary
          ? ` — ${task.receipt.summary}`
          : ""
        return `- ${task.id} (${task.agent}) [${task.status}]: ${task.goal}${summary}`
      })
      .join("\n")
  }

  async drainAll(): Promise<void> {
    this.disposed = true
    this.abortAllRunning()
    if (this.runningPromises.size > 0) {
      await Promise.allSettled(Array.from(this.runningPromises))
    }
  }

  private hasOtherActiveTasks(exceptTaskId: string): boolean {
    for (const task of this.tasks.values()) {
      if (
        task.id !== exceptTaskId &&
        (task.status === "queued" || task.status === "running")
      ) {
        return true
      }
    }
    return false
  }

  private pump(): string[] {
    if (this.disposed || this.options.rootSignal.aborted) {
      return []
    }

    const { newlyBlocked, readyToStart } = advanceTaskGraph({
      tasks: this.tasks,
      roleMaxParallel: this.options.roleMaxParallel,
      globalMaxParallel: this.options.globalMaxParallel,
    })

    for (const blocked of newlyBlocked) {
      const task = this.tasks.get(blocked.taskId)
      if (!task) continue
      const now = Date.now()
      task.status = "blocked"
      task.completedAt = now
      task.receipt = {
        taskId: task.id,
        status: "blocked",
        changed: [],
        summary: blocked.reason,
        needs: [blocked.reason],
      }
      this.options.eventBus.emit({
        type: "agent-finished",
        taskId: task.id,
        agent: task.agent,
        status: "blocked",
        summary: blocked.reason,
        changed: [],
        needs: [blocked.reason],
        durationMs: 0,
      })
    }

    const startedIds: string[] = []
    for (const task of readyToStart) {
      this.launchWorker(task)
      startedIds.push(task.id)
    }

    if (newlyBlocked.length > 0) {
      this.maybeWakeListeners()
    }

    return startedIds
  }

  private launchWorker(task: ManagedTaskRecord): void {
    const controller = new AbortController()
    this.controllers.set(task.id, controller)
    task.status = "running"
    task.startedAt = Date.now()

    this.options.eventBus.emit({
      type: "agent-started",
      taskId: task.id,
      agent: task.agent,
      label: task.label,
      goal: task.goal,
    })

    const runPromise = (async () => {
      try {
        const { receipt, usage } = await this.options.runWorker({
          task,
          signal: controller.signal,
        })
        if ((task.status as string) === "cancelled") return

        const finishedAt = Date.now()
        task.completedAt = finishedAt
        task.usage = usage

        if (controller.signal.aborted || this.options.rootSignal.aborted) {
          task.status = "cancelled"
          this.options.eventBus.emit({
            type: "agent-finished",
            taskId: task.id,
            agent: task.agent,
            status: "cancelled",
            summary: "Cancelled",
            changed: receipt.changed,
            needs: [],
            durationMs: Math.max(
              0,
              finishedAt - (task.startedAt ?? finishedAt),
            ),
          })
          return
        }

        task.status = receipt.status
        task.receipt = receipt
        this.options.eventBus.emit({
          type: "agent-finished",
          taskId: task.id,
          agent: task.agent,
          status: receipt.status,
          summary: receipt.summary,
          changed: receipt.changed,
          needs: receipt.needs,
          durationMs: Math.max(0, finishedAt - (task.startedAt ?? finishedAt)),
        })
      } catch (err) {
        if ((task.status as string) === "cancelled") return
        const finishedAt = Date.now()
        task.completedAt = finishedAt

        if (controller.signal.aborted || this.options.rootSignal.aborted) {
          task.status = "cancelled"
          this.options.eventBus.emit({
            type: "agent-finished",
            taskId: task.id,
            agent: task.agent,
            status: "cancelled",
            summary: "Cancelled",
            changed: [],
            needs: [],
            durationMs: Math.max(
              0,
              finishedAt - (task.startedAt ?? finishedAt),
            ),
          })
          return
        }

        const errMsg = getErrorMessage(err, `Worker ${task.agent} failed`)
        task.status = "failed"
        task.error = errMsg
        task.receipt = {
          taskId: task.id,
          status: "failed",
          changed: [],
          summary: errMsg,
          needs: [],
        }
        this.options.eventBus.emit({
          type: "agent-finished",
          taskId: task.id,
          agent: task.agent,
          status: "failed",
          summary: errMsg,
          changed: [],
          needs: [],
          durationMs: Math.max(0, finishedAt - (task.startedAt ?? finishedAt)),
        })
      } finally {
        this.controllers.delete(task.id)
        this.pump()
        this.maybeWakeListeners()
      }
    })()

    this.runningPromises.add(runPromise)
    void runPromise.finally(() => {
      this.runningPromises.delete(runPromise)
    })
  }

  private abortAllRunning(): void {
    for (const controller of this.controllers.values()) {
      controller.abort()
    }
    this.controllers.clear()
  }

  private maybeWakeListeners(): void {
    if (this.hasUrgentUnnotifiedEvent() || !this.hasActiveTasks()) {
      this.notifyWakeWaiters()
    }
  }

  private notifyWakeWaiters(): void {
    if (this.wakeWaiters.size === 0) return
    for (const waiter of Array.from(this.wakeWaiters)) {
      waiter()
    }
    this.wakeWaiters.clear()
  }
}
