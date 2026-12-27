import { NonRetriableError } from "inngest"
import { inngest } from "@/lib/inngest/client"
import { getProjectAsset } from "../assets/repository"
import type { StepTools } from "./container-job"
import {
  AUDIO_MAP_EVENT,
  STYLE_BLUEPRINT_EVENT,
  TRANSCRIPT_EVENT,
} from "./jobs"
import { measureAudio, type AudioSource } from "./measure-audio"
import type {
  AudioMapEventData,
  StyleBlueprintEventData,
  TranscriptEventData,
} from "./model"
import { failMediaJob, getMediaJob, setMediaJobStage } from "./repository"
import { analyzeStyle } from "./style/pipeline"
import { transcribeAudio } from "./transcript"

/** Each run can hold up to five containers of the ten we allow. */
const STYLE_CONCURRENCY = 2

async function loadSource(
  { projectId, jobId }: AudioMapEventData,
  stage: string,
): Promise<AudioSource> {
  const job = await getMediaJob(projectId, jobId)
  const asset = job?.assetId
    ? await getProjectAsset(projectId, job.assetId)
    : null
  if (!asset) throw new NonRetriableError("The audio no longer exists")
  await setMediaJobStage(jobId, stage)
  return { projectId, assetId: asset.id, url: asset.url }
}

export const handleHfAudioMap = inngest.createFunction(
  {
    id: "hf-audio-map",
    retries: 2,
    concurrency: { limit: 4 },
    triggers: [{ event: AUDIO_MAP_EVENT }],
    onFailure: async ({ event }) => {
      const data = event.data.event.data as AudioMapEventData
      await failMediaJob(data.jobId, event.data.error.message)
    },
  },
  async ({ event, step }) => {
    const data = event.data as AudioMapEventData
    const source = await step.run("load", () =>
      loadSource(data, "Measuring the audio"),
    )
    await measureAudio(step as unknown as StepTools, source)
    return { jobId: data.jobId }
  },
)

export const handleHfTranscript = inngest.createFunction(
  {
    id: "hf-transcript",
    retries: 2,
    concurrency: { limit: 4 },
    triggers: [{ event: TRANSCRIPT_EVENT }],
    onFailure: async ({ event }) => {
      const data = event.data.event.data as TranscriptEventData
      await failMediaJob(data.jobId, event.data.error.message)
    },
  },
  async ({ event, step }) => {
    const { organizationId, userId, ...job } = event.data as TranscriptEventData
    const source = await step.run("load", () =>
      loadSource(job, "Transcribing the speech"),
    )
    await transcribeAudio(
      step as unknown as StepTools,
      source,
      { organizationId, userId },
      job.jobId,
    )
    return { jobId: job.jobId }
  },
)

export const handleHfStyleBlueprint = inngest.createFunction(
  {
    id: "hf-style-blueprint",
    retries: 2,
    concurrency: { limit: STYLE_CONCURRENCY },
    triggers: [{ event: STYLE_BLUEPRINT_EVENT }],
    onFailure: async ({ event }) => {
      const data = event.data.event.data as StyleBlueprintEventData
      await failMediaJob(data.jobId, event.data.error.message)
    },
  },
  async ({ event, step }) =>
    analyzeStyle(
      step as unknown as StepTools,
      event.data as StyleBlueprintEventData,
    ),
)
