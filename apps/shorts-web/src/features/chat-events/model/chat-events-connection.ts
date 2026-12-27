import type { QueryClient } from "@tanstack/react-query"
import type { HfActiveRunRecord, HfChatRunEnvelope } from "@/shared/api"
import { billingSummaryKey } from "@/entities/account"
import { useChatRunsStore } from "@/entities/chat"
import { chatEventsUrl, hfVideoKeys } from "@/shared/api"

const BUNDLE_INVALIDATION_DEBOUNCE_MS = 250

export class ChatEventsConnection {
  private readonly projectId: string
  private readonly queryClient: QueryClient
  private source: EventSource | null = null
  private bundleDebounceTimer: ReturnType<typeof setTimeout> | null = null
  private disposed = false

  constructor(options: { projectId: string; queryClient: QueryClient }) {
    this.projectId = options.projectId
    this.queryClient = options.queryClient
  }

  ensureOpen(): void {
    if (this.disposed) return
    if (typeof window === "undefined") return
    if (this.source && this.source.readyState !== EventSource.CLOSED) {
      return
    }

    const url = chatEventsUrl(this.projectId)
    const source = new EventSource(url, { withCredentials: true })
    this.source = source

    source.addEventListener("ready", (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as {
          activeRuns?: Array<HfActiveRunRecord>
        }
        if (parsed.activeRuns && parsed.activeRuns.length > 0) {
          useChatRunsStore.getState().resetForReplay(parsed.activeRuns)
        }
      } catch {
        // ignore malformed ready payload
      }
    })

    source.addEventListener("chat-event", (evt: MessageEvent<string>) => {
      try {
        const envelope = JSON.parse(evt.data) as HfChatRunEnvelope
        this.handleEnvelope(envelope)
      } catch {
        // ignore malformed frame
      }
    })

    source.addEventListener("idle", () => {
      this.closeSource()
    })
  }

  dispose(): void {
    this.disposed = true
    if (this.bundleDebounceTimer) {
      clearTimeout(this.bundleDebounceTimer)
      this.bundleDebounceTimer = null
    }
    this.closeSource()
  }

  private closeSource(): void {
    if (!this.source) return
    try {
      this.source.close()
    } catch {
      // ignore
    }
    this.source = null
  }

  private handleEnvelope(envelope: HfChatRunEnvelope): void {
    const store = useChatRunsStore.getState()
    store.applyEnvelope(this.projectId, envelope)

    if (envelope.type === "bundle-updated" || envelope.type === "tool-call") {
      this.scheduleBundleInvalidation()
    }

    if (
      envelope.type === "done" ||
      envelope.type === "error" ||
      envelope.type === "cancelled"
    ) {
      this.scheduleBundleInvalidation(0)
      void this.queryClient.invalidateQueries({ queryKey: billingSummaryKey })
      void this.queryClient.invalidateQueries({
        queryKey: hfVideoKeys.chats(this.projectId),
      })
      void this.queryClient.invalidateQueries({
        queryKey: hfVideoKeys.projects(),
      })
      void this.queryClient
        .invalidateQueries({
          queryKey: hfVideoKeys.chatMessages(
            this.projectId,
            envelope.conversationId,
          ),
        })
        .then(() => {
          if (envelope.type !== "error") {
            useChatRunsStore
              .getState()
              .clearFinishedFold(envelope.conversationId)
          }
        })
    }
  }

  private scheduleBundleInvalidation(
    delayMs = BUNDLE_INVALIDATION_DEBOUNCE_MS,
  ): void {
    if (this.bundleDebounceTimer) {
      clearTimeout(this.bundleDebounceTimer)
    }
    if (delayMs <= 0) {
      this.bundleDebounceTimer = null
      this.invalidateProjectData()
      return
    }
    this.bundleDebounceTimer = setTimeout(() => {
      this.bundleDebounceTimer = null
      this.invalidateProjectData()
    }, delayMs)
  }

  private invalidateProjectData(): void {
    const queryKeys = [
      hfVideoKeys.project(this.projectId),
      hfVideoKeys.documents(this.projectId),
      ["hf-video-document", this.projectId],
      hfVideoKeys.assets(this.projectId),
      hfVideoKeys.references(this.projectId),
    ]
    for (const queryKey of queryKeys) {
      void this.queryClient.invalidateQueries({ queryKey })
    }
  }
}

const connectionsByProject = new Map<string, ChatEventsConnection>()

export function getOrCreateChatEventsConnection(
  projectId: string,
  queryClient: QueryClient,
): ChatEventsConnection {
  let conn = connectionsByProject.get(projectId)
  if (!conn) {
    conn = new ChatEventsConnection({ projectId, queryClient })
    connectionsByProject.set(projectId, conn)
  }
  return conn
}

export function disposeChatEventsConnection(projectId: string): void {
  const conn = connectionsByProject.get(projectId)
  if (!conn) return
  conn.dispose()
  connectionsByProject.delete(projectId)
}
