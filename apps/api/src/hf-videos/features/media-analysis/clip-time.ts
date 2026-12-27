import {
  sourceTimeAt,
  timeAtSourceTime,
  type RateSpec,
} from "@hyperframes/core"
import type { HfAudioClipSpec } from "@/hf-videos/libs/composition-spec"

/** The parts of an audio or video clip that decide what plays when. */
export type ClipTiming = {
  startTime: number
  durationSeconds: number
  mediaStart: number
  speedRamp?: HfAudioClipSpec["speedRamp"]
}

function rateOf(clip: ClipTiming): RateSpec {
  return clip.speedRamp && clip.speedRamp.length > 0
    ? { target: "rate", points: clip.speedRamp }
    : 1
}

const round = (value: number) => Math.round(value * 1000) / 1000

/** Source seconds playing at `timeline` seconds, using the player's own maths. */
export function toSourceTime(clip: ClipTiming, timeline: number): number {
  return round(
    clip.mediaStart + sourceTimeAt(rateOf(clip), timeline - clip.startTime),
  )
}

export function toTimelineTime(clip: ClipTiming, source: number): number {
  return round(
    clip.startTime + timeAtSourceTime(rateOf(clip), source - clip.mediaStart),
  )
}

/** The part of a source span this clip plays inside the window, or null. */
export function spanOnTimeline(
  clip: ClipTiming,
  span: { start: number; end: number },
  window: { start: number; end: number },
): { start: number; end: number } | null {
  const from = Math.max(clip.startTime, window.start)
  const to = Math.min(clip.startTime + clip.durationSeconds, window.end)
  const start = Math.max(from, toTimelineTime(clip, span.start))
  const end = Math.min(to, toTimelineTime(clip, span.end))
  return end > start ? { start: round(start), end: round(end) } : null
}

/** Source moments as timeline seconds, dropping those the clip never plays. */
export function pointsOnTimeline(
  clip: ClipTiming,
  points: readonly number[],
  window: { start: number; end: number },
): Array<{ index: number; time: number }> {
  const from = Math.max(clip.startTime, window.start)
  const to = Math.min(clip.startTime + clip.durationSeconds, window.end)
  return points
    .map((point, index) => ({ index, time: toTimelineTime(clip, point) }))
    .filter(({ time }) => time >= from && time < to)
}
