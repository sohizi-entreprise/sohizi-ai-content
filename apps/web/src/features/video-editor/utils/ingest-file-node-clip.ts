import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { useVideoEditorStore } from "../store/editor-store"
import { secondsToFrames } from "./time"
import { probeImageDimensions, probeMediaDuration } from "./media-probe"
import { getFileContent } from "@/features/editor/requests"

type MediaFormat = "video" | "audio" | "image"

type DropGuide =
  | {
      mode: "insert"
      targetIndex: number
      valid: boolean
      insertFrame?: number | null
    }
  | { mode: "create"; insertIndex: number }

export type IngestMediaSource = {
  id: string
  name: string
  format: MediaFormat
  /** When present, skips a second content fetch (e.g. assets library drag). */
  url?: string | null
  source?: string | null
}

export type IngestFileNodeClipParams = {
  projectId: string
  node: IngestMediaSource
  startFrame: number
  guide: DropGuide | null
}

function resolveTrackId(
  guide: DropGuide | null,
  format: MediaFormat,
): string | undefined {
  const { tracks, insertTrackAt } = useVideoEditorStore.getState()

  if (!guide) return undefined

  if (guide.mode === "insert") {
    if (!guide.valid) return undefined
    return tracks[guide.targetIndex]?.id
  }

  return insertTrackAt(format, guide.insertIndex)
}

async function resolveMediaUrl(
  projectId: string,
  node: IngestMediaSource,
): Promise<{ url: string; name: string } | null> {
  if (node.url) {
    return { url: node.url, name: node.name }
  }

  const content = await getFileContent(projectId, node.id)
  if (content.type !== node.format) return null
  return { url: content.url, name: content.name }
}

export async function ingestFileNodeClip({
  projectId,
  node,
  startFrame,
  guide,
}: IngestFileNodeClipParams): Promise<string | null> {
  if (guide?.mode === "insert" && !guide.valid) return null

  const media = await resolveMediaUrl(projectId, node)
  if (!media) return null

  const trackId = resolveTrackId(guide, node.format)
  if (guide?.mode === "insert" && guide.valid && !trackId) return null

  const { fps, addVideoClip, addAudioClip, addImageClip } =
    useVideoEditorStore.getState()

  const effectiveStartFrame =
    guide?.mode === "insert" && guide.insertFrame != null
      ? guide.insertFrame
      : startFrame
  const base = {
    trackId,
    startFrame: effectiveStartFrame,
    ripple: true,
    url: media.url,
    fileName: media.name,
  }

  let clipId: string | null = null
  if (node.format === "video") {
    const seconds = await probeMediaDuration(media.url, "video")
    clipId = addVideoClip({
      ...base,
      durationInFrames: secondsToFrames(seconds, fps),
    })
  } else if (node.format === "audio") {
    const seconds = await probeMediaDuration(media.url, "audio")
    clipId = addAudioClip({
      ...base,
      durationInFrames: secondsToFrames(seconds, fps),
    })
  } else {
    const dims = await probeImageDimensions(media.url)
    clipId = addImageClip({
      ...base,
      width: dims.width,
      height: dims.height,
      durationInFrames: fps * 5,
    })
  }

  if (!clipId) useVideoEditorStore.getState().pruneEmptyTracks()
  else if (node.source === "ai-generated") {
    captureAnalyticsEvent("generated_asset_used", {
      project_id: projectId,
      media_type: node.format,
      destination: "timeline",
    })
  }
  return clipId
}
