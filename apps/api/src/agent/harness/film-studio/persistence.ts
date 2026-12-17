import { Checkpoint } from "@/db/schema"
import { AgentRunMetadata, AgentState, TokenUsage } from "@/type"
import * as repo from "@/features/chat/repo"
import {
  agentRunMetadata,
  isContextNote,
  messagesForCheckpoint,
  Persistence,
} from "@/agent/runtime"
import { v4 as uuidv4 } from "uuid"
import { captureUnexpectedError } from "@/sentry"

export { agentRunMetadata, Persistence }

export class CheckpointPersistence extends Persistence {
  private readonly checkpoint: Checkpoint
  private readonly runId: string

  constructor(checkpoint: Checkpoint, runId: string) {
    super()
    this.checkpoint = checkpoint
    this.runId = runId
  }

  async persist(
    runtimeState: AgentState,
    vendor: string | null,
    runUsage: TokenUsage | null,
  ) {
    try {
      await Promise.all([
        this.persistCheckpoint(runtimeState),
        this.persistConversationAgentRun(agentRunMetadata(runUsage, vendor)),
        this.persistConversationUsage(runtimeState),
      ])
    } catch (error) {
      captureUnexpectedError(error, {
        service: "api",
        operation: "session_persist",
        project_id: this.checkpoint.projectId,
        conversation_id: this.checkpoint.conversationId,
        run_id: this.runId,
      })
    } finally {
      this.messages = []
    }
  }

  getInitialState() {
    const state = this.checkpoint.state ?? null
    return state
  }

  async persistCheckpoint(state: AgentState) {
    const conversationId = this.checkpoint.conversationId
    const projectId = this.checkpoint.projectId
    const payload = {
      ...state,
      messages: messagesForCheckpoint(state.messages),
    }
    return await repo.insertCheckpoint(projectId, conversationId, payload)
  }

  async persistConversationAgentRun(metadata: AgentRunMetadata | undefined) {
    const filteredMessages = this.messages.filter(
      (message) => message.role !== "system" && !isContextNote(message),
    )
    const messages = filteredMessages.map((message) => ({
      ...message,
      id: uuidv4(),
    }))
    if (filteredMessages.length === 0 && !metadata) return

    await repo.updateConversationAgentRun(this.runId, {
      ...(filteredMessages.length > 0 ? { messages } : {}),
      ...(metadata ? { metadata } : {}),
    })
  }

  async persistConversationUsage(state: AgentState) {
    if (!state.usage) return
    await repo.updateConversation(this.checkpoint.conversationId, {
      metadata: {
        usage: state.usage,
        latestRunUsage: state.latestRunUsage ?? null,
      },
    })
  }
}
