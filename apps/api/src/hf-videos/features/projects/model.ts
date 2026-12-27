import { z } from "zod"
import { hfTemplates, hfVideoProjects } from "@/db/schema"
import type { HfAspectRatio } from "@/hf-videos/libs/composition-spec"
import { hfAspectRatioSchema } from "@/hf-videos/libs/composition-spec"
import type { HfConversationRow, HfMessageRow } from "../conversations/model"
import type { HfDocumentRow, HfDocumentSummary } from "../documents/model"
import type { HfClipRow, HfCompositionRow, HfTrackRow } from "../timeline/model"

export type HfVideoProjectStatus = "draft" | "generating" | "ready" | "failed"

export type HfTemplateStatus = "draft" | "published" | "archived"

export type HfProjectBrief = {
  prompt?: string
  format?: string
  audience?: string
  aspectRatio?: HfAspectRatio
  targetDurationSeconds?: number
  styleNotes?: string
  additionalSettings?: Record<string, unknown>
}

export type HfTemplateMetadata = {
  aspectRatio: HfAspectRatio
  durationSeconds: number
}

export type HfProjectRow = typeof hfVideoProjects.$inferSelect
export type HfTemplateRow = typeof hfTemplates.$inferSelect

export type NewProject = typeof hfVideoProjects.$inferInsert

export type HfProjectPatch = Partial<
  Pick<NewProject, "title" | "status" | "thumbnailUrl" | "brief">
>

export type HfCompositionSummary = Pick<
  HfCompositionRow,
  "id" | "aspectRatio" | "durationSeconds" | "lintSummary"
>

export type HfProjectListItem = HfProjectRow & {
  composition: HfCompositionSummary | null
  clipCount: number
}

export interface HfProjectBundle {
  project: HfProjectRow
  composition: HfCompositionRow
  tracks: HfTrackRow[]
  clips: HfClipRow[]
  conversation: HfConversationRow | null
  messages: HfMessageRow[]
  brief: HfDocumentRow | null
  documents?: HfDocumentSummary[]
}

export const HF_TEMPLATE_KEEP_OPTIONS = [
  "structure",
  "pace",
  "look",
  "music",
] as const

export const hfTemplateKeepSchema = z.enum(HF_TEMPLATE_KEEP_OPTIONS)

export type HfTemplateKeep = z.infer<typeof hfTemplateKeepSchema>

export const HF_APPROVAL_MODES = ["every-step", "auto"] as const

export const hfApprovalModeSchema = z.enum(HF_APPROVAL_MODES)

export type HfApprovalMode = z.infer<typeof hfApprovalModeSchema>

export type HfBriefTemplateSettings = {
  id?: string
  name: string
  keep: HfTemplateKeep[]
}

export type HfBriefAdditionalSettings = {
  template?: HfBriefTemplateSettings
  approvalMode?: HfApprovalMode
}

export const createHfProjectInputSchema = z.object({
  title: z.string().min(1).max(255).default("Untitled Video"),
  prompt: z.string().trim().max(4000).optional(),
  format: z.string().trim().max(100).optional(),
  audience: z.string().trim().max(100).optional(),
  styleNotes: z.string().trim().max(2000).optional(),
  aspectRatio: hfAspectRatioSchema.default("16:9"),
  durationSeconds: z.number().min(1).max(300).default(10),
  fps: z.number().int().min(12).max(120).default(30),
  backgroundColor: z.string().default("#09090f"),
  approvalMode: hfApprovalModeSchema.optional(),
  template: z
    .object({
      id: z.string().uuid().optional(),
      name: z.string().trim().min(1).max(150),
      keep: z.array(hfTemplateKeepSchema).default([]),
    })
    .optional(),
})

export type CreateHfProjectInput = z.infer<typeof createHfProjectInputSchema>
