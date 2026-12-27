import { createBlockingRedisClient, redis } from "@/lib"
import { channelSignalStreamKey, runStreamKey } from "./keys"
import {
  DEFAULT_MAX_EVENT_STREAMS,
  SUBSCRIBER_BLOCK_MS,
  SUBSCRIBER_XREAD_COUNT,
  isTerminalChatRunEvent,
  type ChannelSignalEntry,
  type HfChannelSseFrame,
  type HfChatRunEnvelope,
} from "./model"
import {
  listActiveRuns,
  snapshotChannelState,
  type RedisRegistryClient,
} from "./registry"

export type BlockingRedisStreamReader = {
  xread: (
    ...args: Array<string | number>
  ) => Promise<Array<[string, Array<[string, string[]]>]> | null>
  disconnect: () => void
  quit: () => Promise<unknown>
}

export type StreamChannelEventsOptions = {
  userId: string
  projectId: string
  signal?: AbortSignal
  blockMs?: number
  count?: number
  registryClient?: RedisRegistryClient
  createBlockingClient?: () => BlockingRedisStreamReader
}

let activeEventStreamCount = 0

function getMaxEventStreams(): number {
  const raw = process.env.HF_CHAT_MAX_EVENT_STREAMS
  if (!raw) return DEFAULT_MAX_EVENT_STREAMS
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_MAX_EVENT_STREAMS
}

export function tryAcquireEventStreamSlot(): {
  acquired: boolean
  release: () => void
} {
  if (activeEventStreamCount >= getMaxEventStreams()) {
    return { acquired: false, release: () => {} }
  }
  activeEventStreamCount += 1
  let released = false
  return {
    acquired: true,
    release: () => {
      if (released) return
      released = true
      activeEventStreamCount = Math.max(0, activeEventStreamCount - 1)
    },
  }
}

export function getActiveEventStreamCount(): number {
  return activeEventStreamCount
}

function parseEntryData<T>(fields: string[]): T | null {
  for (let i = 0; i + 1 < fields.length; i += 2) {
    if (fields[i] === "data") {
      try {
        return JSON.parse(fields[i + 1]!) as T
      } catch {
        return null
      }
    }
  }
  return null
}

export async function* streamChannelEvents(
  options: StreamChannelEventsOptions,
): AsyncGenerator<HfChannelSseFrame> {
  const {
    userId,
    projectId,
    signal,
    blockMs = SUBSCRIBER_BLOCK_MS,
    count = SUBSCRIBER_XREAD_COUNT,
    registryClient = redis,
    createBlockingClient = createBlockingRedisClient,
  } = options

  const snapshot = await snapshotChannelState(userId, projectId, registryClient)

  yield {
    event: "ready",
    data: { activeRuns: snapshot.activeRuns },
  }

  if (signal?.aborted) return

  // Map from runId -> current Redis stream cursor ("0-0" replays from the start)
  const runCursors = new Map<string, string>()
  const streamKeyToRunId = new Map<string, string>()

  const trackRun = (runId: string) => {
    if (runCursors.has(runId)) return
    const key = runStreamKey(runId)
    runCursors.set(runId, "0-0")
    streamKeyToRunId.set(key, runId)
  }

  const untrackRun = (runId: string) => {
    runCursors.delete(runId)
    streamKeyToRunId.delete(runStreamKey(runId))
  }

  for (const run of snapshot.activeRuns) {
    trackRun(run.runId)
  }

  let signalCursor = snapshot.signalCursor
  const signalKey = channelSignalStreamKey(userId, projectId)

  // Before gives up if empty, do one non-blocking check on signal stream in case a run
  // started right between snapshotChannelState and now.
  if (runCursors.size === 0) {
    const freshRuns = await listActiveRuns(userId, projectId, registryClient)
    for (const run of freshRuns) {
      trackRun(run.runId)
    }
    if (runCursors.size === 0) {
      yield { event: "idle", data: { reason: "no-active-runs" } }
      return
    }
  }

  const blockingClient = createBlockingClient()
  const onAbort = () => {
    try {
      blockingClient.disconnect()
    } catch {
      // ignore disconnect errors
    }
  }
  signal?.addEventListener("abort", onAbort, { once: true })

  try {
    while (!signal?.aborted) {
      if (runCursors.size === 0) {
        yield { event: "idle", data: { reason: "no-active-runs" } }
        return
      }

      const streamKeys: string[] = [signalKey]
      const cursors: string[] = [signalCursor]
      for (const [runId, cursor] of runCursors.entries()) {
        streamKeys.push(runStreamKey(runId))
        cursors.push(cursor)
      }

      let response: Array<[string, Array<[string, string[]]>]> | null = null
      try {
        response = await blockingClient.xread(
          "COUNT",
          count,
          "BLOCK",
          blockMs,
          "STREAMS",
          ...streamKeys,
          ...cursors,
        )
      } catch (err) {
        if (signal?.aborted) return
        throw err
      }

      if (signal?.aborted) return

      if (!response || response.length === 0) {
        // Timeout: prune any runs that disappeared from the active hash without a terminal event
        // (e.g. worker crash or stream expiry) and emit a keepalive ping.
        const stillActive = await listActiveRuns(
          userId,
          projectId,
          registryClient,
        )
        const stillActiveIds = new Set(stillActive.map((r) => r.runId))
        for (const active of stillActive) {
          trackRun(active.runId)
        }
        for (const trackedRunId of Array.from(runCursors.keys())) {
          if (!stillActiveIds.has(trackedRunId)) {
            untrackRun(trackedRunId)
          }
        }
        if (runCursors.size === 0) {
          yield { event: "idle", data: { reason: "no-active-runs" } }
          return
        }
        yield { event: "ping", data: { timestamp: Date.now() } }
        continue
      }

      for (const [streamKey, entries] of response) {
        if (streamKey === signalKey) {
          for (const [entryId, fields] of entries) {
            signalCursor = entryId
            const payload = parseEntryData<ChannelSignalEntry>(fields)
            if (payload?.type === "run-started" && payload.runId) {
              trackRun(payload.runId)
            }
          }
          continue
        }

        const runId = streamKeyToRunId.get(streamKey)
        if (!runId) continue

        for (const [entryId, fields] of entries) {
          runCursors.set(runId, entryId)
          const envelope = parseEntryData<HfChatRunEnvelope>(fields)
          if (!envelope) continue

          yield {
            event: "chat-event",
            id: `${runId}:${entryId}`,
            data: envelope,
          }

          if (isTerminalChatRunEvent(envelope)) {
            untrackRun(runId)
          }
        }
      }

      if (runCursors.size === 0) {
        // Double-check the active registry before closing so a run registered in the same
        // millisecond isn't missed.
        const remaining = await listActiveRuns(
          userId,
          projectId,
          registryClient,
        )
        for (const active of remaining) {
          trackRun(active.runId)
        }
        if (runCursors.size === 0) {
          yield { event: "idle", data: { reason: "no-active-runs" } }
          return
        }
      }
    }
  } finally {
    signal?.removeEventListener("abort", onAbort)
    await blockingClient.quit().catch(() => {})
  }
}
