import type { MotionPace } from "./clip-settings"

/** Plain names for the presets the compiler understands. */
export const MOTION_ENTRANCES = [
  { value: "none", label: "Already there" },
  { value: "fade-up", label: "Fades up" },
  { value: "fade-down", label: "Fades down" },
  { value: "slide-left", label: "Slides left" },
  { value: "slide-right", label: "Slides right" },
  { value: "scale-pop", label: "Pops in" },
  { value: "blur-in", label: "Comes into focus" },
  { value: "wipe-reveal", label: "Wipes in" },
  { value: "mask-reveal", label: "Rises into view" },
]

export const PACES: Array<{ value: MotionPace; label: string }> = [
  { value: "slow", label: "Slow" },
  { value: "medium", label: "Medium" },
  { value: "fast", label: "Fast" },
]

export const MEDIA_ENTRANCES = [
  { value: "none", label: "Straight in" },
  { value: "fade", label: "Fades in" },
  { value: "scale-in", label: "Grows in" },
  { value: "slide-up", label: "Slides up" },
  { value: "slide-down", label: "Slides down" },
  { value: "slide-left", label: "Slides left" },
  { value: "slide-right", label: "Slides right" },
  { value: "blur-in", label: "Comes into focus" },
  { value: "wipe-left", label: "Wipes left" },
  { value: "wipe-up", label: "Wipes up" },
  { value: "iris-in", label: "Opens in a circle" },
]

export const MEDIA_EXITS = [
  { value: "none", label: "Straight out" },
  { value: "fade", label: "Fades out" },
  { value: "scale-out", label: "Shrinks away" },
  { value: "slide-up", label: "Slides up" },
  { value: "slide-down", label: "Slides down" },
  { value: "slide-left", label: "Slides left" },
  { value: "slide-right", label: "Slides right" },
  { value: "blur-out", label: "Goes out of focus" },
  { value: "wipe-right", label: "Wipes right" },
  { value: "iris-out", label: "Closes in a circle" },
]

export const FITS = [
  { value: "cover", label: "Fill the frame" },
  { value: "contain", label: "Show all of it" },
]

export const MOVEMENTS = [
  { value: "none", label: "Still" },
  { value: "zoom-in", label: "Move closer" },
  { value: "zoom-out", label: "Pull back" },
  { value: "pan-left", label: "Drift left" },
  { value: "pan-right", label: "Drift right" },
]
