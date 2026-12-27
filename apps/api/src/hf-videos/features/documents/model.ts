import { z } from "zod"
import { hfDocumentVersions, hfDocuments } from "@/db/schema"

export const HF_DOCUMENT_TYPES = [
  "script",
  "storyboard",
  "plan",
  "brief",
  "research",
  "review",
] as const

export const hfDocumentTypeSchema = z.enum(HF_DOCUMENT_TYPES)

export type HfDocumentType = z.infer<typeof hfDocumentTypeSchema>

export type HfDocumentRow = typeof hfDocuments.$inferSelect

export type HfDocumentSummary = Omit<HfDocumentRow, "content">

export type HfDocumentVersionRow = typeof hfDocumentVersions.$inferSelect

export type HfDocumentVersionSummary = Omit<HfDocumentVersionRow, "content">

export type HfDocumentAuthor = HfDocumentVersionRow["author"]

export type HfDocumentVersionSource = HfDocumentVersionRow["source"]

export const MAX_DOCUMENT_VERSIONS = 20

/** Consecutive edits by the same author inside this window share one version. */
export const VERSION_COALESCE_WINDOW_MS: Record<HfDocumentAuthor, number> = {
  user: 5 * 60_000,
  koli: 3 * 60_000,
}

export const upsertHfDocumentBodySchema = z.object({
  content: z.string(),
  baseRevision: z.number().int().positive().optional(),
})

export type UpsertHfDocumentBody = z.infer<typeof upsertHfDocumentBodySchema>

export type WriteDocumentInput = {
  type: HfDocumentType
  content: string
  strategy?: "overwrite" | "append"
}

export type PatchDocumentInput = {
  type: HfDocumentType
  oldText: string
  newText: string
  replaceAll?: boolean
}
