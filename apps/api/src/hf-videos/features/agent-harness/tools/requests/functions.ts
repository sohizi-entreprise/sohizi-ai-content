import type { AgentStateManager, ToolResult } from "@/agent/runtime"
import {
  createAssetRequest,
  getRequestWithAssets,
  isTerminalHfRequestStatus,
  waitForRequest,
} from "@/hf-videos/features/requests/service"
import type {
  HfAssetRow,
  HfAssetType,
  HfRequestRow,
  HfRequestStatus,
} from "@/hf-videos/features/requests/model"
import type { AgentJob } from "@/type"
import type { HfToolCallRecord } from "../../model"
import type { JobManager } from "../../runtime/job-manager"
import type {
  CreateAssetRequestInput,
  GetRequestStatusInput,
  WaitRequestInput,
} from "./schema"

export type RequestToolEnv = {
  projectId: string
  userId?: string | null
  recordedToolCalls: HfToolCallRecord[]
  state?: AgentStateManager
  jobManager?: JobManager
  abortSignal?: AbortSignal
  toolCallId?: string
  pollIntervalMs?: number
}

export { isTerminalHfRequestStatus }

export function toAgentJobStatus(status: HfRequestStatus): AgentJob["status"] {
  switch (status) {
    case "pending":
      return "queued"
    case "processing":
      return "running"
    case "completed":
      return "completed"
    case "failed":
    case "cancelled":
      return "failed"
  }
}

export function toAgentJobKind(assetType: HfAssetType): AgentJob["kind"] {
  if (assetType === "video") return "video"
  if (assetType === "audio") return "audio"
  return "image"
}

function formatAssetsSummary(assets: HfAssetRow[]) {
  return assets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    type: asset.type,
    source: asset.source,
    usage: asset.usage,
    url: asset.url,
    metadata: asset.metadata,
  }))
}

function syncRequestIntoState(
  state: AgentStateManager | undefined,
  request: HfRequestRow,
  assets: HfAssetRow[],
  options?: { markNotifiedIfTerminal?: boolean },
) {
  if (!state) return
  const agentStatus = toAgentJobStatus(request.status)
  const isTerminal = isTerminalHfRequestStatus(request.status)
  const notified =
    options?.markNotifiedIfTerminal && isTerminal ? true : undefined

  const existing = state.getJob(request.id)
  if (!existing) {
    state.addJob({
      jobId: request.id,
      kind: toAgentJobKind(request.assetType),
      toolCallId: "",
      label: `${request.source}:${request.assetType}`,
    })
  }

  state.updateJob({
    jobId: request.id,
    status: agentStatus,
    result:
      request.status === "completed"
        ? JSON.stringify(
            assets.length > 0 ? formatAssetsSummary(assets) : request.result,
          )
        : undefined,
    error: request.error ?? undefined,
    ...(notified ? { notified } : {}),
  })
}

function buildRequestOutput(
  request: HfRequestRow,
  assets: HfAssetRow[],
  label?: string,
) {
  return {
    requestId: request.id,
    status: request.status,
    assetType: request.assetType,
    source: request.source,
    ...(label ? { label } : {}),
    assets: formatAssetsSummary(assets),
    result: request.result ?? null,
    error: request.error ?? null,
  }
}

function record(
  env: RequestToolEnv,
  toolName: string,
  args: Record<string, unknown>,
  resultSummary: string,
  ok: boolean,
) {
  env.recordedToolCalls.push({
    toolCallId: env.toolCallId || `${toolName}-${Date.now()}`,
    toolName,
    args,
    resultSummary,
    ok,
  })
}

export async function createAssetRequestFn(
  input: CreateAssetRequestInput,
  env: RequestToolEnv,
): Promise<ToolResult> {
  const created = await createAssetRequest({
    projectId: env.projectId,
    userId: env.userId ?? null,
    assetType: input.assetType,
    request: input.request,
  })

  if (env.state) {
    env.state.addJob({
      jobId: created.id,
      kind: toAgentJobKind(created.assetType),
      toolCallId: env.toolCallId ?? "",
      label: input.label,
    })
  }
  env.jobManager?.trackRequest({
    requestId: created.id,
    assetType: created.assetType,
    label: input.label,
    status: created.status,
    toolCallId: env.toolCallId ?? "",
  })

  record(
    env,
    "createAssetRequest",
    {
      assetType: input.assetType,
      source: input.request.source,
      label: input.label,
    },
    `Created ${input.request.source} ${input.assetType} request "${input.label}" (${created.id})`,
    true,
  )

  return {
    success: true,
    output: JSON.stringify({
      requestId: created.id,
      status: created.status,
      assetType: created.assetType,
      source: created.source,
      label: input.label,
    }),
  }
}

export async function getRequestStatusFn(
  input: GetRequestStatusInput,
  env: RequestToolEnv,
): Promise<ToolResult> {
  try {
    const resolved = await getRequestWithAssets(env.projectId, input.requestId)
    syncRequestIntoState(env.state, resolved.request, resolved.assets, {
      markNotifiedIfTerminal: true,
    })
    const trackedLabel = env.state?.getJob(input.requestId)?.label
    const payload = buildRequestOutput(
      resolved.request,
      resolved.assets,
      trackedLabel,
    )
    record(
      env,
      "getRequestStatus",
      { requestId: input.requestId },
      `Request ${input.requestId} status: ${resolved.request.status} (${resolved.assets.length} asset(s))`,
      resolved.request.status !== "failed",
    )
    return { success: true, output: JSON.stringify(payload) }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Request lookup failed"
    record(
      env,
      "getRequestStatus",
      { requestId: input.requestId },
      message,
      false,
    )
    return { success: false, output: message }
  }
}

export async function waitRequestFn(
  input: WaitRequestInput,
  env: RequestToolEnv,
): Promise<ToolResult> {
  try {
    const current = await waitForRequest({
      projectId: env.projectId,
      requestId: input.requestId,
      timeoutSeconds: input.timeoutSeconds,
      pollIntervalMs: env.pollIntervalMs,
      abortSignal: env.abortSignal,
    })
    syncRequestIntoState(env.state, current.request, current.assets, {
      markNotifiedIfTerminal: true,
    })
    if (env.state && isTerminalHfRequestStatus(current.request.status)) {
      env.state.markJobsNotified([input.requestId])
    }
    const trackedLabel = env.state?.getJob(input.requestId)?.label
    const payload = buildRequestOutput(
      current.request,
      current.assets,
      trackedLabel,
    )
    const failed =
      current.request.status === "failed" ||
      current.request.status === "cancelled"
    record(
      env,
      "waitRequest",
      { requestId: input.requestId },
      `Waited for request ${input.requestId}: ${current.request.status} (${current.assets.length} asset(s))`,
      !failed,
    )
    return { success: !failed, output: JSON.stringify(payload) }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Wait for request failed"
    record(env, "waitRequest", { requestId: input.requestId }, message, false)
    return { success: false, output: message }
  }
}
