import { AgentRunMetadata, AgentState, TokenUsage } from "@/type"
import { ModelMessage } from "ai"

export function agentRunMetadata(
  usage: TokenUsage | null,
  vendor: string | null,
): AgentRunMetadata | undefined {
  if (!usage) return undefined
  return {
    usage,
    ...(vendor ? { vendor } : {}),
  }
}

export abstract class Persistence<TState = AgentState> {
  protected messages: ModelMessage[]

  constructor() {
    this.messages = []
  }

  registerMessage(message: ModelMessage | ModelMessage[]) {
    if (Array.isArray(message)) {
      this.messages.push(...message)
    } else {
      this.messages.push(message)
    }
  }

  abstract persist(
    runtimeState: TState,
    vendor: string | null,
    runUsage: TokenUsage | null,
  ): Promise<void>

  abstract getInitialState(): TState | null
}
