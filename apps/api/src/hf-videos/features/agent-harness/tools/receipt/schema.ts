import { z } from "zod"

export const submitReceiptSchema = z
  .object({
    status: z
      .enum(["done", "blocked", "failed"])
      .describe(
        "done when scoped work is written to project state; blocked when a dependency, asset, or user decision is missing; failed when unrecoverable.",
      ),
    summary: z
      .string()
      .min(1)
      .max(1000)
      .describe(
        "Concise 1-2 sentence receipt summarizing what was written or why the task is blocked.",
      ),
    changed: z
      .array(z.string().min(1))
      .default([])
      .describe(
        "Stable IDs or document/clip identifiers written during this task (e.g. 'sc_01', 'b_hook', 'intro-title').",
      ),
    needs: z
      .array(z.string().min(1))
      .default([])
      .describe(
        "Required items or decisions missing when status is 'blocked'. Must be non-empty when blocked.",
      ),
  })
  .superRefine((val, ctx) => {
    if (val.status === "blocked" && val.needs.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["needs"],
        message:
          "needs must list at least one missing item when status is 'blocked'",
      })
    }
  })
  .describe(
    "Conclude your worker task by submitting a structured receipt. Call this once your scoped project state updates are complete.",
  )

export type SubmitReceiptInput = z.infer<typeof submitReceiptSchema>
