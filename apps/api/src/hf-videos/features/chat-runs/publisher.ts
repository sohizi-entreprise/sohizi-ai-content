import { redis } from "@/lib"
import type { HfVideoAgentName } from "@/hf-videos/catalog/prompts"
import { activeRunsHashKey, runStreamKey } from "./keys"
import {
  ACTIVE_HASH_TTL_SECONDS,
  COALESCE_FLUSH_INTERVAL_MS,
  COMPLETED_RUN_STREAM_TTL_SECONDS,
  RUN_STREAM_MAX_LEN,
  RUN_STREAM_TTL_SECONDS,
  WORKER_COALESCE_FLUSH_INTERVAL_MS,
  type HfChatRunEnvelope,
  type HfChatRunEvent,
  type HfChatRunTerminalEventType,
} from "./model"

export type PublisherPipeline = {
  xadd: (...args: string[]) => unknown
  expire: (key: string, seconds: number) => unknown
  hdel: (key: string, field: string) => unknown
  exec: () => Promise<unknown>
}

export type PublisherRedisClient = {
  pipeline: () => PublisherPipeline
}

export type ChatRunPublisherOptions = {
  runId: string
  conversationId: string
  userId: string
  projectId: string
  client?: PublisherRedisClient
  flushIntervalMs?: number
  workerFlushIntervalMs?: number
  maxLen?: number
  activeTtlSeconds?: number
  completedTtlSeconds?: number
}

type WorkerTextBuffer = {
  taskId: string
  agent: HfVideoAgentName
  text: string
  timer: ReturnType<typeof setTimeout> | null
}

export class ChatRunPublisher {
  private readonly runId: string
  private readonly conversationId: string
  private readonly streamKey: string
  private readonly activeHashKey: string
  private readonly client: PublisherRedisClient
  private readonly flushIntervalMs: number
  private readonly workerFlushIntervalMs: number
  private readonly maxLen: number
  private readonly activeTtlSeconds: number
  private readonly completedTtlSeconds: number

  private pendingDirectorText = ""
  private directorFlushTimer: ReturnType<typeof setTimeout> | null = null
  private workerBuffers = new Map<string, WorkerTextBuffer>()
  private writeQueue: Promise<void> = Promise.resolve()
  private completed = false

  constructor(options: ChatRunPublisherOptions) {
    this.runId = options.runId
    this.conversationId = options.conversationId
    this.streamKey = runStreamKey(options.runId)
    this.activeHashKey = activeRunsHashKey(options.userId, options.projectId)
    this.client = options.client ?? (redis as unknown as PublisherRedisClient)
    this.flushIntervalMs = options.flushIntervalMs ?? COALESCE_FLUSH_INTERVAL_MS
    this.workerFlushIntervalMs =
      options.workerFlushIntervalMs ?? WORKER_COALESCE_FLUSH_INTERVAL_MS
    this.maxLen = options.maxLen ?? RUN_STREAM_MAX_LEN
    this.activeTtlSeconds = options.activeTtlSeconds ?? RUN_STREAM_TTL_SECONDS
    this.completedTtlSeconds =
      options.completedTtlSeconds ?? COMPLETED_RUN_STREAM_TTL_SECONDS
  }

  emit(event: HfChatRunEvent): void {
    if (this.completed) return

    if (event.type === "text-delta") {
      if (!event.textDelta) return
      this.pendingDirectorText += event.textDelta
      this.scheduleDirectorFlush()
      return
    }

    if (event.type === "agent-text-delta") {
      if (!event.textDelta) return
      let buf = this.workerBuffers.get(event.taskId)
      if (!buf) {
        buf = {
          taskId: event.taskId,
          agent: event.agent,
          text: "",
          timer: null,
        }
        this.workerBuffers.set(event.taskId, buf)
      }
      buf.text += event.textDelta
      this.scheduleWorkerFlush(buf)
      return
    }

    if (
      event.type === "agent-started" ||
      event.type === "agent-status" ||
      event.type === "agent-finished" ||
      (event.type === "tool-call" && event.taskId)
    ) {
      const taskId = event.taskId
      if (taskId) {
        this.flushWorkerSync(taskId)
      }
      this.enqueueWrite([event], { terminal: false })
      return
    }

    this.flushDirectorSync()
    this.enqueueWrite([event], { terminal: false })
  }

