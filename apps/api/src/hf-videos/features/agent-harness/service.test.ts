import { describe, expect, it } from "bun:test"
import { streamEvents, type LlmStreamRunner } from "@/agent/runtime"
import { InsufficientCreditsError } from "@/features/billing/errors"
import type { HfProjectBundle } from "@/hf-videos/features/projects/model"
import type { ProjectContextSnapshot } from "./agents"
import type { HfAgentCheckpointState, HfAgentTurnEvent } from "./model"
import type { CheckpointPersistenceStore } from "./persistence"
import { executeHfVideoChatTurn } from "./service"

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function makeFakeBundle(): HfProjectBundle {
  const now = new Date()
  return {
    project: {
      id: "00000000-0000-0000-0000-000000000010",
      userId: "user-1",
      organizationId: "org-1",
      title: "Launch Promo",
      status: "draft",
      thumbnailUrl: null,
      brief: { prompt: "15s SaaS launch promo", aspectRatio: "16:9" },
      fromTemplateId: null,
      createdAt: now,
      updatedAt: now,
    },
    composition: {
      id: "00000000-0000-0000-0000-000000000020",
      projectId: "00000000-0000-0000-0000-000000000010",
      aspectRatio: "16:9",
      width: 1920,
      height: 1080,
      fps: 30,
      durationSeconds: 15,
      backgroundColor: "#09090f",
      motionBlur: false,
      cameraRig: { enabled: false, waypoints: [] },
      transitions: [],
      styleTokens: {},
      variables: [],
      variableValues: {},
      compiledHtml: "",
      lintSummary: { valid: true, errorCount: 0, warningCount: 0, issues: [] },
      currentRevision: 1,
      createdAt: now,
      updatedAt: now,
    } as unknown as HfProjectBundle["composition"],
    tracks: [],
    clips: [],
    conversation: null,
    messages: [],
    brief: null,
  }
}

function makeSnapshot(bundle: HfProjectBundle): ProjectContextSnapshot {
  return {
    project: bundle.project,
    composition: bundle.composition,
    tracks: bundle.tracks,
    clips: bundle.clips,
    documents: {},
    assets: [],
    references: [],
  }
}

function createMemoryCheckpointStore(): CheckpointPersistenceStore & {
  saved: HfAgentCheckpointState[]
} {
  let latest: HfAgentCheckpointState | null = null
  const saved: HfAgentCheckpointState[] = []
  return {
    saved,
    async load() {
      return latest ? structuredClone(latest) : null
    },
    async save(_pid, _cid, state) {
      latest = structuredClone(state)
      saved.push(structuredClone(state))
    },
  }
}

