import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { randomUUID } from "node:crypto"
import {
  NoObjectGeneratedError,
  type FinishReason,
  type LanguageModelUsage,
  type TextStreamPart,
  type ToolSet,
} from "ai"
import { z } from "zod"
import { streamEvents, type LlmChunk } from "@/agent/runtime"
import { InsufficientCreditsError } from "@/features/billing/errors"
import type { BillingService } from "@/features/billing/service"
import type { ReserveInput, SettleInput } from "@/features/billing/types"
import { CapacityLeaseStore } from "@/features/capacity/lease-store"
import {
  registerProvider,
  unregisterProvider,
} from "@/features/capacity/registry"
import type { ResolvedTextModel } from "@/features/models/repo"
import { redis } from "@/lib/redis"
import {
  createBillableLlmClient,
  createBilledContextSummarizer,
  createBilledLlmStreamRunner,
  withTypedLlmOutput,
} from "./client"
import type { LlmRouterOptions } from "./router"
import type { LlmCallInput, LlmStream } from "./types"

const VENDOR = "client-test"

const model: ResolvedTextModel = {
  id: "test/model",
  provider: "test",
  name: "Test",
  enabled: true,
  pricing: { unit: "per_1m_tokens", input: 1, output: 2, cached_input: 0.1 },
  contextWindow: 1000,
}

const usage: LanguageModelUsage = {
  inputTokens: 10_000,
  outputTokens: 5_000,
  totalTokens: 15_000,
  inputTokenDetails: {
    noCacheTokens: 10_000,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  },
  outputTokenDetails: { textTokens: 5_000, reasoningTokens: 0 },
}

const invalidAnswer = () =>
  new NoObjectGeneratedError({
    message: "No object generated",
    cause: new Error("title is required"),
    text: '{"name":1}',
    response: { id: "r", timestamp: new Date(), modelId: model.id },
    usage,
    finishReason: "stop",
  })

/** Refuses a reused key after a refund, as the real wallet does. */
function fakeBilling(options: { broke?: boolean } = {}) {
  const reserves: ReserveInput[] = []
  const settles: SettleInput[] = []
  const refunds: string[] = []
  const billing = {
    async reserve(input: ReserveInput) {
      if (options.broke) {
        throw new InsufficientCreditsError(input.organizationId, 5n, 0n)
      }
      const isReplay = reserves.some(
        (item) => item.idempotencyKey === input.idempotencyKey,
      )
      reserves.push(input)
      return {
        id: `res-${reserves.length}`,
        status: isReplay ? "refunded" : "reserved",
      }
    },
    async settle(input: SettleInput) {
      settles.push(input)
    },
    async refund(id: string) {
      refunds.push(id)
    },
  } as unknown as BillingService
  return { billing, reserves, settles, refunds }
}

const parts = (items: unknown[]): LlmStream["stream"] =>
  (async function* () {
    for (const item of items) yield item as TextStreamPart<ToolSet>
  })()

function answer(items: unknown[], extra: Partial<LlmStream> = {}): LlmStream {
  return {
    stream: parts(items),
    usage: Promise.resolve(usage),
    finishReason: Promise.resolve("stop" as FinishReason),
    costUsd: Promise.resolve(0.03),
    ...extra,
  }
}

const scope = {
  organizationId: "org-1",
  userId: "user-1",
  metadata: { hfProjectId: "p1" },
}
const runInput = {
  messages: [{ role: "user" as const, content: "hi" }],
  estimatedInputTokens: 100,
  estimatedOutputTokens: 100,
}
const runOptions = (runId: string = randomUUID()) => ({
  signal: new AbortController().signal,
  runId,
})

