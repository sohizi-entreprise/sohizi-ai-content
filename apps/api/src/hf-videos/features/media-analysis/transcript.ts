import { randomUUID } from "node:crypto"
import { createGateway } from "ai"
import { createBillableWhisperTranscriber } from "@/features/ai/llm/transcribe"
import { billingService } from "@/features/billing"
import { HF_MODELS } from "@/hf-videos/features/agent-harness/agents/registry"
import type { HfPayer } from "@/hf-videos/features/agent-harness/llm"
import { getErrorMessage } from "@/utils/get-error-message"
import { withMediaErrors, type StepTools } from "./container-job"
import { hashInput } from "./jobs"
import {
  getStoredAudioMap,
  measureAudio,
  type AudioSource,
} from "./measure-audio"
import {
  TRANSCRIPT_VERSION,
  type AudioChunk,
  type HfTranscript,
  type TimedWord,
} from "./model"
import {
  claimMediaJob,
  completeMediaJob,
  failMediaJob,
  findMediaJob,
} from "./repository"

export type TranscribedChunk = {
  start: number
  words: TimedWord[]
  language: string | null
}

/** About ten minutes, in case another run is already transcribing the file. */
const MAX_WAITS = 40

const transcribe = createBillableWhisperTranscriber(billingService, {
  resolveModel: (apiKey) =>
    createGateway({ apiKey }).transcription(HF_MODELS.transcription),
})

async function transcribeChunk(
  chunk: AudioChunk,
  projectId: string,
  payer: HfPayer,
): Promise<TranscribedChunk> {
  const output = await transcribe(
    { audio: chunk.url, estimatedDurationSeconds: chunk.duration },
    {
      ...payer,
      // A new id per attempt, because a refunded reservation cannot be reused.
      metadata: { runId: randomUUID(), hfProjectId: projectId },
    },
  )
  return {
    start: chunk.start,
    words: output.words,
    language: output.language ?? null,
  }
}

export function joinTranscripts(chunks: TranscribedChunk[]): HfTranscript {
  const round = (value: number) => Math.round(value * 1000) / 1000
  return {
    type: "transcript",
    words: chunks
      .flatMap((chunk) =>
        chunk.words.map((word) => ({
          word: word.word.trim(),
          start: round(word.start + chunk.start),
          end: round(word.end + chunk.start),
        })),
      )
      .filter((word) => word.word.length > 0),
    language: chunks.find((chunk) => chunk.language)?.language ?? null,
  }
}

/** Returns the job to fill, or null once the transcript exists. */
async function claimTranscript(
  step: StepTools,
  source: AudioSource,
): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_WAITS; attempt++) {
    const claim = (await step.run(`transcript-claim-${attempt}`, async () => {
      const { job, claimed } = await claimMediaJob({
        projectId: source.projectId,
        assetId: source.assetId,
        kind: "transcript",
        inputHash: hashInput(source.url, TRANSCRIPT_VERSION),
      })
      return { id: job.id, claimed, done: job.status === "completed" }
    })) as { id: string; claimed: boolean; done: boolean }
    if (claim.done) return null
    if (claim.claimed) return claim.id
    await step.sleep(`transcript-wait-${attempt}`, "15s")
  }
  throw new Error("Another transcription of this file did not finish")
}

/**
 * Turns the speech of one asset into timed words, once per file. Pass `jobId`
 * when the caller has already claimed the job.
 */
export async function transcribeAudio(
  step: StepTools,
  source: AudioSource,
  payer: HfPayer,
  jobId?: string,
): Promise<void> {
  const id = jobId ?? (await claimTranscript(step, source))
  if (!id) return
  try {
    await measureAudio(step, source)
    const chunks = (await step.run("transcript-chunks", async () => {
      const map = await getStoredAudioMap(source.projectId, source.url)
      if (!map) throw new Error("The audio has not been measured")
      return map.chunks
    })) as AudioChunk[]
    const transcripts = (await Promise.all(
      chunks.map((chunk, index) =>
        step.run(`transcribe-${index}`, () =>
          withMediaErrors(() =>
            transcribeChunk(chunk, source.projectId, payer),
          ),
        ),
      ),
    )) as TranscribedChunk[]
    await step.run("transcript-save", () =>
      completeMediaJob(id, joinTranscripts(transcripts)),
    )
  } catch (error) {
    // Frees the job, so the next request can try again at once.
    await step.run("transcript-failed", () =>
      failMediaJob(id, getErrorMessage(error, "Transcription failed")),
    )
    throw error
  }
}

export async function getStoredTranscript(
  projectId: string,
  url: string,
): Promise<HfTranscript | null> {
  const job = await findMediaJob({
    projectId,
    kind: "transcript",
    inputHash: hashInput(url, TRANSCRIPT_VERSION),
  })
  return job?.status === "completed" && job.result?.type === "transcript"
    ? job.result
    : null
}
