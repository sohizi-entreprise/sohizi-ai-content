import { z } from "zod"

const Task = z.object({
  id: z.string().describe("example: task_1, task_2, etc."),
  task: z.string().describe("Very concise description of the task to do."),
})

export const CreateTaskSchema = z.object({
  tasks: z.array(Task),
})

export const UpdateTaskSchema = z.object({
  id: z.string().describe("task id to update"),
  status: z
    .enum(["pending", "in_progress", "completed", "failed", "cancelled"])
    .describe("status of the task"),
})

export const manageTaskSchema = z
  .object({
    action: z
      .enum(["set", "update"])
      .describe(
        "set - creates or overwrites a todo list of tasks, update - updates a specific task",
      ),
    body: z.union([CreateTaskSchema, UpdateTaskSchema]),
  })
  .superRefine((data, ctx) => {
    if (data.action === "update") {
      if (!("status" in data.body)) {
        ctx.addIssue({
          code: "custom",
          message: "status is required when action is update",
        })
      }
    }
  })
  .describe(
    "manage a todo list of tasks. Use it only for multi-step work (4+ steps)",
  )
