import { NotFound } from "@/features/error"
import type { HfAssetType, HfRequestStatus } from "./model"
import * as requestsRepo from "./repository"

const DEFAULT_POLL_INTERVAL_MS = 2000

export function isTerminalHfRequestStatus(status: HfRequestStatus): boolean {
  return status === "completed" || status === "failed" || status === "cancelled"
}

export async function createAssetRequest(input: {
  projectId: string
  userId?: string | null
  assetType: HfAssetType
  request: Parameters<typeof requestsRepo.createHfRequestRow>[0]["request"]
}) {
  return requestsRepo.createHfRequestRow({
    projectId: input.projectId,
    userId: input.userId ?? null,
    source: input.request.source,
    assetType: input.assetType,
    status: "pending",
    request: input.request,
  })
}

export async function getRequestWithAssets(
  projectId: string,
  requestId: string,
) {
  const resolved = await requestsRepo.getHfRequestWithAssets(
    projectId,
    requestId,
  )
  if (!resolved) throw new NotFound(`Request ${requestId} not found`)
  return resolved
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Wait for request was aborted"))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new Error("Wait for request was aborted"))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

export async function waitForRequest(input: {
  projectId: string
  requestId: string
  timeoutSeconds?: number
  pollIntervalMs?: number
  abortSignal?: AbortSignal
}) {
  const pollMs = input.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS
  const timeoutMs = (input.timeoutSeconds ?? 180) * 1000
  const deadline = Date.now() + timeoutMs

  let current = await getRequestWithAssets(input.projectId, input.requestId)

  while (
    !isTerminalHfRequestStatus(current.request.status) &&
    Date.now() < deadline
  ) {
    if (input.abortSignal?.aborted) {
      throw new Error(`Wait for request ${input.requestId} was aborted`)
    }

    const remainingMs = Math.max(1, deadline - Date.now())
    try {
      await delay(Math.min(pollMs, remainingMs), input.abortSignal)
    } catch {
      throw new Error(`Wait for request ${input.requestId} was aborted`)
    }

    current = await getRequestWithAssets(input.projectId, input.requestId)
  }

  return current
}
