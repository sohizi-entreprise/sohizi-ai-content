import { ModelMessage } from "ai"
import type { ContextArtifactMetadata } from "@/db/schema"
import { TokenUsage } from "@/type"
import { AgentStateManager } from "./state-manager"
import { extractTextFromContent } from "./message-content"
import { contextSummaryMessage } from "./system-persist"
import { selectCompressionWindow, splitRetainedRuns } from "./context-window"
import { truncatedToolResult } from "./context-artifact-format"
import { v4 as uuidv4 } from "uuid"

export type CompactionStatusEvent = {
  compactionId: string
  status: "started" | "completed"
}

export type ContextArtifactStore = {
  save(
    rows: Array<{ metadata: ContextArtifactMetadata; data: unknown }>,
  ): Promise<string[]>
}

export type SummarizeInput = {
  systemPrompt: string
  transcript: string
}

export type SummarizeResult = {
  text: string
  usage?: TokenUsage
  vendor?: string
}

export type SummarizeFn = (input: SummarizeInput) => Promise<string>

export type ContextSummarizerRunner = (input: {
  systemPrompt: string
  transcript: string
  abortSignal: AbortSignal
  runId: string
}) => Promise<SummarizeResult | string | null>

export type ContextArtifactScope = {
  projectId: string
  conversationId?: string | null
  sessionId: string
}

export type ContextManagerConfig = {
  maxContextTokens: number
  threshold?: number
  pruneMaxLength?: number
  summarySystemPrompt?: string
  artifactStore?: ContextArtifactStore
  artifactScope?: ContextArtifactScope
  summarizeRunner?: ContextSummarizerRunner
  /** Optional legacy/convenience fields used by film-studio harness & tests */
  session?: {
    id?: string
    projectId?: string
    conversationId?: string
    resolveModel?: (modelId: string) => Promise<unknown>
  }
  summaryModelId?: string
}

export type ConsumptionInfo = {
  tokens: number
  max: number
  percentage: number
  exceeded: boolean
}

const DEFAULT_THRESHOLD = 0.7
const DEFAULT_PRUNE_MAX_LENGTH = 200

const TRUNCATION_MARKER = "...[CONCANATED]"

export const DEFAULT_SUMMARY_SYSTEM_PROMPT = `You are a conversation summarizer for an autonomous AI agent operating in a tool-calling loop.

You are given the older portion of a conversation. The recent turns are kept separately and are not in this transcript. Produce a single, clear summary that lets the agent continue its work without losing the original goal.

## Requirements
- Preserve the original user goal and how the task evolved (decisions made, what was tried, what worked or failed).
- Keep ALL concrete facts EXACTLY as written: file ids, file paths, URLs, asset ids, todo ids, tool names, and any other identifiers. Never paraphrase or invent identifiers.
- Be concise but complete: capture the important state, not every keystroke.
- This older history is not stored anywhere else. Do not refer to artifacts or claim that omitted details can be retrieved.
- Do not add commentary about the summarization itself.

Return only the summary text.`

export class ContextManager {
  private readonly maxContextTokens: number
  private readonly threshold: number
  private readonly pruneMaxLength: number
  private readonly summarySystemPrompt: string
  private readonly artifactStore: ContextArtifactStore | undefined
  private readonly artifactScope: ContextArtifactScope | undefined
  private readonly summarizeRunner: ContextSummarizerRunner | undefined

  constructor(config: ContextManagerConfig) {
    this.maxContextTokens = config.maxContextTokens
    this.threshold = config.threshold ?? DEFAULT_THRESHOLD
    this.pruneMaxLength = config.pruneMaxLength ?? DEFAULT_PRUNE_MAX_LENGTH
    this.summarySystemPrompt =
      config.summarySystemPrompt ?? DEFAULT_SUMMARY_SYSTEM_PROMPT
    this.artifactStore = config.artifactStore
    this.artifactScope =
      config.artifactScope ??
      (config.session?.projectId && config.session?.id
        ? {
            projectId: config.session.projectId,
            conversationId: config.session.conversationId ?? null,
            sessionId: config.session.id,
          }
        : undefined)
    this.summarizeRunner = config.summarizeRunner
  }

