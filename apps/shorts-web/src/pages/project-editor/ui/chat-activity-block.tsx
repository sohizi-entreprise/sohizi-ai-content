import { useEffect, useMemo, useRef, useState } from "react"
import { KoliActivity, cn } from "@sohizi/ui-v2"
import {
  buildActivitySteps,
  computeTurnDurationSeconds,
  formatElapsedDuration,
  humanizeStreamingStatus,
  summarizeHfToolCalls,
} from "../model/tool-activity"
import type { HfActivityStep } from "../model/tool-activity"
import type { KoliActivityStep } from "@sohizi/ui-v2"
import type { HfToolCallRecord } from "@/shared/api"

export interface ChatActivityBlockProps {
  toolCalls: ReadonlyArray<HfToolCallRecord>
  streamingStatus?: string | null
  isStreaming?: boolean
  hasStreamingText?: boolean
  startedAt?: string | null
  completedAt?: string | null
  className?: string
}

function formatStepDetail(step: HfActivityStep): string | null {
  const parts: Array<string> = []
  if (step.tags.length > 0) {
    parts.push(step.tags.join("  "))
  }
  if (step.detail) {
    parts.push(step.detail)
  }
  if (!step.ok && !step.repaired && step.errorText) {
    parts.push(step.errorText)
  } else if (step.repaired) {
    parts.push("revised")
  }
  return parts.length > 0 ? parts.join(" · ") : null
}

export function ChatActivityBlock({
  toolCalls,
  streamingStatus = null,
  isStreaming = false,
  hasStreamingText = false,
  startedAt = null,
  completedAt = null,
  className,
}: ChatActivityBlockProps) {
  const fallbackStartMsRef = useRef<number>(Date.now())
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState<number>(() => {
    const parsed = startedAt ? Date.parse(startedAt) : NaN
    const baseMs = Number.isFinite(parsed) ? parsed : Date.now()
    return Math.max(1, Math.round((Date.now() - baseMs) / 1000))
  })

  useEffect(() => {
    if (!isStreaming) return
    fallbackStartMsRef.current = Date.now()

    const tick = () => {
      const parsed = startedAt ? Date.parse(startedAt) : NaN
      const baseMs = Number.isFinite(parsed)
        ? parsed
        : fallbackStartMsRef.current
      setLiveElapsedSeconds(
        Math.max(1, Math.round((Date.now() - baseMs) / 1000)),
      )
    }

    tick()
    const interval = window.setInterval(tick, 1000)
    return () => window.clearInterval(interval)
  }, [isStreaming, startedAt])

  const steps = useMemo(() => buildActivitySteps(toolCalls), [toolCalls])
  const summary = useMemo(() => summarizeHfToolCalls(toolCalls), [toolCalls])

  const liveStatusLabel =
    isStreaming && !hasStreamingText
      ? (humanizeStreamingStatus(streamingStatus, toolCalls) ??
        "Working on your video")
      : null

  const staticDurationSeconds = useMemo(
    () => computeTurnDurationSeconds(startedAt, completedAt),
    [startedAt, completedAt],
  )

  const durationLabel = isStreaming
    ? formatElapsedDuration(liveElapsedSeconds)
    : staticDurationSeconds !== null
      ? formatElapsedDuration(staticDurationSeconds)
      : null

  const activityItems = useMemo<Array<KoliActivityStep>>(() => {
    const mapped: Array<KoliActivityStep> = steps.map((step) => ({
      id: step.id,
      icon: step.icon,
      label: step.text,
      detail: formatStepDetail(step),
      state: !step.ok && !step.repaired ? "failed" : "done",
    }))

    if (liveStatusLabel) {
      mapped.push({
        id: "live-running-step",
        icon: "loader",
        label: liveStatusLabel.replace(/…$/, ""),
        state: "running",
      })
    }

    return mapped
  }, [steps, liveStatusLabel])

  if (steps.length === 0 && !liveStatusLabel) {
    return null
  }

  const isActivelyWorking = Boolean(liveStatusLabel)
  const cleanWorkingStatus = (liveStatusLabel ?? summary.summary).replace(
    /…$/,
    "",
  )

  const doneStatus = durationLabel
    ? `Worked for ${durationLabel}`
    : summary.summary
  const stepCountLabel =
    summary.stepCount > 0
      ? `${summary.stepCount} ${summary.stepCount === 1 ? "step" : "steps"}`
      : ""

  return (
    <KoliActivity
      state={isActivelyWorking ? "Working" : "Done"}
      workingStatus={cleanWorkingStatus}
      doneStatus={doneStatus}
      elapsed={durationLabel ?? "1s"}
      steps={stepCountLabel}
      items={activityItems}
      className={cn("max-w-none", className)}
    />
  )
}
