import { useMemo } from "react"
import { cn } from "@sohizi/ui-v2"
import { ChatAgentRow } from "./chat-agent-row"
import { ChatTodosBlock } from "./chat-todos-block"
import type { InFlightSubAgent } from "@/entities/chat"
import type { HfSubAgentSummary, HfTodoItem } from "@/shared/api"
import { subAgentsFromSummaries } from "@/entities/chat"

export function ChatAgentsBlock({
  subAgents,
  persistedSubAgents,
  todos = [],
  className,
}: {
  subAgents?: ReadonlyArray<InFlightSubAgent>
  persistedSubAgents?: ReadonlyArray<HfSubAgentSummary>
  todos?: ReadonlyArray<HfTodoItem>
  className?: string
}) {
  const resolvedAgents = useMemo<ReadonlyArray<InFlightSubAgent>>(() => {
    if (subAgents && subAgents.length > 0) return subAgents
    return subAgentsFromSummaries(persistedSubAgents)
  }, [subAgents, persistedSubAgents])

  if (todos.length === 0 && resolvedAgents.length === 0) {
    return null
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      {todos.length > 0 ? <ChatTodosBlock todos={todos} /> : null}

      {resolvedAgents.length > 0 ? (
        <div
          aria-label="Specialist sub-agents"
          className="flex min-w-0 flex-col gap-1.5"
        >
          {resolvedAgents.map((agent) => (
            <ChatAgentRow key={agent.taskId} agent={agent} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
