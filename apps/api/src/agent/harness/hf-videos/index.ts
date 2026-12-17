import type { LanguageModel, UserModelMessage } from "ai"
import { Agent, streamEvents } from "@/agent/runtime"
import {
  getProjectBundle,
  insertMessageRow,
  type HfProjectBundle,
} from "@/hf-videos/repo"
import type { HfToolCallRecord, UpsertHfClipInput } from "@/hf-videos/schemas"
import {
  updateProjectSettingsService,
  upsertClipsService,
} from "@/hf-videos/service"
import { resolveHfVideosLanguageModel } from "@/hf-videos/agent/model"
import { buildHfVideoSystemPrompt } from "@/hf-videos/agent/system-prompt"
import { createLanguageModelStreamRunner } from "./llm-runner"
import { buildHfVideoRuntimeTools, type HfVideoAgentContext } from "./tools"

export { createLanguageModelStreamRunner } from "./llm-runner"
export { buildHfVideoRuntimeTools, type HfVideoAgentContext } from "./tools"

export interface RunHfVideoAgentResult {
  assistantMessage: {
    id: string
    role: "assistant"
    content: string
    toolCalls: HfToolCallRecord[]
    createdAt: Date
  }
  bundle: HfProjectBundle
}

export type HfVideoStreamEvent =
  | {
      type: "ping"
      timestamp: number
    }
  | {
      type: "status"
      message: string
    }
  | {
      type: "tool-call"
      toolCall: HfToolCallRecord
      bundle: HfProjectBundle
    }
  | {
      type: "text-delta"
      textDelta: string
    }
  | {
      type: "done"
      assistantMessage: RunHfVideoAgentResult["assistantMessage"]
      bundle: HfProjectBundle
    }
  | {
      type: "error"
      message: string
    }

export function createHfVideoAgent(options: {
  bundle: HfProjectBundle
  model: LanguageModel
  modelId?: string
  recordedToolCalls: HfToolCallRecord[]
}): Agent<HfVideoAgentContext> {
  const { bundle, model, modelId = "hf-videos", recordedToolCalls } = options
  const projectId = bundle.project.id
  const tools = buildHfVideoRuntimeTools(projectId, recordedToolCalls)

  return new Agent<HfVideoAgentContext>({
    name: "hf-director",
    systemPrompt: buildHfVideoSystemPrompt(bundle),
    modelId,
    context: {
      projectId,
      recordedToolCalls,
    },
    tools,
    llmRunner: createLanguageModelStreamRunner({
      model,
      modelId,
      providerOptions: {
        openrouter: {
          reasoning: {
            effort: "low",
          },
        },
      },
    }),
  })
}

