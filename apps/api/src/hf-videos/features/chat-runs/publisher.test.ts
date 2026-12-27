import { describe, expect, it } from "bun:test"
import { activeRunsHashKey, runStreamKey } from "./keys"
import type { HfChatRunEnvelope } from "./model"
import { ChatRunPublisher, type PublisherRedisClient } from "./publisher"

type RecordedPipelineOp =
  | { op: "xadd"; streamKey: string; envelope: HfChatRunEnvelope }
  | { op: "expire"; key: string; seconds: number }
  | { op: "hdel"; key: string; field: string }

function createFakePublisherClient() {
  const batches: RecordedPipelineOp[][] = []
  const client: PublisherRedisClient = {
    pipeline() {
      const current: RecordedPipelineOp[] = []
      return {
        xadd(...args: string[]) {
          const streamKey = args[0]!
          const dataIdx = args.indexOf("data")
          const envelope = JSON.parse(args[dataIdx + 1]!) as HfChatRunEnvelope
          current.push({ op: "xadd", streamKey, envelope })
        },
        expire(key: string, seconds: number) {
          current.push({ op: "expire", key, seconds })
        },
        hdel(key: string, field: string) {
          current.push({ op: "hdel", key, field })
        },
        async exec() {
          batches.push(current)
          return []
        },
      }
    },
  }
  return { client, batches }
}

describe("ChatRunPublisher", () => {
  it("coalesces consecutive text-delta events and flushes immediately before non-text events in order", async () => {
    const { client, batches } = createFakePublisherClient()
    const publisher = new ChatRunPublisher({
      runId: "run-1",
      conversationId: "conv-1",
      userId: "dunny_user_id",
      projectId: "proj-1",
      client,
      flushIntervalMs: 500,
      completedTtlSeconds: 10,
    })

    publisher.emit({ type: "text-delta", textDelta: "Hello " })
    publisher.emit({ type: "text-delta", textDelta: "world" })
    publisher.emit({
      type: "tool-call",
      toolCall: {
        toolCallId: "tc-1",
        toolName: "upsertClips",
        args: {},
        resultSummary: "Added clip",
        ok: true,
      },
    })
    publisher.emit({ type: "text-delta", textDelta: "Done!" })

    await publisher.complete({
      type: "done",
      assistantMessage: {
        id: "msg-1",
        conversationId: "conv-1",
        role: "assistant",
        content: "Hello worldDone!",
        toolCalls: [],
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    })

    const xaddEnvelopes = batches
      .flat()
      .filter(
        (item): item is Extract<RecordedPipelineOp, { op: "xadd" }> =>
          item.op === "xadd",
      )
      .map((item) => item.envelope)

    expect(xaddEnvelopes.map((e) => e.type)).toEqual([
      "text-delta",
      "tool-call",
      "text-delta",
      "done",
    ])
    expect(
      (xaddEnvelopes[0] as Extract<HfChatRunEnvelope, { type: "text-delta" }>)
        .textDelta,
    ).toBe("Hello world")
    expect(
      (xaddEnvelopes[2] as Extract<HfChatRunEnvelope, { type: "text-delta" }>)
        .textDelta,
    ).toBe("Done!")

    const lastBatch = batches.at(-1)!
    expect(lastBatch).toContainEqual({
      op: "hdel",
      key: activeRunsHashKey("dunny_user_id", "proj-1"),
      field: "run-1",
    })
    expect(lastBatch).toContainEqual({
      op: "expire",
      key: runStreamKey("run-1"),
      seconds: 10,
    })
  })

  it("buffers text deltas separately per sub-agent taskId so parallel streams never mix", async () => {
    const { client, batches } = createFakePublisherClient()
    const publisher = new ChatRunPublisher({
      runId: "run-parallel",
      conversationId: "conv-parallel",
      userId: "user-1",
      projectId: "proj-1",
      client,
      flushIntervalMs: 500,
      workerFlushIntervalMs: 500,
    })

    publisher.emit({
      type: "agent-started",
      taskId: "t1",
      agent: "researcher",
      label: "Researcher",
      goal: "Check facts",
      startedAt: 1000,
    })
    publisher.emit({
      type: "agent-started",
      taskId: "t2",
      agent: "motion-designer",
      label: "Motion designer",
      goal: "Build hero card",
      startedAt: 1005,
    })

    publisher.emit({
      type: "agent-text-delta",
      taskId: "t1",
      agent: "researcher",
      textDelta: "Claim A ",
    })
    publisher.emit({
      type: "agent-text-delta",
      taskId: "t2",
      agent: "motion-designer",
      textDelta: "Card ",
    })
    publisher.emit({
      type: "agent-text-delta",
      taskId: "t1",
      agent: "researcher",
      textDelta: "verified.",
    })
    publisher.emit({
      type: "agent-text-delta",
      taskId: "t2",
      agent: "motion-designer",
      textDelta: "animated.",
    })

    // Finishing t1 flushes ONLY t1's buffered text before t1's agent-finished
    publisher.emit({
      type: "agent-finished",
      taskId: "t1",
      agent: "researcher",
      status: "done",
      durationMs: 120,
    })

    await publisher.complete({
      type: "done",
      assistantMessage: {
        id: "msg-2",
        conversationId: "conv-parallel",
        role: "assistant",
        content: "Summary",
        toolCalls: [],
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    })

    const envelopes = batches
      .flat()
      .filter(
        (item): item is Extract<RecordedPipelineOp, { op: "xadd" }> =>
          item.op === "xadd",
      )
      .map((item) => item.envelope)

    const workerDeltas = envelopes.filter(
      (e): e is Extract<HfChatRunEnvelope, { type: "agent-text-delta" }> =>
        e.type === "agent-text-delta",
    )

    expect(workerDeltas).toEqual([
      expect.objectContaining({
        taskId: "t1",
        agent: "researcher",
        textDelta: "Claim A verified.",
      }),
      expect.objectContaining({
        taskId: "t2",
        agent: "motion-designer",
        textDelta: "Card animated.",
      }),
    ])

    const t1DeltaIdx = envelopes.findIndex(
      (e) => e.type === "agent-text-delta" && e.taskId === "t1",
    )
    const t1FinishIdx = envelopes.findIndex(
      (e) => e.type === "agent-finished" && e.taskId === "t1",
    )
    expect(t1DeltaIdx).toBeLessThan(t1FinishIdx)
  })
})
