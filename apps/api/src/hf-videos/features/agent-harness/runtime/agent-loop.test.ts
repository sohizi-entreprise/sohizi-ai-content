import { describe, expect, it } from "bun:test"
import { z } from "zod"
import {
  buildBaseTool,
  streamEvents,
  type LlmStreamRunner,
} from "@/agent/runtime"
import { HarnessAgentLoop } from "./agent-loop"
import { HarnessEventBus, type HarnessEvent } from "./event-bus"

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

describe("HarnessAgentLoop & StepToolExecutor", () => {
  it("starts read-only tools during model streaming, defers writes until step end, and preserves call order", async () => {
    const timeline: string[] = []
    let stepNum = 0

    const slowReadSchema = z.object({ key: z.string() })
    const slowReadTool = buildBaseTool<typeof slowReadSchema, unknown>({
      name: "slowRead",
      description: "Read a key",
      inputSchema: slowReadSchema,
      classifyAction: () => ({ category: "read" }),
      execute: async ({ key }) => {
        timeline.push(`read-start:${key}`)
        await sleep(30)
        timeline.push(`read-end:${key}`)
        return { success: true, output: `val:${key}` }
      },
    })

    const fastWriteSchema = z.object({ value: z.string() })
    const fastWriteTool = buildBaseTool<typeof fastWriteSchema, unknown>({
      name: "fastWrite",
      description: "Write a value",
      inputSchema: fastWriteSchema,
      classifyAction: () => ({ category: "write" }),
      execute: async ({ value }) => {
        timeline.push(`write-start:${value}`)
        await sleep(5)
        timeline.push(`write-end:${value}`)
        return { success: true, output: `wrote:${value}` }
      },
    })

    const fakeRunner: LlmStreamRunner = async function* ({ messages }) {
      stepNum += 1
      if (stepNum === 1) {
        yield {
          type: streamEvents.toolCall,
          toolCallId: "call-1",
          toolName: "slowRead",
          input: { key: "alpha" },
        }
        await sleep(15)
        timeline.push("model-still-streaming")
        yield {
          type: streamEvents.toolCall,
          toolCallId: "call-2",
          toolName: "fastWrite",
          input: { value: "beta" },
        }
        await sleep(10)
        timeline.push("model-step-finished")
        yield {
          type: streamEvents.complete,
          finishReason: "tool-calls",
          text: "",
          usage: {
            input: 100,
            output: 20,
            reasoning: 0,
            cached: 50,
            total: 120,
            modelId: "fake",
            cost: 0.001,
          },
        }
        return
      }

      const toolMsgs = messages.filter((m) => m.role === "tool")
      expect(toolMsgs).toHaveLength(2)
      const orderedIds = toolMsgs.flatMap((m) =>
        Array.isArray(m.content)
          ? m.content.map((part) =>
              part.type === "tool-result" ? part.toolCallId : "",
            )
          : [],
      )
      expect(orderedIds).toEqual(["call-1", "call-2"])
      yield { type: streamEvents.textDelta, text: "All done!" }
      yield {
        type: streamEvents.complete,
        finishReason: "stop",
        text: "All done!",
        usage: {
          input: 140,
          output: 10,
          reasoning: 0,
          cached: 100,
          total: 150,
          modelId: "fake",
          cost: 0.001,
        },
      }
    }

    const busEvents: HarnessEvent[] = []
    const bus = new HarnessEventBus()
    bus.subscribe((e) => busEvents.push(e))

    const loop = new HarnessAgentLoop({
      name: "director",
      systemPrompt: "System",
      modelId: "fake",
      maxSteps: 5,
      llmRunner: fakeRunner,
      tools: [slowReadTool, fastWriteTool],
      readOnlyToolNames: new Set(["slowRead"]),
      context: {},
      eventBus: bus,
    })

    const res = await loop.run(
      { role: "user", content: "Run both" },
      new AbortController().signal,
    )

    expect(res.finalText).toBe("All done!")
    expect(res.status).toBe("done")

    const readStartIdx = timeline.indexOf("read-start:alpha")
    const streamingMidIdx = timeline.indexOf("model-still-streaming")
    const stepEndIdx = timeline.indexOf("model-step-finished")
    const writeStartIdx = timeline.indexOf("write-start:beta")

    expect(readStartIdx).toBeGreaterThanOrEqual(0)
    expect(readStartIdx).toBeLessThan(streamingMidIdx)
    expect(writeStartIdx).toBeGreaterThan(stepEndIdx)
  })

  it("sleeps in onIdle without model calls and wakes with injected contextNote", async () => {
    let llmCalls = 0
    const runner: LlmStreamRunner = async function* () {
      llmCalls += 1
      if (llmCalls === 1) {
        yield { type: streamEvents.textDelta, text: "Dispatched work. " }
        return
      }
      yield { type: streamEvents.textDelta, text: "Workers finished!" }
    }

    let idleChecks = 0
    const bus = new HarnessEventBus()
    const loop = new HarnessAgentLoop({
      name: "director",
      systemPrompt: "System",
      modelId: "fake",
      maxSteps: 5,
      llmRunner: runner,
      tools: [],
      context: {},
      eventBus: bus,
      hooks: {
        onIdle: async () => {
          idleChecks += 1
          if (idleChecks === 1) {
            await sleep(20)
            return { action: "wake", contextNote: "Worker t1 done." }
          }
          return { action: "exit" }
        },
      },
    })

    const res = await loop.run(
      { role: "user", content: "Start" },
      new AbortController().signal,
    )

    expect(llmCalls).toBe(2)
    expect(idleChecks).toBe(2)
    expect(res.fullText).toBe("Dispatched work. Workers finished!")
  })
})
