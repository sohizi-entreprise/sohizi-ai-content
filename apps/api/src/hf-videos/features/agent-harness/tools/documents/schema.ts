import { z } from "zod"
import { hfDocumentTypeSchema } from "@/hf-videos/features/documents/model"

export { hfDocumentTypeSchema }

export const readDocumentSchema = z
  .object({
    type: hfDocumentTypeSchema.describe(
      "The type of project document to read ('brief', 'research', 'script', 'plan', 'storyboard', or 'review').",
    ),
  })
  .describe(
    "Read the current markdown content and revision of a project document by its type.",
  )

export const writeDocumentSchema = z
  .object({
    type: hfDocumentTypeSchema.describe(
      "The type of project document to write ('brief', 'research', 'script', 'plan', 'storyboard', or 'review').",
    ),
    content: z.string().describe("Markdown content to write to the document."),
    strategy: z
      .enum(["overwrite", "append"])
      .default("overwrite")
      .describe(
        "Whether to overwrite the entire document content or append to the existing content.",
      ),
  })
  .describe(
    "Write or append markdown content to a project document by type, automatically incrementing its revision.",
  )

export const patchDocumentSchema = z
  .object({
    type: hfDocumentTypeSchema.describe(
      "The type of project document to patch ('brief', 'research', 'script', 'plan', 'storyboard', or 'review').",
    ),
    oldText: z
      .string()
      .min(1)
      .describe(
        "Exact existing text to replace. Must uniquely identify one location when replaceAll is false.",
      ),
    newText: z
      .string()
      .describe("Replacement text to substitute in place of oldText."),
    replaceAll: z
      .boolean()
      .default(false)
      .describe(
        "Whether to replace all occurrences of oldText (true) or require a single unique match (false).",
      ),
  })
  .describe(
    "Surgically replace oldText with newText inside a project document by type.",
  )

export type ReadDocumentInput = z.infer<typeof readDocumentSchema>
export type WriteDocumentInput = z.infer<typeof writeDocumentSchema>
export type PatchDocumentInput = z.infer<typeof patchDocumentSchema>
