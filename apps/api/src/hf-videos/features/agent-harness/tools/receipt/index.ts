import type { z } from "zod"
import { buildBaseTool, type BaseTool, type ToolResult } from "@/agent/runtime"
import type { WorkerReceipt } from "../../runtime/task-graph"
import { submitReceiptSchema, type SubmitReceiptInput } from "./schema"

export type ReceiptHolder = {
  taskId: string
  receipt: WorkerReceipt | null
}

export function submitReceiptFn(
  input: SubmitReceiptInput,
  holder: ReceiptHolder,
): ToolResult {
  const receipt: WorkerReceipt = {
    taskId: holder.taskId,
    status: input.status,
    summary: input.summary.trim(),
    changed: input.changed,
    needs: input.needs,
  }
  holder.receipt = receipt
  return {
    success: true,
    output: JSON.stringify(receipt),
  }
}

export function buildReceiptTools<TContext>(
  holder: ReceiptHolder,
): BaseTool<z.ZodType, TContext>[] {
  const submitReceiptTool = buildBaseTool<typeof submitReceiptSchema, TContext>(
    {
      name: "submitReceipt",
      description:
        submitReceiptSchema.description ??
        "Submit your final worker receipt and finish the task.",
      inputSchema: submitReceiptSchema,
      classifyAction: () => ({ category: "write" }),
      execute: async (input) => submitReceiptFn(input, holder),
    },
  )

  return [submitReceiptTool]
}

export * from "./schema"
