import { db } from "@/db"
import { hfCheckpoints } from "@/db/schema"
import type { AgentStateManager } from "@/agent/runtime"
import type { MsgContent } from "@/type"
import type { ModelMessage, ToolModelMessage } from "ai"
import { and, eq } from "drizzle-orm"
import type { HfAgentCheckpointState } from "../model"
import type { JobManager } from "../runtime/job-manager"
import type { TaskScheduler } from "../runtime/task-scheduler"

export interface CheckpointPersistenceStore {
  load: (
    projectId: string,
    conversationId: string,
  ) => Promise<HfAgentCheckpointState | null>
  save: (
    projectId: string,
    conversationId: string,
    state: HfAgentCheckpointState,
  ) => Promise<void>
}

export const dbCheckpointStore: CheckpointPersistenceStore = {
  async load(projectId, conversationId) {
    const [row] = await db
      .select()
      .from(hfCheckpoints)
      .where(
        and(
          eq(hfCheckpoints.projectId, projectId),
          eq(hfCheckpoints.conversationId, conversationId),
        ),
      )
      .limit(1)
    return row?.state ?? null
  },

  async save(projectId, conversationId, state) {
    await db
      .insert(hfCheckpoints)
      .values({
        projectId,
        conversationId,
        state,
      })
      .onConflictDoUpdate({
        target: [hfCheckpoints.projectId, hfCheckpoints.conversationId],
        set: {
          state,
          updatedAt: new Date(),
        },
      })
  },
}

/**
 * Ensures restored ModelMessage[] has no orphaned assistant tool-calls
 * (e.g. if a server crashed mid-step before tool results were written).
 */
export function sanitizeRestoredMessages(
  stored: HfAgentCheckpointState["messages"],
): ModelMessage[] {
  const nonSystem = stored.filter((m) => m.role !== "system") as ModelMessage[]
  const repaired: ModelMessage[] = []

  for (let i = 0; i < nonSystem.length; i += 1) {
    const msg = nonSystem[i]!
    repaired.push(msg)

    if (msg.role === "assistant" && Array.isArray(msg.content)) {
      const toolCalls = msg.content.filter((p) => p.type === "tool-call")
      if (toolCalls.length === 0) continue

      const next = nonSystem[i + 1]
      const answeredIds = new Set<string>()
      if (next && next.role === "tool" && Array.isArray(next.content)) {
        for (const part of next.content) {
          if (part.type === "tool-result") {
            answeredIds.add(part.toolCallId)
          }
        }
      }

      const missing = toolCalls.filter((tc) => !answeredIds.has(tc.toolCallId))
      if (missing.length > 0) {
        const syntheticResults: ToolModelMessage["content"] = missing.map(
          (tc) => ({
            type: "tool-result" as const,
            toolCallId: tc.toolCallId,
            toolName: tc.toolName,
            output: {
              type: "text" as const,
              value:
                "Interrupted before tool execution completed on previous run.",
            },
          }),
        )

        if (next && next.role === "tool" && Array.isArray(next.content)) {
          nonSystem[i + 1] = {
            role: "tool",
            content: [...next.content, ...syntheticResults],
          }
        } else {
          repaired.push({
            role: "tool",
            content: syntheticResults,
          })
        }
      }
    }
  }

  return repaired
}

export function buildDirectorCheckpointState(options: {
  directorState: AgentStateManager
  scheduler: TaskScheduler
  jobManager: JobManager
}): HfAgentCheckpointState {
  const { directorState, scheduler, jobManager } = options
  const snap = directorState.getState()
  const nonSystemMessages = snap.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role,
      content: m.content as MsgContent,
    }))

  return {
    version: 2,
    jobs: [],
    requestJobs: jobManager.toCheckpointJobs(),
    tasks: scheduler.listTasks(),
    messages: nonSystemMessages,
    usage: snap.usage,
    latestRunUsage: snap.latestRunUsage,
    status: snap.status,
    finishReason: snap.finishReason,
    error: snap.error,
    todos: directorState.todos.map((t) => ({ ...t })),
  }
}
