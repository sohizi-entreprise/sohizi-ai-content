import type { HfPayer } from "@/hf-videos/features/agent-harness/llm"
import type { hfMediaJobs, hfStyleBlueprints } from "@/db/schema"

export type HfMediaJobKind =
  "audio_map" | "transcript" | "style_blueprint" | "preview"
export type HfMediaJobStatus = "pending" | "processing" | "completed" | "failed"

/** Bump when the containers or prompts change enough to redo old results. */
export const AUDIO_ANALYZER_VERSION = 2
export const TRANSCRIPT_VERSION = 1
export const STYLE_ANALYZER_VERSION = 1

export const MAX_ANALYSIS_SECONDS = 20 * 60

export type TimedWord = { word: string; start: number; end: number }
export type Span = [start: number, end: number]

/** `result.json` of an `audio` container job. All times are source seconds. */
export type AudioMeasurements = {
  duration: number
  beats: number[]
  downbeats: number[]
  beatStrengths: number[]
  bpm: number | null
  meter: number | null
  beatRegularity: number
  onsets: number[]
  sections: Array<{ start: number; end: number; energy: number }>
  silences: Span[]
  loudness: {
    integratedLufs: number | null
    truePeakDb: number | null
    rangeLu: number | null
  }
  waveformPeaks: number[]
  chunks: Array<{ file: string; start: number; duration: number }>
}

export type HfAudioMap = Omit<AudioMeasurements, "chunks"> & {
  type: "audio_map"
  /** Speech-sized pieces of the file, ready to transcribe. */
  chunks: AudioChunk[]
  /** False for speech alone, whose "beats" are only syllables. */
  hasMusicalBeat: boolean
}

export type AudioChunk = { url: string; start: number; duration: number }

export type HfTranscript = {
  type: "transcript"
  words: TimedWord[]
  language: string | null
}

export type PaletteColor = { hex: string; weight: number }

export type MeasuredShot = {
  start: number
  end: number
  motion: number
  keyframes: number[]
  palette: PaletteColor[]
}

/** `result.json` of a `video-range` container job. */
export type VideoRangeMeasurements = {
  start: number
  end: number
  fps: number
  shots: Array<MeasuredShot & { startsWithCut: boolean }>
  fades: Array<{ kind: "black" | "white"; start: number; end: number }>
  clips: Array<{ file: string; start: number; end: number }>
  sheets: Array<{ file: string; times: number[] }>
}

export type MediaProbe = {
  duration: number
  hasAudio: boolean
  hasVideo: boolean
  width: number | null
  height: number | null
  fps: number | null
}

/** Exact numbers kept beside the blueprint, whose schema has no room for them. */
export type StyleMeasurements = {
  duration: number
  shots: MeasuredShot[]
  palette: PaletteColor[]
  beats: number[]
  downbeats: number[]
  bpm: number | null
  meter: number | null
  loudness: AudioMeasurements["loudness"] | null
}

export type HfPreviewImage = { url: string; label: string }

export type HfPreviewResult = {
  type: "preview"
  images: HfPreviewImage[]
  report: string
}

export type HfStyleBlueprintResult = {
  type: "style_blueprint"
  blueprintId: string
}

export type HfMediaJobResult =
  HfAudioMap | HfTranscript | HfPreviewResult | HfStyleBlueprintResult

export type HfMediaJobRow = typeof hfMediaJobs.$inferSelect
export type HfStyleBlueprintRow = typeof hfStyleBlueprints.$inferSelect

export type AudioMapEventData = { jobId: string; projectId: string }
/** These call a model, so they say who pays. */
export type TranscriptEventData = AudioMapEventData & HfPayer
export type StyleBlueprintEventData = AudioMapEventData & HfPayer
