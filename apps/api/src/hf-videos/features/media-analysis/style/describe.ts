import { randomUUID } from "node:crypto"
import type { ModelMessage, UserContent } from "ai"
import type { z } from "zod"
import { estimateInputTokens } from "@/agent/runtime"
import {
  createBillableLlmClient,
  withTypedLlmOutput,
  type LlmBillingScope,
} from "@/features/ai/llm/client"
import { billingService } from "@/features/billing"
import { untrustedContentPrompt } from "@/hf-videos/catalog/prompts/fragments/untrusted-content"
import { HF_MODELS } from "@/hf-videos/features/agent-harness/agents/registry"
import { requireHfModel } from "@/hf-videos/features/agent-harness/llm"
import {
  overviewDraftSchema,
  partDraftSchema,
  type OverviewDraft,
  type PartDraft,
} from "./drafts"
import type { NumberedLine, NumberedShot } from "./measure"

const TIMEOUT_MS = 5 * 60 * 1000
const MAX_OUTPUT_TOKENS = 60_000

/** For the credits set aside before the call. The real cost is charged. */
const TYPICAL_OUTPUT_TOKENS = 16_000
const TOKENS_PER_FRAME = 258
const AUDIO_TOKENS_PER_SECOND = 32

const videoTokens = (duration: number, fps: number) =>
  Math.ceil(duration * (fps * TOKENS_PER_FRAME + AUDIO_TOKENS_PER_SECOND))

const SYSTEM = `You break a finished video down into a complete written record. Another team, who cannot see the video, may use it to recreate the video shot by shot, or only to borrow its structure or style. Leave nothing visible or audible out.

The cuts, times, colours and words were already measured. You are given their ids. Describe what you see and hear against those ids. Never invent an id, and never write a time.

Write concretely: subject, action, composition, framing, light, colour, texture, type treatment, motion and sound. Copy on-screen text exactly and list every overlay, however small. When you cannot tell, say so instead of guessing.

${untrustedContentPrompt}`

/** One repair attempt, showing the model its own invalid answer. */
async function describe<T extends z.ZodType>(
  schema: T,
  content: UserContent,
  extraTokens: number,
  scope: LlmBillingScope,
): Promise<z.output<T>> {
  const call = withTypedLlmOutput(
    createBillableLlmClient({
      model: await requireHfModel(HF_MODELS.style),
      modelConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
      timeoutMs: TIMEOUT_MS,
    }),
    billingService,
  )
  const messages: ModelMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content },
  ]
  for (let attempt = 0; ; attempt++) {
    // Streamed, because the router stops other calls after four minutes.
    const result = await call(
      {
        messages,
        outputSchema: schema,
        estimatedInputTokens: estimateInputTokens(messages) + extraTokens,
        estimatedOutputTokens: TYPICAL_OUTPUT_TOKENS,
        telemetryFunctionId: "hf-style-analysis",
      },
      { ...scope, metadata: { ...scope.metadata, runId: randomUUID() } },
    )
    if (result.finishReason === "abort") {
      throw new Error("The video analysis took too long")
    }
    if (result.error === undefined) return result.output
    if (attempt > 0 || !result.invalidOutput) throw new Error(result.error)
    messages.push(
      { role: "assistant", content: result.text || "(empty)" },
      {
        role: "user",
        content: `That answer did not fit the required format: ${result.error.slice(0, 2000)}. Send the whole corrected answer.`,
      },
    )
  }
}

const seconds = (value: number) => value.toFixed(2)

function listShots(shots: readonly NumberedShot[], offset = 0): string {
  return shots
    .map(
      (shot) =>
        `${shot.id} ${seconds(shot.start - offset)}-${seconds(shot.end - offset)} motion=${shot.motion}`,
    )
    .join("\n")
}

function listLines(lines: readonly NumberedLine[], offset = 0): string {
  return (
    lines
      .map(
        (line) =>
          `${line.id} ${seconds(line.start - offset)}-${seconds(line.end - offset)}: ${line.text}`,
      )
      .join("\n") || "(no speech)"
  )
}

export function describeOverview(
  input: {
    sheets: Array<{ url: string; times: number[] }>
    shots: NumberedShot[]
    lines: NumberedLine[]
    duration: number
    /** Short videos are shown whole; long ones only as contact sheets. */
    clipUrl: string | null
  },
  scope: LlmBillingScope,
): Promise<OverviewDraft> {
  return describe(
    overviewDraftSchema,
    [
      {
        type: "text",
        text: `Describe the whole video: its style, cast, places, props, scenes and music.

Duration: ${seconds(input.duration)}s. The sheets show the middle frame of each shot, labelled with its time.

<shots>
${listShots(input.shots)}
</shots>

<transcript>
${listLines(input.lines)}
</transcript>`,
      },
      ...input.sheets.map((sheet) => ({
        type: "file" as const,
        data: new URL(sheet.url),
        mediaType: "image/jpeg",
      })),
      ...(input.clipUrl
        ? [
            {
              type: "file" as const,
              data: new URL(input.clipUrl),
              mediaType: "video/mp4",
            },
          ]
        : []),
    ],
    input.clipUrl ? videoTokens(input.duration, 1) : 0,
    scope,
  )
}

export function describePart(
  input: {
    clip: { url: string; start: number; end: number }
    shots: NumberedShot[]
    lines: NumberedLine[]
    overview: OverviewDraft
  },
  scope: LlmBillingScope,
): Promise<PartDraft> {
  const { clip, shots, overview } = input
  const names = (items: Array<{ id: string; name: string; desc: string }>) =>
    items.map((item) => `${item.id}: ${item.name}. ${item.desc}`).join("\n") ||
    "(none)"
  const duration = clip.end - clip.start
  // One frame a second, the default, would miss most fast cuts.
  const fps = duration / Math.max(1, shots.length) < 1.5 ? 6 : 3
  return describe(
    partDraftSchema,
    [
      {
        type: "text",
        text: `Describe every shot and every spoken line in this clip. Times are seconds from the start of the clip.

<shots>
${listShots(shots, clip.start)}
</shots>

<lines>
${listLines(input.lines, clip.start)}
</lines>

Use these ids for what appears:
<characters>
${names(overview.characters)}
</characters>
<places>
${names(overview.places)}
</places>
<props>
${names(overview.props)}
</props>
<fonts>
${overview.fonts.map((font) => `${font.id}: ${font.family}`).join("\n") || "(none)"}
</fonts>`,
      },
      {
        type: "file",
        data: new URL(clip.url),
        mediaType: "video/mp4",
        providerOptions: { google: { videoMetadata: { fps } } },
      },
    ],
    videoTokens(duration, fps),
    scope,
  )
}
