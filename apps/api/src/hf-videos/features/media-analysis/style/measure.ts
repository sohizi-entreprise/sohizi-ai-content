import type {
  HfAudioMap,
  MeasuredShot,
  PaletteColor,
  TimedWord,
  VideoRangeMeasurements,
} from "../model"

const MIN_RANGE_SECONDS = 120
const MAX_RANGES = 4
const LINE_PAUSE_SECONDS = 0.6
const MAX_LINE_WORDS = 24

/** A shot under the id the model and the blueprint both use. */
export type NumberedShot = MeasuredShot & { id: string }
export type NumberedLine = {
  id: string
  text: string
  start: number
  end: number
}

export function splitRanges(
  duration: number,
): Array<{ start: number; end: number }> {
  const count = Math.min(
    MAX_RANGES,
    Math.max(1, Math.ceil(duration / MIN_RANGE_SECONDS)),
  )
  const edge = (index: number) =>
    index === count
      ? duration
      : Math.round((duration * index * 1000) / count) / 1000
  return Array.from({ length: count }, (_, index) => ({
    start: edge(index),
    end: edge(index + 1),
  }))
}

function joinShots<T extends MeasuredShot>(a: T, b: MeasuredShot): T {
  const lengthA = a.end - a.start
  const lengthB = b.end - b.start
  const total = lengthA + lengthB || 1
  return {
    ...a,
    end: b.end,
    motion:
      Math.round(((a.motion * lengthA + b.motion * lengthB) / total) * 100) /
      100,
    keyframes: [...a.keyframes, ...b.keyframes],
    palette: lengthA >= lengthB ? a.palette : b.palette,
  }
}

/** Ranges are cut blindly, so a shot can start in one and end in the next. */
export function mergeRangeShots(
  ranges: ReadonlyArray<Pick<VideoRangeMeasurements, "start" | "shots">>,
): NumberedShot[] {
  const merged: MeasuredShot[] = []
  const ordered = [...ranges].sort((a, b) => a.start - b.start)
  for (const range of ordered) {
    for (const { startsWithCut, ...shot } of range.shots) {
      const previous = merged.at(-1)
      if (previous && !startsWithCut) {
        merged[merged.length - 1] = joinShots(previous, shot)
      } else {
        merged.push(shot)
      }
    }
  }
  return merged.map((shot, index) => ({
    ...shot,
    id: `s${String(index + 1).padStart(3, "0")}`,
  }))
}

/** Spoken lines from word times: a pause, a sentence end or a long run. */
export function groupLines(words: readonly TimedWord[]): NumberedLine[] {
  const lines: TimedWord[][] = []
  for (const word of words) {
    const current = lines.at(-1)
    const last = current?.at(-1)
    const breaks =
      !current ||
      !last ||
      word.start - last.end > LINE_PAUSE_SECONDS ||
      /[.!?…]["')\]]?$/.test(last.word) ||
      current.length >= MAX_LINE_WORDS
    if (breaks) lines.push([word])
    else current.push(word)
  }
  return lines.map((line, index) => ({
    id: `l${String(index + 1).padStart(3, "0")}`,
    text: line.map((word) => word.word).join(" "),
    start: line[0]!.start,
    end: line.at(-1)!.end,
  }))
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** The film's colours, weighted by screen time, with near-duplicates joined. */
export function mergePalette(
  shots: readonly MeasuredShot[],
  limit = 6,
): PaletteColor[] {
  const colors: PaletteColor[] = []
  const weighted = shots
    .flatMap((shot) =>
      shot.palette.map((color) => ({
        hex: color.hex,
        weight: color.weight * (shot.end - shot.start),
      })),
    )
    .sort((a, b) => b.weight - a.weight)
  for (const color of weighted) {
    const [r, g, b] = hexToRgb(color.hex)
    const near = colors.find((other) => {
      const [r2, g2, b2] = hexToRgb(other.hex)
      return Math.hypot(r - r2, g - g2, b - b2) < 48
    })
    if (near) near.weight += color.weight
    else colors.push({ ...color })
  }
  const total = colors.reduce((sum, color) => sum + color.weight, 0) || 1
  return colors
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit)
    .map(({ hex, weight }) => ({
      hex,
      weight: Math.round((weight / total) * 100) / 100,
    }))
}

/** How closely the cutting follows the music. */
export function cutRhythm(
  shots: readonly MeasuredShot[],
  audio: Pick<HfAudioMap, "beats" | "downbeats"> | null,
): {
  averageShot: number
  medianShot: number
  onBeatShare: number | null
  onDownbeatShare: number | null
} {
  const lengths = shots
    .map((shot) => shot.end - shot.start)
    .sort((a, b) => a - b)
  const cuts = shots.slice(1).map((shot) => shot.start)
  const share = (marks: readonly number[] | undefined) => {
    if (!marks?.length || cuts.length === 0) return null
    const hits = cuts.filter((cut) =>
      marks.some((mark) => Math.abs(mark - cut) <= 0.08),
    )
    return Math.round((hits.length / cuts.length) * 100) / 100
  }
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    averageShot: round(
      lengths.reduce((sum, value) => sum + value, 0) / (lengths.length || 1),
    ),
    medianShot: round(lengths[Math.floor(lengths.length / 2)] ?? 0),
    onBeatShare: share(audio?.beats),
    onDownbeatShare: share(audio?.downbeats),
  }
}