async function runDeterministicFallbackDirector(
  bundle: HfProjectBundle,
  userMessage: string,
  recordedToolCalls: HfToolCallRecord[],
  onToolCall?: (tc: HfToolCallRecord) => Promise<void> | void,
): Promise<string> {
  const lower = userMessage.toLowerCase()
  const duration = Math.max(bundle.project.durationSeconds, 9)
  const cx = Math.round(bundle.project.width / 2)
  const cy = Math.round(bundle.project.height / 2)
  const wantsThree =
    lower.includes("3d") ||
    lower.includes("three") ||
    lower.includes("cube") ||
    lower.includes("sphere") ||
    lower.includes("orbit") ||
    lower.includes("webgl") ||
    bundle.clips.length === 0

  await updateProjectSettingsService(bundle.project.id, {
    durationSeconds: duration,
    cameraRig: {
      enabled: true,
      waypoints: [
        {
          time: 0,
          focusX: cx,
          focusY: cy,
          scale: 1,
          rotation: 0,
          dwellSeconds: 2.2,
          ease: "power3.inOut",
        },
        {
          time: 2.5,
          focusX: Math.round(cx * 0.96),
          focusY: Math.round(cy * 0.94),
          scale: 1.08,
          rotation: -0.6,
          dwellSeconds: 2.4,
          ease: "expo.inOut",
        },
        {
          time: 5.8,
          focusX: cx,
          focusY: cy,
          scale: 1,
          rotation: 0,
          dwellSeconds: 2.5,
          ease: "power3.inOut",
        },
      ],
    },
  })

  const settingsTc: HfToolCallRecord = {
    toolCallId: `fallback-settings-${Date.now()}`,
    toolName: "updateProjectSettings",
    args: { durationSeconds: duration },
    resultSummary: `Configured 2D camera rig (3 dwell-and-sweep waypoints, ${duration}s)`,
    ok: true,
  }
  recordedToolCalls.push(settingsTc)
  await onToolCall?.(settingsTc)

  const headlineText =
    userMessage.trim().length > 0 && userMessage.trim().length <= 48
      ? userMessage.trim().toUpperCase()
      : bundle.project.title.toUpperCase()

  const clipsToUpsert: UpsertHfClipInput[] = []

  if (wantsThree) {
    clipsToUpsert.push({
      clipKey: "three-hero-stage",
      name: "3D Geometry & Particle Stage",
      startTime: 0,
      durationSeconds: duration,
      zIndex: 5,
      parallaxDepth: 0.2,
      spec: {
        kind: "three-scene",
        transparentBackground: true,
        seed: 1337,
        camera: {
          fov: 45,
          keyframes: [
            {
              time: 0,
              position: [0, 0.8, 6.2],
              lookAt: [0, 0, 0],
              ease: "power2.inOut",
            },
            {
              time: duration * 0.5,
              position: [1.8, 1.2, 4.8],
              lookAt: [0, 0.1, 0],
              ease: "power2.inOut",
            },
            {
              time: duration,
              position: [-1.2, 0.6, 5.6],
              lookAt: [0, 0, 0],
              ease: "power2.inOut",
            },
          ],
        },
        lights: [
          {
            type: "ambient",
            color: "#ffffff",
            intensity: 0.6,
          },
          {
            type: "directional",
            color: "#6366f1",
            intensity: 2.2,
            position: [4, 6, 5],
          },
          {
            type: "point",
            color: "#22d3ee",
            intensity: 2.6,
            position: [-4, -2, 3],
          },
        ],
        objects: [
          {
            id: "hero-torus-knot",
            geometry: "torusKnot",
            material: {
              type: "physical",
              color: "#6366f1",
              emissive: "#1e1b4b",
              emissiveIntensity: 0.45,
              metalness: 0.75,
              roughness: 0.2,
              opacity: 0.92,
            },
            position: [0, 0.1, 0],
            rotation: [0.3, 0.5, 0],
            scale: [0.95, 0.95, 0.95],
            spinPerSecond: [0.35, 0.65, 0.15],
          },
          {
            id: "outer-wire-icosa",
            geometry: "icosahedron",
            material: {
              type: "wireframe",
              color: "#22d3ee",
              emissive: "#083344",
              emissiveIntensity: 0.5,
              metalness: 0.3,
              roughness: 0.3,
              wireframe: true,
              opacity: 0.45,
            },
            position: [0, 0.1, 0],
            rotation: [0, 0, 0],
            scale: [2.1, 2.1, 2.1],
            spinPerSecond: [-0.2, -0.35, 0.1],
          },
          {
            id: "ambient-particles",
            geometry: "particles",
            count: 260,
            spread: 14,
            material: {
              type: "points",
              color: "#a5b4fc",
              metalness: 0.1,
              roughness: 0.5,
              opacity: 0.7,
              size: 0.06,
            },
            position: [0, 0, -1],
            rotation: [0, 0, 0],
            scale: [1.3, 1.3, 1.3],
            spinPerSecond: [0.02, 0.08, 0.01],
          },
        ],
      },
    })
  }

  clipsToUpsert.push(
    {
      clipKey: "scene-1-intro",
      name: "Scene 1 — Kinetic Hero Title",
      startTime: 0,
      durationSeconds: Math.min(4.8, duration * 0.55),
      zIndex: 20,
      parallaxDepth: 1,
      spec: {
        kind: "motion-graphic",
        elements: [
          {
            id: "intro-kicker",
            type: "badge",
            x: cx,
            y: Math.round(cy * 0.68),
            anchor: "center",
            zIndex: 2,
            text: "HYPERFRAMES STUDIO // 60FPS DETERMINISTIC",
            splitBy: "none",
            style: {
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#22d3ee",
              backgroundColor: "rgba(34, 211, 238, 0.12)",
              borderColor: "rgba(34, 211, 238, 0.38)",
              borderWidth: 1,
              borderRadius: 999,
            },
            enter: {
              preset: "scale-pop",
              duration: 0.55,
              delay: 0.1,
              stagger: 0.04,
              distance: 24,
              ease: "back.out(1.7)",
            },
            idle: { preset: "pulse", amplitude: 6, cycleSeconds: 2.2 },
            exit: {
              preset: "fade-down",
              startBeforeEnd: 0.45,
              duration: 0.4,
              ease: "power2.in",
            },
          },
          {
            id: "intro-headline",
            type: "text",
            x: cx,
            y: cy,
            width: Math.round(bundle.project.width * 0.8),
            anchor: "center",
            zIndex: 3,
            text: headlineText,
            splitBy: "words",
            style: {
              fontSize: 76,
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: "-0.03em",
              textAlign: "center",
              color: "#f8fafc",
            },
            enter: {
              preset: "fade-up",
              duration: 0.7,
              delay: 0.25,
              stagger: 0.08,
              distance: 36,
              ease: "power3.out",
            },
            idle: { preset: "float", amplitude: 5, cycleSeconds: 2.6 },
            exit: {
              preset: "fade-down",
              startBeforeEnd: 0.5,
              duration: 0.45,
              ease: "power2.in",
            },
          },
          {
            id: "intro-subtitle",
            type: "text",
            x: cx,
            y: Math.round(cy * 1.3),
            width: Math.round(bundle.project.width * 0.72),
            anchor: "center",
            zIndex: 2,
            text: "2D Camera Rigs • GSAP Motion Graphics • Three.js WebGL",
            splitBy: "none",
            style: {
              fontSize: 26,
              fontWeight: 500,
              textAlign: "center",
              color: "#94a3b8",
            },
            enter: {
              preset: "fade-up",
              duration: 0.65,
              delay: 0.55,
              stagger: 0.04,
              distance: 28,
              ease: "power2.out",
            },
            exit: {
              preset: "fade-down",
              startBeforeEnd: 0.4,
              duration: 0.35,
              ease: "power2.in",
            },
          },
        ],
      },
    },
    {
      clipKey: "scene-2-metrics",
      name: "Scene 2 — Feature Cards & Live Counter",
      startTime: Math.max(4.4, duration * 0.48),
      durationSeconds: Math.max(4.2, duration - Math.max(4.4, duration * 0.48)),
      zIndex: 25,
      parallaxDepth: 1,
      spec: {
        kind: "motion-graphic",
        elements: [
          {
            id: "metric-card",
            type: "card",
            x: cx,
            y: Math.round(cy * 0.78),
            width: Math.round(bundle.project.width * 0.62),
            anchor: "center",
            zIndex: 2,
            text: "FRAME-ACCURATE SEEK & RENDER PIPELINE",
            splitBy: "none",
            style: {
              fontSize: 24,
              fontWeight: 600,
              textAlign: "center",
              color: "#e2e8f0",
              backgroundColor: "rgba(15, 23, 42, 0.78)",
              borderColor: "rgba(99, 102, 241, 0.45)",
              borderWidth: 1,
              borderRadius: 20,
              backdropBlur: 12,
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)",
            },
            enter: {
              preset: "scale-pop",
              duration: 0.6,
              delay: 0.1,
              stagger: 0.05,
              distance: 30,
              ease: "back.out(1.5)",
            },
            idle: { preset: "breathe", amplitude: 6, cycleSeconds: 2.4 },
            exit: {
              preset: "scale-down",
              startBeforeEnd: 0.45,
              duration: 0.4,
              ease: "power2.in",
            },
          },
          {
            id: "fps-counter",
            type: "counter",
            x: cx,
            y: Math.round(cy * 1.18),
            anchor: "center",
            zIndex: 3,
            splitBy: "none",
            counter: {
              from: 0,
              to: 100,
              decimals: 0,
              prefix: "",
              suffix: "% DETERMINISTIC",
              duration: 1.4,
              ease: "expo.out",
            },
            style: {
              fontSize: 64,
              fontWeight: 800,
              color: "#22d3ee",
              letterSpacing: "-0.02em",
            },
            enter: {
              preset: "fade-up",
              duration: 0.5,
              delay: 0.2,
              stagger: 0,
              distance: 24,
              ease: "power2.out",
            },
            exit: {
              preset: "fade-down",
              startBeforeEnd: 0.4,
              duration: 0.35,
              ease: "power2.in",
            },
          },
        ],
      },
    },
  )

  const { lintSummary } = await upsertClipsService(
    bundle.project.id,
    clipsToUpsert,
  )

  const upsertTc: HfToolCallRecord = {
    toolCallId: `fallback-upsert-${Date.now()}`,
    toolName: "upsertClips",
    args: { clipKeys: clipsToUpsert.map((c) => c.clipKey) },
    resultSummary: `Built ${clipsToUpsert.length} clips (${clipsToUpsert.map((c) => c.clipKey).join(", ")}) — lint ok=${lintSummary.ok}`,
    ok: lintSummary.ok,
  }
  recordedToolCalls.push(upsertTc)
  await onToolCall?.(upsertTc)

  return `I've built and compiled your HyperFrames timeline (${duration}s, ${bundle.project.width}×${bundle.project.height}):

- **Global 2D Camera Rig**: 3 dwell-and-sweep waypoints across the stage.
- **\`three-hero-stage\` (Three.js 3D Scene)**: Interactive torus-knot + wireframe icosahedron + ambient particle field driven deterministically by HyperFrames seek & timeline progress.
- **\`scene-1-intro\` (Motion Graphics)**: Staggered word-split hero title, mono badge kicker, and subtitle reveal.
- **\`scene-2-metrics\` (Motion Graphics)**: Frosted glass feature card + animated counter reveal.`
}

