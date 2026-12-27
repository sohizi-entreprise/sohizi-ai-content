import type {
  HfAgentName,
  HfChatRunEvent,
  HfSubAgentStatus,
  HfSubAgentSummary,
  HfToolCallRecord,
} from "@/shared/api"

export interface InFlightSubAgent {
  taskId: string
  agent: HfAgentName
  label: string
  goal: string
  status: HfSubAgentStatus
  liveStatus: string | null
  text: string
  toolCalls: Array<HfToolCallRecord>
  summary: string | null
  changed: Array<string>
  needs: Array<string>
  error: string | null
  startedAt: number
  durationMs: number | null
}

const DEFAULT_AGENT_LABELS: Record<HfAgentName, string> = {
  director: "Director",
  researcher: "Researcher",
  "script-writer": "Script writer",
  planner: "Planner",
  storyboarder: "Storyboarder",
  "asset-manager": "Asset manager",
  "motion-designer": "Motion designer",
  "video-editor": "Video editor",
  reviewer: "Reviewer",
}

export function formatAgentRoleLabel(agent: HfAgentName): string {
  return DEFAULT_AGENT_LABELS[agent]
}

function ensureSubAgentEntry(
  byId: Record<string, InFlightSubAgent | undefined>,
  order: ReadonlyArray<string>,
  init: {
    taskId: string
    agent: HfAgentName
    label?: string
    goal?: string
    startedAt?: number
  },
): {
  entry: InFlightSubAgent
  nextById: Record<string, InFlightSubAgent>
  nextOrder: Array<string>
} {
  const existing = byId[init.taskId]
  if (existing) {
    return {
      entry: existing,
      nextById: { ...(byId as Record<string, InFlightSubAgent>) },
      nextOrder: [...order],
    }
  }

  const created: InFlightSubAgent = {
    taskId: init.taskId,
    agent: init.agent,
    label: init.label || DEFAULT_AGENT_LABELS[init.agent],
    goal: init.goal ?? "",
    status: "running",
    liveStatus: "Starting…",
    text: "",
    toolCalls: [],
    summary: null,
    changed: [],
    needs: [],
    error: null,
    startedAt: init.startedAt ?? Date.now(),
    durationMs: null,
  }

  return {
    entry: created,
    nextById: {
      ...(byId as Record<string, InFlightSubAgent>),
      [init.taskId]: created,
    },
    nextOrder: order.includes(init.taskId)
      ? [...order]
      : [...order, init.taskId],
  }
}

export function foldAgentEvent(
  byId: Record<string, InFlightSubAgent | undefined>,
  order: ReadonlyArray<string>,
  event: HfChatRunEvent,
): {
  subAgentsById: Record<string, InFlightSubAgent>
  subAgentOrder: Array<string>
  handled: boolean
} {
  switch (event.type) {
    case "agent-started": {
      const { entry, nextById, nextOrder } = ensureSubAgentEntry(byId, order, {
        taskId: event.taskId,
        agent: event.agent,
        label: event.label,
        goal: event.goal,
        startedAt: event.startedAt,
      })
      nextById[event.taskId] = {
        ...entry,
        agent: event.agent,
        label: event.label || entry.label,
        goal: event.goal || entry.goal,
        status: "running",
        startedAt: event.startedAt || entry.startedAt,
      }
      return {
        subAgentsById: nextById,
        subAgentOrder: nextOrder,
        handled: true,
      }
    }

    case "agent-status": {
      const { entry, nextById, nextOrder } = ensureSubAgentEntry(byId, order, {
        taskId: event.taskId,
        agent: event.agent,
      })
      nextById[event.taskId] = {
        ...entry,
        liveStatus: event.message,
      }
      return {
        subAgentsById: nextById,
        subAgentOrder: nextOrder,
        handled: true,
      }
    }

    case "agent-text-delta": {
      const { entry, nextById, nextOrder } = ensureSubAgentEntry(byId, order, {
        taskId: event.taskId,
        agent: event.agent,
      })
      nextById[event.taskId] = {
        ...entry,
        text: entry.text + event.textDelta,
      }
      return {
        subAgentsById: nextById,
        subAgentOrder: nextOrder,
        handled: true,
      }
    }

    case "agent-finished": {
      const { entry, nextById, nextOrder } = ensureSubAgentEntry(byId, order, {
        taskId: event.taskId,
        agent: event.agent,
      })
      nextById[event.taskId] = {
        ...entry,
        status: event.status,
        liveStatus: null,
        summary: event.receipt?.summary ?? entry.summary,
        changed: event.receipt?.changed ?? entry.changed,
        needs: event.receipt?.needs ?? entry.needs,
        error: event.error ?? entry.error,
        durationMs: event.durationMs,
      }
      return {
        subAgentsById: nextById,
        subAgentOrder: nextOrder,
        handled: true,
      }
    }

    case "tool-call": {
      const taskId = event.taskId ?? event.toolCall.taskId
      if (!taskId) {
        return {
          subAgentsById: byId as Record<string, InFlightSubAgent>,
          subAgentOrder: [...order],
          handled: false,
        }
      }
      const agent = event.agent ?? event.toolCall.agent ?? "video-editor"
      const { entry, nextById, nextOrder } = ensureSubAgentEntry(byId, order, {
        taskId,
        agent,
      })
      const alreadyRecorded = entry.toolCalls.some(
        (tc) => tc.toolCallId === event.toolCall.toolCallId,
      )
      nextById[taskId] = {
        ...entry,
        toolCalls: alreadyRecorded
          ? entry.toolCalls
          : [...entry.toolCalls, event.toolCall],
      }
      return {
        subAgentsById: nextById,
        subAgentOrder: nextOrder,
        handled: true,
      }
    }

    default:
      return {
        subAgentsById: byId as Record<string, InFlightSubAgent>,
        subAgentOrder: [...order],
        handled: false,
      }
  }
}

export function subAgentsFromSummaries(
  summaries: ReadonlyArray<HfSubAgentSummary> | undefined,
): Array<InFlightSubAgent> {
  if (!summaries || summaries.length === 0) return []
  return summaries.map((s) => ({
    taskId: s.taskId,
    agent: s.agent,
    label: s.label || DEFAULT_AGENT_LABELS[s.agent],
    goal: s.goal,
    status: s.status,
    liveStatus: null,
    text: s.text ?? "",
    toolCalls: s.toolCalls,
    summary: s.summary || null,
    changed: s.changed,
    needs: s.needs ?? [],
    error: s.status === "failed" ? s.summary : null,
    startedAt: s.startedAt,
    durationMs: s.durationMs,
  }))
}
