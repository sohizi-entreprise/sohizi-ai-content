import type { ToolResult } from "@/agent/runtime"
import { getProjectAsset } from "@/hf-videos/features/assets/repository"
import {
  renderAudioMap,
  renderWords,
} from "@/hf-videos/features/media-analysis/audio-report"
import {
  requestAudioMap,
  requestStyleBlueprint,
  requestTranscript,
} from "@/hf-videos/features/media-analysis/jobs"
import {
  MAX_ANALYSIS_SECONDS,
  type HfAudioMap,
  type HfMediaJobRow,
  type HfTranscript,
} from "@/hf-videos/features/media-analysis/model"
import { previewTimeline } from "@/hf-videos/features/media-analysis/preview"
import {
  getMediaJob,
  listStyleBlueprints,
} from "@/hf-videos/features/media-analysis/repository"
import { compileBlueprintToMarkdown } from "@/hf-videos/features/media-analysis/style/to-markdown"
import {
  loadAudibleClips,
  mapOnTimeline,
  transcriptOnTimeline,
  type AudibleClip,
} from "@/hf-videos/features/media-analysis/timeline-audio"
import { getStoredTranscript } from "@/hf-videos/features/media-analysis/transcript"
import { requireProjectBundle } from "@/hf-videos/features/projects/service"
import type { HfPayer } from "../../llm"
import type { HfToolCallRecord } from "../../model"
import type { JobManager } from "../../runtime/job-manager"
import type {
  AnalyzeStyleInput,
  GenerateTranscriptInput,
  GetAudioMapInput,
  GetStyleBlueprintInput,
  PreviewTimelineInput,
} from "./schema"

export type MediaToolEnv = {
  projectId: string
  payer: HfPayer
  recordedToolCalls: HfToolCallRecord[]
  toolCallId?: string
  abortSignal?: AbortSignal
  jobManager?: JobManager
}

/** Short enough not to stall a run; most songs are ready by then. */
const AUDIO_WAIT_MS = 45_000
const AUDIO_POLL_MS = 2_500

/** Records the call for the chat and turns any error into a failed result. */
async function recorded(
  env: MediaToolEnv,
  toolName: string,
  args: Record<string, unknown>,
  run: () => Promise<ToolResult & { summary: string }>,
): Promise<ToolResult> {
  const record = (resultSummary: string, ok: boolean) =>
    env.recordedToolCalls.push({
      toolCallId: env.toolCallId || `${toolName}-${Date.now()}`,
      toolName,
      args,
      resultSummary,
      ok,
    })
  try {
    const { summary, ...result } = await run()
    record(summary, result.success)
    return result
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tool failed"
    record(message, false)
    return { success: false, output: message }
  }
}

export function previewTimelineFn(
  input: PreviewTimelineInput,
  env: MediaToolEnv,
): Promise<ToolResult> {
  return recorded(env, "previewTimeline", input, async () => {
    const bundle = await requireProjectBundle(env.projectId)
    const preview = await previewTimeline(bundle, input, env.abortSignal)
    return {
      success: true,
      output: preview.report,
      images: preview.images,
      summary: `Previewed ${preview.times.length} frame(s)`,
    }
  })
}

const isOpen = (job: HfMediaJobRow | null) =>
  job?.status === "pending" || job?.status === "processing"

async function waitForJobs(
  projectId: string,
  jobs: HfMediaJobRow[],
  signal?: AbortSignal,
): Promise<void> {
  const deadline = Date.now() + AUDIO_WAIT_MS
  let open = jobs.filter(isOpen).map((job) => job.id)
  while (open.length > 0 && Date.now() < deadline && !signal?.aborted) {
    await new Promise((resolve) => setTimeout(resolve, AUDIO_POLL_MS))
    const latest = await Promise.all(
      open.map((id) => getMediaJob(projectId, id)),
    )
    open = latest.filter(isOpen).map((job) => job!.id)
  }
}

const STILL_RUNNING =
  "Still being measured. Carry on, and call getAudioMap again in a later step."

async function requireSoundAsset(projectId: string, assetId: string) {
  const asset = await getProjectAsset(projectId, assetId)
  if (!asset || (asset.type !== "audio" && asset.type !== "video")) {
    throw new Error("No audio or video file in this project has that id.")
  }
  return asset
}

async function mapAsset(
  input: GetAudioMapInput & { assetId: string },
  env: MediaToolEnv,
): Promise<string> {
  const asset = await requireSoundAsset(env.projectId, input.assetId)
  const started = await requestAudioMap(asset)
  await waitForJobs(env.projectId, [started], env.abortSignal)
  const job = await getMediaJob(env.projectId, started.id)
  if (job?.status === "failed") {
    throw new Error(`The sound could not be measured: ${job.error}`)
  }
  if (job?.result?.type !== "audio_map") return STILL_RUNNING
  const map = job.result
  const window = input.range ?? { start: 0, end: map.duration }
  const whole = { startTime: 0, durationSeconds: map.duration, mediaStart: 0 }
  const transcript = await getStoredTranscript(env.projectId, asset.url)
  return `${asset.name}, ${map.duration}s. Times are seconds in the file.\n${renderAudioMap(
    mapOnTimeline(whole, map, window),
    transcript && transcriptOnTimeline(whole, transcript, window),
  )}`
}

