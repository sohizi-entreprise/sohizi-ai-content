import { z } from "zod"
import { hfAssetTypeSchema } from "../requests/schema"

export const hfAssetUsageFilterSchema = z.enum([
  "main_footage",
  "b_roll",
  "voiceover",
  "music",
  "sfx",
  "background",
  "overlay",
  "character_ref",
  "location_ref",
  "prop_ref",
  "sticker",
  "transition",
  "color_lut",
  "typography",
  "model_3d",
  "thumbnail",
  "other",
])

export const hfAssetSourceFilterSchema = z.enum([
  "user_uploaded",
  "ai_generated",
  "stock",
])

export const hfReferenceTypeFilterSchema = z.enum([
  "character",
  "location",
  "object",
  "brand",
  "voice",
  "font",
])

export const searchAssetsSchema = z
  .object({
    query: z
      .string()
      .max(200)
      .optional()
      .describe(
        "Optional text search across asset names, AI analysis summaries, and tags.",
      ),
    type: hfAssetTypeSchema
      .optional()
      .describe(
        "Optional asset type filter ('video', 'image', 'audio', etc.).",
      ),
    usage: hfAssetUsageFilterSchema
      .optional()
      .describe(
        "Optional asset usage filter ('b_roll', 'voiceover', 'music', etc.).",
      ),
    source: hfAssetSourceFilterSchema
      .optional()
      .describe(
        "Optional asset source filter ('user_uploaded', 'ai_generated', 'stock').",
      ),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .default(30)
      .describe("Maximum number of matching project assets to return."),
  })
  .describe(
    "Search existing assets in the current project by keyword, media type, usage, or source.",
  )

export const listReferencesSchema = z
  .object({
    type: hfReferenceTypeFilterSchema
      .optional()
      .describe(
        "Optional reference type filter ('character', 'location', 'object', 'brand', 'voice', 'font').",
      ),
  })
  .describe(
    "List creative and brand references (characters, locations, objects, brand palettes, voices, fonts) configured on the project.",
  )

export type SearchAssetsInput = z.infer<typeof searchAssetsSchema>
export type ListReferencesInput = z.infer<typeof listReferencesSchema>
