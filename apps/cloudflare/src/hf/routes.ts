import { getContainer } from "@cloudflare/containers"
import { HttpError, json } from "../http"
import { requireServiceToken } from "./auth"
import {
  analysisJobSchema,
  jobQuerySchema,
  previewRequestSchema,
  probeRequestSchema,
} from "./contracts"
import type { ContainerJob, ContainerPreview, StoredJob } from "./contracts"
import type { WorkerEnv } from "../env"
import type { z } from "zod"

const PREVIEW_TIMEOUT_MS = 60_000
const PROBE_TIMEOUT_MS = 90_000
const JOB_TIMEOUT_MS = 45_000
const IMMUTABLE = "public, max-age=31536000, immutable"

async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  const body = await request.json().catch(() => undefined)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw new HttpError(
      "bad_request",
      "Invalid request body",
      parsed.error.issues,
    )
  }
  return parsed.data
}

function assertOwnMedia(url: string, env: WorkerEnv): void {
  const parsed = new URL(url)
  const allowed = new URL(env.R2_PUBLIC_URL)
  if (parsed.protocol !== "https:" || parsed.hostname !== allowed.hostname) {
    throw new HttpError("bad_request", "Media host is not allowed")
  }
}

function publicUrl(env: WorkerEnv, key: string): string {
  return `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${key}`
}

/** Turns a container's error into one the API can act on. */
async function callContainer(
  container: { fetch: (request: Request) => Promise<Response> },
  path: string,
  timeoutMs: number,
  body?: unknown,
): Promise<Response> {
  let response: Response
  try {
    response = await container.fetch(
      new Request(`http://container${path}`, {
        method: body === undefined ? "GET" : "POST",
        ...(body === undefined
          ? {}
          : {
              body: JSON.stringify(body),
              headers: { "Content-Type": "application/json" },
            }),
        signal: AbortSignal.timeout(timeoutMs),
      }),
    )
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new HttpError("timeout", "The container took too long")
    }
    throw new HttpError(
      "upstream_error",
      error instanceof Error ? error.message : "The container is unavailable",
    )
  }
  if (response.ok) return response

  const text = await response.text()
  let message = text.slice(0, 500)
  try {
    message = (JSON.parse(text) as { error?: string }).error ?? message
  } catch {
    // Not JSON: a platform error, reported as it is.
  }
  throw new HttpError(
    response.status === 400 || response.status === 422
      ? "unprocessable"
      : "upstream_error",
    message || "The container failed",
  )
}

function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0))
}

async function handlePreview(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const input = await readBody(request, previewRequestSchema)
  const response = await callContainer(
    getContainer(env.HF_PREVIEW_CONTAINER, input.projectId),
    "/preview",
    PREVIEW_TIMEOUT_MS,
    { html: input.html, times: input.times },
  )
  const { images, ...findings } = await response.json<ContainerPreview>()
  const stored = await Promise.all(
    images.map(async (image) => {
      const key = `hf-previews/${input.projectId}/${input.hash}/${image.name}`
      await env.R2_BUCKET.put(key, decodeBase64(image.base64), {
        httpMetadata: {
          contentType: image.contentType,
          cacheControl: IMMUTABLE,
        },
      })
      return { name: image.name, url: publicUrl(env, key) }
    }),
  )
  return json({ ...findings, images: stored })
}

async function handleProbe(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const input = await readBody(request, probeRequestSchema)
  assertOwnMedia(input.url, env)
  const response = await callContainer(
    getContainer(env.HF_ANALYSIS_CONTAINER, `probe-${input.projectId}`),
    "/probe",
    PROBE_TIMEOUT_MS,
    { url: input.url },
  )
  return json(await response.json())
}

function jobPrefix(projectId: string, id: string): string {
  return `hf-analysis/${projectId}/${id}`
}

async function readStoredJob(
  env: WorkerEnv,
  prefix: string,
): Promise<StoredJob | null> {
  const manifest = await env.R2_BUCKET.get(`${prefix}/manifest.json`)
  return manifest ? await manifest.json<StoredJob>() : null
}

async function handleStartJob(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  const { projectId, ...job } = await readBody(request, analysisJobSchema)
  assertOwnMedia(job.url, env)
  const stored = await readStoredJob(env, jobPrefix(projectId, job.id))
  if (stored) return json(stored)

  const response = await callContainer(
    getContainer(env.HF_ANALYSIS_CONTAINER, job.id),
    "/jobs",
    JOB_TIMEOUT_MS,
    job,
  )
  return json(
    { status: (await response.json<ContainerJob>()).status },
    { status: 202 },
  )
}

/**
 * The manifest is written last, so a job only reads as completed once every
 * file is in R2, even if the container has gone.
 */
async function handleJobStatus(
  url: URL,
  id: string,
  env: WorkerEnv,
): Promise<Response> {
  const query = jobQuerySchema.safeParse({
    id,
    projectId: url.searchParams.get("projectId"),
  })
  if (!query.success) {
    throw new HttpError("bad_request", "A valid id and projectId are required")
  }
  const prefix = jobPrefix(query.data.projectId, id)
  const stored = await readStoredJob(env, prefix)
  if (stored) return json(stored)

  const container = getContainer(env.HF_ANALYSIS_CONTAINER, id)
  const response = await callContainer(container, `/jobs/${id}`, JOB_TIMEOUT_MS)
  const job = await response.json<ContainerJob>()
  if (job.status !== "completed") return json(job)

  const files: StoredJob["files"] = {}
  for (const name of job.files) {
    const file = await callContainer(
      container,
      `/jobs/${id}/files/${name}`,
      JOB_TIMEOUT_MS,
    )
    const key = `${prefix}/${name}`
    await env.R2_BUCKET.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType:
          file.headers.get("Content-Type") ?? "application/octet-stream",
        cacheControl: IMMUTABLE,
      },
    })
    files[name] = { key, url: publicUrl(env, key) }
  }
  const done: StoredJob = { status: "completed", files }
  await env.R2_BUCKET.put(`${prefix}/manifest.json`, JSON.stringify(done), {
    httpMetadata: { contentType: "application/json" },
  })
  return json(done)
}

export async function handleHfRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  requireServiceToken(request, env)
  const url = new URL(request.url)
  const route = `${request.method} ${url.pathname}`

  if (route === "POST /v1/hf/previews") return handlePreview(request, env)
  if (route === "POST /v1/hf/analysis/probe") return handleProbe(request, env)
  if (route === "POST /v1/hf/analysis/jobs") return handleStartJob(request, env)

  const job = /^GET \/v1\/hf\/analysis\/jobs\/([A-Za-z0-9_-]{1,128})$/.exec(
    route,
  )
  if (job) return handleJobStatus(url, job[1], env)

  throw new HttpError("not_found", "Unknown route")
}
