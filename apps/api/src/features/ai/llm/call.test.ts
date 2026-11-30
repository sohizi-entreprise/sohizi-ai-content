import { describe, expect, it } from "bun:test"
import {
  gatewayCallExtras,
  gatewayCost,
  omitEmptySystemMessages,
  openRouterCost,
  openRouterProviderOptions,
} from "./call"
import type { LlmCallInput } from "./types"
import type { ModelMessage, ProviderMetadata } from "ai"

function input(
  overrides: Partial<
    Pick<
      LlmCallInput,
      "apiName" | "reasoningEffort" | "reasoningSummary" | "gatewayModels"
    >
  >,
): LlmCallInput {
  return {
    apiName: "anthropic/claude-sonnet-4.6",
    messages: [],
    abortSignal: new AbortController().signal,
    ...overrides,
  }
}

describe("gatewayCallExtras", () => {
  it("enables automatic prompt caching and sends portable reasoning", () => {
    expect(gatewayCallExtras(input({ reasoningEffort: "medium" }))).toEqual({
      reasoning: "medium",
      providerOptions: {
        gateway: { caching: "auto" },
      },
    })
  })

  it("keeps OpenAI max while other providers get the highest portable level", () => {
    expect(gatewayCallExtras(input({ reasoningEffort: "max" }))).toEqual({
      reasoning: "xhigh",
      providerOptions: {
        gateway: { caching: "auto" },
        openai: { reasoningEffort: "max" },
      },
    })
  })

  it("keeps reasoning summaries on OpenAI without overriding effort", () => {
    expect(
      gatewayCallExtras(
        input({ reasoningEffort: "low", reasoningSummary: "auto" }),
      ),
    ).toEqual({
      reasoning: "low",
      providerOptions: {
        gateway: { caching: "auto" },
        openai: { reasoningSummary: "auto" },
      },
    })
  })

  it("sends gateway model fallbacks alongside automatic caching", () => {
    expect(
      gatewayCallExtras(
        input({
          reasoningEffort: "low",
          gatewayModels: ["typesafe-ai/jev", "perplexity/pplx-decider-v1.2"],
        }),
      ),
    ).toEqual({
      reasoning: "low",
      providerOptions: {
        gateway: {
          caching: "auto",
          models: ["typesafe-ai/jev", "perplexity/pplx-decider-v1.2"],
        },
      },
    })
  })

  it("omits reasoning when effort is unset", () => {
    expect(gatewayCallExtras(input({ reasoningSummary: "none" }))).toEqual({
      reasoning: undefined,
      providerOptions: {
        gateway: { caching: "auto" },
        openai: { reasoningSummary: "none" },
      },
    })
  })
})

describe("openRouterProviderOptions", () => {
  it("sets ephemeral cacheControl for Anthropic models", () => {
    expect(
      openRouterProviderOptions(
        input({
          apiName: "anthropic/claude-sonnet-5.5",
          reasoningEffort: "medium",
        }),
      ),
    ).toEqual({
      openrouter: {
        reasoning: {
          effort: "medium",
          exclude: false,
        },
        cacheControl: { type: "ephemeral" },
      },
    })
  })

  it("omits Anthropic cacheControl for non-Anthropic models", () => {
    expect(
      openRouterProviderOptions(
        input({
          apiName: "openai/gpt-6-sol",
          reasoningEffort: "medium",
        }),
      ),
    ).toEqual({
      openrouter: {
        reasoning: {
          effort: "medium",
          exclude: false,
        },
      },
    })
  })
})

describe("gatewayCost & openRouterCost", () => {
  it("parses numeric string costs returned by Vercel AI Gateway", () => {
    const metadata = {
      gateway: {
        cost: "0.00425",
        marketCost: "0.00425",
      },
    } as unknown as ProviderMetadata

    expect(gatewayCost(metadata)).toBe(0.00425)
  })

  it("falls back to marketCost when cost is '0' or 0", () => {
    const metadata = {
      gateway: {
        cost: "0",
        marketCost: "0.0125",
      },
    } as unknown as ProviderMetadata

    expect(gatewayCost(metadata)).toBe(0.0125)
  })

  it("parses nested usage.cost strings and numbers", () => {
    const gwMeta = {
      gateway: {
        usage: { cost: "0.0081" },
      },
    } as unknown as ProviderMetadata
    const orMeta = {
      openrouter: {
        usage: { cost: "0.0033" },
      },
    } as unknown as ProviderMetadata

    expect(gatewayCost(gwMeta)).toBe(0.0081)
    expect(openRouterCost(orMeta)).toBe(0.0033)
  })

  it("returns 0 when metadata is missing or invalid", () => {
    expect(gatewayCost(undefined)).toBe(0)
    expect(
      gatewayCost({
        gateway: { cost: "not-a-number" },
      } as unknown as ProviderMetadata),
    ).toBe(0)
    expect(openRouterCost(undefined)).toBe(0)
  })
})

describe("omitEmptySystemMessages", () => {
  it("drops blank system messages that Anthropic rejects", () => {
    const messages: ModelMessage[] = [
      { role: "system", content: "You are a helpful assistant." },
      { role: "system", content: "   " },
      { role: "user", content: "Say hi." },
    ]

    expect(omitEmptySystemMessages(messages)).toEqual([
      { role: "system", content: "You are a helpful assistant." },
      { role: "user", content: "Say hi." },
    ])
  })
})
