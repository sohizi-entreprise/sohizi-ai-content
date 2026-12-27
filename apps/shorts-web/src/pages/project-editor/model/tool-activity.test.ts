import { describe, expect, it } from "bun:test"
import {
  buildActivitySteps,
  computeTurnDurationSeconds,
  formatElapsedDuration,
  getActiveChatHeaderStatus,
  getHfToolDescriptor,
  humanizeStreamingStatus,
  summarizeHfToolCalls,
} from "./tool-activity"
import type { HfToolCallRecord } from "@/shared/api"

function makeToolCall(
  overrides: Partial<HfToolCallRecord> & { toolName: string },
): HfToolCallRecord {
  return {
    toolCallId: overrides.toolCallId ?? `tc-${Math.random()}`,
    toolName: overrides.toolName,
    args: overrides.args ?? {},
    resultSummary: overrides.resultSummary ?? "",
    ok: overrides.ok ?? true,
  }
}

describe("getHfToolDescriptor", () => {
  it("maps loadSkill to a clean guide label without raw identifiers", () => {
    const desc = getHfToolDescriptor(
      makeToolCall({
        toolName: "loadSkill",
        args: { skillName: "threejs-and-webgl" },
        resultSummary: "Loaded skill: threejs-and-webgl",
      }),
    )
    expect(desc.icon).toBe("book-open")
    expect(desc.text).toBe("Reviewed 3D & WebGL guide")
    expect(desc.tags).toEqual(["3D & WebGL"])
  })

  it("maps upsertClips to scene count and inline clip tags without lint noise", () => {
    const desc = getHfToolDescriptor(
      makeToolCall({
        toolName: "upsertClips",
        args: {
          clipKeys: ["hero-bg", "title-card", "counter"],
          count: 3,
        },
        resultSummary:
          "Upserted 3 clip(s): hero-bg, title-card, counter (lint errors: 0)",
      }),
    )
    expect(desc.icon).toBe("film")
    expect(desc.text).toBe("Updated 3 scenes")
    expect(desc.tags).toEqual(["hero-bg", "title-card", "counter"])
    expect(desc.detail).toBeNull()
  })

  it("maps updateCompositionSettings with cameraRig and transitions", () => {
    const desc = getHfToolDescriptor(
      makeToolCall({
        toolName: "updateCompositionSettings",
        args: {
          durationSeconds: 15,
          aspectRatio: "9:16",
          cameraRig: { waypoints: [{ time: 0 }, { time: 5 }] },
          transitions: [{ type: "whip-pan" }],
        },
        resultSummary:
          "Updated composition settings (1080x1920, 15s, lint ok=true)",
      }),
    )
    expect(desc.icon).toBe("clapperboard")
    expect(desc.text).toBe("Updated camera & transitions")
    expect(desc.tags).toEqual(["9:16", "15s", "1 transition"])
  })

  it("cleans technical lint error strings when a tool call fails", () => {
    const desc = getHfToolDescriptor(
      makeToolCall({
        toolName: "upsertClips",
        args: { clipKeys: ["hero-bg"], count: 1 },
        resultSummary: "Upserted 1 clip(s): hero-bg (lint errors: 2)",
        ok: false,
      }),
    )
    expect(desc.ok).toBe(false)
    expect(desc.errorText).toBe("2 validation issues")
  })
})

