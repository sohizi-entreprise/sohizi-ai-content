import type { TodoItem, TokenUsage } from "@/type"
import type {
  HfAssistantRunMetadata,
  HfRunUsageSummary,
} from "@/hf-videos/features/conversations/model"
import type { HfSubAgentSummary } from "../model"

export function mergeTokenUsage(
  current: TokenUsage | null,
  addition: TokenUsage | null | undefined,
): TokenUsage | null {
  if (!addition) return current
  if (!current) return { ...addition }

  const cacheWrite = (current.cacheWrite ?? 0) + (addition.cacheWrite ?? 0)
  return {
    input: current.input + addition.input,
    output: current.output + addition.output,
    reasoning: current.reasoning + addition.reasoning,
    cached: current.cached + addition.cached,
    ...(cacheWrite > 0 ? { cacheWrite } : {}),
    total: current.total + addition.total,
    modelId: current.modelId || addition.modelId,
    cost: current.cost + addition.cost,
  }
}

export function toRunUsageSummary(usage: TokenUsage | null): HfRunUsageSummary {
  return {
    inputTokens: usage?.input ?? 0,
    outputTokens: usage?.output ?? 0,
    ...(usage?.reasoning ? { reasoningTokens: usage.reasoning } : {}),
    ...(usage?.cached ? { cachedInputTokens: usage.cached } : {}),
    ...(usage?.cacheWrite ? { cacheWriteInputTokens: usage.cacheWrite } : {}),
    totalTokens: usage?.total ?? 0,
    ...(usage?.cost ? { costUsd: usage.cost } : {}),
    ...(usage?.modelId ? { modelId: usage.modelId } : {}),
  }
}

export class TurnUsageCollector {
  private byKey = new Map<string, TokenUsage>()
  private overall: TokenUsage | null = null

  record(key: string, usage: TokenUsage | null | undefined): void {
    if (!usage) return
    this.overall = mergeTokenUsage(this.overall, usage)
    const prev = this.byKey.get(key) ?? null
    const merged = mergeTokenUsage(prev, usage)
    if (merged) {
      this.byKey.set(key, merged)
    }
  }

  get totalUsage(): TokenUsage | null {
    return this.overall
  }

  exportByAgent(): Record<string, HfRunUsageSummary> {
    const out: Record<string, HfRunUsageSummary> = {}
    for (const [key, usage] of this.byKey.entries()) {
      out[key] = toRunUsageSummary(usage)
    }
    return out
  }
}

export function buildHarnessRunMetadata(input: {
  directorModelId: string
  provider?: string | null
  latencyMs: number
  finishReason?: string | null
  collector: TurnUsageCollector
  subAgents: HfSubAgentSummary[]
  todos: TodoItem[]
}): HfAssistantRunMetadata {
  const total = input.collector.totalUsage
  const agentUsage = input.collector.exportByAgent()

  return {
    modelId: input.directorModelId,
    ...(input.provider ? { provider: input.provider } : {}),
    latencyMs: input.latencyMs,
    ...(input.finishReason ? { finishReason: input.finishReason } : {}),
    usage: toRunUsageSummary(total),
    ...(Object.keys(agentUsage).length > 0 ? { agentUsage } : {}),
    ...(input.subAgents.length > 0 ? { subAgents: input.subAgents } : {}),
    ...(input.todos.length > 0 ? { todos: input.todos } : {}),
  }
}
