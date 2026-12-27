import { describe, expect, it } from "bun:test"
import {
  createInitialInFlightChat,
  foldChatEvent,
  listOrderedSubAgents,
} from "./fold-chat-event"
import { subAgentsFromSummaries } from "./fold-agent-event"
import type { HfChatRunEvent } from "@/shared/api"

describe("foldChatEvent & foldAgentEvent", () => {
  it("folds interleaved sub-agent events, scoped tool-calls, and todos without mixing with Director state", () => {
    let state = createInitialInFlightChat({
      runId: "run-1",
      conversationId: "conv-1",
      pendingUserMessage: "Make a launch video",
    })

    const sequence: Array<HfChatRunEvent> = [
      {
        type: "todos-updated",
        todos: [
          { id: "1", task: "Research product", status: "in_progress" },
          { id: "2", task: "Assemble cut", status: "pending" },
        ],
      },
      {
        type: "tool-call",
        toolCall: {
          toolCallId: "dir-tc-1",
          toolName: "delegateTasks",
          args: { agents: ["researcher", "motion-designer"] },
          resultSummary: "Dispatched 2 tasks",
          ok: true,
        },
      },
      {
        type: "agent-started",
        taskId: "t1",
        agent: "researcher",
        label: "Researcher",
        goal: "Verify product claims",
        startedAt: 1000,
      },
      {
        type: "agent-started",
        taskId: "t2",
        agent: "motion-designer",
        label: "Motion designer",
        goal: "Build intro card",
        startedAt: 1010,
      },
      {
        type: "agent-text-delta",
        taskId: "t1",
        agent: "researcher",
        textDelta: "Checking sources… ",
      },
      {
        type: "agent-text-delta",
        taskId: "t2",
        agent: "motion-designer",
        textDelta: "Designing kinetic title…",
      },
      {
        type: "tool-call",
        taskId: "t1",
        agent: "researcher",
        toolCall: {
          toolCallId: "w-tc-1",
          toolName: "webSearch",
          args: { query: "Sohizi Studio" },
          resultSummary: "Found 5 results",
          ok: true,
          taskId: "t1",
          agent: "researcher",
        },
      },
      {
        type: "agent-text-delta",
        taskId: "t1",
        agent: "researcher",
        textDelta: "Done.",
      },
      {
        type: "agent-finished",
        taskId: "t1",
        agent: "researcher",
        status: "done",
        receipt: {
          taskId: "t1",
          status: "done",
          changed: ["cl_launch"],
          summary: "Added verified launch claim.",
        },
        durationMs: 420,
      },
      {
        type: "text-delta",
        textDelta: "Here is your finished video.",
      },
    ]

    for (const event of sequence) {
      state = foldChatEvent(state, {
        runId: "run-1",
        conversationId: "conv-1",
        event,
      })
    }

    expect(state.streamingText).toBe("Here is your finished video.")
    expect(state.streamingTodos).toHaveLength(2)
    expect(state.streamingToolCalls.map((tc) => tc.toolCallId)).toEqual([
      "dir-tc-1",
    ])

    const agents = listOrderedSubAgents(state)
    expect(agents).toHaveLength(2)
    expect(agents[0]?.taskId).toBe("t1")
    expect(agents[0]?.status).toBe("done")
    expect(agents[0]?.text).toBe("Checking sources… Done.")
    expect(agents[0]?.summary).toBe("Added verified launch claim.")
    expect(agents[0]?.toolCalls.map((tc) => tc.toolCallId)).toEqual(["w-tc-1"])

    expect(agents[1]?.taskId).toBe("t2")
    expect(agents[1]?.status).toBe("running")
    expect(agents[1]?.text).toBe("Designing kinetic title…")
  })

  it("rehydrates subAgents from persisted message summaries after reload", () => {
    const hydrated = subAgentsFromSummaries([
      {
        taskId: "t_plan",
        agent: "planner",
        label: "Planner",
        goal: "Draft 4 scenes",
        status: "done",
        summary: "Wrote sc_01 through sc_04",
        changed: ["sc_01", "sc_02", "sc_03", "sc_04"],
        toolCalls: [],
        startedAt: 1000,
        durationMs: 2500,
      },
    ])
    expect(hydrated).toHaveLength(1)
    expect(hydrated[0]?.summary).toBe("Wrote sc_01 through sc_04")
    expect(hydrated[0]?.durationMs).toBe(2500)
  })
})
