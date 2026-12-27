import { buildAudioMap } from "./audio-map"
import { requireFile, runContainerJob, type StepTools } from "./container-job"
import { claimMediaJob, completeMediaJob, findMediaJob } from "./repository"
import { hashInput } from "./jobs"
import {
  AUDIO_ANALYZER_VERSION,
  type AudioMeasurements,
  type HfAudioMap,
} from "./model"
import { readJobFile } from "./worker-client"

export type AudioSource = { projectId: string; assetId: string; url: string }

/**
 * Measures one asset, reusing a finished map. Only the job id passes between
 * steps, because a long map would swell the run state.
 */
export async function measureAudio(
  step: StepTools,
  source: AudioSource,
): Promise<void> {
  const key = {
    projectId: source.projectId,
    kind: "audio_map" as const,
    inputHash: hashInput(source.url, AUDIO_ANALYZER_VERSION),
  }
  const job = (await step.run("audio-claim", async () => {
    const claim = await claimMediaJob({ ...key, assetId: source.assetId })
    return { id: claim.job.id, done: claim.job.status === "completed" }
  })) as { id: string; done: boolean }
  if (job.done) return

  const files = await runContainerJob(step, "audio", {
    projectId: source.projectId,
    id: `audio-${job.id}`,
    kind: "audio",
    url: source.url,
  })
  const resultUrl = requireFile(files, "result.json")
  await step.run("audio-save", async () => {
    const measured = await readJobFile<AudioMeasurements>(resultUrl)
    const chunks = measured.chunks.map(({ file, start, duration }) => ({
      url: requireFile(files, file),
      start,
      duration,
    }))
    await completeMediaJob(job.id, buildAudioMap(measured, chunks))
  })
}

export async function getStoredAudioMap(
  projectId: string,
  url: string,
): Promise<HfAudioMap | null> {
  const job = await findMediaJob({
    projectId,
    kind: "audio_map",
    inputHash: hashInput(url, AUDIO_ANALYZER_VERSION),
  })
  return job?.status === "completed" && job.result?.type === "audio_map"
    ? job.result
    : null
}