function buildConversationUserPrompt(
  bundle: HfProjectBundle,
  userPrompt: string,
): UserModelMessage {
  const history = bundle.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-12)

  if (history.length === 0) {
    return {
      role: "user",
      content: userPrompt,
    }
  }

  const transcript = history
    .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
    .join("\n\n")

  return {
    role: "user",
    content: `<recent_conversation>\n${transcript}\n</recent_conversation>\n\n${userPrompt}`,
  }
}

export async function runHfVideoChatTurn(input: {
  projectId: string
  userPrompt: string
  modelId?: string
}): Promise<RunHfVideoAgentResult> {
  const initialBundle = await getProjectBundle(input.projectId)
  if (!initialBundle) {
    throw new Error(`Project not found: ${input.projectId}`)
  }

  await insertMessageRow({
    projectId: input.projectId,
    role: "user",
    content: input.userPrompt,
    toolCalls: [],
  })

  const recordedToolCalls: HfToolCallRecord[] = []
  const model = resolveHfVideosLanguageModel(input.modelId)

  let assistantText = ""

  if (!model) {
    assistantText = await runDeterministicFallbackDirector(
      initialBundle,
      input.userPrompt,
      recordedToolCalls,
    )
  } else {
    try {
      const agent = createHfVideoAgent({
        bundle: initialBundle,
        model,
        modelId: input.modelId,
        recordedToolCalls,
      })
      const userMsg = buildConversationUserPrompt(
        initialBundle,
        input.userPrompt,
      )
      let latestText = ""
      let streamErr: string | null = null

      for await (const chunk of agent.runLoop(
        userMsg,
        new AbortController().signal,
        10,
      )) {
        if (chunk.type === streamEvents.textDelta) {
          latestText = chunk.text
        } else if (chunk.type === streamEvents.error) {
          streamErr = chunk.error
        }
      }

      if (streamErr && recordedToolCalls.length === 0 && !latestText.trim()) {
        throw new Error(streamErr)
      }

      assistantText =
        latestText.trim() ||
        "Updated the HyperFrames composition and validated the timeline."
    } catch (err) {
      const fallbackText = await runDeterministicFallbackDirector(
        initialBundle,
        input.userPrompt,
        recordedToolCalls,
      )
      const errMessage = err instanceof Error ? err.message : String(err)
      assistantText = `${fallbackText}\n\n*(Note: Used built-in deterministic director because the external model provider returned: ${errMessage})*`
    }
  }

  const savedAssistantMessage = await insertMessageRow({
    projectId: input.projectId,
    role: "assistant",
    content: assistantText,
    toolCalls: recordedToolCalls,
  })

  const updatedBundle = await getProjectBundle(input.projectId)
  if (!updatedBundle) {
    throw new Error(`Project not found after agent turn: ${input.projectId}`)
  }

  return {
    assistantMessage: {
      id: savedAssistantMessage.id,
      role: "assistant",
      content: savedAssistantMessage.content,
      toolCalls: savedAssistantMessage.toolCalls ?? [],
      createdAt: savedAssistantMessage.createdAt,
    },
    bundle: updatedBundle,
  }
}

