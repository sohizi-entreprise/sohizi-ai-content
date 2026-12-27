import type { z } from "zod"
import { buildBaseTool, type BaseTool } from "@/agent/runtime"
import type { TodoItem } from "@/type"
import type { HfToolCallRecord } from "../../model"
import { CreateTaskSchema, manageTaskSchema, UpdateTaskSchema } from "./schema"

function isCreateTaskBody(
  body: z.infer<typeof manageTaskSchema>["body"],
): body is z.infer<typeof CreateTaskSchema> {
  return "tasks" in body
}

function isUpdateTaskBody(
  body: z.infer<typeof manageTaskSchema>["body"],
): body is z.infer<typeof UpdateTaskSchema> {
  return "id" in body && "status" in body
}

function formatTodoList(todos: TodoItem[]): string {
  if (todos.length === 0) {
    return "There are no tasks in the current session."
  }

  const pending = todos.filter((todo) => todo.status === "pending").length
  const inProgress = todos.filter(
    (todo) => todo.status === "in_progress",
  ).length
  const finished = todos.filter(
    (todo) =>
      todo.status === "done" ||
      todo.status === "completed" ||
      todo.status === "failed" ||
      todo.status === "cancelled",
  ).length

  const taskList = todos
    .map(
      (todo, index) =>
        `${index + 1}. ${todo.id} - ${todo.task} : [${todo.status}]`,
    )
    .join("\n")

  return `${taskList}\n\nProgress: ${finished}/${todos.length} finished, ${pending} pending, ${inProgress} in progress.`
}

export function buildTaskTools<TContext = unknown>(
  recordedToolCalls?: HfToolCallRecord[],
): BaseTool<z.ZodType, TContext>[] {
  const manageTaskTool = buildBaseTool<typeof manageTaskSchema, TContext>({
    name: "manageTask",
    description: manageTaskSchema.description ?? "Manage a todo list of tasks.",
    inputSchema: manageTaskSchema,
    classifyAction: (_input, res) => ({
      category: res.success ? "write" : "read",
    }),
    execute: async (input, { state, toolCallId }) => {
      if (input.action === "set") {
        if (!isCreateTaskBody(input.body)) {
          return {
            success: false,
            output: "tasks are required when action is set",
          }
        }

        state.setTodos(
          input.body.tasks.map((task) => ({ ...task, status: "pending" })),
        )
        recordedToolCalls?.push({
          toolCallId: toolCallId || `manageTask-${Date.now()}`,
          toolName: "manageTask",
          args: { action: "set", count: input.body.tasks.length },
          resultSummary: `Set ${input.body.tasks.length} todo item(s)`,
          ok: true,
        })
        return {
          success: true,
          output: `Task set successfully.\n\n${formatTodoList(state.todos)}`,
        }
      }

      if (!isUpdateTaskBody(input.body)) {
        return {
          success: false,
          output: "id and status are required when action is update",
        }
      }

      const { id, status } = input.body
      const todo = state.todos.find((item) => item.id === id)
      if (!todo) {
        return {
          success: false,
          output: `Task with id ${id} not found.\n\n${formatTodoList(state.todos)}`,
        }
      }

      state.setTodos(
        state.todos.map((item) =>
          item.id === id ? { ...item, status } : item,
        ),
      )
      recordedToolCalls?.push({
        toolCallId: toolCallId || `manageTask-${Date.now()}`,
        toolName: "manageTask",
        args: { action: "update", id, status },
        resultSummary: `Updated todo "${id}" -> ${status}`,
        ok: true,
      })
      return {
        success: true,
        output: `Task updated successfully.\n\n${formatTodoList(state.todos)}`,
      }
    },
  })

  return [manageTaskTool]
}

export * from "./schema"
