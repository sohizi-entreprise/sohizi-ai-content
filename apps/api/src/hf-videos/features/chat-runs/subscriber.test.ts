import { describe, expect, it } from "bun:test"
import { channelSignalStreamKey, runStreamKey } from "./keys"
import type { HfChannelSseFrame, HfChatRunEnvelope } from "./model"
import type { RedisRegistryClient } from "./registry"
import {
  streamChannelEvents,
  type BlockingRedisStreamReader,
} from "./subscriber"

function createMockChannelEnv(initialActive: Record<string, string>) {
  const activeHash = new Map<string, string>(Object.entries(initialActive))
  const streams = new Map<string, Array<[string, string[]]>>()

  const pushStreamEntry = (streamKey: string, id: string, payload: unknown) => {
    const list = streams.get(streamKey) ?? []
    list.push([id, ["data", JSON.stringify(payload)]])
    streams.set(streamKey, list)
  }

  const registryClient: RedisRegistryClient = {
    async hlen() {
      return activeHash.size
    },
    async hgetall() {
      return Object.fromEntries(activeHash.entries())
    },
    async hset(_key: string, field: string, value: string) {
      activeHash.set(field, value)
      return 1
    },
    async hdel(_key: string, ...fields: string[]) {
      let removed = 0
      for (const f of fields) {
        if (activeHash.delete(f)) removed += 1
      }
      return removed
    },
    async expire() {
      return 1
    },
    async xadd(streamKey: string, ...args: (string | number)[]) {
      const dataIdx = args.indexOf("data")
      const raw = String(args[dataIdx + 1])
      const list = streams.get(streamKey) ?? []
      const id = `${list.length + 1}-0`
      list.push([id, ["data", raw]])
      streams.set(streamKey, list)
      return id
    },
    async xrevrange(streamKey: string) {
      const list = streams.get(streamKey) ?? []
      if (list.length === 0) return []
      return [list[list.length - 1]!]
    },
    pipeline() {
      const ops: Array<() => Promise<unknown>> = []
      const pipe = {
        hset: (key: string, f: string, v: string) => {
          ops.push(() => registryClient.hset(key, f, v))
          return pipe
        },
        expire: (key: string, s: number) => {
          ops.push(() => registryClient.expire(key, s))
          return pipe
        },
        xadd: (key: string, ...args: string[]) => {
          ops.push(() => registryClient.xadd(key, ...args))
          return pipe
        },
        async exec() {
          for (const op of ops) await op()
          return []
        },
      }
      return pipe as ReturnType<RedisRegistryClient["pipeline"]>
    },
  }

  let stepHook: ((callIndex: number) => void) | null = null
  let xreadCalls = 0
  let quitCalled = false

  const blockingClient: BlockingRedisStreamReader = {
    async xread(...args: Array<string | number>) {
      xreadCalls += 1
      stepHook?.(xreadCalls)

      const streamsIdx = args.indexOf("STREAMS")
      const rest = args.slice(streamsIdx + 1).map(String)
      const half = rest.length / 2
      const keys = rest.slice(0, half)
      const cursors = rest.slice(half)

      const result: Array<[string, Array<[string, string[]]>]> = []
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i]!
        const cursor = cursors[i]!
        const entries = streams.get(key) ?? []
        const unseen = entries.filter(([id]) => id > cursor)
        if (unseen.length > 0) {
          result.push([key, unseen])
        }
      }
      return result.length > 0 ? result : null
    },
    disconnect() {},
    async quit() {
      quitCalled = true
    },
  }

  return {
    activeHash,
    pushStreamEntry,
    registryClient,
    blockingClient,
    setStepHook(fn: (callIndex: number) => void) {
      stepHook = fn
    },
    wasQuitCalled: () => quitCalled,
  }
}

describe("streamChannelEvents", () => {
  it("emits ready + idle immediately when there are no active runs", async () => {
    const env = createMockChannelEnv({})
    const frames: HfChannelSseFrame[] = []
    for await (const frame of streamChannelEvents({
      userId: "dunny_user_id",
      projectId: "proj-1",
      registryClient: env.registryClient,
      createBlockingClient: () => env.blockingClient,
    })) {
      frames.push(frame)
    }

    expect(frames).toEqual([
      { event: "ready", data: { activeRuns: [] } },
      { event: "idle", data: { reason: "no-active-runs" } },
    ])
  })

  it("multiplexes an initial run and a dynamically signaled second run, then closes with idle when both finish", async () => {
    const userId = "dunny_user_id"
    const projectId = "proj-1"
    const env = createMockChannelEnv({ "run-1": "conv-1" })

    env.pushStreamEntry(runStreamKey("run-1"), "1-0", {
      runId: "run-1",
      conversationId: "conv-1",
      type: "text-delta",
      textDelta: "First chat hi",
    } satisfies HfChatRunEnvelope)

    env.setStepHook((callIndex) => {
      if (callIndex === 1) {
        // While reading run-1, a second chat starts on conv-2
        env.activeHash.set("run-2", "conv-2")
        env.pushStreamEntry(channelSignalStreamKey(userId, projectId), "1-0", {
          type: "run-started",
          runId: "run-2",
          conversationId: "conv-2",
        })
      } else if (callIndex === 2) {
        // Both runs emit terminal events
        env.activeHash.delete("run-1")
        env.pushStreamEntry(runStreamKey("run-1"), "2-0", {
          runId: "run-1",
          conversationId: "conv-1",
          type: "done",
          assistantMessage: {
            id: "m1",
            conversationId: "conv-1",
            role: "assistant",
            content: "First chat hi",
            toolCalls: [],
            createdAt: new Date("2026-01-01T00:00:00Z"),
          },
        } satisfies HfChatRunEnvelope)

        env.activeHash.delete("run-2")
        env.pushStreamEntry(runStreamKey("run-2"), "1-0", {
          runId: "run-2",
          conversationId: "conv-2",
          type: "cancelled",
        } satisfies HfChatRunEnvelope)
      }
    })

    const frames: HfChannelSseFrame[] = []
    for await (const frame of streamChannelEvents({
      userId,
      projectId,
      registryClient: env.registryClient,
      createBlockingClient: () => env.blockingClient,
    })) {
      frames.push(frame)
    }

    expect(frames[0]).toEqual({
      event: "ready",
      data: { activeRuns: [{ runId: "run-1", conversationId: "conv-1" }] },
    })

    const chatEvents = frames
      .filter(
        (f): f is Extract<HfChannelSseFrame, { event: "chat-event" }> =>
          f.event === "chat-event",
      )
      .map((f) => ({ runId: f.data.runId, type: f.data.type }))

    expect(chatEvents).toEqual([
      { runId: "run-1", type: "text-delta" },
      { runId: "run-1", type: "done" },
      { runId: "run-2", type: "cancelled" },
    ])

    expect(frames.at(-1)).toEqual({
      event: "idle",
      data: { reason: "no-active-runs" },
    })
    expect(env.wasQuitCalled()).toBe(true)
  })
})
