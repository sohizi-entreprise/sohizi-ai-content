import { describe, expect, it } from "bun:test"
import { z } from "zod"
import {
  Agent,
  buildBaseTool,
  streamEvents,
  type LlmChunk,
  type LlmStreamRunner,
} from "./index"

describe("Agnostic Agent Runtime", () => {
  it("runs a multi-step tool loop with custom context, progress extraction, and hooks without any business dependencies", async () => {
    const visitedSteps: number[] = []
    let cleanedUp = false

    const statusTool = buildBaseTool({
      name: "customStatus",
      description: "Emit a status update",
      inputSchema: z.object({ note: z.string() }),
      extractProgressMessage: (input) => {
        if (
          typeof input === "object" &&
          input !== null &&
          "note" in input &&
          typeof (input as { note: unknown }).note === "string"
        ) {
          return (input as { note: string }).note
        }
        return null
      },
      execute: async () => ({
        success: true,
        output: "status noted",
      }),
    })

    const addNumbersTool = buildBaseTool({
      name: "addNumbers",
      description: "Add two numbers using custom context multiplier",
      inputSchema: z.object({ a: z.number(), b: z.number() }),
      classifyAction: () => ({ category: "write" }),
      execute: async ({ a, b }, { context }) => {
        const result = (a + b) * context.multiplier
        return {
          success: true,
          output: String(result),
        }
      },
    })

    let callCount = 0
    const mockRunner: LlmStreamRunner = async function* () {
      callCount += 1
      if (callCount === 1) {
        yield {
          type: streamEvents.toolCall,
          toolCallId: "tc-status",
          toolName: "customStatus",
          input: { note: "Computing sum..." },
        }
        yield {
          type: streamEvents.toolCall,
          toolCallId: "tc-add",
          toolName: "addNumbers",
          input: { a: 3, b: 4 },
        }
        yield {
          type: streamEvents.complete,
          text: "",
          finishReason: "tool-calls",
          usage: {
            input: 20,
            output: 10,
            reasoning: 0,
            cached: 0,
            total: 30,
            modelId: "mock-model",
            cost: 0,
          },
        }
      } else {
        yield {
          type: streamEvents.textDelta,
          text: "The multiplied sum is 14.",
        }
        yield {
          type: streamEvents.complete,
          text: "The multiplied sum is 14.",
          finishReason: "stop",
          usage: {
            input: 35,
            output: 8,
            reasoning: 0,
            cached: 0,
            total: 43,
            modelId: "mock-model",
            cost: 0,
          },
        }
      }
    }

    const agent = new Agent<{ multiplier: number }>({
      name: "math-agent",
      systemPrompt: "You are a helpful math agent.",
      modelId: "mock-model",
      context: { multiplier: 2 },
      tools: [statusTool, addNumbersTool],
      llmRunner: mockRunner,
      hooks: [
        {
          async *afterStep({ step }) {
            visitedSteps.push(step)
            yield* []
          },
          onRunFinally() {
            cleanedUp = true
          },
        },
      ],
    })

    const chunks: LlmChunk[] = []
    for await (const chunk of agent.runLoop(
      { role: "user", content: "What is (3 + 4) * 2?" },
      new AbortController().signal,
      5,
    )) {
      chunks.push(chunk as LlmChunk)
    }

    expect(
      chunks.some(
        (c) =>
          c.type === streamEvents.progressUpdate &&
          c.text === "Computing sum...",
      ),
    ).toBe(true)
    expect(
      chunks.some(
        (c) =>
          c.type === streamEvents.textDelta &&
          c.text === "The multiplied sum is 14.",
      ),
    ).toBe(true)
    expect(visitedSteps).toEqual([1, 2])
    expect(cleanedUp).toBe(true)
    expect(agent.stateManager.status).toBe("finished")
  })
})