function describeClip(
  clip: AudibleClip,
  render: (map: HfAudioMap, transcript: HfTranscript | null) => string,
): string {
  const { startTime, durationSeconds, mediaStart } = clip.timing
  const title = `## ${clip.clipKey} (${clip.asset?.name ?? clip.src})\nPlays ${startTime}s to ${Number((startTime + durationSeconds).toFixed(3))}s, from ${mediaStart}s in the file.`
  if (clip.map) return `${title}\n${render(clip.map, clip.transcript)}`
  const reason = {
    ready: "",
    missing: STILL_RUNNING,
    running: STILL_RUNNING,
    failed: `Could not be measured: ${clip.error}`,
    not_in_project:
      "Not one of this project's files, so it cannot be measured.",
  }[clip.status]
  return `${title}\n${reason}`
}

async function mapTimeline(
  input: GetAudioMapInput,
  env: MediaToolEnv,
): Promise<string> {
  const bundle = await requireProjectBundle(env.projectId)
  const window = input.range ?? { start: 0, end: Number.POSITIVE_INFINITY }
  let clips = await loadAudibleClips(bundle, window)
  if (clips.length === 0)
    return "Nothing on this part of the timeline has sound."

  const unmeasured = new Map(
    clips.flatMap((clip) =>
      clip.asset && (clip.status === "missing" || clip.status === "running")
        ? [[clip.asset.id, clip.asset] as const]
        : [],
    ),
  )
  if (unmeasured.size > 0) {
    const jobs = await Promise.all(
      [...unmeasured.values()].map((asset) => requestAudioMap(asset)),
    )
    await waitForJobs(env.projectId, jobs, env.abortSignal)
    clips = await loadAudibleClips(bundle, window)
  }
  return [
    "Times are timeline seconds.",
    ...clips.map((clip) =>
      describeClip(clip, (map, transcript) =>
        renderAudioMap(
          mapOnTimeline(clip.timing, map, window),
          transcript && transcriptOnTimeline(clip.timing, transcript, window),
        ),
      ),
    ),
  ].join("\n\n")
}

export function getAudioMapFn(
  input: GetAudioMapInput,
  env: MediaToolEnv,
): Promise<ToolResult> {
  return recorded(env, "getAudioMap", input, async () => {
    const { assetId } = input
    const output = assetId
      ? await mapAsset({ ...input, assetId }, env)
      : await mapTimeline(input, env)
    return {
      success: true,
      output,
      summary: assetId
        ? "Read a file's audio map"
        : "Read the timeline's audio",
    }
  })
}

export function generateTranscriptFn(
  input: GenerateTranscriptInput,
  env: MediaToolEnv,
): Promise<ToolResult> {
  return recorded(env, "generateTranscript", input, async () => {
    const asset = await requireSoundAsset(env.projectId, input.assetId)
    const started = await requestTranscript(asset, env.payer)
    await waitForJobs(env.projectId, [started], env.abortSignal)
    const job = await getMediaJob(env.projectId, started.id)
    if (job?.status === "failed") {
      throw new Error(`The speech could not be transcribed: ${job.error}`)
    }
    if (job?.result?.type !== "transcript") {
      return {
        success: true,
        output:
          "Still being transcribed. Carry on; getAudioMap shows the words once they are ready.",
        summary: `Started transcribing "${asset.name}"`,
      }
    }
    return {
      success: true,
      output: `${asset.name}. Times are seconds in the file; getAudioMap gives them in timeline seconds.\n${renderWords(job.result)}`,
      summary: `Transcribed "${asset.name}"`,
    }
  })
}

export function analyzeStyleFn(
  input: AnalyzeStyleInput,
  env: MediaToolEnv,
): Promise<ToolResult> {
  return recorded(env, "analyzeStyle", input, async () => {
    const asset = await getProjectAsset(env.projectId, input.assetId)
    if (asset?.type !== "video") {
      throw new Error("No video in this project has that id.")
    }
    const { metadata } = asset
    if (
      metadata.type === "video" &&
      (metadata.duration ?? 0) > MAX_ANALYSIS_SECONDS
    ) {
      throw new Error("Only videos of up to 20 minutes can be analysed.")
    }
    const job = await requestStyleBlueprint(asset, env.payer)
    if (job.status === "completed") {
      return {
        success: true,
        output: `"${asset.name}" is already analysed. Read it with getStyleBlueprint.`,
        summary: `Style of "${asset.name}" is ready`,
      }
    }
    env.jobManager?.trackRequest({
      requestId: job.id,
      assetType: "style_blueprint",
      label: asset.name,
      status: job.status,
      toolCallId: env.toolCallId,
    })
    return {
      success: true,
      output: `Analysis of "${asset.name}" is running in the background. A note arrives when it is ready. Do not wait or call this again; tell the user it takes a few minutes.`,
      summary: `Started style analysis of "${asset.name}"`,
    }
  })
}

export function getStyleBlueprintFn(
  input: GetStyleBlueprintInput,
  env: MediaToolEnv,
): Promise<ToolResult> {
  return recorded(env, "getStyleBlueprint", input, async () => {
    const blueprints = await listStyleBlueprints(env.projectId)
    const found = input.assetId
      ? blueprints.find((item) => item.assetId === input.assetId)
      : blueprints[0]
    if (!found) {
      throw new Error(
        "No finished blueprint yet. The Director starts one with analyzeStyle, which takes a few minutes.",
      )
    }
    const { blueprint, measurements } = found
    if (input.section === "scenes") {
      const known = blueprint.scenes.map((scene) => scene.id)
      const unknown = input.sceneIds?.filter((id) => !known.includes(id)) ?? []
      if (!input.sceneIds || unknown.length > 0) {
        throw new Error(`Choose sceneIds from: ${known.join(", ")}`)
      }
    }
    return {
      success: true,
      output: compileBlueprintToMarkdown(blueprint, measurements, input),
      summary: `Read the style ${input.section} of "${blueprint.meta.title ?? "video"}"`,
    }
  })
}
