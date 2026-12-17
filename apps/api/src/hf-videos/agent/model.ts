import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { createGateway, type LanguageModel } from "ai"

const DEFAULT_HF_VIDEOS_MODEL = "deepseek/deepseek-v4.1-flash-1214" // "anthropic/claude-sonnet-5.5"

export function resolveHfVideosLanguageModel(
  explicitModelId?: string,
): LanguageModel | null {
  const modelId =
    explicitModelId?.trim() ||
    process.env.HF_VIDEOS_MODEL_ID?.trim() ||
    DEFAULT_HF_VIDEOS_MODEL

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim()
  if (openRouterKey) {
    const openrouter = createOpenRouter({ apiKey: openRouterKey })
    return openrouter.chat(modelId)
  }

  const gatewayKey =
    process.env.VERCEL_GATEWAY_API_KEY?.trim() ||
    process.env.AI_GATEWAY_API_KEY?.trim()
  if (gatewayKey) {
    const gateway = createGateway({ apiKey: gatewayKey })
    return gateway(modelId)
  }

  return null
}