  async flush(): Promise<void> {
    this.flushAllBuffersSync()
    await this.writeQueue
  }

  async complete(
    terminalEvent: Extract<
      HfChatRunEvent,
      { type: HfChatRunTerminalEventType }
    >,
  ): Promise<void> {
    if (this.completed) {
      await this.writeQueue
      return
    }
    this.completed = true

    const events = this.drainAllBufferedEvents()
    events.push(terminalEvent)

    this.enqueueWrite(events, { terminal: true })
    await this.writeQueue
  }

  private scheduleDirectorFlush(): void {
    if (this.directorFlushTimer) return
    if (this.flushIntervalMs <= 0) {
      this.flushDirectorSync()
      return
    }
    this.directorFlushTimer = setTimeout(() => {
      this.directorFlushTimer = null
      this.flushDirectorSync()
    }, this.flushIntervalMs)
  }

  private scheduleWorkerFlush(buf: WorkerTextBuffer): void {
    if (buf.timer) return
    if (this.workerFlushIntervalMs <= 0) {
      this.flushWorkerSync(buf.taskId)
      return
    }
    buf.timer = setTimeout(() => {
      buf.timer = null
      this.flushWorkerSync(buf.taskId)
    }, this.workerFlushIntervalMs)
  }

  private flushDirectorSync(): void {
    if (this.directorFlushTimer) {
      clearTimeout(this.directorFlushTimer)
      this.directorFlushTimer = null
    }
    if (!this.pendingDirectorText) return
    const delta = this.pendingDirectorText
    this.pendingDirectorText = ""
    this.enqueueWrite([{ type: "text-delta", textDelta: delta }], {
      terminal: false,
    })
  }

  private flushWorkerSync(taskId: string): void {
    const buf = this.workerBuffers.get(taskId)
    if (!buf) return
    if (buf.timer) {
      clearTimeout(buf.timer)
      buf.timer = null
    }
    if (!buf.text) return
    const textDelta = buf.text
    buf.text = ""
    this.enqueueWrite(
      [
        {
          type: "agent-text-delta",
          taskId: buf.taskId,
          agent: buf.agent,
          textDelta,
        },
      ],
      { terminal: false },
    )
  }

  private drainAllBufferedEvents(): HfChatRunEvent[] {
    const events: HfChatRunEvent[] = []
    if (this.directorFlushTimer) {
      clearTimeout(this.directorFlushTimer)
      this.directorFlushTimer = null
    }
    for (const buf of this.workerBuffers.values()) {
      if (buf.timer) {
        clearTimeout(buf.timer)
        buf.timer = null
      }
      if (buf.text) {
        events.push({
          type: "agent-text-delta",
          taskId: buf.taskId,
          agent: buf.agent,
          textDelta: buf.text,
        })
        buf.text = ""
      }
    }
    this.workerBuffers.clear()

    if (this.pendingDirectorText) {
      events.push({ type: "text-delta", textDelta: this.pendingDirectorText })
      this.pendingDirectorText = ""
    }
    return events
  }

  private flushAllBuffersSync(): void {
    const events = this.drainAllBufferedEvents()
    if (events.length > 0) {
      this.enqueueWrite(events, { terminal: false })
    }
  }

  private enqueueWrite(
    events: HfChatRunEvent[],
    options: { terminal: boolean },
  ): void {
    if (events.length === 0 && !options.terminal) return

    this.writeQueue = this.writeQueue
      .then(async () => {
        const pipe = this.client.pipeline()
        for (const event of events) {
          const envelope: HfChatRunEnvelope = {
            ...event,
            runId: this.runId,
            conversationId: this.conversationId,
          }
          pipe.xadd(
            this.streamKey,
            "MAXLEN",
            "~",
            String(this.maxLen),
            "*",
            "data",
            JSON.stringify(envelope),
          )
        }

        if (options.terminal) {
          pipe.hdel(this.activeHashKey, this.runId)
          pipe.expire(this.streamKey, this.completedTtlSeconds)
        } else {
          pipe.expire(this.streamKey, this.activeTtlSeconds)
          pipe.expire(this.activeHashKey, ACTIVE_HASH_TTL_SECONDS)
        }

        await pipe.exec()
      })
      .catch((err) => {
        console.error(
          `[hf-chat-publisher] Failed writing to stream ${this.streamKey}:`,
          err,
        )
      })
  }
}
