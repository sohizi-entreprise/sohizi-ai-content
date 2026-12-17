import { z } from "zod"
import {
  hfAspectRatioSchema,
  hfCamera2DRigSchema,
  hfClipSpecSchema,
  hfCompositionVariableSchema,
  hfShaderTransitionSchema,
  hfStyleTokensSchema,
} from "./composition-spec"

export const createHfProjectInputSchema = z.object({
  title: z.string().min(1).max(255).default("Untitled Video"),
  description: z.string().max(2000).optional(),
  aspectRatio: hfAspectRatioSchema.default("16:9"),
  durationSeconds: z.number().min(1).max(300).default(10),
  fps: z.number().int().min(12).max(120).default(30),
  backgroundColor: z.string().default("#09090f"),
  initialPrompt: z.string().max(4000).optional(),
})

export type CreateHfProjectInput = z.infer<typeof createHfProjectInputSchema>

export const updateHfProjectInputSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().max(2000).optional(),
  aspectRatio: hfAspectRatioSchema.optional(),
  durationSeconds: z.number().min(1).max(300).optional(),
  fps: z.number().int().min(12).max(120).optional(),
  backgroundColor: z.string().optional(),
  motionBlur: z.boolean().optional(),
  styleTokens: hfStyleTokensSchema.partial().optional(),
  cameraRig: hfCamera2DRigSchema.optional(),
  transitions: z.array(hfShaderTransitionSchema).optional(),
  variables: z.array(hfCompositionVariableSchema).optional(),
  variableValues: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
})

export type UpdateHfProjectInput = z.infer<typeof updateHfProjectInputSchema>

export const upsertHfClipInputSchema = z.object({
  clipKey: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/, "clipKey must be alphanumeric with - or _")
    .describe("Stable unique slug for this clip within the project"),
  name: z.string().min(1).max(200),
  trackIndex: z.number().int().min(0).max(20).default(1),
  startTime: z.number().min(0).default(0),
  startAnchor: z
    .string()
    .max(160)
    .nullable()
    .optional()
    .describe(
      "Optional HyperFrames relative start expression such as 'intro-clip' or 'intro-clip - 0.4'",
    ),
  durationSeconds: z.number().min(0.1).max(300).default(3),
  zIndex: z.number().int().min(-10).max(1000).default(10),
  parallaxDepth: z
    .number()
    .min(-2)
    .max(3)
    .default(0)
    .describe(
      "0 = normal stage plane, <0 = background slower parallax, >0 = foreground faster parallax",
    ),
  spec: hfClipSpecSchema,
})

export type UpsertHfClipInput = z.infer<typeof upsertHfClipInputSchema>

export const upsertHfClipsBatchSchema = z.object({
  clips: z.array(upsertHfClipInputSchema).min(1),
})

export type UpsertHfClipsBatchInput = z.infer<typeof upsertHfClipsBatchSchema>

export const chatHfProjectInputSchema = z.object({
  message: z.string().min(1).max(10000),
  modelId: z.string().optional(),
})

export type ChatHfProjectInput = z.infer<typeof chatHfProjectInputSchema>

export const sendHfChatInputSchema = chatHfProjectInputSchema

export type SendHfChatInput = z.infer<typeof sendHfChatInputSchema>