  /** Compress before a call or after a metered step reaches the threshold. */
  async maybeCompress(
    stateManager: AgentStateManager,
    inputTokens: number,
    abortSignal: AbortSignal,
    runId: string,
    onCompactionStatus?: (event: CompactionStatusEvent) => void | Promise<void>,
  ): Promise<boolean> {
    if (
      abortSignal.aborted ||
      stateManager.status === "error" ||
      stateManager.status === "paused"
    ) {
      return false
    }

    const consumption = this.getConsumption(inputTokens)
    if (!consumption.exceeded) {
      return false
    }

    const compactionId = uuidv4()
    await onCompactionStatus?.({ compactionId, status: "started" })

    const messages = stateManager.getState().messages

    // Fall back to pruning-only when a summary runner is unavailable or returns null.
    let compressed: ModelMessage[]
    try {
      if (this.summarizeRunner) {
        let runnerAvailable = true
        const summarizeFn: SummarizeFn = async ({
          systemPrompt,
          transcript,
        }) => {
          const res = await this.summarizeRunner!({
            systemPrompt,
            transcript,
            abortSignal,
            runId,
          })
          if (res === null) {
            runnerAvailable = false
            return ""
          }
          if (typeof res === "string") {
            return res
          }
          if (res.usage) {
            stateManager.incrementUsage(res.usage)
          }
          if (res.vendor) {
            stateManager.recordVendor(res.vendor)
          }
          return res.text
        }

        const candidate = await this.compress(
          messages,
          summarizeFn,
          stateManager.isRunning,
        )
        compressed = !runnerAvailable ? this.pruneMessages(messages) : candidate
      } else {
        compressed = this.pruneMessages(messages)
      }
    } catch (error) {
      console.error("Failed to compress context", error)
      await onCompactionStatus?.({ compactionId, status: "completed" })
      return false
    }

    const didCompress = compressed !== messages
    if (didCompress) {
      stateManager.replaceMessages(compressed)
    }
    await onCompactionStatus?.({ compactionId, status: "completed" })
    return didCompress
  }

  getConsumption(inputTokens: number): ConsumptionInfo {
    const max = this.maxContextTokens > 0 ? this.maxContextTokens : 1
    const percentage = inputTokens / max
    return {
      tokens: inputTokens,
      max: this.maxContextTokens,
      percentage,
      exceeded: percentage >= this.threshold,
    }
  }

  /**
   * Strategy 1 — Message pruning.
   * Truncate long tool result payloads to `pruneMaxLength` characters and
   * append a marker so the model knows the content was shortened.
   */
  pruneMessages(messages: ModelMessage[]): ModelMessage[] {
    const pruned = messages.map((message) => {
      if (message.role !== "tool" || !Array.isArray(message.content)) {
        return message
      }

      const originalContent = message.content
      const content = originalContent.map((part) => {
        if (part.type !== "tool-result") {
          return part
        }
        const output = part.output
        if (
          (output.type === "text" || output.type === "error-text") &&
          typeof output.value === "string" &&
          output.value.length > this.pruneMaxLength
        ) {
          return {
            ...part,
            output: {
              ...output,
              value:
                output.value.slice(0, this.pruneMaxLength) + TRUNCATION_MARKER,
            },
          }
        }
        return part
      })

      return content.every((part, index) => part === originalContent[index])
        ? message
        : { ...message, content }
    })
    return pruned.every((message, index) => message === messages[index])
      ? messages
      : pruned
  }

  /**
   * Keep the main system prompt and the latest five real user turns.
   * Older history is summarized. Tool results in the four older retained
   * turns are replaced with previews that point at stored artifacts.
   */
  async compress(
    messages: ModelMessage[],
    summarizeFn: SummarizeFn,
    resume = true,
  ): Promise<ModelMessage[]> {
    const { mainSystem, older, retained } = selectCompressionWindow(messages)
    const { earlier, latest } = splitRetainedRuns(retained)
    let summaryMessage: ModelMessage | null = null
    if (older.length > 0) {
      const summary = await summarizeFn({
        systemPrompt: this.summarySystemPrompt,
        transcript: this.buildTranscript(older),
      })
      if (!summary.trim()) return messages
      summaryMessage = contextSummaryMessage(summary)
    }

    const jobs = collectToolResultJobs(earlier)
    const artifactized =
      jobs.length > 0 && this.artifactStore
        ? await this.artifactize(earlier, jobs)
        : earlier

    const assembled = [
      ...mainSystem,
      ...(summaryMessage ? [summaryMessage] : []),
      ...artifactized,
      ...latest,
    ]
    if (
      !summaryMessage &&
      artifactized === earlier &&
      sameMessages(assembled, messages)
    ) {
      return messages
    }
    if (!resume || (!summaryMessage && artifactized === earlier)) {
      return assembled
    }

    const explain: ModelMessage = {
      role: "user",
      content: [
        {
          type: "text",
          text: "The earlier messages in this conversation have been summarized to save context.",
        },
      ],
      providerOptions: { sohizi: { kind: "context-note" } },
    }
    const acknowledge: ModelMessage = {
      role: "assistant",
      content: [
        {
          type: "text",
          text: "Acknowledged — I have the summarized context and the retained messages.",
        },
      ],
    }
    const cont: ModelMessage = {
      role: "user",
      content: [{ type: "text", text: "Please continue with the task." }],
      providerOptions: { sohizi: { kind: "context-continuation" } },
    }
    return [...assembled, explain, acknowledge, cont]
  }

