export type PreviewFocus = "clips" | "cuts" | "beats" | "motion"

export type TimelineClip = {
  clipKey: string
  type: string
  startTime: number
  durationSeconds: number
}

export type PreviewTimesInput = {
  duration: number
  clips: readonly TimelineClip[]
  downbeats: readonly number[]
  at?: readonly number[]
  range?: { start: number; end: number }
  clipKeys?: readonly string[]
  focus: PreviewFocus
}

export const MAX_PREVIEW_FRAMES = 12
/** Eight frames draw in about ten seconds; more are only drawn when asked. */
const DEFAULT_FRAMES = 8
const CUT_OFFSET = 0.08
const LAST_FRAME = 0.04
const SAME_FRAME = 0.03

function evenly<T>(items: readonly T[], limit: number): T[] {
  if (items.length <= limit) return [...items]
  if (limit === 1) return [items[Math.floor(items.length / 2)]!]
  return Array.from(
    { length: limit },
    (_, i) => items[Math.round((i * (items.length - 1)) / (limit - 1))]!,
  )
}

function spread(start: number, end: number, count: number): number[] {
  if (count === 1) return [(start + end) / 2]
  return Array.from(
    { length: count },
    (_, i) => start + ((end - start) * i) / (count - 1),
  )
}

/** Moments where the picture changes: each visible clip's start inside a span. */
export function findCuts(
  clips: readonly TimelineClip[],
  window: { start: number; end: number },
): Array<{ time: number; clipKeys: string[] }> {
  const cuts: Array<{ time: number; clipKeys: string[] }> = []
  const starts = clips
    .filter((clip) => clip.type !== "audio")
    .filter(
      ({ startTime }) => startTime > window.start && startTime < window.end,
    )
    .sort((a, b) => a.startTime - b.startTime)
  for (const { startTime, clipKey } of starts) {
    const last = cuts.at(-1)
    if (last && startTime - last.time < SAME_FRAME) last.clipKeys.push(clipKey)
    else cuts.push({ time: startTime, clipKeys: [clipKey] })
  }
  return cuts
}

/** The part of the timeline a preview covers. */
export function previewWindow(
  input: Pick<PreviewTimesInput, "duration" | "clips" | "range" | "clipKeys">,
): { start: number; end: number } {
  const { duration, clips, range, clipKeys } = input
  if (range) {
    return { start: range.start, end: Math.min(range.end, duration) }
  }
  const chosen = clips.filter((clip) => clipKeys?.includes(clip.clipKey))
  if (chosen.length === 0) return { start: 0, end: duration }
  return {
    start: Math.min(...chosen.map((clip) => clip.startTime)),
    end: Math.min(
      duration,
      Math.max(...chosen.map((clip) => clip.startTime + clip.durationSeconds)),
    ),
  }
}

function timesForFocus(input: PreviewTimesInput): number[] {
  const window = previewWindow(input)
  switch (input.focus) {
    case "motion":
      return spread(window.start, window.end, DEFAULT_FRAMES)
    case "beats": {
      const inside = input.downbeats.filter(
        (beat) => beat >= window.start && beat < window.end,
      )
      return inside.length > 0
        ? evenly(inside, DEFAULT_FRAMES)
        : spread(window.start, window.end, DEFAULT_FRAMES)
    }
    case "cuts": {
      const cuts = findCuts(input.clips, window)
      if (cuts.length === 0) break
      return evenly(cuts, DEFAULT_FRAMES / 2).flatMap(({ time }) => [
        time - CUT_OFFSET,
        time + CUT_OFFSET,
      ])
    }
  }
  const visible = input.clips
    .filter((clip) => clip.type !== "audio")
    .filter((clip) => !input.clipKeys || input.clipKeys.includes(clip.clipKey))
    .map((clip) => ({
      start: Math.max(clip.startTime, window.start),
      end: Math.min(clip.startTime + clip.durationSeconds, window.end),
    }))
    .filter((span) => span.end > span.start)
    .sort((a, b) => a.start - b.start)
  if (visible.length === 0) return spread(window.start, window.end, 4)
  if (visible.length === 1) {
    const [{ start, end }] = visible as [{ start: number; end: number }]
    const length = end - start
    // An entrance, the settled layout and the exit.
    return [start + length * 0.1, start + length * 0.5, end - length * 0.1]
  }
  return evenly(visible, DEFAULT_FRAMES).map(
    ({ start, end }) => (start + end) / 2,
  )
}

/** Ordered, distinct frame times inside the video. */
export function pickPreviewTimes(input: PreviewTimesInput): number[] {
  const wanted = input.at?.length ? [...input.at] : timesForFocus(input)
  const last = Math.max(0, input.duration - LAST_FRAME)
  const times: number[] = []
  for (const time of wanted
    .map((value) => Math.min(last, Math.max(0, value)))
    .sort((a, b) => a - b)) {
    const rounded = Math.round(time * 1000) / 1000
    const previous = times.at(-1)
    if (previous === undefined || rounded - previous >= SAME_FRAME) {
      times.push(rounded)
    }
  }
  return evenly(times, MAX_PREVIEW_FRAMES)
}