describe("executeHfVideoChatTurn — Multi-Agent Director Harness", () => {
  it("delegates parallel sub-agents without blocking, sleeps while workers run, wakes on completion, and persists subAgents + usage", async () => {
    const bundle = makeFakeBundle()
    const checkpointStore = createMemoryCheckpointStore()
    const emitted: HfAgentTurnEvent[] = []
    let directorTurnCalls = 0
    let savedRunMeta: unknown = null

    const outcome = await executeHfVideoChatTurn({
      input: {
        projectId: bundle.project.id,
        conversationId: "conv-1",
        userPrompt: "Research our product and design the intro motion title",
      },
      conversationId: "conv-1",
      bundle,
      payer: { organizationId: "org-1", userId: "user-1" },
      signal: new AbortController().signal,
      emit: (e) => emitted.push(e),
      deps: {
        checkpointStore,
        loadSnapshot: async () => makeSnapshot(bundle),
        fetchRequests: async () => [],
        markConversationDone: async () => {},
        persistMessage: async (payload) => {
          savedRunMeta = payload.runMetadata
          return {
            id: "msg-1",
            conversationId: payload.conversationId,
            role: "assistant",
            content: payload.assistantText,
            toolCalls: payload.toolCalls,
            subAgents: payload.runMetadata.subAgents,
            todos: payload.runMetadata.todos,
            createdAt: new Date(),
          }
        },
        createLlmRunner: ({ agent, taskId }): LlmStreamRunner => {
          if (agent === "director") {
            return async function* () {
              directorTurnCalls += 1
              if (directorTurnCalls === 1) {
                yield {
                  type: streamEvents.toolCall,
                  toolCallId: "dir-todo",
                  toolName: "manageTask",
                  input: {
                    action: "set",
                    body: {
                      tasks: [
                        { id: "s1", task: "Verify claims & build intro card" },
                      ],
                    },
                  },
                }
                yield {
                  type: streamEvents.toolCall,
                  toolCallId: "dir-del",
                  toolName: "delegateTasks",
                  input: {
                    tasks: [
                      {
                        id: "t_res",
                        agent: "researcher",
                        goal: "Verify launch metrics",
                        dependsOn: [],
                      },
                      {
                        id: "t_mot",
                        agent: "motion-designer",
                        goal: "Build sc01 kinetic hero card",
                        dependsOn: [],
                      },
                    ],
                    replyWithReceipt: false,
                  },
                }
                yield {
                  type: streamEvents.complete,
                  finishReason: "tool-calls",
                  text: "",
                  usage: {
                    input: 500,
                    output: 80,
                    reasoning: 10,
                    cached: 400,
                    total: 580,
                    modelId: "mock-director",
                    cost: 0.002,
                  },
                }
                return
              }
              if (directorTurnCalls === 2) {
                // Director finishes delegating & goes idle with no tool calls
                yield {
                  type: streamEvents.complete,
                  finishReason: "stop",
                  text: "",
                  usage: {
                    input: 550,
                    output: 10,
                    reasoning: 0,
                    cached: 500,
                    total: 560,
                    modelId: "mock-director",
                    cost: 0.001,
                  },
                }
                return
              }
              yield {
                type: streamEvents.textDelta,
                text: "Research claims verified and the intro motion card is ready.",
              }
              yield {
                type: streamEvents.complete,
                finishReason: "stop",
                text: "Research claims verified and the intro motion card is ready.",
                usage: {
                  input: 620,
                  output: 30,
                  reasoning: 0,
                  cached: 550,
                  total: 650,
                  modelId: "mock-director",
                  cost: 0.001,
                },
              }
            }
          }

          let workerStep = 0
          return async function* () {
            workerStep += 1
            if (workerStep === 1) {
              await sleep(20)
              yield {
                type: streamEvents.textDelta,
                text: `Working on ${taskId}...`,
              }
              yield {
                type: streamEvents.toolCall,
                toolCallId: `rcpt-${taskId}`,
                toolName: "submitReceipt",
                input: {
                  status: "done",
                  summary: `Finished ${agent} (${taskId})`,
                  changed: [taskId ?? agent],
                  needs: [],
                },
              }
              yield {
                type: streamEvents.complete,
                finishReason: "tool-calls",
                text: `Working on ${taskId}...`,
                usage: {
                  input: 300,
                  output: 40,
                  reasoning: 0,
                  cached: 250,
                  total: 340,
                  modelId: `mock-${agent}`,
                  cost: 0.0005,
                },
              }
            }
          }
        },
      },
    })

    expect(outcome.status).toBe("done")
    if (outcome.status === "done") {
      expect(outcome.assistantMessage.content).toContain(
        "Research claims verified",
      )
      expect(outcome.assistantMessage.subAgents).toHaveLength(2)
      expect(outcome.assistantMessage.todos).toHaveLength(1)
    }

    expect(emitted.some((e) => e.type === "todos-updated")).toBe(true)
    expect(
      emitted.filter((e) => e.type === "agent-started").map((e) => e.taskId),
    ).toEqual(["t_res", "t_mot"])
    expect(
      emitted.filter((e) => e.type === "agent-finished").map((e) => e.status),
    ).toEqual(["done", "done"])
    expect(checkpointStore.saved.length).toBeGreaterThanOrEqual(2)

    const meta = savedRunMeta as {
      usage: { totalTokens: number }
      agentUsage: Record<string, { totalTokens: number }>
    }
    expect(meta.usage.totalTokens).toBe(580 + 560 + 650 + 340 + 340)
    expect(meta.agentUsage.director?.totalTokens).toBe(580 + 560 + 650)
    expect(meta.agentUsage.researcher?.totalTokens).toBe(340)
    expect(meta.agentUsage["motion-designer"]?.totalTokens).toBe(340)
  })

  it("uses worker receipt summary directly with zero follow-up Director LLM calls when replyWithReceipt is true", async () => {
    const bundle = makeFakeBundle()
    const checkpointStore = createMemoryCheckpointStore()
    let directorModelCalls = 0

    const outcome = await executeHfVideoChatTurn({
      input: {
        projectId: bundle.project.id,
        conversationId: "conv-fast",
        userPrompt: "Make the intro title 20% larger",
      },
      conversationId: "conv-fast",
      bundle,
      payer: { organizationId: "org-1", userId: "user-1" },
      signal: new AbortController().signal,
      emit: () => {},
      deps: {
        checkpointStore,
        loadSnapshot: async () => makeSnapshot(bundle),
        fetchRequests: async () => [],
        markConversationDone: async () => {},
        persistMessage: async (payload) => ({
          id: "msg-fast",
          conversationId: payload.conversationId,
          role: "assistant",
          content: payload.assistantText,
          toolCalls: payload.toolCalls,
          subAgents: payload.runMetadata.subAgents,
          createdAt: new Date(),
        }),
        createLlmRunner: ({ agent }): LlmStreamRunner => {
          if (agent === "director") {
            return async function* () {
              directorModelCalls += 1
              if (directorModelCalls === 1) {
                yield {
                  type: streamEvents.toolCall,
                  toolCallId: "del-fast",
                  toolName: "delegateTasks",
                  input: {
                    tasks: [
                      {
                        id: "t_edit",
                        agent: "video-editor",
                        goal: "Scale intro-title font size +20%",
                        dependsOn: [],
                      },
                    ],
                    replyWithReceipt: true,
                  },
                }
                return
              }
              if (directorModelCalls === 2) {
                // Director yields empty turn to enter sleep while t_edit finishes
                return
              }
              throw new Error(
                "Director should NOT be called after replyWithReceipt worker completes!",
              )
            }
          }

          return async function* () {
            await sleep(25)
            yield {
              type: streamEvents.toolCall,
              toolCallId: "rcpt-edit",
              toolName: "submitReceipt",
              input: {
                status: "done",
                summary: "Scaled `intro-title` typography up by 20% cleanly.",
                changed: ["intro-title"],
                needs: [],
              },
            }
          }
        },
      },
    })

    expect(outcome.status).toBe("done")
    expect(directorModelCalls).toBe(2)
    if (outcome.status === "done") {
      expect(outcome.assistantMessage.content).toBe(
        "Scaled `intro-title` typography up by 20% cleanly.",
      )
    }
  })

  it("cancels all running sub-agents cleanly when chat abortSignal fires", async () => {
    const bundle = makeFakeBundle()
    const controller = new AbortController()
    let workerAborted = false

    const turnPromise = executeHfVideoChatTurn({
      input: {
        projectId: bundle.project.id,
        conversationId: "conv-cancel",
        userPrompt: "Full video build",
      },
      conversationId: "conv-cancel",
      bundle,
      payer: { organizationId: "org-1", userId: "user-1" },
      signal: controller.signal,
      emit: () => {},
      deps: {
        checkpointStore: createMemoryCheckpointStore(),
        loadSnapshot: async () => makeSnapshot(bundle),
        fetchRequests: async () => [],
        markConversationDone: async () => {},
        persistMessage: async (payload) => ({
          id: "msg-cancel",
          conversationId: payload.conversationId,
          role: "assistant",
          content: payload.assistantText,
          toolCalls: payload.toolCalls,
          createdAt: new Date(),
        }),
        createLlmRunner: ({ agent }): LlmStreamRunner => {
          let step = 0
          if (agent === "director") {
            return async function* () {
              step += 1
              if (step === 1) {
                yield {
                  type: streamEvents.toolCall,
                  toolCallId: "del-1",
                  toolName: "delegateTasks",
                  input: {
                    tasks: [
                      {
                        id: "t_slow",
                        agent: "researcher",
                        goal: "Long search",
                        dependsOn: [],
                      },
                    ],
                  },
                }
              }
            }
          }
          return async function* (_input, { signal }) {
            yield { type: streamEvents.textDelta, text: "Searching..." }
            await new Promise<void>((resolve) => {
              if (signal.aborted) {
                workerAborted = true
                resolve()
                return
              }
              signal.addEventListener(
                "abort",
                () => {
                  workerAborted = true
                  resolve()
                },
                { once: true },
              )
            })
          }
        },
      },
    })

    await sleep(25)
    controller.abort()
    const outcome = await turnPromise
    expect(outcome.status).toBe("cancelled")
    expect(workerAborted).toBe(true)
  })

  it("keeps finished work and stops when credits run out", async () => {
    const bundle = makeFakeBundle()
    const saved: string[] = []
    let step = 0
    const turn = executeHfVideoChatTurn({
      input: {
        projectId: bundle.project.id,
        conversationId: "conv-broke",
        userPrompt: "Full video build",
      },
      conversationId: "conv-broke",
      bundle,
      payer: { organizationId: "org-1", userId: "user-1" },
      signal: new AbortController().signal,
      emit: () => {},
      deps: {
        checkpointStore: createMemoryCheckpointStore(),
        loadSnapshot: async () => makeSnapshot(bundle),
        fetchRequests: async () => [],
        markConversationDone: async () => {},
        persistMessage: async (payload) => {
          saved.push(payload.assistantText)
          return {
            id: "msg-broke",
            conversationId: payload.conversationId,
            role: "assistant",
            content: payload.assistantText,
            toolCalls: payload.toolCalls,
            createdAt: new Date(),
          }
        },
        createLlmRunner: (): LlmStreamRunner =>
          async function* () {
            step += 1
            if (step > 1) throw new InsufficientCreditsError("org-1", 5n, 0n)
            yield { type: streamEvents.textDelta, text: "Planning the video." }
            yield {
              type: streamEvents.toolCall,
              toolCallId: "todo-1",
              toolName: "manageTask",
              input: { action: "list" },
            }
          },
      },
    })

    await expect(turn).rejects.toBeInstanceOf(InsufficientCreditsError)
    expect(saved).toEqual(["Planning the video."])
    expect(step).toBe(2)
  })
})