  private async artifactize(
    messages: ModelMessage[],
    jobs: ToolResultJob[],
  ): Promise<ModelMessage[]> {
    if (!this.artifactStore) {
      return messages
    }
    const scope = this.artifactScope ?? {
      projectId: "unknown",
      conversationId: null,
      sessionId: "unknown",
    }
    const ids = await this.artifactStore.save(
      jobs.map((job) => ({
        metadata: {
          projectId: scope.projectId,
          conversationId: scope.conversationId ?? null,
          sessionId: scope.sessionId,
          toolName: job.toolName,
          toolCallId: job.toolCallId,
        },
        data: { output: job.output },
      })),
    )
    if (ids.length !== jobs.length) {
      throw new Error(
        "Artifact storage did not return an id for every tool result",
      )
    }
    return applyToolResultArtifacts(messages, jobs, ids)
  }

  private buildTranscript(messages: ModelMessage[]): string {
    return messages
      .map((message) => {
        switch (message.role) {
          case "user":
            return `[User]\n${this.extractText(message.content)}`
          case "assistant":
            return `[Assistant]\n${this.extractAssistantText(message.content)}`
          case "tool":
            return `[Tool Result]\n${this.extractToolText(message.content)}`
          default:
            return `[${message.role}]\n${this.extractText(message.content)}`
        }
      })
      .join("\n\n")
  }

  private extractText(content: ModelMessage["content"]): string {
    return extractTextFromContent(content)
  }

  private extractAssistantText(content: ModelMessage["content"]): string {
    if (typeof content === "string") {
      return content
    }
    if (!Array.isArray(content)) {
      return JSON.stringify(content)
    }
    return content
      .map((part) => {
        if (part.type === "text" || part.type === "reasoning") {
          return part.text
        }
        if (part.type === "tool-call") {
          return `(tool-call ${part.toolName}: ${JSON.stringify(part.input)})`
        }
        return JSON.stringify(part)
      })
      .join("\n")
  }

  private extractToolText(content: ModelMessage["content"]): string {
    if (typeof content === "string") {
      return content
    }
    if (!Array.isArray(content)) {
      return JSON.stringify(content)
    }
    return content
      .map((part) => {
        if (part.type === "tool-result") {
          const value =
            part.output && "value" in part.output
              ? part.output.value
              : part.output
          const rendered =
            typeof value === "string" ? value : JSON.stringify(value)
          return `(${part.toolName}) ${rendered}`
        }
        return JSON.stringify(part)
      })
      .join("\n")
  }
}

type ToolResultJob = {
  messageIndex: number
  partIndex: number
  toolName: string
  toolCallId: string
  output: unknown
}

function collectToolResultJobs(messages: ModelMessage[]): ToolResultJob[] {
  const jobs: ToolResultJob[] = []
  messages.forEach((message, messageIndex) => {
    if (message.role !== "tool" || !Array.isArray(message.content)) return
    message.content.forEach((part, partIndex) => {
      if (part.type !== "tool-result") return
      jobs.push({
        messageIndex,
        partIndex,
        toolName: part.toolName,
        toolCallId: part.toolCallId,
        output: part.output,
      })
    })
  })
  return jobs
}

function applyToolResultArtifacts(
  messages: ModelMessage[],
  jobs: ToolResultJob[],
  ids: string[],
): ModelMessage[] {
  const replacements = new Map(
    jobs.map((job, index) => [
      `${job.messageIndex}:${job.partIndex}`,
      ids[index],
    ]),
  )
  return messages.map((message, messageIndex) => {
    if (message.role !== "tool" || !Array.isArray(message.content)) {
      return message
    }
    let changed = false
    const content = message.content.map((part, partIndex) => {
      const artifactId = replacements.get(`${messageIndex}:${partIndex}`)
      if (!artifactId || part.type !== "tool-result") return part
      changed = true
      return {
        ...part,
        output: {
          type: "text" as const,
          value: truncatedToolResult(part.output, artifactId),
        },
      }
    })
    return changed ? { ...message, content } : message
  })
}

function sameMessages(left: ModelMessage[], right: ModelMessage[]): boolean {
  return (
    left.length === right.length &&
    left.every((message, index) => message === right[index])
  )
}
