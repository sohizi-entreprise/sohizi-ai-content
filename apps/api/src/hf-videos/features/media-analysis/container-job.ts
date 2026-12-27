import { NonRetriableError } from "inngest"
import { InsufficientCreditsError } from "@/features/billing/errors"
import {
  getAnalysisJob,
  MediaWorkerError,
  startAnalysisJob,
  type AnalysisJobInput,
} from "./worker-client"

export type StepTools = {
  run: <T>(id: string, fn: () => Promise<T>) => Promise<unknown>
  sleep: (id: string, duration: string) => Promise<void>
}

export type JobFiles = Record<string, { key: string; url: string }>

/** Quick checks first, then slower ones: about 18 minutes in 80 checks. */
const MAX_POLLS = 80
const FAST_POLLS = 12

/** Bad media or an empty balance fails at once; anything else is left to Inngest's retries. */
export async function withMediaErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof MediaWorkerError && !error.retryable) {
      throw new NonRetriableError(error.message)
    }
    if (error instanceof InsufficientCreditsError) {
      throw new NonRetriableError("Out of credits. Add credits and try again.")
    }
    throw error
  }
}

/** Starts a container job and waits for its files to reach our bucket. */
export async function runContainerJob(
  step: StepTools,
  name: string,
  input: AnalysisJobInput,
): Promise<JobFiles> {
  await step.run(`${name}-start`, () =>
    withMediaErrors(async () => {
      await startAnalysisJob(input)
    }),
  )
  for (let poll = 0; poll < MAX_POLLS; poll++) {
    await step.sleep(`${name}-wait-${poll}`, poll < FAST_POLLS ? "5s" : "15s")
    const files = (await step.run(`${name}-check-${poll}`, () =>
      withMediaErrors(async () => {
        const job = await getAnalysisJob(input.projectId, input.id)
        if (job.status === "completed") return job.files
        if (job.status === "failed" && !job.retryable) {
          throw new MediaWorkerError(job.error, false)
        }
        // The container restarted or hit a passing fault; the id is reusable.
        if (job.status !== "running") await startAnalysisJob(input)
        return null
      }),
    )) as JobFiles | null
    if (files) return files
  }
  throw new NonRetriableError("The media analysis timed out")
}

export function requireFile(files: JobFiles, name: string): string {
  const file = files[name]
  if (!file) throw new NonRetriableError(`Analysis is missing ${name}`)
  return file.url
}
