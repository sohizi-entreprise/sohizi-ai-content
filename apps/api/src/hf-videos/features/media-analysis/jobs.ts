import { createHash } from "node:crypto"
import type { HfPayer } from "@/hf-videos/features/agent-harness/llm"
import { inngest } from "@/lib/inngest/client"
import { getErrorMessage } from "@/utils/get-error-message"
import {
  AUDIO_ANALYZER_VERSION,
  STYLE_ANALYZER_VERSION,
  TRANSCRIPT_VERSION,
  type HfMediaJobRow,
} from "./model"
import { claimMediaJob, failMediaJob } from "./repository"

export const AUDIO_MAP_EVENT = "hf-videos/audio-map.requested"
export const TRANSCRIPT_EVENT = "hf-videos/transcript.requested"
export const STYLE_BLUEPRINT_EVENT = "hf-videos/style-blueprint.requested"

export function hashInput(...parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex")
}

type MediaAsset = { id: string; projectId: string; url: string }

/** Marks the job failed if Inngest is unreachable, so a retry can claim it. */
async function send(
  job: HfMediaJobRow,
  name: string,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await inngest.send({ name, data })
  } catch (error) {
    await failMediaJob(job.id, getErrorMessage(error, "Could not start"))
    throw error
  }
}

export async function requestAudioMap(
  asset: MediaAsset,
): Promise<HfMediaJobRow> {
  const { job, claimed } = await claimMediaJob({
    projectId: asset.projectId,
    assetId: asset.id,
    kind: "audio_map",
    inputHash: hashInput(asset.url, AUDIO_ANALYZER_VERSION),
  })
  if (claimed) {
    await send(job, AUDIO_MAP_EVENT, {
      jobId: job.id,
      projectId: asset.projectId,
    })
  }
  return job
}

/**
 * Measures a new sound ahead of time. Adding the file matters more, so a
 * failure is only logged: getAudioMap asks again when an agent needs it.
 */
export function prepareAudioMap(asset: MediaAsset & { type: string }): void {
  if (asset.type !== "audio" || !process.env.CLOUDFLARE_WORKER_TOKEN) return
  requestAudioMap(asset).catch((error) => {
    console.error("[media-analysis] could not start an audio map:", error)
  })
}

/** Costs credits, so it runs only when asked for, once per file. */
export async function requestTranscript(
  asset: MediaAsset,
  payer: HfPayer,
): Promise<HfMediaJobRow> {
  const { job, claimed } = await claimMediaJob({
    projectId: asset.projectId,
    assetId: asset.id,
    kind: "transcript",
    inputHash: hashInput(asset.url, TRANSCRIPT_VERSION),
  })
  if (claimed) {
    await send(job, TRANSCRIPT_EVENT, {
      jobId: job.id,
      projectId: asset.projectId,
      ...payer,
    })
  }
  return job
}

/** Once per video: how closely to follow it is decided by whoever uses it. */
export async function requestStyleBlueprint(
  asset: MediaAsset,
  payer: HfPayer,
): Promise<HfMediaJobRow> {
  const { job, claimed } = await claimMediaJob({
    projectId: asset.projectId,
    assetId: asset.id,
    kind: "style_blueprint",
    inputHash: hashInput(asset.url, STYLE_ANALYZER_VERSION),
  })
  if (claimed) {
    await send(job, STYLE_BLUEPRINT_EVENT, {
      jobId: job.id,
      projectId: asset.projectId,
      ...payer,
    })
  }
  return job
}
