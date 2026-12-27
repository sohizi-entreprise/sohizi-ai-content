import type { ModelMessage } from "ai"
import {
  estimateInputTokens,
  extractTextFromContent,
  renderToolResult,
  truncatedToolResult,
  type AgentStateManager,
} from "@/agent/runtime"
import type { TodoItem } from "@/type"
import type { StepCompactor } from "./agent-loop"
import type { ScopedAgentEmitter } from "./event-bus"
import { dropOldImages } from "./image-results"
import type { StepSummarizerFn } from "./summarizer"

const KEPT_IMAGE_MESSAGES = 2
const ALREADY_ARTIFACTIZED_MARKER = "Full tool result saved as artifact "
const INLINE_TRUNCATION_MARKER = "\n...[truncated during compaction]"

export type ArtifactBatchSaver = (
  items: ReadonlyArray<{
    toolName: string
    toolCallId: string
    output: unknown
  }>,
) => Promise<string[]>

export type HarnessCompactorOptions = {
  contextWindow: number
  compactAt: number
  retainRecentSteps?: number
  artifactMinChars?: number
  saveArtifacts?: ArtifactBatchSaver
  summarizer?: StepSummarizerFn
  getOpenTasksSummary?: () => string
}

type ToolCandidate = {
  msgIndex: number
  partIndex: number
  toolName: string
  toolCallId: string
  output: unknown
  renderedLength: number
}

function formatTodosCompact(todos: readonly TodoItem[]): string {
  if (todos.length === 0) return ""
  return todos.map((t) => `- ${t.id} [${t.status}]: ${t.task}`).join("\n")
}

function renderMessageForSummary(msg: ModelMessage): string {
  if (typeof msg.content === "string") {
    return `[${msg.role}] ${msg.content}`
  }
  if (!Array.isArray(msg.content)) {
    return `[${msg.role}] ${JSON.stringify(msg.content)}`
  }

  if (msg.role === "assistant") {
    const parts = msg.content.map((part) => {
      if (part.type === "text") return part.text
      if (part.type === "tool-call") {
        const rawInput = JSON.stringify(part.input) ?? "{}"
        const compactInput =
          rawInput.length > 300 ? `${rawInput.slice(0, 300)}...` : rawInput
        return `call ${part.toolName}(${compactInput})`
      }
      return ""
    })
    return `[assistant] ${parts.filter(Boolean).join(" | ")}`
  }

  if (msg.role === "tool") {
    const parts = msg.content.map((part) => {
      if (part.type !== "tool-result") return ""
      const rendered = renderToolResult(part.output)
      const snippet =
        rendered.length > 400 ? `${rendered.slice(0, 400)}...` : rendered
      return `result ${part.toolName}: ${snippet}`
    })
    return `[tool] ${parts.filter(Boolean).join(" | ")}`
  }

  return `[${msg.role}] ${extractTextFromContent(msg.content)}`
}

/**
 * Splits messages by model step rather than user turns so single-turn workers
 * and multi-turn Directors both compact cleanly without breaking tool-call /
 * tool-result pairing.
 */
export function partitionMessagesByStep(
  messages: readonly ModelMessage[],
  retainRecentSteps: number,
): {
  head: ModelMessage[]
  middle: ModelMessage[]
  tail: ModelMessage[]
} {
  let cursor = 0
  while (cursor < messages.length && messages[cursor]!.role === "system") {
    cursor += 1
  }
  // Keep the first user message (the original task or initial context) in head
  if (cursor < messages.length && messages[cursor]!.role === "user") {
    cursor += 1
  }

  const head = messages.slice(0, cursor)
  const rest = messages.slice(cursor)
  if (rest.length === 0) {
    return { head, middle: [], tail: [] }
  }

  // Group rest into step units starting at each assistant message (or standalone user turn)
  const stepStarts: number[] = []
  for (let i = 0; i < rest.length; i++) {
    const role = rest[i]!.role
    if (role === "assistant") {
      stepStarts.push(i)
    } else if (role === "user" && (i === 0 || rest[i - 1]!.role === "tool")) {
      // Only treat real user messages that aren't immediately followed by assistant in same step
      if (i + 1 >= rest.length || rest[i + 1]!.role !== "assistant") {
        stepStarts.push(i)
      }
    }
  }

  if (stepStarts.length <= retainRecentSteps) {
    return { head, middle: [], tail: rest }
  }

  let tailStartInRest = stepStarts[stepStarts.length - retainRecentSteps]!
  // Include a preceding user message if that retained assistant step responded to it
  if (tailStartInRest > 0 && rest[tailStartInRest - 1]!.role === "user") {
    tailStartInRest -= 1
  }

  return {
    head,
    middle: rest.slice(0, tailStartInRest),
    tail: rest.slice(tailStartInRest),
  }
}

export class HarnessCompactor implements StepCompactor {
  private readonly contextWindow: number
  private readonly compactAt: number
  private readonly retainRecentSteps: number
  private readonly artifactMinChars: number
  private readonly saveArtifacts: ArtifactBatchSaver | undefined
  private readonly summarizer: StepSummarizerFn | undefined
  private readonly getOpenTasksSummary: (() => string) | undefined

  constructor(options: HarnessCompactorOptions) {
    this.contextWindow = Math.max(1000, options.contextWindow)
    this.compactAt = options.compactAt
    this.retainRecentSteps = options.retainRecentSteps ?? 3
    this.artifactMinChars = options.artifactMinChars ?? 600
    this.saveArtifacts = options.saveArtifacts
    this.summarizer = options.summarizer
    this.getOpenTasksSummary = options.getOpenTasksSummary
  }

  private isOverThreshold(tokens: number): boolean {
    return tokens / this.contextWindow >= this.compactAt
  }

