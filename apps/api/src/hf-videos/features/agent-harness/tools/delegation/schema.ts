import { z } from "zod"
import { HF_VIDEO_SKILL_NAMES } from "@/hf-videos/catalog/skills"

export const workerAgentEnumSchema = z.enum([
  "researcher",
  "script-writer",
  "planner",
  "storyboarder",
  "asset-manager",
  "motion-designer",
  "video-editor",
  "reviewer",
])

export const taskScopeSchema = z
  .object({
    scenes: z.array(z.string()).optional(),
    beats: z.array(z.string()).optional(),
    shots: z.array(z.string()).optional(),
    clips: z.array(z.string()).optional(),
    documents: z.array(z.string()).optional(),
  })
  .describe("Stable record IDs this worker is scoped to inspect or update.")

export const delegatedTaskItemSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .describe(
      "Short unique task ID within this chat, such as 't1' or 't_plan'.",
    ),
  agent: workerAgentEnumSchema.describe(
    "Specialist sub-agent assigned to execute this task.",
  ),
  goal: z
    .string()
    .min(1)
    .max(2000)
    .describe(
      "Concise goal naming stable IDs and what should change. Do not paste full document text.",
    ),
  scope: taskScopeSchema.optional(),
  dependsOn: z
    .array(z.string().min(1))
    .default([])
    .describe(
      "Task IDs that must finish with status 'done' before this task starts.",
    ),
  doneWhen: z
    .string()
    .max(500)
    .optional()
    .describe("Concrete condition defining when this task is complete."),
  skills: z
    .array(z.enum(HF_VIDEO_SKILL_NAMES))
    .optional()
    .describe(
      "Optional extra HyperFrames skill guides to preload for this task.",
    ),
})

export const delegateTasksSchema = z
  .object({
    tasks: z
      .array(delegatedTaskItemSchema)
      .min(1)
      .max(24)
      .describe(
        "DAG of specialist worker tasks. Independent tasks start immediately in parallel.",
      ),
    replyWithReceipt: z
      .boolean()
      .default(false)
      .describe(
        "Set true ONLY when submitting a single self-contained edit task whose worker receipt summary can be shown directly as the final reply, saving an extra Director turn.",
      ),
  })
  .describe(
    "Dispatch a non-blocking graph of specialist sub-agent tasks and return immediately.",
  )

export const checkTasksSchema = z
  .object({
    taskIds: z
      .array(z.string().min(1))
      .optional()
      .describe(
        "Optional subset of task IDs to inspect; omit to list all tasks.",
      ),
  })
  .describe(
    "Inspect the non-blocking status and receipts of delegated sub-agent tasks.",
  )

export const cancelTaskSchema = z
  .object({
    taskId: z
      .string()
      .min(1)
      .describe("The task ID to cancel (also blocks queued downstream tasks)."),
  })
  .describe("Cancel a queued or running sub-agent task by its ID.")

export type DelegateTasksInput = z.infer<typeof delegateTasksSchema>
export type CheckTasksInput = z.infer<typeof checkTasksSchema>
export type CancelTaskInput = z.infer<typeof cancelTaskSchema>
