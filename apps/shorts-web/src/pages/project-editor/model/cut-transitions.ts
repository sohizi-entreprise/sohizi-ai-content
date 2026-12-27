import type { IconName } from "@sohizi/ui-v2"
import type {
  HfCutTransitionName,
  HfShaderName,
  HfShaderTransition,
  HfTransitionDirection,
  HfVideoClip,
} from "@/shared/api"

// These match how the compiler pairs clips, so the timeline shows what will play.
const CUT_TOLERANCE_SECONDS = 0.15
const MAX_CUT_OVERLAP_SECONDS = 1

export const TRANSITION_LENGTH = { min: 0.2, max: 2, step: 0.1, default: 0.8 }

export type TransitionKind = "cut" | HfCutTransitionName

export const TRANSITION_KINDS: ReadonlyArray<{
  value: TransitionKind
  label: string
  iconName: IconName
}> = [
  { value: "cut", label: "Cut", iconName: "cut" },
  { value: "dissolve", label: "Dissolve", iconName: "blend" },
  { value: "fade", label: "Fade", iconName: "contrast" },
  { value: "wipe", label: "Wipe", iconName: "wipe" },
  { value: "slide", label: "Slide", iconName: "slide" },
  { value: "zoom", label: "Zoom", iconName: "zoom-in" },
]

export const TRANSITION_DIRECTIONS: ReadonlyArray<{
  value: HfTransitionDirection
  label: string
}> = [
  { value: "left-to-right", label: "Left to right" },
  { value: "right-to-left", label: "Right to left" },
  { value: "top-to-bottom", label: "Top to bottom" },
  { value: "bottom-to-top", label: "Bottom to top" },
]

export interface TimelineCut {
  id: string
  time: number
  from: HfVideoClip
  to: HfVideoClip
}

function clipEnd(clip: HfVideoClip) {
  return clip.startTime + clip.durationSeconds
}

/** Every place where one picture ends as another begins. */
export function findCuts(
  clips: ReadonlyArray<HfVideoClip>,
): Array<TimelineCut> {
  const visuals = clips.filter((clip) => clip.type !== "audio")
  const cuts: Array<TimelineCut> = []

  for (const to of visuals) {
    const candidates = visuals
      .filter((from) => {
        const overlap = clipEnd(from) - to.startTime
        return (
          from.startTime < to.startTime &&
          overlap >= -CUT_TOLERANCE_SECONDS &&
          overlap <= MAX_CUT_OVERLAP_SECONDS &&
          clipEnd(from) <= clipEnd(to)
        )
      })
      .sort((a, b) => b.startTime - a.startTime)
    const from =
      candidates.find((clip) => clip.trackId === to.trackId) ??
      candidates.find(
        (clip) =>
          Math.abs(clipEnd(clip) - to.startTime) <= CUT_TOLERANCE_SECONDS,
      )
    if (from) {
      cuts.push({
        id: `${from.clipKey}:${to.clipKey}`,
        time: to.startTime,
        from,
        to,
      })
    }
  }

  return cuts.sort((a, b) => a.time - b.time)
}

function isAtTime(transition: HfShaderTransition, time: number) {
  return Math.abs(transition.time - time) <= CUT_TOLERANCE_SECONDS
}

export function transitionAt(
  transitions: ReadonlyArray<HfShaderTransition>,
  time: number,
): HfShaderTransition | null {
  return transitions.find((transition) => isAtTime(transition, time)) ?? null
}

/** Transitions that sit away from any cut, e.g. after a clip moved. */
export function findLooseTransitions(
  transitions: ReadonlyArray<HfShaderTransition>,
  cuts: ReadonlyArray<TimelineCut>,
): Array<HfShaderTransition> {
  return transitions.filter(
    (transition) => !cuts.some((cut) => isAtTime(transition, cut.time)),
  )
}

/** The kind to highlight, or null for an older effect the picker has no tile for. */
export function transitionKind(
  transition: HfShaderTransition | null,
): TransitionKind | null {
  if (!transition) return "cut"
  return (
    TRANSITION_KINDS.find((kind) => kind.value === transition.shader)?.value ??
    null
  )
}

export function transitionLabel(shader: HfShaderName): string {
  const kind = TRANSITION_KINDS.find((item) => item.value === shader)
  if (kind) return kind.label
  const words = shader.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function transitionIcon(shader: HfShaderName): IconName {
  return (
    TRANSITION_KINDS.find((item) => item.value === shader)?.iconName ??
    "sparkles"
  )
}

export function hasDirection(shader: HfShaderName): boolean {
  return shader === "wipe" || shader === "slide"
}

export function formatTransitionLength(seconds: number): string {
  return `${Number(seconds.toFixed(2))}s`
}

/** Where to park the playhead so the transition is visible mid-way. */
export function transitionPreviewTime(
  transition: HfShaderTransition | null,
  time: number,
): number {
  const kind = transitionKind(transition)
  if (!transition || kind === null || kind === "fade") return time
  return time + transition.duration / 2
}

/** Replaces whatever plays at `time`. A `cut` removes it. */
export function setTransitionAt(
  transitions: ReadonlyArray<HfShaderTransition>,
  time: number,
  change: Partial<Omit<HfShaderTransition, "id" | "time" | "shader">> & {
    kind?: TransitionKind
  },
): Array<HfShaderTransition> {
  const { kind, ...fields } = change
  const existing = transitionAt(transitions, time)
  const others = transitions.filter((item) => !isAtTime(item, time))
  if (kind === "cut" || (!existing && !kind)) return others

  const next: HfShaderTransition = {
    id: existing?.id ?? `cut-${Math.round(time * 1000)}`,
    duration: TRANSITION_LENGTH.default,
    shader: "dissolve",
    ease: "power2.inOut",
    ...existing,
    ...fields,
    time,
    ...(kind ? { shader: kind } : {}),
  }
  return [...others, next].sort((a, b) => a.time - b.time)
}

export function setTransitionOnEveryCut(
  transitions: ReadonlyArray<HfShaderTransition>,
  cuts: ReadonlyArray<TimelineCut>,
  source: HfShaderTransition,
): Array<HfShaderTransition> {
  const { id: _id, time: _time, shader: _shader, ...fields } = source
  return cuts.reduce<Array<HfShaderTransition>>(
    (result, cut) => {
      const others = result.filter((item) => !isAtTime(item, cut.time))
      const existing = transitionAt(result, cut.time)
      return [
        ...others,
        {
          ...fields,
          shader: source.shader,
          id: existing?.id ?? `cut-${Math.round(cut.time * 1000)}`,
          time: cut.time,
        },
      ].sort((a, b) => a.time - b.time)
    },
    [...transitions],
  )
}
