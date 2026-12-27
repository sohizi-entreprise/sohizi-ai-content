import { z } from "zod"

export const hfAssetTypeSchema = z.enum([
  "video",
  "image",
  "audio",
  "lottie",
  "gif",
  "gltf",
  "lut",
  "font",
])

export const hfAiGenerationRequestPayloadSchema = z.object({
  source: z.literal("ai_generated"),
  provider: z
    .string()
    .min(1)
    .default("wavespeed")
    .describe("Media generation provider name (e.g. 'wavespeed')."),
  modelId: z
    .string()
    .min(1)
    .describe("Model identifier for the AI generation job."),
  prompt: z
    .string()
    .min(1)
    .describe("Detailed generation prompt describing the desired asset."),
  parameters: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Optional model-specific parameters (aspectRatio, duration, seed, etc.).",
    ),
})

export const hfStockRequestPayloadSchema = z.object({
  source: z.literal("stock"),
  provider: z
    .string()
    .optional()
    .describe(
      "Optional stock library provider (e.g. 'pexels', 'pixabay', 'freesound').",
    ),
  query: z
    .string()
    .min(1)
    .describe("Search query for finding matching stock media."),
  category: z.string().optional().describe("Optional stock media category."),
  filters: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Optional filters (orientation, minDuration, maxDuration, color, etc.).",
    ),
})

export const hfRequestPayloadSchema = z.discriminatedUnion("source", [
  hfAiGenerationRequestPayloadSchema,
  hfStockRequestPayloadSchema,
])

export const createAssetRequestSchema = z
  .object({
    assetType: hfAssetTypeSchema.describe(
      "The type of asset to request ('video', 'image', 'audio', 'lottie', 'gif', 'gltf', 'lut', or 'font').",
    ),
    label: z
      .string()
      .min(1)
      .max(200)
      .describe("Short human-readable label identifying the requested asset."),
    request: hfRequestPayloadSchema.describe(
      "Request payload specifying either an 'ai_generated' job or a 'stock' asset search.",
    ),
  })
  .describe(
    "Create an asynchronous asset request (AI media generation or stock media retrieval) in hf_requests and return its requestId immediately. Use getRequestStatus or waitRequest to monitor completion.",
  )

export const getRequestStatusSchema = z
  .object({
    requestId: z
      .string()
      .uuid()
      .describe("The requestId returned by createAssetRequest."),
  })
  .describe(
    "Check the non-blocking status of an asset request in hf_requests and return any linked hf_assets without waiting.",
  )

export const waitRequestSchema = z
  .object({
    requestId: z
      .string()
      .uuid()
      .describe("The requestId returned by createAssetRequest."),
    timeoutSeconds: z
      .number()
      .min(1)
      .max(600)
      .default(180)
      .optional()
      .describe(
        "Maximum time in seconds to wait before returning the current status.",
      ),
  })
  .describe(
    "Wait for a submitted asset request to reach a terminal status (completed, failed, or cancelled) and return the produced hf_assets.",
  )

export type CreateAssetRequestInput = z.infer<typeof createAssetRequestSchema>
export type GetRequestStatusInput = z.infer<typeof getRequestStatusSchema>
export type WaitRequestInput = z.infer<typeof waitRequestSchema>