describe("buildActivitySteps & summarizeHfToolCalls", () => {
  it("coalesces consecutive read calls of the same tool", () => {
    const steps = buildActivitySteps([
      makeToolCall({
        toolCallId: "1",
        toolName: "getClipDetail",
        args: { clipKey: "intro" },
      }),
      makeToolCall({
        toolCallId: "2",
        toolName: "getClipDetail",
        args: { clipKey: "hook" },
      }),
      makeToolCall({
        toolCallId: "3",
        toolName: "getClipDetail",
        args: { clipKey: "outro" },
      }),
    ])
    expect(steps).toHaveLength(1)
    expect(steps[0]?.text).toBe("Inspected 3 scenes")
    expect(steps[0]?.tags).toEqual(["intro", "hook", "outro"])
  })

  it("marks earlier failed timeline mutations as repaired when a later timeline tool succeeds", () => {
    const toolCalls = [
      makeToolCall({
        toolCallId: "1",
        toolName: "upsertClips",
        args: { clipKeys: ["hero-bg"], count: 1 },
        resultSummary: "Upserted 1 clip(s): hero-bg (lint errors: 1)",
        ok: false,
      }),
      makeToolCall({
        toolCallId: "2",
        toolName: "patchClip",
        args: { clipKey: "hero-bg" },
        resultSummary: 'Patched clip "hero-bg" (lint ok=true)',
        ok: true,
      }),
    ]

    const steps = buildActivitySteps(toolCalls)
    expect(steps[0]?.repaired).toBe(true)

    const summary = summarizeHfToolCalls(toolCalls)
    expect(summary.hasUnresolvedFailure).toBe(false)
    expect(summary.unresolvedFailedCount).toBe(0)
  })

  it("rolls up multi-step turns prioritizing meaningful actions", () => {
    const toolCalls = [
      makeToolCall({
        toolCallId: "1",
        toolName: "loadSkill",
        args: { skillName: "threejs-and-webgl" },
      }),
      makeToolCall({
        toolCallId: "2",
        toolName: "getCompositionState",
        resultSummary: "Read composition (2 clips, 2 tracks, 10s)",
      }),
      makeToolCall({
        toolCallId: "3",
        toolName: "upsertClips",
        args: { clipKeys: ["torus-bg", "title-card", "cta"], count: 3 },
      }),
      makeToolCall({
        toolCallId: "4",
        toolName: "updateCompositionSettings",
        args: { cameraRig: { waypoints: [] } },
      }),
    ]

    const summary = summarizeHfToolCalls(toolCalls)
    expect(summary.summary).toBe("Updated 3 scenes, adjusted camera")
    expect(summary.primaryIcon).toBe("film")
    expect(summary.stepCount).toBe(4)
  })
})

describe("humanizeStreamingStatus & getActiveChatHeaderStatus", () => {
  it("translates raw drafting and running tool statuses into director updates", () => {
    expect(humanizeStreamingStatus("Drafting upsertClips (14.2 KB)…")).toBe(
      "Designing scenes…",
    )
    expect(humanizeStreamingStatus("Running updateCompositionSettings…")).toBe(
      "Applying camera & video settings…",
    )
    expect(humanizeStreamingStatus("Koli is planning the scene…")).toBe(
      "Planning the scene…",
    )
  })

  it("switches to 'Reviewing changes…' when a running status refers to an already completed tool", () => {
    const completed = [
      makeToolCall({
        toolCallId: "1",
        toolName: "upsertClips",
        args: { clipKeys: ["intro"], count: 1 },
      }),
    ]
    expect(humanizeStreamingStatus("Running upsertClips…", completed)).toBe(
      "Reviewing changes…",
    )
  })

  it("returns 'Responding…' for header status once text is streaming", () => {
    expect(
      getActiveChatHeaderStatus({
        streamingStatus: "Running upsertClips…",
        streamingToolCalls: [],
        hasStreamingText: true,
      }),
    ).toBe("Responding…")
  })
})

describe("turn duration helpers", () => {
  it("computes duration in seconds from ISO timestamps and formats it", () => {
    const seconds = computeTurnDurationSeconds(
      "2026-12-19T00:00:00.000Z",
      "2026-12-19T00:00:14.200Z",
    )
    expect(seconds).toBe(14)
    expect(formatElapsedDuration(seconds!)).toBe("14s")
    expect(formatElapsedDuration(75)).toBe("1m 15s")
  })
})
