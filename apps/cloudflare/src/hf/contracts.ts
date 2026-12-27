import { z } from "zod"

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)

export const previewRequestSchema = z.object({
  projectId: idSchema,
  /** Names the output folder; the API derives it from everything drawn. */
  hash: z.string().regex(/^[a-f0-9]{16,64}$/),
  html: z
    .string()
    .min(1)
    .max(6 * 1024 * 1024),
  times: z.array(z.number().finite().nonnegative()).min(1).max(12),
})

export const probeRequestSchema = z.object({
  projectId: idSchema,
  url: z.url(),
})

const jobBase = {
  projectId: idSchema,
  id: idSchema,
  url: z.url(),
}

export const analysisJobSchema = z.discriminatedUnion("kind", [
  z.object({ ...jobBase, kind: z.literal("audio") }),
  z
    .object({
      ...jobBase,
      kind: z.literal("video-range"),
      start: z.number().finite().nonnegative(),
      end: z.number().finite().positive(),
    })
    .refine((job) => job.end > job.start, "end must be after start"),
])

export const jobQuerySchema = z.object({ projectId: idSchema, id: idSchema })

export type PreviewFrame = {
  time: number
  /** Timed clips on screen; box is [x, y, width, height] in percent. */
  clips: Array<{
    id: string
    kind: string
    text: string
    opacity: number
    box: [number, number, number, number]
  }>
  layout: Array<{
    code: string
    severity: string
    selector: string
    text?: string
    message: string
    fixHint?: string
  }>
  contrast: Array<{
    selector: string
    text: string
    ratio: number
    required: number
  }>
}

/** What the preview container returns before images are stored. */
export type ContainerPreview = {
  images: Array<{ name: string; contentType: string; base64: string }>
  frames: PreviewFrame[]
  errors: string[]
  missingMedia: Array<{ url: string; reason: string }>
  timings: Record<string, number>
}

export type ContainerJob =
  | { status: "unknown" | "running" }
  | { status: "completed"; files: Array<string> }
  | { status: "failed"; error: string; retryable: boolean }

export type StoredJob = {
  status: "completed"
  files: Record<string, { key: string; url: string }>
}
