export type TrackedRequestStatus =
  "pending" | "processing" | "completed" | "failed" | "cancelled"

export type TrackedRequestAssetSummary = {
  id: string
  name: string
  type: string
  url: string
}

export type TrackedRequestJob = {
  requestId: string
  assetType: string
  label: string
  status: TrackedRequestStatus
  toolCallId: string
  assets?: TrackedRequestAssetSummary[]
  error?: string | null
  notified: boolean
}

export type RequestBatchSnapshot = {
  requestId: string
  assetType: string
  status: TrackedRequestStatus
  error: string | null
  assets: TrackedRequestAssetSummary[]
}

export type FetchRequestsBatchFn = (
  projectId: string,
  requestIds: string[],
) => Promise<RequestBatchSnapshot[]>

function isTerminalRequestStatus(status: TrackedRequestStatus): boolean {
  return status === "completed" || status === "failed" || status === "cancelled"
}

/**
 * Tracks asynchronous `hf_requests` across turns with a single batched lookup.
 * Open requests never block a chat run from completing; when an external worker
 * finishes one, the next step receives a concise `<asset_request_updates>` note.
 */
export class JobManager {
  private readonly projectId: string
  private readonly fetchBatch: FetchRequestsBatchFn | undefined
  private readonly jobs = new Map<string, TrackedRequestJob>()

  constructor(options: {
    projectId: string
    initialJobs?: ReadonlyArray<TrackedRequestJob>
    fetchBatch?: FetchRequestsBatchFn
  }) {
    this.projectId = options.projectId
    this.fetchBatch = options.fetchBatch
    if (options.initialJobs) {
      for (const job of options.initialJobs) {
        this.jobs.set(job.requestId, { ...job })
      }
    }
  }

  trackRequest(job: {
    requestId: string
    assetType: string
    label: string
    status?: TrackedRequestStatus
    toolCallId?: string
  }): void {
    const existing = this.jobs.get(job.requestId)
    this.jobs.set(job.requestId, {
      requestId: job.requestId,
      assetType: job.assetType,
      label: job.label || existing?.label || job.assetType,
      status: job.status ?? existing?.status ?? "pending",
      toolCallId: job.toolCallId ?? existing?.toolCallId ?? "",
      assets: existing?.assets,
      error: existing?.error ?? null,
      notified: existing?.notified ?? false,
    })
  }

  recordStatusCheck(snapshot: RequestBatchSnapshot, markNotified = true): void {
    const existing = this.jobs.get(snapshot.requestId)
    const terminal = isTerminalRequestStatus(snapshot.status)
    this.jobs.set(snapshot.requestId, {
      requestId: snapshot.requestId,
      assetType: snapshot.assetType,
      label: existing?.label ?? snapshot.assetType,
      status: snapshot.status,
      toolCallId: existing?.toolCallId ?? "",
      assets: snapshot.assets,
      error: snapshot.error,
      notified: markNotified && terminal ? true : (existing?.notified ?? false),
    })
  }

  listJobs(): TrackedRequestJob[] {
    return Array.from(this.jobs.values())
  }

  listPendingJobs(): TrackedRequestJob[] {
    return this.listJobs().filter((job) => !isTerminalRequestStatus(job.status))
  }

  /**
   * Performs one batched query for all open `hf_requests` and returns a context
   * note for any newly completed/failed requests.
   */
  async refreshAndDrainNotes(): Promise<string | null> {
    const openIds = this.listPendingJobs().map((job) => job.requestId)
    if (openIds.length > 0 && this.fetchBatch) {
      try {
        const rows = await this.fetchBatch(this.projectId, openIds)
        for (const row of rows) {
          this.recordStatusCheck(row, false)
        }
      } catch (err) {
        console.error("[job-manager] failed to refresh hf_requests batch:", err)
      }
    }

    const newlySettled: TrackedRequestJob[] = []
    for (const job of this.jobs.values()) {
      if (!job.notified && isTerminalRequestStatus(job.status)) {
        job.notified = true
        newlySettled.push(job)
      }
    }

    if (newlySettled.length === 0) return null

    const lines = newlySettled.map((job) => {
      if (job.status === "completed" && job.assetType === "style_blueprint") {
        return `- Style analysis of "${job.label}" COMPLETED: read it with getStyleBlueprint`
      }
      if (job.status === "completed") {
        const assets =
          job.assets && job.assets.length > 0
            ? job.assets.map((a) => `${a.id} (${a.url})`).join(", ")
            : "no linked assets"
        return `- Request ${job.requestId} "${job.label}" (${job.assetType}) COMPLETED: ${assets}`
      }
      return `- Request ${job.requestId} "${job.label}" (${job.assetType}) ${job.status.toUpperCase()}${job.error ? `: ${job.error}` : ""}`
    })

    return `<asset_request_updates>\n${lines.join("\n")}\n</asset_request_updates>`
  }

  /** Keep unnotified or still-open jobs for checkpoint persistence. */
  toCheckpointJobs(): TrackedRequestJob[] {
    return this.listJobs().filter(
      (job) => !isTerminalRequestStatus(job.status) || !job.notified,
    )
  }
}
