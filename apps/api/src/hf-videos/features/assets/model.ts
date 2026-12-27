import { z } from "zod"
import type { HfAssetMetadata, HfAssetRow } from "../requests/model"

export type HfAssetProvider = "pixabay" | "freesound" | "klipy" | "google_fonts"

/** Where a third-party asset came from, and the credit we have to show for it. */
export type HfAssetAttribution = {
  provider: HfAssetProvider
  externalId: string
  sourceUrl?: string
  author?: string
  authorUrl?: string
  license?: string
  licenseUrl?: string
}

export type HfAssetView = Omit<HfAssetRow, "aiAnalysisMetadata" | "requestId">

export type HfUploadKind = "image" | "video" | "audio"

const MB = 1024 * 1024

export const HF_UPLOAD_MAX_BYTES: Record<HfUploadKind, number> = {
  image: 10 * MB,
  video: 250 * MB,
  audio: 250 * MB,
}

/** SVG is left out on purpose: it can carry scripts and these files are public. */
const UPLOAD_CONTENT_TYPES: Record<string, HfUploadKind> = {
  "image/png": "image",
  "image/jpeg": "image",
  "image/webp": "image",
  "image/avif": "image",
  "image/gif": "image",
  "video/mp4": "video",
  "video/webm": "video",
  "video/quicktime": "video",
  "audio/mpeg": "audio",
  "audio/mp3": "audio",
  "audio/wav": "audio",
  "audio/x-wav": "audio",
  "audio/wave": "audio",
  "audio/mp4": "audio",
  "audio/x-m4a": "audio",
  "audio/m4a": "audio",
  "audio/aac": "audio",
  "audio/ogg": "audio",
  "audio/flac": "audio",
  "audio/x-flac": "audio",
  "audio/webm": "audio",
}

export function getUploadKind(contentType: string): HfUploadKind | null {
  const mimeType = contentType.split(";")[0]?.trim().toLowerCase() ?? ""
  return UPLOAD_CONTENT_TYPES[mimeType] ?? null
}

export function uploadTooLargeMessage(kind: HfUploadKind): string {
  const limit = HF_UPLOAD_MAX_BYTES[kind] / MB
  return `This file is too big. The limit for ${kind} files is ${limit} MB.`
}

export const createUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().min(1).max(100),
  contentLength: z.number().int().positive(),
})

const dimension = z.number().int().positive().max(100_000).optional()

export const completeUploadSchema = z.object({
  storageKey: z.string().min(1).max(500),
  name: z.string().trim().min(1).max(255),
  /** Measured by the browser; only used for display and layout hints. */
  width: dimension,
  height: dimension,
  duration: z.number().positive().max(86_400).optional(),
})

export type CreateUploadUrlInput = z.infer<typeof createUploadUrlSchema>
export type CompleteUploadInput = z.infer<typeof completeUploadSchema>

function safeFileName(fileName: string): string {
  const safe = fileName
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
  return safe.slice(-120) || "file"
}

export function buildProjectAssetKey(
  projectId: string,
  fileName: string,
): string {
  return `projects/${projectId}/assets/${crypto.randomUUID()}/${safeFileName(fileName)}`
}

/** True only for keys that `buildProjectAssetKey` could have made for this project. */
export function isProjectAssetKey(
  projectId: string,
  storageKey: string,
): boolean {
  const prefix = `projects/${projectId}/assets/`
  if (!storageKey.startsWith(prefix) || storageKey.includes("..")) return false
  return /^[0-9a-f-]{36}\/[a-z0-9._-]+$/.test(storageKey.slice(prefix.length))
}

export function buildUploadMetadata(input: {
  kind: HfUploadKind
  mimeType: string
  sizeBytes: number
  width?: number
  height?: number
  duration?: number
}): HfAssetMetadata {
  const { kind, mimeType, sizeBytes, width, height, duration } = input
  if (kind === "audio") return { type: "audio", mimeType, sizeBytes, duration }
  if (kind === "video") {
    return { type: "video", mimeType, sizeBytes, width, height, duration }
  }
  return {
    type: mimeType === "image/gif" ? "gif" : "image",
    mimeType,
    sizeBytes,
    width,
    height,
  }
}
