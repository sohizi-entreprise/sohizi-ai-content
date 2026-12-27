import { listProjectAssets } from "../assets/repository"
import type { HfProjectBundle } from "../projects/model"
import { pointsOnTimeline, spanOnTimeline, type ClipTiming } from "./clip-time"
import { hashInput } from "./jobs"
import {
  AUDIO_ANALYZER_VERSION,
  type HfAudioMap,
  type HfTranscript,
} from "./model"
import { findMediaJob } from "./repository"
import { getStoredTranscript } from "./transcript"

type Window = { start: number; end: number }

export type AudibleClip = {
  clipKey: string
  src: string
  timing: ClipTiming
  /** Null when the sound is not a file of this project, such as a stock link. */
  asset: { id: string; projectId: string; name: string; url: string } | null
  map: HfAudioMap | null
  /** Null until someone asks for one. */
  transcript: HfTranscript | null
  /** Why there is no map yet. */
  status: "ready" | "missing" | "running" | "failed" | "not_in_project"
  error: string | null
}

type Bundle = Pick<HfProjectBundle, "project" | "tracks" | "clips">

/** Clips that make sound inside the window, with their stored maps. */
export async function loadAudibleClips(
  bundle: Bundle,
  window: Window,
): Promise<AudibleClip[]> {
  const silentTracks = new Set(
    bundle.tracks
      .filter((track) => track.muted || track.hidden)
      .map((track) => track.id),
  )
  const audible = bundle.clips.flatMap((clip) => {
    const { spec } = clip
    const hasSound =
      spec.kind === "audio" || (spec.kind === "video" && spec.hasAudio)
    if (!hasSound || spec.volume === 0 || silentTracks.has(clip.trackId)) {
      return []
    }
    const end = clip.startTime + clip.durationSeconds
    if (end <= window.start || clip.startTime >= window.end) return []
    const timing: ClipTiming = {
      startTime: clip.startTime,
      durationSeconds: clip.durationSeconds,
      mediaStart: spec.mediaStart ?? 0,
      speedRamp: spec.speedRamp,
    }
    return [{ clipKey: clip.clipKey, src: spec.src, timing }]
  })
  if (audible.length === 0) return []

  const projectId = bundle.project.id
  const assets = new Map(
    (await listProjectAssets(projectId)).map((asset) => [asset.url, asset]),
  )
  const sources = [...new Set(audible.map((clip) => clip.src))]
  const stored = new Map(
    await Promise.all(
      sources.map(async (url) => {
        const [job, transcript] = await Promise.all([
          findMediaJob({
            projectId,
            kind: "audio_map",
            inputHash: hashInput(url, AUDIO_ANALYZER_VERSION),
          }),
          getStoredTranscript(projectId, url),
        ])
        return [url, { job, transcript }] as const
      }),
    ),
  )

  return audible.map((clip): AudibleClip => {
    const asset = assets.get(clip.src) ?? null
    const { job, transcript } = stored.get(clip.src)!
    const map = job?.result?.type === "audio_map" ? job.result : null
    const status = map
      ? "ready"
      : !asset
        ? "not_in_project"
        : !job
          ? "missing"
          : job.status === "failed"
            ? "failed"
            : "running"
    return {
      ...clip,
      asset: asset && {
        id: asset.id,
        projectId,
        name: asset.name,
        url: asset.url,
      },
      map,
      transcript,
      status,
      error: job?.error ?? null,
    }
  })
}

export type TimelineBeat = {
  time: number
  isDownbeat: boolean
  clipKey: string
}

/** Musical beats of every audible clip, in timeline seconds. */
export function timelineBeats(
  clips: readonly Pick<AudibleClip, "clipKey" | "timing" | "map">[],
  window: Window,
): TimelineBeat[] {
  return clips
    .flatMap(({ clipKey, timing, map }) => {
      if (!map) return []
      const downbeats = new Set(map.downbeats)
      return pointsOnTimeline(timing, map.beats, window).map(
        ({ index, time }) => ({
          time,
          isDownbeat: downbeats.has(map.beats[index]!),
          clipKey,
        }),
      )
    })
    .sort((a, b) => a.time - b.time)
}

/** One clip's map as heard on the timeline. */
export function mapOnTimeline(
  timing: ClipTiming,
  map: HfAudioMap,
  window: Window,
): HfAudioMap {
  const points = (values: readonly number[]) =>
    pointsOnTimeline(timing, values, window)
  const beats = points(map.beats)
  return {
    ...map,
    beats: beats.map((beat) => beat.time),
    beatStrengths: beats.map((beat) => map.beatStrengths[beat.index] ?? 0),
    downbeats: points(map.downbeats).map((beat) => beat.time),
    onsets: points(map.onsets).map((onset) => onset.time),
    silences: map.silences.flatMap(([start, end]) => {
      const span = spanOnTimeline(timing, { start, end }, window)
      return span ? [[span.start, span.end] as [number, number]] : []
    }),
    sections: map.sections.flatMap((section) => {
      const span = spanOnTimeline(timing, section, window)
      return span ? [{ energy: section.energy, ...span }] : []
    }),
  }
}

export function transcriptOnTimeline(
  timing: ClipTiming,
  transcript: HfTranscript,
  window: Window,
): HfTranscript {
  return {
    ...transcript,
    words: transcript.words.flatMap((word) => {
      const span = spanOnTimeline(timing, word, window)
      return span ? [{ word: word.word, ...span }] : []
    }),
  }
}
