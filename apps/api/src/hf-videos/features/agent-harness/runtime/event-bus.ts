import type { TodoItem } from "@/type"

export type RuntimeToolCallSummary = {
  toolCallId: string
  toolName: string
  args: Record<string, unknown>
  resultSummary: string
  ok: boolean
  taskId?: string
  agent?: string
}

export type WorkerTerminalStatus = "done" | "blocked" | "failed" | "cancelled"

export type HarnessEvent =
  | {
      type: "agent-started"
      taskId: string
      agent: string
      label: string
      goal: string
    }
  | {
      type: "agent-status"
      taskId: string | null
      agent: string
      message: string
    }
  | {
      type: "agent-text-delta"
      taskId: string | null
      agent: string
      textDelta: string
    }
  | {
      type: "agent-finished"
      taskId: string
      agent: string
      status: WorkerTerminalStatus
      summary: string
      changed: string[]
      needs: string[]
      durationMs: number
    }
  | {
      type: "tool-call"
      taskId?: string
      agent: string
      toolCall: RuntimeToolCallSummary
    }
  | {
      type: "todos-updated"
      todos: TodoItem[]
    }
  | {
      type: "compaction"
      taskId: string | null
      agent: string
      status: "started" | "completed"
    }
  | {
      type: "bundle-updated"
    }

export type HarnessEventListener = (event: HarnessEvent) => void

export type ScopedAgentEmitter = {
  readonly taskId: string | null
  readonly agent: string
  status: (message: string) => void
  textDelta: (delta: string) => void
  toolCall: (toolCall: RuntimeToolCallSummary) => void
  compaction: (status: "started" | "completed") => void
  raw: (event: HarnessEvent) => void
}

export class HarnessEventBus {
  private readonly listeners = new Set<HarnessEventListener>()

  subscribe(listener: HarnessEventListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  emit(event: HarnessEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event)
      } catch (err) {
        console.error("[harness-event-bus] listener error:", err)
      }
    }
  }

  scope(agent: string, taskId: string | null = null): ScopedAgentEmitter {
    return {
      taskId,
      agent,
      status: (message: string) => {
        if (!message) return
        this.emit({ type: "agent-status", taskId, agent, message })
      },
      textDelta: (textDelta: string) => {
        if (!textDelta) return
        this.emit({ type: "agent-text-delta", taskId, agent, textDelta })
      },
      toolCall: (toolCall: RuntimeToolCallSummary) => {
        this.emit({
          type: "tool-call",
          ...(taskId ? { taskId } : {}),
          agent,
          toolCall: {
            ...toolCall,
            ...(taskId ? { taskId } : {}),
            agent,
          },
        })
      },
      compaction: (status: "started" | "completed") => {
        this.emit({ type: "compaction", taskId, agent, status })
      },
      raw: (event: HarnessEvent) => {
        this.emit(event)
      },
    }
  }
}
