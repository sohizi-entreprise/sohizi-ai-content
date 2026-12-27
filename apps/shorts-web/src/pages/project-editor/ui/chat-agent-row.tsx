import { useEffect, useMemo, useState } from "react"
import { Icon, cn } from "@sohizi/ui-v2"
import {
  buildActivitySteps,
  formatElapsedDuration,
  humanizeStreamingStatus,
} from "../model/tool-activity"
import type { IconName } from "@sohizi/ui-v2"
import type { InFlightSubAgent } from "@/entities/chat"
import type { HfAgentName } from "@/shared/api"

const AGENT_ROLE_ICONS: Record<HfAgentName, IconName> = {
  director: "sparkles",
  researcher: "globe",
  "script-writer": "pencil",
  planner: "compass",
  storyboarder: "clapperboard",
  "asset-manager": "images",
  "motion-designer": "wand-sparkles",
  "video-editor": "scissors",
  reviewer: "shield-check",
}

export function ChatAgentRow({ agent }: { agent: InFlightSubAgent }) {
  const isRunning = agent.status === "running" || agent.status === "queued"
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    if (!isRunning) return
    setNowMs(Date.now())
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isRunning])

  const elapsedSeconds = useMemo(() => {
    if (!isRunning && agent.durationMs !== null) {
      return Math.max(1, Math.round(agent.durationMs / 1000))
    }
    return Math.max(1, Math.round((nowMs - agent.startedAt) / 1000))
  }, [isRunning, agent.durationMs, nowMs, agent.startedAt])

  const steps = useMemo(
    () => buildActivitySteps(agent.toolCalls),
    [agent.toolCalls],
  )

  const secondaryLine = useMemo(() => {
    if (isRunning) {
      return (
        humanizeStreamingStatus(agent.liveStatus, agent.toolCalls) ??
        (agent.goal || "Working…")
      )
    }
    if (agent.summary) return agent.summary
    if (agent.error) return agent.error
    return agent.goal
  }, [
    isRunning,
    agent.liveStatus,
    agent.toolCalls,
    agent.summary,
    agent.error,
    agent.goal,
  ])

  const roleIcon = AGENT_ROLE_ICONS[agent.agent]

  return (
    <details className="group rounded-md border border-border-subtle bg-surface-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 select-none hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
        <Icon
          name="chevron-right"
          size={14}
          className="shrink-0 text-text-tertiary transition-transform duration-150 motion-reduce:transition-none group-open:rotate-90"
        />
        <Icon
          name={roleIcon}
          size={14}
          className="shrink-0 text-text-secondary"
        />
        <span className="shrink-0 text-[0.8125rem] leading-4.5 font-medium text-text-primary">
          {agent.label}
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {secondaryLine}
        </span>

        <span className="flex shrink-0 items-center gap-1.5 text-[0.75rem] leading-4 tabular-nums text-text-tertiary">
          <span>{formatElapsedDuration(elapsedSeconds)}</span>
          {isRunning ? (
            <Icon
              name="loader"
              size={14}
              className="animate-spin text-text-koli"
            />
          ) : agent.status === "done" ? (
            <Icon
              name="circle-check"
              size={14}
              className="text-status-success"
            />
          ) : agent.status === "blocked" ? (
            <Icon name="circle-alert" size={14} className="text-text-fire" />
          ) : (
            <Icon
              name="circle-alert"
              size={14}
              className="text-status-danger"
            />
          )}
        </span>
      </summary>

      <div className="flex flex-col gap-2 border-t border-border-subtle px-3 py-2.5 text-[0.8125rem] leading-4.5">
        {agent.goal ? (
          <p className="wrap-break-word text-text-secondary">{agent.goal}</p>
        ) : null}

        {agent.needs.length > 0 ? (
          <div className="rounded-xs border border-border-fire bg-surface-fire px-2.5 py-1.5 text-[0.75rem] leading-4 text-text-fire">
            Needs: {agent.needs.join(", ")}
          </div>
        ) : null}

        {steps.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {steps.map((step) => (
              <li
                key={step.id}
                className="flex min-w-0 items-center gap-2 text-[0.75rem] leading-4 text-text-secondary"
              >
                <Icon
                  name={!step.ok && !step.repaired ? "circle-alert" : step.icon}
                  size={12}
                  className={cn(
                    "shrink-0",
                    !step.ok && !step.repaired
                      ? "text-status-danger"
                      : "text-text-tertiary",
                  )}
                />
                <span className="min-w-0 truncate">{step.text}</span>
                {step.tags.length > 0 ? (
                  <span className="truncate text-text-tertiary">
                    {step.tags.join(" · ")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {agent.text.trim() ? (
          <p className="whitespace-pre-wrap wrap-break-word rounded-xs bg-surface-3 px-2.5 py-2 text-[0.75rem] leading-4.5 text-text-secondary">
            {agent.text.trim()}
          </p>
        ) : agent.summary ? (
          <p className="wrap-break-word text-[0.75rem] leading-4.5 text-text-secondary">
            {agent.summary}
          </p>
        ) : null}
      </div>
    </details>
  )
}
