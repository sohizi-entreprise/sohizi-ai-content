import {
  HF_CUT_TRANSITION_NAMES,
  type HfClipSpec,
  type HfShaderTransition,
  hfMotionElementSchema,
} from "@/hf-videos/libs/composition-spec"
import { type CompilerClipInput, escapeHtmlAttr } from "./compile-media"

type SceneClip = CompilerClipInput & { spec: HfClipSpec }

/** How far a clip edge may sit from the cut time and still count as that cut. */
const CUT_TOLERANCE_SECONDS = 0.15
/** Longer overlaps on one track are layered clips, not a cut. */
const MAX_CUT_OVERLAP_SECONDS = 1

const CUT_TRANSITION_NAMES = new Set<string>(HF_CUT_TRANSITION_NAMES)

export interface CompiledCutTransitions {
  /** Clips with their hold and crossfade applied. */
  clips: SceneClip[]
  /** Clips that need a wrapper, so transition tweens never fight the clip's own. */
  wrappedClipKeys: Set<string>
  /** Transitions left for the overlay compiler. */
  overlayTransitions: HfShaderTransition[]
  gsapLines: string[]
}

export function cutWrapperId(clipKey: string): string {
  return `${escapeHtmlAttr(clipKey)}-cut`
}

function round(seconds: number): number {
  return Number(seconds.toFixed(3))
}

function clipEnd(clip: SceneClip): number {
  return clip.startTime + clip.durationSeconds
}

function findOutgoingClip(
  incoming: SceneClip,
  clips: SceneClip[],
): SceneClip | undefined {
  const isAudio = incoming.type === "audio"
  const candidates = clips
    .filter((clip) => {
      if (clip === incoming || (clip.type === "audio") !== isAudio) return false
      const overlap = clipEnd(clip) - incoming.startTime
      return (
        clip.startTime < incoming.startTime &&
        overlap >= -CUT_TOLERANCE_SECONDS &&
        overlap <= MAX_CUT_OVERLAP_SECONDS &&
        clipEnd(clip) <= clipEnd(incoming)
      )
    })
    .sort((a, b) => b.startTime - a.startTime)

  return (
    candidates.find((clip) => clip.trackIndex === incoming.trackIndex) ??
    candidates.find(
      (clip) =>
        Math.abs(clipEnd(clip) - incoming.startTime) <= CUT_TOLERANCE_SECONDS,
    )
  )
}

/**
 * A transition has to reveal a finished picture. Anything that would still be
 * arriving is already in place; what arrives after the transition keeps its entrance.
 */
function withoutEntrance(spec: HfClipSpec, seconds: number): HfClipSpec {
  if (spec.kind === "video" || spec.kind === "image") {
    return { ...spec, enter: undefined }
  }
  if (spec.kind !== "motion-graphic") return spec
  return {
    ...spec,
    elements: (spec.elements ?? []).map((element) =>
      (element.enter?.delay ?? 0) < seconds
        ? {
            ...element,
            enter: {
              ...hfMotionElementSchema.shape.enter.unwrap().parse({}),
              ...element.enter,
              preset: "none" as const,
            },
          }
        : element,
    ),
  }
}

/** The outgoing picture stays whole until the transition has covered it. */
function withoutExit(spec: HfClipSpec): HfClipSpec {
  if (spec.kind === "video" || spec.kind === "image") {
    return { ...spec, exit: undefined }
  }
  if (spec.kind !== "motion-graphic") return spec
  return {
    ...spec,
    elements: (spec.elements ?? []).map((element) => ({
      ...element,
      exit: undefined,
    })),
  }
}

const HIDDEN_INSET: Record<
  NonNullable<HfShaderTransition["direction"]>,
  {
    incoming: string
    outgoing: string
    axis: "xPercent" | "yPercent"
    sign: 1 | -1
  }
> = {
  "left-to-right": {
    incoming: "inset(0% 100% 0% 0%)",
    outgoing: "inset(0% 0% 0% 100%)",
    axis: "xPercent",
    sign: 1,
  },
  "right-to-left": {
    incoming: "inset(0% 0% 0% 100%)",
    outgoing: "inset(0% 100% 0% 0%)",
    axis: "xPercent",
    sign: -1,
  },
  "top-to-bottom": {
    incoming: "inset(0% 0% 100% 0%)",
    outgoing: "inset(100% 0% 0% 0%)",
    axis: "yPercent",
    sign: 1,
  },
  "bottom-to-top": {
    incoming: "inset(100% 0% 0% 0%)",
    outgoing: "inset(0% 0% 100% 0%)",
    axis: "yPercent",
    sign: -1,
  },
}
const FULL_INSET = "inset(0% 0% 0% 0%)"

