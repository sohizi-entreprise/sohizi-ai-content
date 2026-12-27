import { describe, expect, it } from "bun:test"
import { AgentStateManager, estimateInputTokens } from "@/agent/runtime"
import { HarnessCompactor, partitionMessagesByStep } from "./compactor"
import { HarnessEventBus } from "./event-bus"

describe("HarnessCompactor", () => {
  it("offloads large older tool outputs to artifacts (Pass 1) without calling the summarizer model", async () => {
    const savedBatches: Array<{ toolName: string; toolCallId: string }> = []
    let summarizerCalled = false

    const compactor = new HarnessCompactor({
      contextWindow: 1200,
      compactAt: 0.5,
      retainRecentSteps: 1,
      artifactMinChars: 400,
      saveArtifacts: async (items) =>
        items.map((it, idx) => {
          savedBatches.push({
            toolName: it.toolName,
            toolCallId: it.toolCallId,
          })
          return `art-${idx + 1}`
        }),
      summarizer: async () => {
        summarizerCalled = true
        return { summary: "Summary" }
      },
    })

    const state = new AgentStateManager()
    const hugeOutput = Array.from(
      { length: 80 },
      (_, idx) =>
        `{"clipKey":"sc${idx}-card","startSec":${idx * 1.5},"durationSec":2.25,"label":"Kinetic card ${idx}"}`,
    ).join("\n")
    state.replaceMessages([
      { role: "system", content: "Role instructions" },
      { role: "user", content: "Initial task" },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "tc-old",
            toolName: "getCompositionState",
            input: {},
          },
        ],
      },
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: "tc-old",
            toolName: "getCompositionState",
            output: { type: "text", value: hugeOutput },
          },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "tc-recent",
            toolName: "patchClip",
            input: { clipKey: "hero" },
          },
        ],
      },
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: "tc-recent",
            toolName: "patchClip",
            output: { type: "text", value: '{"ok":true}' },
          },
        ],
      },
    ])

    const bus = new HarnessEventBus()
    const didCompact = await compactor.maybeCompact({
      state,
      inputTokens: estimateInputTokens(state.getState().messages, 1.1),
      abortSignal: new AbortController().signal,
      emitter: bus.scope("video-editor"),
    })

    expect(didCompact).toBe(true)
    expect(summarizerCalled).toBe(false)
    expect(savedBatches).toHaveLength(1)

    const serialized = JSON.stringify(state.getState().messages)
    expect(serialized).toContain("art-1")
    expect(serialized).not.toContain(hugeOutput)
  })

  it("summarizes middle steps (Pass 2) while preserving system prompt, initial task, todos, and recent steps", async () => {
    const compactor = new HarnessCompactor({
      contextWindow: 1000,
      compactAt: 0.3,
      retainRecentSteps: 1,
      artifactMinChars: 50_000,
      summarizer: async ({ transcript }) => {
        expect(transcript).toContain("step-one-work")
        return { summary: "Decided 3 scenes: sc_01, sc_02, sc_03." }
      },
      getOpenTasksSummary: () => "- t2 [motion-designer] running",
    })

    const state = new AgentStateManager()
    state.setTodos([{ id: "1", task: "Draft scenes", status: "in_progress" }])
    state.replaceMessages([
      { role: "system", content: "Planner system prompt" },
      { role: "user", content: "Create a 15s ad plan" },
      {
        role: "assistant",
        content: [
          { type: "text", text: `step-one-work: ${"detail ".repeat(120)}` },
        ],
      },
      { role: "user", content: "Continue after step-one-work" },
      {
        role: "assistant",
        content: [
          { type: "text", text: `step-two-work: ${"detail ".repeat(120)}` },
        ],
      },
      { role: "user", content: "Continue after step-two-work" },
      {
        role: "assistant",
        content: [{ type: "text", text: "Recent step kept intact" }],
      },
    ])

    const partitioned = partitionMessagesByStep(state.getState().messages, 1)
    expect(partitioned.middle.length).toBeGreaterThan(1)

    const bus = new HarnessEventBus()
    const didCompact = await compactor.maybeCompact({
      state,
      inputTokens: estimateInputTokens(state.getState().messages, 1.1),
      abortSignal: new AbortController().signal,
      emitter: bus.scope("planner"),
    })
    expect(didCompact).toBe(true)

    const msgs = state.getState().messages
    expect(msgs[0]?.role).toBe("system")
    const fullDump = JSON.stringify(msgs)
    expect(fullDump).toContain("Create a 15s ad plan")
    expect(fullDump).toContain("Decided 3 scenes: sc_01, sc_02, sc_03.")
    expect(fullDump).toContain("Draft scenes")
    expect(fullDump).toContain("t2 [motion-designer] running")
    expect(fullDump).toContain("Recent step kept intact")

    for (let i = 1; i < msgs.length; i += 1) {
      const prev = msgs[i - 1]!
      const curr = msgs[i]!
      if (prev.role === "user") {
        expect(curr.role).not.toBe("user")
      }
    }
  })
})
