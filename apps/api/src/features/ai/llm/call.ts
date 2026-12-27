import {
  Output,
  generateText,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ProviderMetadata,
} from "ai"
import { z } from "zod"
import type {
  LlmCallInput,
  LlmReasoningEffort,
  LlmStream,
  LlmTextResult,
} from "./types"

type ProviderOptions = NonNullable<
  Parameters<typeof generateText>[0]["providerOptions"]
>

type GatewayReasoning = Exclude<
  NonNullable<Parameters<typeof generateText>[0]["reasoning"]>,
  "provider-default"
>

type ModelCallExtras = {
  providerOptions?: ProviderOptions
  reasoning?: GatewayReasoning
  download?: Parameters<typeof generateText>[0]["experimental_download"]
  costFrom: (metadata: ProviderMetadata | undefined) => number
}

function buildOutput(outputSchema?: z.ZodType) {
  if (!outputSchema) return undefined
  if (outputSchema instanceof z.ZodArray) {
    return Output.array({ element: outputSchema.element })
  }
  return Output.object({ schema: outputSchema })
}

export function omitEmptySystemMessages(
  messages: ModelMessage[],
): ModelMessage[] {
  return messages.filter(
    (message) => message.role !== "system" || message.content.trim().length > 0,
  )
}

function callSettings(input: LlmCallInput, extras: ModelCallExtras) {
  return {
    messages: omitEmptySystemMessages(input.messages),
    allowSystemInMessages: true as const,
    abortSignal: input.abortSignal,
    tools: input.tools,
    maxRetries: 0,
    maxOutputTokens: input.maxOutputTokens,
    ...(input.temperature !== undefined
      ? { temperature: input.temperature }
      : {}),
    output: buildOutput(input.outputSchema),
    experimental_download: extras.download,
    telemetry: {
      isEnabled: true,
      functionId: input.telemetryFunctionId ?? "generate-response",
    },
    reasoning: extras.reasoning,
    providerOptions: extras.providerOptions,
  }
}

export async function generateWithModel(
  model: LanguageModel,
  input: LlmCallInput,
  extras: ModelCallExtras,
): Promise<LlmTextResult> {
  const response = await generateText({
    model,
    ...callSettings(input, extras),
  })
  return {
    text: response.text,
    finishReason: response.finishReason,
    usage: response.usage,
    costUsd: extras.costFrom(response.finalStep.providerMetadata),
    ...(input.outputSchema ? { output: response.output } : {}),
  }
}

export function streamWithModel(
  model: LanguageModel,
  input: LlmCallInput,
  extras: ModelCallExtras,
): LlmStream {
  const response = streamText({
    model,
    ...callSettings(input, extras),
  })
  return {
    stream: response.stream,
    usage: response.usage,
    finishReason: response.finishReason,
    costUsd: response.finalStep.then(
      (step) => extras.costFrom(step.providerMetadata),
      () => 0,
    ),
    ...(input.outputSchema ? { output: response.output } : {}),
  }
}

function parseCostValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null
  }
  if (typeof value !== "string" || value.trim() === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function firstPositiveCost(values: unknown[]): number {
  for (const value of values) {
    const parsed = parseCostValue(value)
    if (parsed != null && parsed > 0) return parsed
  }
  return 0
}

export function openRouterCost(metadata: ProviderMetadata | undefined): number {
  const openrouter = metadata?.openrouter
  if (!openrouter || typeof openrouter !== "object") return 0
  const record = openrouter as Record<string, unknown>
  const usage =
    record.usage && typeof record.usage === "object"
      ? (record.usage as Record<string, unknown>)
      : undefined
  return firstPositiveCost([
    usage?.cost,
    usage?.totalCost,
    record.cost,
    record.totalCost,
  ])
}

export function gatewayCost(metadata: ProviderMetadata | undefined): number {
  const gateway = metadata?.gateway
  if (!gateway || typeof gateway !== "object") return 0
  const record = gateway as Record<string, unknown>
  const usage =
    record.usage && typeof record.usage === "object"
      ? (record.usage as Record<string, unknown>)
      : undefined
  return firstPositiveCost([
    record.cost,
    record.totalCost,
    record.marketCost,
    usage?.cost,
    usage?.totalCost,
    usage?.marketCost,
  ])
}

export function openRouterProviderOptions(
  input: LlmCallInput,
): ProviderOptions {
  const isAnthropic = input.apiName.startsWith("anthropic/")
  return {
    openrouter: {
      reasoning: {
        effort: input.reasoningEffort,
        exclude: false,
      },
      ...(isAnthropic ? { cacheControl: { type: "ephemeral" as const } } : {}),
    },
  }
}

const gatewayReasoningByEffort: Record<LlmReasoningEffort, GatewayReasoning> = {
  none: "none",
  minimal: "minimal",
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: "xhigh",
  // OpenAI's "max" is outside the portable reasoning union.
  max: "xhigh",
}

export function gatewayCallExtras(input: LlmCallInput): {
  reasoning?: GatewayReasoning
  providerOptions?: ProviderOptions
} {
  const openai: Record<string, string> = {}
  if (input.reasoningEffort === "max") openai.reasoningEffort = "max"
  if (input.reasoningSummary) openai.reasoningSummary = input.reasoningSummary

  const providerOptions: ProviderOptions = {
    gateway: {
      caching: "auto",
      ...(input.gatewayModels && input.gatewayModels.length > 0
        ? { models: input.gatewayModels }
        : {}),
    },
  }
  if (Object.keys(openai).length > 0) providerOptions.openai = openai

  return {
    reasoning: input.reasoningEffort
      ? gatewayReasoningByEffort[input.reasoningEffort]
      : undefined,
    providerOptions,
  }
}
