import { describe, expect, it } from "bun:test"
import type { ModelMessage } from "ai"
import { z } from "zod"
import {
  buildBaseTool,
  estimateInputTokens,
  streamEvents,
  type LlmStreamRunner,
} from "@/agent/runtime"
import { HarnessAgentLoop } from "./agent-loop"
import { partitionMessagesByStep } from "./compactor"
import {
  buildImageMessage,
  dropOldImages,
  type ImageResultMode,
} from "./image-results"

const IMAGE = "https://media-dev.sohizi.com/hf-previews/p/h/sheet.jpg"
const usage = {
  input: 1,
  output: 1,
  reasoning: 0,
  cached: 0,
  total: 2,
  cost: 0,
  modelId: "mock",
}

/** One step that previews and edits together, then a step that answers. */
async function runLoop(imageResults?: ImageResultMode) {
  const order: string[] = []
  const prompts: ModelMessage[][] = []
  const empty = z.object({})
  const tool = (name: string, ms: number, images = false) =>
    buildBaseTool<typeof empty, unknown>({
      name,
      description: name,
      inputSchema: empty,
      execute: async () => {
        order.push(`${name}:start`)
        await new Promise((resolve) => setTimeout(resolve, ms))
        order.push(`${name}:end`)
        return {
          success: true,
          output: `${name} done`,
          ...(images ? { images: [{ url: IMAGE, label: "sheet" }] } : {}),
        }
      },
    })
  const llmRunner: LlmStreamRunner = async function* ({ messages }) {
    prompts.push([...messages])
    const isFirst = prompts.length === 1
    if (isFirst) {
      for (const toolName of ["previewTimeline", "patchClip"]) {
        yield {
          type: streamEvents.toolCall,
          toolCallId: `call-${toolName}`,
          toolName,
          input: {},
        }
      }
    }
    yield {
      type: streamEvents.complete,
      finishReason: isFirst ? "tool-calls" : "stop",
      text: isFirst ? "" : "Looks right.",
      usage,
    } as never
  }
  const loop = new HarnessAgentLoop({
    name: "reviewer",
    systemPrompt: "system",
    modelId: "mock",
    maxSteps: 3,
    llmRunner,
    tools: [tool("previewTimeline", 1, true), tool("patchClip", 20)],
    readOnlyToolNames: new Set(),
    afterWritesToolNames: new Set(["previewTimeline"]),
    imageResults,
    context: {},
  })
  const result = await loop.run(
    { role: "user", content: "go" },
    new AbortController().signal,
  )
  return { order, second: prompts[1]!, result }
}

describe("tool images", () => {
  it("previews after the edits of the same step", async () => {
    const { order } = await runLoop("user-message")
    expect(order).toEqual([
      "patchClip:start",
      "patchClip:end",
      "previewTimeline:start",
      "previewTimeline:end",
    ])
  })

  it("shows images in a user message after every tool result", async () => {
    const { second, result } = await runLoop("user-message")
    expect(second.map((message) => message.role)).toEqual([
      "system",
      "user",
      "assistant",
      "tool",
      "tool",
      "user",
    ])
    expect(second.at(-1)!.content).toContainEqual({
      type: "text",
      text: `previewTimeline: sheet\nURL: ${IMAGE}`,
    })
    expect(second.at(-1)!.content).toContainEqual({
      type: "image",
      image: new URL(IMAGE),
      mediaType: "image/jpeg",
    })
    expect(result.finalText).toBe("Looks right.")
  })

  it("puts images in the tool result, or leaves them out, when configured", async () => {
    const inline = (await runLoop("tool-result")).second
    expect(inline.at(-1)!.role).toBe("tool")
    expect(JSON.stringify(inline)).toContain(`sheet\\nURL: ${IMAGE}`)

    const { second } = await runLoop("none")
    expect(second.at(-1)!.role).toBe("tool")
    expect(JSON.stringify(second)).not.toContain(IMAGE)
    expect(JSON.stringify((await runLoop()).second)).not.toContain(IMAGE)
  })

  it("counts images towards the context", () => {
    const text: ModelMessage[] = [{ role: "user", content: "hi" }]
    const image = buildImageMessage([
      {
        toolCall: { toolName: "previewTimeline" },
        images: [{ url: IMAGE, label: "sheet" }],
      },
    ])!
    expect(
      estimateInputTokens([...text, image], 1) - estimateInputTokens(text, 1),
    ).toBeGreaterThan(1500)
  })

  it("keeps the latest images and turns older ones into text", () => {
    const preview = (label: string) =>
      buildImageMessage([
        {
          toolCall: { toolName: "previewTimeline" },
          images: [{ url: IMAGE, label }],
        },
      ])!
    const upload: ModelMessage = {
      role: "user",
      content: [
        { type: "file", data: new URL(IMAGE), mediaType: "image/jpeg" },
      ],
    }
    const messages = [upload, preview("one"), preview("two"), preview("three")]
    const kept = dropOldImages(messages, 2)
    expect(kept[0]).toBe(upload)
    expect(JSON.stringify(kept[1])).not.toContain('"type":"image"')
    expect(JSON.stringify(kept[1])).toContain(`URL: ${IMAGE}`)
    expect(JSON.stringify(kept[1])).toContain("one")
    expect(kept.slice(2)).toEqual(messages.slice(2))
    expect(dropOldImages(kept, 2)).toBe(kept)
  })

  it("never separates tool calls from their results", () => {
    const step = (id: string): ModelMessage[] => [
      {
        role: "assistant",
        content: [
          { type: "tool-call", toolCallId: id, toolName: "t", input: {} },
        ],
      },
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: id,
            toolName: "t",
            output: { type: "text", value: "ok" },
          },
        ],
      },
      buildImageMessage([
        { toolCall: { toolName: "t" }, images: [{ url: IMAGE, label: id }] },
      ])!,
    ]
    const messages: ModelMessage[] = [
      { role: "system", content: "s" },
      { role: "user", content: "go" },
      ...["a", "b", "c", "d"].flatMap(step),
    ]
    for (const keep of [1, 2, 3]) {
      const { middle, tail } = partitionMessagesByStep(messages, keep)
      for (const part of [middle, tail]) {
        const text = JSON.stringify(part)
        const calls = text.match(/"tool-call"/g)?.length ?? 0
        const results = text.match(/"tool-result"/g)?.length ?? 0
        expect(calls).toBe(results)
      }
    }
  })
})