describe("billed LLM client", () => {
  let prefix: string
  let calls: LlmCallInput[]

  beforeEach(() => {
    prefix = `test:${randomUUID()}:`
    calls = []
    registerProvider({
      name: VENDOR,
      adapter: VENDOR,
      tasks: ["llm"],
      strategy: "priority",
      accounts: [
        {
          id: `${VENDOR}:test`,
          limits: {
            maxConcurrency: 20,
            probeTtlMs: 30_000,
            cooldownMs: 15_000,
          },
          credential: () => "test",
        },
      ],
    })
  })

  afterEach(async () => {
    unregisterProvider(VENDOR)
    const keys = await redis.keys(`${prefix}*`)
    if (keys.length > 0) await redis.del(...keys)
  })

  function routerOptions(respond: () => LlmStream): LlmRouterOptions {
    return {
      store: new CapacityLeaseStore({ redis, keyPrefix: prefix }),
      listRoutes: async () => [
        {
          modelId: model.id,
          vendorName: VENDOR,
          adapter: VENDOR,
          apiName: "m",
          priority: 1,
          cooldownMs: 1000,
        },
      ],
      resolveAdapter: () => ({
        name: VENDOR,
        async generateText(input) {
          calls.push(input)
          const result = respond()
          return {
            text: "short",
            finishReason: "stop",
            usage,
            costUsd: await result.costUsd,
          }
        },
        streamText(input) {
          calls.push(input)
          return respond()
        },
      }),
    }
  }

  async function collect(stream: AsyncIterable<LlmChunk>) {
    const chunks: LlmChunk[] = []
    for await (const chunk of stream) chunks.push(chunk)
    return chunks
  }

  it("reserves and settles once, at the cost the vendor reports", async () => {
    const wallet = fakeBilling()
    const run = createBilledLlmStreamRunner({
      model,
      modelConfig: { temperature: 0.3, reasoningEffort: "low" },
      scope,
      billing: wallet.billing,
      routerOptions: routerOptions(() =>
        answer([{ type: "text-delta", id: "t", text: "Hello" }]),
      ),
    })
    const tools = { search: {} } as unknown as ToolSet
    const chunks = await collect(run({ ...runInput, tools }, runOptions("r1")))

    expect(chunks.at(-1)).toMatchObject({
      type: streamEvents.complete,
      text: "Hello",
      vendor: VENDOR,
    })
    expect(calls[0]).toMatchObject({ temperature: 0.3, tools })
    expect(wallet.reserves).toHaveLength(1)
    expect(wallet.reserves[0]).toMatchObject({
      organizationId: "org-1",
      userId: "user-1",
      metadata: { hfProjectId: "p1", runId: "r1" },
    })
    expect(wallet.settles).toHaveLength(1)
    expect(wallet.settles[0]!.providerCostUsd).toBe(0.03)
    expect(wallet.settles[0]!.actualCredits > 0n).toBe(true)
    expect(wallet.refunds).toEqual([])
  })

  it("keeps the inputs of parallel tool calls apart", async () => {
    const run = createBilledLlmStreamRunner({
      model,
      modelConfig: {},
      scope,
      billing: fakeBilling().billing,
      routerOptions: routerOptions(() =>
        answer([
          { type: "tool-input-start", id: "a", toolName: "readDocument" },
          { type: "tool-input-start", id: "b", toolName: "searchAssets" },
          { type: "tool-input-delta", id: "a", delta: '{"type":' },
          { type: "tool-input-delta", id: "b", delta: '{"query":' },
          { type: "tool-input-delta", id: "a", delta: '"brief"}' },
          { type: "tool-input-delta", id: "b", delta: '"logo"}' },
        ]),
      ),
    })
    const inputs = new Map<string, string>()
    for (const chunk of await collect(run(runInput, runOptions()))) {
      if (chunk.type === streamEvents.toolCallDelta) {
        inputs.set(chunk.toolCallId, chunk.input)
      }
    }
    expect(inputs.get("a")).toBe('{"type":"brief"}')
    expect(inputs.get("b")).toBe('{"query":"logo"}')
  })

  it("throws before calling a model when the wallet is empty", async () => {
    const run = createBilledLlmStreamRunner({
      model,
      modelConfig: {},
      scope,
      billing: fakeBilling({ broke: true }).billing,
      routerOptions: routerOptions(() => answer([])),
    })
    await expect(collect(run(runInput, runOptions()))).rejects.toBeInstanceOf(
      InsufficientCreditsError,
    )
    expect(calls).toHaveLength(0)
  })

  it("charges an answer in the wrong format, returns it, and allows a retry", async () => {
    const wallet = fakeBilling()
    const call = withTypedLlmOutput(
      createBillableLlmClient({
        model,
        modelConfig: {},
        routerOptions: routerOptions(() => {
          const output = Promise.reject(invalidAnswer())
          output.catch(() => undefined)
          return answer([{ type: "text-delta", id: "t", text: '{"name":1}' }], {
            output,
            costUsd: Promise.resolve(0),
          })
        }),
      }),
      wallet.billing,
    )
    const input = { ...runInput, outputSchema: z.object({ title: z.string() }) }
    const attempt = () =>
      call(input, {
        organizationId: "org-1",
        metadata: { runId: randomUUID() },
      })

    const first = await attempt()
    expect(first).toMatchObject({
      text: '{"name":1}',
      error: "title is required",
      invalidOutput: true,
    })
    await attempt()
    expect(wallet.settles).toHaveLength(2)
    // No reported cost, so the catalog price applies.
    expect(wallet.settles[0]!.actualCredits > 0n).toBe(true)
  })

  it("bills summaries too", async () => {
    const wallet = fakeBilling()
    const summarize = createBilledContextSummarizer({
      resolveModel: async () => model,
      modelConfig: { maxOutputTokens: 1400 },
      scope,
      billing: wallet.billing,
      routerOptions: routerOptions(() => answer([])),
    })
    const result = await summarize({
      systemPrompt: "Shorten",
      transcript: "a long story",
      abortSignal: new AbortController().signal,
      runId: "s1",
    })
    expect(result).toMatchObject({ text: "short" })
    expect(calls[0]!.maxOutputTokens).toBe(1400)
    expect(wallet.settles).toHaveLength(1)
  })
})
