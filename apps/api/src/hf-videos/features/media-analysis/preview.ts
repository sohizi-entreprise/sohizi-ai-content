import {
  HYPERFRAMES_VERSION,
  pinHyperframesRuntime,
} from "@/hf-videos/libs/hyperframes-version"
import { getErrorMessage } from "@/utils/get-error-message"
import type { HfProjectBundle } from "../projects/model"
import { hashInput } from "./jobs"
import type { HfPreviewImage, HfPreviewResult } from "./model"
import {
  findCuts,
  pickPreviewTimes,
  previewWindow,
  type PreviewFocus,
} from "./preview-times"
import { claimMediaJob, completeMediaJob, failMediaJob } from "./repository"
import {
  loadAudibleClips,
  timelineBeats,
  type TimelineBeat,
} from "./timeline-audio"
import { renderPreview, type WorkerPreview } from "./worker-client"

/** Bump when the container draws or reports something different. */
const PREVIEW_VERSION = 1
const MAX_CUTS_LISTED = 40
const ON_BEAT_SECONDS = 0.04

export type PreviewRequest = {
  at?: number[]
  range?: { start: number; end: number }
  clipKeys?: string[]
  focus: PreviewFocus
}

type DrawnPreview = Pick<WorkerPreview, "frames" | "errors" | "missingMedia">

/** What the renderer saw, as text the model can act on. */
export function reportFrames(drawn: DrawnPreview): string {
  const frames = drawn.frames.map((frame, index) => {
    const clips = frame.clips.map((clip) => {
      const faded = clip.opacity < 0.95 ? `, opacity ${clip.opacity}` : ""
      const text = clip.text ? ` "${clip.text}"` : ""
      return `${clip.id}${text} [${clip.box.join(", ")}]${faded}`
    })
    return `${index + 1}. ${frame.time}s: ${clips.join("; ") || "nothing on screen"}`
  })

  // The same overflow usually shows in many frames, so it is listed once.
  const problems = new Map<string, number[]>()
  const add = (line: string, time: number) => {
    const times = problems.get(line) ?? []
    problems.set(line, [...times, time])
  }
  for (const frame of drawn.frames) {
    for (const issue of frame.layout) {
      if (issue.severity === "info") continue
      const text = issue.text ? ` "${issue.text}"` : ""
      const fix = issue.fixHint ? ` ${issue.fixHint}` : ""
      add(
        `${issue.severity} ${issue.selector}${text}: ${issue.message}${fix}`,
        frame.time,
      )
    }
    for (const low of frame.contrast) {
      add(
        `warning ${low.selector} "${low.text}": contrast ${low.ratio}, needs ${low.required}.`,
        frame.time,
      )
    }
  }
  const lines = [
    ...[...problems].map(
      ([line, times]) => `- ${line} (at ${times.join(", ")}s)`,
    ),
    ...drawn.missingMedia.map(
      ({ url, reason }) => `- error Media did not load: ${url} (${reason})`,
    ),
    ...drawn.errors.map((error) => `- error ${error}`),
  ]
  return [
    "On screen, with [x, y, width, height] in percent of the frame:",
    ...frames,
    "",
    lines.length > 0 ? "Problems found:" : "Problems found: none",
    ...lines,
  ].join("\n")
}

export function reportCuts(
  cuts: ReturnType<typeof findCuts>,
  beats: readonly TimelineBeat[],
): string {
  if (cuts.length === 0 || beats.length === 0) return ""
  const lines = cuts.slice(0, MAX_CUTS_LISTED).map(({ time, clipKeys }) => {
    const nearest = beats.reduce((best, beat) =>
      Math.abs(beat.time - time) < Math.abs(best.time - time) ? beat : best,
    )
    const offset = time - nearest.time
    const kind = nearest.isDownbeat ? "downbeat" : "beat"
    const distance =
      Math.abs(offset) <= ON_BEAT_SECONDS
        ? `on the ${kind}`
        : `${Math.abs(offset).toFixed(2)}s ${offset > 0 ? "after" : "before"} the ${kind} at ${nearest.time.toFixed(2)}s`
    return `- ${time.toFixed(2)}s ${clipKeys.join(", ")}: ${distance}`
  })
  const more = cuts.length - lines.length
  return [
    "Cuts and the nearest beat:",
    ...lines,
    ...(more > 0 ? [`(${more} more; ask for a shorter range)`] : []),
  ].join("\n")
}

function labelImages(
  images: WorkerPreview["images"],
  times: number[],
): HfPreviewImage[] {
  return images.map((image, index) => ({
    url: image.url,
    label:
      images.length === times.length
        ? `frame at ${times[index]}s`
        : `contact sheet, frames at ${times.map((time) => `${time}s`).join(", ")}`,
  }))
}

/** The same cut at the same times looks the same, so it is drawn once. */
async function drawOnce(
  projectId: string,
  html: string,
  times: number[],
  signal?: AbortSignal,
): Promise<HfPreviewResult> {
  const hash = hashInput(html, times, HYPERFRAMES_VERSION, PREVIEW_VERSION)
  const { job } = await claimMediaJob({
    projectId,
    assetId: null,
    kind: "preview",
    inputHash: hash,
  })
  if (job.status === "completed" && job.result?.type === "preview") {
    return job.result
  }
  try {
    const drawn = await renderPreview({ projectId, hash, html, times }, signal)
    const result: HfPreviewResult = {
      type: "preview",
      images: labelImages(drawn.images, times),
      report: reportFrames(drawn),
    }
    await completeMediaJob(job.id, result)
    return result
  } catch (error) {
    await failMediaJob(job.id, getErrorMessage(error, "Preview failed"))
    throw error
  }
}

export async function previewTimeline(
  bundle: HfProjectBundle,
  request: PreviewRequest,
  signal?: AbortSignal,
): Promise<{ images: HfPreviewImage[]; report: string; times: number[] }> {
  const { composition, project } = bundle
  if (!composition.compiledHtml || bundle.clips.length === 0) {
    throw new Error("The timeline is empty, so there is nothing to preview.")
  }
  const known = new Set(bundle.clips.map((clip) => clip.clipKey))
  const unknown = request.clipKeys?.filter((key) => !known.has(key)) ?? []
  if (unknown.length > 0) {
    throw new Error(`No clip on the timeline is called ${unknown.join(", ")}.`)
  }

  // Compiled HTML runs to the end of the last clip, past the set duration.
  const duration = Math.max(
    composition.durationSeconds,
    ...bundle.clips.map((clip) => clip.startTime + clip.durationSeconds),
  )
  const hidden = new Set(
    bundle.tracks.filter((track) => track.hidden).map((track) => track.id),
  )
  const clips = bundle.clips.filter((clip) => !hidden.has(clip.trackId))
  const window = previewWindow({ ...request, duration, clips })
  if (window.end <= window.start) {
    throw new Error(`The range must fall inside the ${duration}s video.`)
  }

  const audible = await loadAudibleClips(bundle, window)
  const beats = timelineBeats(audible, window)
  const times = pickPreviewTimes({
    ...request,
    duration,
    clips,
    downbeats: beats.filter((beat) => beat.isDownbeat).map((beat) => beat.time),
  })
  const drawn = await drawOnce(
    project.id,
    pinHyperframesRuntime(composition.compiledHtml),
    times,
    signal,
  )
  const report = [
    `Preview of revision ${composition.currentRevision}, ${duration}s long.`,
    drawn.report,
    reportCuts(findCuts(clips, window), beats),
  ]
    .filter(Boolean)
    .join("\n\n")
  return { images: drawn.images, report, times }
}
