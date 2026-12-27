import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { HfToolCallRecord } from "../../model"
import type { TaskScheduler } from "../../runtime/task-scheduler"
import { cancelTaskFn, checkTasksFn, delegateTasksFn } from "./functions"
import {
  cancelTaskSchema,
  checkTasksSchema,
  delegateTasksSchema,
} from "./schema"

export type DelegationToolsContext = {
  recordedToolCalls: HfToolCallRecord[]
  scheduler?: TaskScheduler
}

export function buildDelegationTools<TContext extends DelegationToolsContext>(
  scheduler: TaskScheduler,
  recordedToolCalls: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const delegateTasksTool = buildBaseTool<typeof delegateTasksSchema, TContext>(
    {
      name: "delegateTasks",
      description:
        delegateTasksSchema.description ??
        "Dispatch a non-blocking graph of sub-agent tasks.",
      inputSchema: delegateTasksSchema,
      classifyAction: (_input, res) => ({
        category: res.success ? "write" : "read",
      }),
      execute: async (input, { toolCallId }) =>
        delegateTasksFn(input, { scheduler, recordedToolCalls, toolCallId }),
    },
  )

  const checkTasksTool = buildBaseTool<typeof checkTasksSchema, TContext>({
    name: "checkTasks",
    description:
      checkTasksSchema.description ??
      "Inspect delegated sub-agent task status.",
    inputSchema: checkTasksSchema,
    classifyAction: () => ({ category: "read" }),
    execute: async (input, { toolCallId }) =>
      checkTasksFn(input, { scheduler, recordedToolCalls, toolCallId }),
  })

  const cancelTaskTool = buildBaseTool<typeof cancelTaskSchema, TContext>({
    name: "cancelTask",
    description:
      cancelTaskSchema.description ?? "Cancel a queued or running task.",
    inputSchema: cancelTaskSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { toolCallId }) =>
      cancelTaskFn(input, { scheduler, recordedToolCalls, toolCallId }),
  })

  return [delegateTasksTool, checkTasksTool, cancelTaskTool]
}

export * from "./schema"
export * from "./functions"
