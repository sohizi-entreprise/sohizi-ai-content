import type { AudioChunk, AudioMeasurements, HfAudioMap, Span } from "./model"

const MIN_REGULARITY = 0.5
/** Speech has gaps and an uneven pulse. Sparse drums have gaps but are even. */
const GAPPY_SHARE = 0.1
const MIN_REGULARITY_WITH_GAPS = 0.8

function totalLength(spans: Span[]): number {
  return spans.reduce((sum, [start, end]) => sum + (end - start), 0)
}

export function hasMusicalBeat(
  measured: Pick<
    AudioMeasurements,
    "beats" | "beatRegularity" | "duration" | "silences"
  >,
): boolean {
  if (measured.beats.length < 4) return false
  const hasGaps =
    totalLength(measured.silences) / measured.duration > GAPPY_SHARE
  return (
    measured.beatRegularity >=
    (hasGaps ? MIN_REGULARITY_WITH_GAPS : MIN_REGULARITY)
  )
}

export function buildAudioMap(
  measured: AudioMeasurements,
  chunks: AudioChunk[],
): HfAudioMap {
  const musical = hasMusicalBeat(measured)
  return {
    ...measured,
    type: "audio_map",
    chunks,
    hasMusicalBeat: musical,
    ...(musical
      ? {}
      : {
          beats: [],
          downbeats: [],
          beatStrengths: [],
          bpm: null,
          meter: null,
        }),
  }
}
