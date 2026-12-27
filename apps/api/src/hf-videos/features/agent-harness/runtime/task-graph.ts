import type { TokenUsage } from "@/type"
import type { WorkerTerminalStatus } from "./event-bus"

export type TaskScope = {
  scenes?: string[]
  beats?: string[]
  shots?: string[]
  clips?: string[]
  documents?: string[]
}

export type TaskSpec = {
  id: string
  agent: string
  goal: string
  scope?: TaskScope
  dependsOn?: string[]
  doneWhen?: string
  skills?: string[]
}

export type WorkerReceipt = {
  taskId: string
  status: "done" | "blocked" | "failed"
  changed: string[]
  summary: string
  needs: string[]
}

export type TaskStatus =
  "queued" | "running" | WorkerTerminalStatus | "interrupted"

export type ManagedTaskRecord = {
  id: string
  agent: string
  label: string
  goal: string
  scope?: TaskScope
  dependsOn: string[]
  doneWhen?: string
  skills: string[]
  status: TaskStatus
  receipt?: WorkerReceipt
  error?: string
  startedAt?: number
  completedAt?: number
  usage?: TokenUsage | null
  notified: boolean
}

export function isTerminalTaskStatus(status: TaskStatus): boolean {
  return (
    status === "done" ||
    status === "blocked" ||
    status === "failed" ||
    status === "cancelled" ||
    status === "interrupted"
  )
}

export function validateTaskGraph(
  tasks: readonly TaskSpec[],
  existingTasks: ReadonlyMap<string, ManagedTaskRecord>,
  allowedAgents: ReadonlySet<string>,
): { ok: true } | { ok: false; error: string } {
  if (tasks.length === 0) {
    return { ok: false, error: "At least one task is required." }
  }

  const batchIds = new Set<string>()
  for (const task of tasks) {
    const id = task.id.trim()
    if (!id) {
      return { ok: false, error: "Every task must have a non-empty id." }
    }
    if (batchIds.has(id)) {
      return { ok: false, error: `Duplicate task id "${id}" in submission.` }
    }
    const existing = existingTasks.get(id)
    if (existing && !isTerminalTaskStatus(existing.status)) {
      return {
        ok: false,
        error: `Task "${id}" is already ${existing.status}. Use a new task id or cancel it first.`,
      }
    }
    if (!allowedAgents.has(task.agent)) {
      return {
        ok: false,
        error: `Invalid sub-agent "${task.agent}" on task "${id}". Allowed workers: ${Array.from(allowedAgents).join(", ")}.`,
      }
    }
    if (!task.goal.trim()) {
      return { ok: false, error: `Task "${id}" requires a non-empty goal.` }
    }
    batchIds.add(id)
  }

  const depsMap = new Map<string, string[]>()
  for (const [id, rec] of existingTasks) {
    if (!batchIds.has(id)) {
      depsMap.set(id, rec.dependsOn)
    }
  }
  for (const task of tasks) {
    const deps = task.dependsOn ?? []
    for (const dep of deps) {
      if (dep === task.id) {
        return {
          ok: false,
          error: `Task "${task.id}" cannot depend on itself.`,
        }
      }
      if (!batchIds.has(dep) && !existingTasks.has(dep)) {
        return {
          ok: false,
          error: `Task "${task.id}" depends on unknown task "${dep}".`,
        }
      }
    }
    depsMap.set(task.id, [...deps])
  }

  // Detect cycles across combined task graph via 3-color DFS
  const state = new Map<string, "visiting" | "visited">()
  const stack: string[] = []

  const visit = (node: string): string | null => {
    const current = state.get(node)
    if (current === "visited") return null
    if (current === "visiting") {
      const idx = stack.indexOf(node)
      const cycle = [...stack.slice(idx), node].join(" -> ")
      return `Cycle detected in task dependencies: ${cycle}`
    }

    state.set(node, "visiting")
    stack.push(node)
    for (const dep of depsMap.get(node) ?? []) {
      const cycleErr = visit(dep)
      if (cycleErr) return cycleErr
    }
    stack.pop()
    state.set(node, "visited")
    return null
  }

  for (const id of batchIds) {
    const cycleErr = visit(id)
    if (cycleErr) {
      return { ok: false, error: cycleErr }
    }
  }

  return { ok: true }
}

/**
 * Propagates blocked status to queued tasks whose upstream dependencies failed,
 * blocked, or cancelled, then returns queued tasks ready to start within
 * global and per-role concurrency caps.
 */
export function advanceTaskGraph(options: {
  tasks: ReadonlyMap<string, ManagedTaskRecord>
  roleMaxParallel: (agent: string) => number
  globalMaxParallel: number
}): {
  newlyBlocked: Array<{ taskId: string; reason: string }>
  readyToStart: ManagedTaskRecord[]
} {
  const newlyBlocked: Array<{ taskId: string; reason: string }> = []
  const blockedIds = new Set<string>()

  // Fixed-point propagation for transitive upstream failures
  let changed = true
  while (changed) {
    changed = false
    for (const task of options.tasks.values()) {
      if (task.status !== "queued" || blockedIds.has(task.id)) continue
      for (const depId of task.dependsOn) {
        const dep = options.tasks.get(depId)
        const depFailed =
          !dep ||
          blockedIds.has(depId) ||
          dep.status === "failed" ||
          dep.status === "blocked" ||
          dep.status === "cancelled" ||
          dep.status === "interrupted"
        if (depFailed) {
          const depStatus = blockedIds.has(depId)
            ? "blocked"
            : (dep?.status ?? "missing")
          blockedIds.add(task.id)
          newlyBlocked.push({
            taskId: task.id,
            reason: `Upstream task "${depId}" ended with status "${depStatus}".`,
          })
          changed = true
          break
        }
      }
    }
  }

  let totalRunning = 0
  const runningByRole = new Map<string, number>()
  for (const task of options.tasks.values()) {
    if (task.status === "running") {
      totalRunning += 1
      runningByRole.set(task.agent, (runningByRole.get(task.agent) ?? 0) + 1)
    }
  }

  const readyToStart: ManagedTaskRecord[] = []
  for (const task of options.tasks.values()) {
    if (totalRunning >= options.globalMaxParallel) break
    if (task.status !== "queued" || blockedIds.has(task.id)) continue

    const depsDone = task.dependsOn.every(
      (depId) => options.tasks.get(depId)?.status === "done",
    )
    if (!depsDone) continue

    const roleRunning = runningByRole.get(task.agent) ?? 0
    const roleCap = Math.max(1, options.roleMaxParallel(task.agent))
    if (roleRunning >= roleCap) continue

    readyToStart.push(task)
    totalRunning += 1
    runningByRole.set(task.agent, roleRunning + 1)
  }

  return { newlyBlocked, readyToStart }
}