  async maybeCompact(input: {
    state: AgentStateManager
    inputTokens: number
    abortSignal: AbortSignal
    emitter: ScopedAgentEmitter
  }): Promise<boolean> {
    const { state, inputTokens, abortSignal, emitter } = input
    if (abortSignal.aborted || !this.isOverThreshold(inputTokens)) {
      return false
    }

    const originalMessages = state.getState().messages
    if (originalMessages.length <= 3) {
      return false
    }

    emitter.compaction("started")
    try {
      // Pass 1: Offload large older tool outputs to hf_artifacts with zero LLM calls,
      // and drop images of cuts that have since changed.
      const afterArtifacts = await this.offloadToolOutputs(
        dropOldImages(originalMessages, KEPT_IMAGE_MESSAGES),
      )
      const didOffload = afterArtifacts !== originalMessages

      const tokensAfterPass1 = estimateInputTokens(afterArtifacts, 1.05)
      if (!this.isOverThreshold(tokensAfterPass1) || !this.summarizer) {
        if (didOffload) {
          state.replaceMessages(afterArtifacts)
        }
        return didOffload
      }

      // Pass 2: Summarize the middle steps with the cheap summarizer model
      const { head, middle, tail } = partitionMessagesByStep(
        afterArtifacts,
        this.retainRecentSteps,
      )
      if (middle.length < 2) {
        if (didOffload) {
          state.replaceMessages(afterArtifacts)
        }
        return didOffload
      }

      const transcript = middle.map(renderMessageForSummary).join("\n")
      const todosSummary = formatTodosCompact(state.todos)
      const openTasksSummary = this.getOpenTasksSummary?.() ?? ""

      const summarized = await this.summarizer({
        transcript,
        todosSummary,
        openTasksSummary,
        abortSignal,
      })

      if (!summarized?.summary) {
        if (didOffload) {
          state.replaceMessages(afterArtifacts)
        }
        return didOffload
      }

      if (summarized.usage) {
        state.incrementUsage(summarized.usage)
      }

      const summaryBody = [
        "<compacted_history_summary>",
        summarized.summary,
        ...(todosSummary ? ["", "Active todos:", todosSummary] : []),
        ...(openTasksSummary && openTasksSummary !== "None."
          ? ["", "Delegated tasks:", openTasksSummary]
          : []),
        "</compacted_history_summary>",
      ].join("\n")

      const bridgeMessages: ModelMessage[] =
        tail[0]?.role === "user"
          ? [
              {
                role: "assistant",
                content: [{ type: "text", text: summaryBody }],
              },
            ]
          : [
              {
                role: "assistant",
                content: [
                  {
                    type: "text",
                    text: "Summarizing earlier steps to keep context lean.",
                  },
                ],
              },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: `${summaryBody}\n\nContinue from the retained recent steps below.`,
                  },
                ],
              },
            ]

      state.replaceMessages([...head, ...bridgeMessages, ...tail])
      return true
    } catch (err) {
      console.error("[harness-compactor] compaction failed:", err)
      return false
    } finally {
      emitter.compaction("completed")
    }
  }

  private async offloadToolOutputs(
    messages: ModelMessage[],
  ): Promise<ModelMessage[]> {
    // Keep the very latest step's tool outputs untouched so active reasoning has full data
    let lastAssistantIdx = -1
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]!.role === "assistant") {
        lastAssistantIdx = i
        break
      }
    }
    const cutoffIndex =
      lastAssistantIdx > 0 ? lastAssistantIdx : messages.length

    const candidates: ToolCandidate[] = []
    for (let mIdx = 0; mIdx < cutoffIndex; mIdx++) {
      const msg = messages[mIdx]!
      if (msg.role !== "tool" || !Array.isArray(msg.content)) continue
      msg.content.forEach((part, pIdx) => {
        if (part.type !== "tool-result") return
        const rendered = renderToolResult(part.output)
        if (
          rendered.length >= this.artifactMinChars &&
          !rendered.includes(ALREADY_ARTIFACTIZED_MARKER)
        ) {
          candidates.push({
            msgIndex: mIdx,
            partIndex: pIdx,
            toolName: part.toolName,
            toolCallId: part.toolCallId,
            output: part.output,
            renderedLength: rendered.length,
          })
        }
      })
    }

    if (candidates.length === 0) return messages

    let artifactIds: string[] | null = null
    if (this.saveArtifacts) {
      try {
        const saved = await this.saveArtifacts(
          candidates.map((c) => ({
            toolName: c.toolName,
            toolCallId: c.toolCallId,
            output: c.output,
          })),
        )
        if (saved.length === candidates.length) {
          artifactIds = saved
        }
      } catch (err) {
        console.error("[harness-compactor] artifact save fallback:", err)
      }
    }

    const replacementByKey = new Map<string, string>()
    candidates.forEach((c, idx) => {
      const artifactId = artifactIds?.[idx]
      const value = artifactId
        ? truncatedToolResult(c.output, artifactId)
        : `${renderToolResult(c.output).slice(0, 240)}${INLINE_TRUNCATION_MARKER}`
      replacementByKey.set(`${c.msgIndex}:${c.partIndex}`, value)
    })

    return messages.map((msg, mIdx) => {
      if (msg.role !== "tool" || !Array.isArray(msg.content)) return msg
      let mutated = false
      const content = msg.content.map((part, pIdx) => {
        const replacement = replacementByKey.get(`${mIdx}:${pIdx}`)
        if (!replacement || part.type !== "tool-result") return part
        mutated = true
        return {
          ...part,
          output: {
            type: "text" as const,
            value: replacement,
          },
        }
      })
      return mutated ? { ...msg, content } : msg
    })
  }
}
