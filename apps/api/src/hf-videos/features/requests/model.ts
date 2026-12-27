import { hfAssets, hfRequests } from "@/db/schema"

export type HfAssetType =
  "video" | "image" | "audio" | "lottie" | "gif" | "gltf" | "lut" | "font"

export type HfAssetSource = "user_uploaded" | "ai_generated" | "stock"

export type HfAssetUsage =
  | "main_footage"
  | "b_roll"
  | "voiceover"
  | "music"
  | "sfx"
  | "background"
  | "overlay"
  | "character_ref"
  | "location_ref"
  | "prop_ref"
  | "sticker"
  | "transition"
  | "color_lut"
  | "typography"
  | "model_3d"
  | "thumbnail"
  | "other"

export type HfRequestStatus =
  "pending" | "processing" | "completed" | "failed" | "cancelled"

export type HfReferenceType =
  "character" | "location" | "object" | "brand" | "voice" | "font"

export type HfReferenceSource = "user_uploaded" | "ai_generated" | "stock"

export type HfAiGenerationRequestPayload = {
  source: "ai_generated"
  provider: string
  modelId: string
  prompt: string
  parameters?: Record<string, unknown>
}

export type HfStockRequestPayload = {
  source: "stock"
  provider?: string
  query: string
  category?: string
  filters?: Record<string, unknown>
}

export type HfRequestPayload =
  HfAiGenerationRequestPayload | HfStockRequestPayload

export type HfVideoAssetMetadata = {
  type: "video"
  mimeType: string
  sizeBytes?: number
  width?: number
  height?: number
  duration?: number
  fps?: number
  codec?: string
  hasAudio?: boolean
  colorSpace?: string
}

export type HfImageAssetMetadata = {
  type: "image"
  mimeType: string
  sizeBytes?: number
  width?: number
  height?: number
  colorSpace?: string
  hasAlpha?: boolean
}

export type HfAudioAssetMetadata = {
  type: "audio"
  mimeType: string
  sizeBytes?: number
  duration?: number
  sampleRate?: number
  channels?: number
  waveformPeaks?: number[]
  beatTimestamps?: number[]
  bpm?: number
}

export type HfGifAssetMetadata = {
  type: "gif"
  mimeType: string
  sizeBytes?: number
  width?: number
  height?: number
  duration?: number
  frameCount?: number
  loop?: boolean
}

export type HfLottieAssetMetadata = {
  type: "lottie"
  mimeType: string
  sizeBytes?: number
  width: number
  height: number
  duration: number
  fps?: number
  version?: string
  layerNames?: string[]
}

export type HfGltfAssetMetadata = {
  type: "gltf"
  mimeType: string
  sizeBytes?: number
  animationNames?: string[]
  meshCount?: number
  materialNames?: string[]
  boundingBox?: {
    width: number
    height: number
    depth: number
  }
}

export type HfLutAssetMetadata = {
  type: "lut"
  mimeType: string
  sizeBytes?: number
  format?: "cube" | "3dl" | "png"
  gridSize?: number
}

export type HfFontAssetMetadata = {
  type: "font"
  mimeType: string
  sizeBytes?: number
  fontFamily: string
  weights?: Array<string | number>
  styles?: string[]
}

export type HfAssetMetadata =
  | HfVideoAssetMetadata
  | HfImageAssetMetadata
  | HfAudioAssetMetadata
  | HfGifAssetMetadata
  | HfLottieAssetMetadata
  | HfGltfAssetMetadata
  | HfLutAssetMetadata
  | HfFontAssetMetadata

export type HfVideoAiAnalysisMetadata = {
  type: "video"
  summary: string
  tags?: string[]
  mood?: string
  dominantColors?: string[]
  scenes?: Array<{
    start: number
    end: number
    description: string
    cameraMovement?: string
  }>
  transcript?: string
  detectedObjects?: string[]
}

export type HfImageAiAnalysisMetadata = {
  type: "image" | "gif"
  summary: string
  tags?: string[]
  mood?: string
  dominantColors?: string[]
  detectedObjects?: string[]
  subjectPosition?: {
    xPercent: number
    yPercent: number
  }
}

export type HfAudioAiAnalysisMetadata = {
  type: "audio"
  summary: string
  tags?: string[]
  mood?: string
  transcript?: string
  words?: Array<{
    word: string
    start: number
    end: number
  }>
  beats?: number[]
  sections?: Array<{
    start: number
    end: number
    label: string
  }>
}

export type HfGenericAiAnalysisMetadata = {
  type: "lottie" | "gltf" | "lut" | "font"
  summary: string
  tags?: string[]
  recommendedUse?: string
  attributes?: Record<string, unknown>
}

export type HfAssetAiAnalysisMetadata =
  | HfVideoAiAnalysisMetadata
  | HfImageAiAnalysisMetadata
  | HfAudioAiAnalysisMetadata
  | HfGenericAiAnalysisMetadata

export type HfRequestRow = typeof hfRequests.$inferSelect
export type HfAssetRow = typeof hfAssets.$inferSelect
