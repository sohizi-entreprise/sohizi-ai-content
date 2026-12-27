import type { ToolResult } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import type { TaskScheduler } from "../../runtime/task-scheduler"
import type {
  CancelTaskInput,
  CheckTasksInput,
  DelegateTasksInput,
} from "./schema"

export type DelegationToolEnv = {
  scheduler: TaskScheduler
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
}

function record(
  env: DelegationToolEnv,
  toolName: string,
  args: Record<string, unknown>,
  resultSummary: string,
  ok: boolean,
) {
  env.recordedToolCalls.push({
    toolCallId: env.toolCallId || `${toolName}-${Date.now()}`,
    toolName,
    args,
    resultSummary,
    ok,
  })
}

export function delegateTasksFn(
  input: DelegateTasksInput,
  env: DelegationToolEnv,
): ToolResult {
  const result = env.scheduler.enqueueGraph(input.tasks, {
    replyWithReceipt: input.replyWithReceipt,
  })

  if (!result.ok) {
    record(
      env,
      "delegateTasks",
      { count: input.tasks.length },
      result.error,
      false,
    )
    return {
      success: false,
      output: result.error,
    }
  }

  const agentsSummary = input.tasks.map((t) => `${t.id}:${t.agent}`).join(", ")
  record(
    env,
    "delegateTasks",
    {
      taskIds: result.queuedIds,
      agents: input.tasks.map((t) => t.agent),
      replyWithReceipt: input.replyWithReceipt,
    },
    `Dispatched ${result.queuedIds.length} task(s) (${agentsSummary}); ${result.startedIds.length} started immediately`,
    true,
  )

  return {
    success: true,
    output: JSON.stringify({
      status: "dispatched",
      queuedIds: result.queuedIds,
      startedIds: result.startedIds,
      replyWithReceipt: Boolean(env.scheduler.pendingReplyWithReceiptTaskId),
      note: "Tasks are running in the background. Finish your step with no further tool calls to sleep until a task needs attention or all tasks settle.",
    }),
  }
}

export function checkTasksFn(
  input: CheckTasksInput,
  env: DelegationToolEnv,
): ToolResult {
  const all = env.scheduler.listTasks()
  const filterSet =
    input.taskIds && input.taskIds.length > 0 ? new Set(input.taskIds) : null
  const matching = filterSet ? all.filter((t) => filterSet.has(t.id)) : all

  const tasks = matching.map((t) => ({
    id: t.id,
    agent: t.agent,
    status: t.status,
    goal: t.goal,
    dependsOn: t.dependsOn,
    ...(t.receipt ? { receipt: t.receipt } : {}),
    ...(t.error ? { error: t.error } : {}),
  }))

  record(
    env,
    "checkTasks",
    input.taskIds ? { taskIds: input.taskIds } : {},
    `Checked ${tasks.length} task(s)`,
    true,
  )

  return {
    success: true,
    output: JSON.stringify({ tasks }),
  }
}

export function cancelTaskFn(
  input: CancelTaskInput,
  env: DelegationToolEnv,
): ToolResult {
  const res = env.scheduler.cancelTask(input.taskId)
  if (!res.cancelled) {
    const msg = res.record
      ? `Task "${input.taskId}" is already ${res.record.status} and cannot be cancelled.`
      : `Task "${input.taskId}" not found.`
    record(env, "cancelTask", { taskId: input.taskId }, msg, false)
    return { success: false, output: msg }
  }

  record(
    env,
    "cancelTask",
    { taskId: input.taskId },
    `Cancelled task "${input.taskId}"`,
    true,
  )
  return {
    success: true,
    output: JSON.stringify({
      taskId: input.taskId,
      status: "cancelled",
    }),
  }
}
