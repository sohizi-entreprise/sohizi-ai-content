import type { IconName, VisualTypeKind } from "@sohizi/ui-v2"
import type { HfVideoClip } from "@/shared/api"

export const SKIP_SECONDS = 5
export const TIMELINE_ZOOM = { min: 0, max: 100, step: 10, maxFactor: 4 }
export const RULER_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300]
export const RULER_TICKS_PER_VIEW = 8
// Track label column (12px inset + 112px header) plus the 8px gap before the lanes.
export const TRACK_LABEL_WIDTH = 132

export interface TimelineTrackRow {
  id: "video" | "motion-graphic" | "three-scene" | "audio"
  label: string
  iconName: IconName
  clips: Array<HfVideoClip>
}

export function mapClipToVisualType(clipType: string): VisualTypeKind {
  if (clipType === "video") return "AI video"
  if (clipType === "image") return "AI still"
  if (clipType === "three-scene") return "Stock"
  return "Motion graphic"
}

export function groupClipsByTrackRow(
  clips: ReadonlyArray<HfVideoClip>,
): Array<TimelineTrackRow> {
  const threeClips = clips.filter((c) => c.type === "three-scene")
  const mgClips = clips.filter(
    (c) => c.type === "motion-graphic" || c.type === "registry-block",
  )
  const videoClips = clips.filter(
    (c) => c.type === "video" || c.type === "image",
  )
  const audioClips = clips.filter((c) => c.type === "audio")

  const rows: Array<TimelineTrackRow> = [
    {
      id: "video",
      label: "Video",
      iconName: "film",
      clips: videoClips,
    },
    {
      id: "motion-graphic",
      label: "Motion",
      iconName: "shapes",
      clips: mgClips,
    },
    {
      id: "three-scene",
      label: "3D",
      iconName: "layers",
      clips: threeClips,
    },
    {
      id: "audio",
      label: "Music",
      iconName: "music",
      clips: audioClips,
    },
  ]

  return rows.filter((row) => row.clips.length > 0)
}

export function computeTimelineMetrics(input: {
  durationSeconds: number
  currentTime: number
  timelineZoom: number
}) {
  const { durationSeconds, currentTime, timelineZoom } = input
  const zoomFactor =
    1 + (timelineZoom / TIMELINE_ZOOM.max) * (TIMELINE_ZOOM.maxFactor - 1)
  const rulerStep =
    RULER_STEPS.find(
      (step) => durationSeconds / step <= RULER_TICKS_PER_VIEW * zoomFactor,
    ) ?? RULER_STEPS[RULER_STEPS.length - 1]
  const timeTicks = Array.from(
    { length: Math.ceil(durationSeconds / rulerStep) },
    (_, idx) => idx * rulerStep,
  )
  const toTimelinePct = (seconds: number) =>
    (seconds / Math.max(durationSeconds, 0.1)) * 100

  const playheadPct = Math.min(
    100,
    (currentTime / Math.max(durationSeconds, 0.1)) * 100,
  )

  return {
    zoomFactor,
    timeTicks,
    toTimelinePct,
    playheadPct,
  }
}

/** What the settings panel is showing. Only one thing is selected at a time. */
export type TimelineSelection =
  | { type: "clip"; clipKey: string }
  | { type: "cut"; cutId: string }
  | { type: "transition"; transitionId: string }