function compilePairGsap(
  transition: HfShaderTransition,
  outgoing: SceneClip,
  incoming: SceneClip,
  duration: number,
): string[] {
  const start = round(incoming.startTime)
  const inId = `#${cutWrapperId(incoming.clipKey)}`
  const outId = `#${cutWrapperId(outgoing.clipKey)}`
  const incomingOnTop = incoming.zIndex >= outgoing.zIndex
  const ease = transition.ease || "power2.inOut"
  const direction = HIDDEN_INSET[transition.direction ?? "left-to-right"]

  // immediateRender is off so a later tween cannot restyle the clip before its turn.
  const tween = (
    target: string,
    from: Record<string, string | number>,
    to: Record<string, string | number>,
  ) =>
    `  tl.fromTo("${target}", ${JSON.stringify(from)}, ${JSON.stringify({ ...to, duration, ease, immediateRender: false })}, ${start});`

  // Whichever clip is in front has to do the revealing.
  const crossfade = incomingOnTop
    ? tween(inId, { opacity: 0 }, { opacity: 1 })
    : tween(outId, { opacity: 1 }, { opacity: 0 })
  const lines: string[] = []

  switch (transition.shader) {
    case "dissolve":
      lines.push(crossfade)
      break
    case "zoom":
      if (incomingOnTop) {
        lines.push(crossfade, tween(outId, { scale: 1 }, { scale: 1.4 }))
      } else {
        lines.push(
          tween(outId, { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.4 }),
        )
      }
      break
    case "wipe":
      lines.push(
        incomingOnTop
          ? tween(
              inId,
              { clipPath: direction.incoming },
              { clipPath: FULL_INSET },
            )
          : tween(
              outId,
              { clipPath: FULL_INSET },
              { clipPath: direction.outgoing },
            ),
      )
      break
    case "slide":
      lines.push(
        tween(
          inId,
          { [direction.axis]: -100 * direction.sign },
          { [direction.axis]: 0 },
        ),
        tween(
          outId,
          { [direction.axis]: 0 },
          { [direction.axis]: 100 * direction.sign },
        ),
      )
      break
  }

  lines.push(
    `  tl.set("${outId}", { opacity: 0 }, ${round(start + duration)});`,
  )
  return lines
}

/**
 * Dissolve, wipe, slide and zoom need both clips on screen, so the outgoing clip
 * is held past the cut while the incoming one arrives. The incoming clip keeps
 * its own timing. Fade dips through black, so it needs no hold.
 */
export function compileCutTransitions(
  transitions: ReadonlyArray<HfShaderTransition> | undefined,
  clips: ReadonlyArray<SceneClip>,
): CompiledCutTransitions {
  const next = clips.map((clip) => ({ ...clip }))
  const wrappedClipKeys = new Set<string>()
  const overlayTransitions: HfShaderTransition[] = []
  const gsapLines: string[] = []
  const paired = new Set<string>()

  for (const transition of transitions ?? []) {
    const isFade = transition.shader === "fade"
    if (isFade || !CUT_TRANSITION_NAMES.has(transition.shader)) {
      overlayTransitions.push(transition)
      if (!isFade || !transition.blendAudio) continue
    }

    let blended = false
    const incomingClips = next.filter(
      (clip) =>
        Math.abs(clip.startTime - transition.time) <= CUT_TOLERANCE_SECONDS,
    )
    for (const incoming of incomingClips) {
      const isAudio = incoming.type === "audio"
      if (isAudio && !transition.blendAudio) continue
      const outgoing = findOutgoingClip(incoming, next)
      if (!outgoing || paired.has(incoming.clipKey)) continue
      // One outgoing clip can only leave once.
      if (paired.has(`out:${outgoing.clipKey}`)) continue
      paired.add(incoming.clipKey)
      paired.add(`out:${outgoing.clipKey}`)

      const duration = round(
        Math.min(transition.duration, incoming.durationSeconds),
      )

      if (transition.blendAudio) {
        const fadeSeconds = isFade ? duration / 2 : duration
        if (incoming.spec.kind === "video" || incoming.spec.kind === "audio") {
          incoming.spec = { ...incoming.spec, fadeIn: fadeSeconds }
        }
        if (
          isFade &&
          (outgoing.spec.kind === "video" || outgoing.spec.kind === "audio")
        ) {
          outgoing.spec = { ...outgoing.spec, fadeOut: fadeSeconds }
        }
      }
      if (isFade) continue

      outgoing.holdSeconds = round(
        Math.max(0, incoming.startTime + duration - clipEnd(outgoing)),
      )
      outgoing.holdAudio = Boolean(transition.blendAudio)
      if (isAudio) continue

      incoming.spec = withoutEntrance(incoming.spec, duration)
      outgoing.spec = withoutExit(outgoing.spec)

      blended = true
      wrappedClipKeys.add(incoming.clipKey)
      wrappedClipKeys.add(outgoing.clipKey)
      gsapLines.push(
        ...compilePairGsap(transition, outgoing, incoming, duration),
      )
    }

    // With no two clips to blend, dip through black so the transition still shows.
    if (!isFade && !blended) {
      overlayTransitions.push({ ...transition, shader: "fade" })
    }
  }

  // A held clip ends later than authored, which would push clips anchored to its end.
  const heldKeys = new Set(
    next.filter((clip) => clip.holdSeconds).map((clip) => clip.clipKey),
  )
  for (const clip of next) {
    const anchorKey = clip.startAnchor?.trim().split(/\s/)[0]
    if (anchorKey && heldKeys.has(anchorKey)) clip.startAnchor = null
  }

  return { clips: next, wrappedClipKeys, overlayTransitions, gsapLines }
}