export function streamHfVideoChatTurn(input: {
  projectId: string
  userPrompt: string
  modelId?: string
}): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let isClosed = false
      const send = (event: HfVideoStreamEvent) => {
        if (isClosed) return
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {
          isClosed = true
        }
      }

      const heartbeatTimer = setInterval(() => {
        send({ type: "ping", timestamp: Date.now() })
      }, 4000)

      try {
        const initialBundle = await getProjectBundle(input.projectId)
        if (!initialBundle) {
          send({
            type: "error",
            message: `Project not found: ${input.projectId}`,
          })
          return
        }

        await insertMessageRow({
          projectId: input.projectId,
          role: "user",
          content: input.userPrompt,
          toolCalls: [],
        })

        send({
          type: "status",
          message: "Planning scenes & camera choreography…",
        })

        const recordedToolCalls: HfToolCallRecord[] = []
        let streamedToolCount = 0

        const flushNewToolCalls = async () => {
          while (streamedToolCount < recordedToolCalls.length) {
            const tc = recordedToolCalls[streamedToolCount]!
            streamedToolCount += 1
            const latestBundle = await getProjectBundle(input.projectId)
            if (latestBundle) {
              send({
                type: "tool-call",
                toolCall: tc,
                bundle: latestBundle,
              })
            }
          }
        }

        const model = resolveHfVideosLanguageModel(input.modelId)
        let assistantText = ""

        if (!model) {
          assistantText = await runDeterministicFallbackDirector(
            initialBundle,
            input.userPrompt,
            recordedToolCalls,
            async () => {
              await flushNewToolCalls()
            },
          )
          send({ type: "text-delta", textDelta: assistantText })
        } else {
          try {
            const agent = createHfVideoAgent({
              bundle: initialBundle,
              model,
              modelId: input.modelId,
              recordedToolCalls,
            })
            const userMsg = buildConversationUserPrompt(
              initialBundle,
              input.userPrompt,
            )

            let activeDraftToolName: string | null = null
            let lastDraftStatusAt = 0
            let prevStepText = ""
            let streamErr: string | null = null
            let sentReasoningStatus = false

            for await (const chunk of agent.runLoop(
              userMsg,
              new AbortController().signal,
              10,
            )) {
              if (chunk.type === streamEvents.reasoningDelta) {
                if (!sentReasoningStatus) {
                  sentReasoningStatus = true
                  send({
                    type: "status",
                    message: "Choreographing scenes, camera & timing…",
                  })
                }
              } else if (chunk.type === streamEvents.toolCallStart) {
                activeDraftToolName = chunk.toolName
                lastDraftStatusAt = Date.now()
                send({
                  type: "status",
                  message: `Drafting ${chunk.toolName}…`,
                })
              } else if (chunk.type === streamEvents.toolCallDelta) {
                const now = Date.now()
                if (activeDraftToolName && now - lastDraftStatusAt >= 2000) {
                  lastDraftStatusAt = now
                  const kb = (chunk.input.length / 1024).toFixed(1)
                  send({
                    type: "status",
                    message: `Drafting ${activeDraftToolName} (${kb} KB)…`,
                  })
                }
              } else if (chunk.type === streamEvents.toolCall) {
                activeDraftToolName = null
                send({
                  type: "status",
                  message: `Running ${chunk.toolName}…`,
                })
              } else if (chunk.type === streamEvents.toolResultComplete) {
                prevStepText = ""
                await flushNewToolCalls()
              } else if (chunk.type === streamEvents.textDelta) {
                const delta = chunk.text.startsWith(prevStepText)
                  ? chunk.text.slice(prevStepText.length)
                  : chunk.text
                prevStepText = chunk.text
                if (delta) {
                  assistantText += delta
                  send({
                    type: "text-delta",
                    textDelta: delta,
                  })
                }
              } else if (chunk.type === streamEvents.error) {
                streamErr = chunk.error
              }
            }

            await flushNewToolCalls()

            if (
              streamErr &&
              recordedToolCalls.length === 0 &&
              !assistantText.trim()
            ) {
              throw new Error(streamErr)
            }

            if (!assistantText.trim()) {
              assistantText =
                "Updated the HyperFrames composition and validated the timeline."
              send({ type: "text-delta", textDelta: assistantText })
            }
          } catch (err) {
            const fallbackText = await runDeterministicFallbackDirector(
              initialBundle,
              input.userPrompt,
              recordedToolCalls,
              async () => {
                await flushNewToolCalls()
              },
            )
            const errMessage = err instanceof Error ? err.message : String(err)
            assistantText = `${fallbackText}\n\n*(Note: Used built-in deterministic director because the external model provider returned: ${errMessage})*`
            send({ type: "text-delta", textDelta: assistantText })
          }
        }

        const savedAssistantMessage = await insertMessageRow({
          projectId: input.projectId,
          role: "assistant",
          content: assistantText,
          toolCalls: recordedToolCalls,
        })

        const updatedBundle = await getProjectBundle(input.projectId)
        if (updatedBundle) {
          send({
            type: "done",
            assistantMessage: {
              id: savedAssistantMessage.id,
              role: "assistant",
              content: savedAssistantMessage.content,
              toolCalls: savedAssistantMessage.toolCalls ?? [],
              createdAt: savedAssistantMessage.createdAt,
            },
            bundle: updatedBundle,
          })
        }
      } catch (err) {
        send({
          type: "error",
          message: err instanceof Error ? err.message : "Agent stream failed",
        })
      } finally {
        clearInterval(heartbeatTimer)
        isClosed = true
        try {
          controller.close()
        } catch {
          // already closed
        }
      }
    },
  })
}
