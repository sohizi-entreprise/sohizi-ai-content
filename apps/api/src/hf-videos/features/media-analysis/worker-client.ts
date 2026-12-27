import type { MediaProbe } from "./model"

export type WorkerJob =
  | { status: "running" | "unknown" }
  | {
      status: "completed"
      files: Record<string, { key: string; url: string }>
    }
  | { status: "failed"; error: string; retryable: boolean }

export type AnalysisJobInput = {
  projectId: string
  id: string
  url: string
} & ({ kind: "audio" } | { kind: "video-range"; start: number; end: number })

export type PreviewFrame = {
  time: number
  /** Timed clips on screen; box is [x, y, width, height] in percent. */
  clips: Array<{
    id: string
    kind: string
    text: string
    opacity: number
    box: [number, number, number, number]
  }>
  layout: Array<{
    code: string
    severity: string
    selector: string
    text?: string
    message: string
    fixHint?: string
  }>
  contrast: Array<{
    selector: string
    text: string
    ratio: number
    required: number
  }>
}

export type WorkerPreview = {
  images: Array<{ name: string; url: string }>
  frames: PreviewFrame[]
  errors: string[]
  missingMedia: Array<{ url: string; reason: string }>
  timings: Record<string, number>
}

export class MediaWorkerError extends Error {
  constructor(
    message: string,
    /** False when the media itself is the problem. */
    readonly retryable: boolean,
  ) {
    super(message)
    this.name = "MediaWorkerError"
  }
}

async function callWorker<T>(
  path: string,
  options: { body?: unknown; timeoutMs: number; signal?: AbortSignal },
): Promise<T> {
  const workerUrl = process.env.CLOUDFLARE_WORKER_URL
  const token = process.env.CLOUDFLARE_WORKER_TOKEN
  if (!workerUrl || !token) {
    throw new MediaWorkerError("Media analysis isn't set up.", false)
  }
  const timeout = AbortSignal.timeout(options.timeoutMs)
  const response = await fetch(`${workerUrl.replace(/\/$/, "")}${path}`, {
    method: options.body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
    signal: options.signal
      ? AbortSignal.any([timeout, options.signal])
      : timeout,
  })
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { message?: string }
    } | null
    throw new MediaWorkerError(
      payload?.error?.message ?? `Media service returned ${response.status}`,
      response.status >= 500 || response.status === 429,
    )
  }
  return (await response.json()) as T
}

export function probeMedia(
  projectId: string,
  url: string,
): Promise<MediaProbe> {
  return callWorker("/v1/hf/analysis/probe", {
    body: { projectId, url },
    timeoutMs: 100_000,
  })
}

export function startAnalysisJob(input: AnalysisJobInput): Promise<WorkerJob> {
  return callWorker("/v1/hf/analysis/jobs", { body: input, timeoutMs: 60_000 })
}

export function getAnalysisJob(
  projectId: string,
  id: string,
): Promise<WorkerJob> {
  return callWorker(
    `/v1/hf/analysis/jobs/${id}?projectId=${encodeURIComponent(projectId)}`,
    { timeoutMs: 180_000 },
  )
}

export function renderPreview(
  input: { projectId: string; hash: string; html: string; times: number[] },
  signal?: AbortSignal,
): Promise<WorkerPreview> {
  return callWorker("/v1/hf/previews", {
    body: input,
    timeoutMs: 75_000,
    signal,
  })
}

/** Reads a small JSON file a container job left in our bucket. */
export async function readJobFile<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) {
    throw new MediaWorkerError(
      `Analysis file returned ${response.status}`,
      true,
    )
  }
  return (await response.json()) as T
}
