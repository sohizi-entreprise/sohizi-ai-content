import { describe, expect, it } from "bun:test"
import type { HfToolCallRecord } from "../model"
import {
  batchTimelineOperationsSchema,
  buildHfVideoRuntimeTools,
  createAssetRequestSchema,
  deepMergeRecord,
  extractImagePreviewUrls,
  getArtifactSchema,
  getClipDetailSchema,
  getCompositionStateSchema,
  getProjectStateSchema,
  getRequestStatusSchema,
  isTerminalHfRequestStatus,
  listRevisionsSchema,
  manageTracksSchema,
  patchClipSchema,
  patchDocumentSchema,
  queryTimelineAtTimeSchema,
  readDocumentSchema,
  restoreRevisionSchema,
  rippleShiftTimelineSchema,
  setWebToolDepsForTests,
  splitClipSchema,
  toAgentJobKind,
  toAgentJobStatus,
  updateCompositionSettingsSchema,
  waitRequestSchema,
  webExtractFn,
  webExtractSchema,
  webSearchFn,
  webSearchSchema,
  writeDocumentSchema,
} from "./index"

describe("HF Videos Runtime Tools Suite", () => {
  it("registers all expected tools across timeline, documents, artifacts, requests, web, and revision groups without validateTimeline", () => {
    const recorded: HfToolCallRecord[] = []
    const tools = buildHfVideoRuntimeTools(
      "00000000-0000-0000-0000-000000000001",
      recorded,
    )
    const names = tools.map((t) => t.params.name)

    expect(names).toEqual([
      "loadSkill",
      "getProjectState",
      "getCompositionState",
      "updateCompositionSettings",
      "upsertClips",
      "deleteClips",
      "getClipDetail",
      "queryTimelineAtTime",
      "patchClip",
      "splitClip",
      "rippleShiftTimeline",
      "manageTracks",
      "batchTimelineOperations",
      "readDocument",
      "writeDocument",
      "patchDocument",
      "getArtifact",
      "createAssetRequest",
      "getRequestStatus",
      "waitRequest",
      "webSearch",
      "webExtract",
      "listRevisions",
      "restoreRevision",
    ])
    expect(names).not.toContain("validateTimeline")
    expect(names).not.toContain("updateProjectSettings")
  })

  it("validates timeline & NLE tool schemas including batchTimelineOperations", () => {
    expect(getProjectStateSchema.safeParse({}).success).toBe(true)
    expect(getCompositionStateSchema.safeParse({}).success).toBe(true)

    expect(
      updateCompositionSettingsSchema.safeParse({
        aspectRatio: "9:16",
        durationSeconds: 15,
        motionBlur: true,
      }).success,
    ).toBe(true)

    expect(
      getClipDetailSchema.safeParse({ clipKey: "hero-intro" }).success,
    ).toBe(true)

    expect(
      queryTimelineAtTimeSchema.safeParse({ startTime: 2.5, endTime: 5 })
        .success,
    ).toBe(true)
    expect(
      queryTimelineAtTimeSchema.safeParse({ startTime: 5, endTime: 2 }).success,
    ).toBe(false)

    expect(
      patchClipSchema.safeParse({
        clipKey: "hero-intro",
        startTime: 1.2,
        specPatch: { opacity: 0.8 },
      }).success,
    ).toBe(true)

    expect(
      splitClipSchema.safeParse({
        clipKey: "broll-1",
        splitTime: 3.5,
        rightClipKey: "broll-1-b",
      }).success,
    ).toBe(true)

    expect(
      rippleShiftTimelineSchema.safeParse({
        fromTime: 4,
        deltaSeconds: 1.5,
      }).success,
    ).toBe(true)

    expect(
      manageTracksSchema.safeParse({
        operations: [
          {
            action: "add",
            name: "Foreground Overlays",
            type: "overlay",
            zIndex: 50,
          },
          {
            action: "update",
            trackIndex: 1,
            patch: { muted: true, parallaxFactor: 1.2 },
          },
          {
            action: "delete",
            trackIndex: 4,
          },
        ],
      }).success,
    ).toBe(true)

    const batchParsed = batchTimelineOperationsSchema.safeParse({
      revisionLabel: "Full scene restructuring",
      operations: [
        {
          op: "update_composition",
          patch: { durationSeconds: 12, aspectRatio: "16:9" },
        },
        {
          op: "add_track",
          data: { name: "FX Track", type: "overlay", zIndex: 40 },
        },
        {
          op: "upsert_clip",
          clip: {
            clipKey: "intro-card",
            name: "Intro Card",
            startTime: 0,
            durationSeconds: 4,
            spec: {
              kind: "motion-graphic",
              elements: [],
            },
          },
        },
        {
          op: "patch_clip",
          clipKey: "intro-card",
          patch: { zIndex: 25 },
        },
        {
          op: "split_clip",
          clipKey: "intro-card",
          splitTime: 2,
          rightClipKey: "intro-card-2",
        },
        {
          op: "ripple_shift",
          fromTime: 2,
          deltaSeconds: 0.5,
        },
        {
          op: "remove_clip",
          clipKey: "intro-card-2",
        },
      ],
    })
    expect(batchParsed.success).toBe(true)
  })

  it("deep-merges nested spec patches cleanly", () => {
    const merged = deepMergeRecord(
      {
        kind: "video",
        src: "https://cdn.example.com/a.mp4",
        objectPosition: { xPercent: 50, yPercent: 50 },
        filter: { brightness: 1, contrast: 1 },
      },
      {
        objectPosition: { xPercent: 75 },
        filter: { contrast: 1.25 },
      },
    )
    expect(merged).toEqual({
      kind: "video",
      src: "https://cdn.example.com/a.mp4",
      objectPosition: { xPercent: 75, yPercent: 50 },
      filter: { brightness: 1, contrast: 1.25 },
    })
  })

  it("validates document, artifact, request, and revision schemas", () => {
    expect(readDocumentSchema.safeParse({ type: "script" }).success).toBe(true)
    expect(
      writeDocumentSchema.safeParse({
        type: "storyboard",
        content: "# Scene 1",
        strategy: "overwrite",
      }).success,
    ).toBe(true)
    expect(
      patchDocumentSchema.safeParse({
        type: "plan",
        oldText: "Draft 1",
        newText: "Draft 2",
      }).success,
    ).toBe(true)

    expect(
      getArtifactSchema.safeParse({
        artifactId: "550e8400-e29b-41d4-a716-446655440000",
      }).success,
    ).toBe(true)

    expect(
      createAssetRequestSchema.safeParse({
        assetType: "video",
        label: "Cyberpunk aerial shot",
        request: {
          source: "ai_generated",
          provider: "wavespeed",
          modelId: "wan-2.1/t2v",
          prompt: "Aerial drone flight over neon city in rain",
          parameters: { aspectRatio: "16:9", duration: 5 },
        },
      }).success,
    ).toBe(true)

    expect(
      createAssetRequestSchema.safeParse({
        assetType: "audio",
        label: "Whoosh transition SFX",
        request: {
          source: "stock",
          query: "cinematic whoosh transition",
          category: "sfx",
        },
      }).success,
    ).toBe(true)

    expect(
      getRequestStatusSchema.safeParse({
        requestId: "550e8400-e29b-41d4-a716-446655440001",
      }).success,
    ).toBe(true)
    expect(
      waitRequestSchema.safeParse({
        requestId: "550e8400-e29b-41d4-a716-446655440001",
        timeoutSeconds: 60,
      }).success,
    ).toBe(true)

    expect(isTerminalHfRequestStatus("pending")).toBe(false)
    expect(isTerminalHfRequestStatus("processing")).toBe(false)
    expect(isTerminalHfRequestStatus("completed")).toBe(true)
    expect(isTerminalHfRequestStatus("failed")).toBe(true)
    expect(isTerminalHfRequestStatus("cancelled")).toBe(true)
    expect(toAgentJobStatus("pending")).toBe("queued")
    expect(toAgentJobStatus("processing")).toBe("running")
    expect(toAgentJobStatus("completed")).toBe("completed")
    expect(toAgentJobStatus("cancelled")).toBe("failed")
    expect(toAgentJobKind("video")).toBe("video")
    expect(toAgentJobKind("audio")).toBe("audio")
    expect(toAgentJobKind("image")).toBe("image")

    expect(listRevisionsSchema.safeParse({ limit: 10 }).success).toBe(true)
    expect(restoreRevisionSchema.safeParse({ revisionNumber: 3 }).success).toBe(
      true,
    )
  })

  it("executes webSearch and webExtract with image preview extraction", async () => {
    expect(
      webSearchSchema.safeParse({
        query: "HyperFrames GSAP",
        includeImages: true,
      }).success,
    ).toBe(true)
    expect(
      webExtractSchema.safeParse({
        urls: ["https://example.com/article"],
        includeImages: true,
      }).success,
    ).toBe(true)

    const sampleMarkdown = `
# Brand Guidelines
![Hero Logo](https://cdn.example.com/brand/logo.png)
Reference banner: https://cdn.example.com/assets/banner.webp?w=1200
`
    expect(extractImagePreviewUrls(sampleMarkdown)).toEqual([
      "https://cdn.example.com/brand/logo.png",
      "https://cdn.example.com/assets/banner.webp?w=1200",
    ])

    setWebToolDepsForTests({
      search: async ({ query }) =>
        `1. Result for ${query}\nImages:\n- https://cdn.example.com/preview.jpg`,
      extract: async ({ urls }) =>
        `# ${urls[0]}\n![Diagram](https://cdn.example.com/diagram.svg)\nBody text`,
    })

    try {
      const recorded: HfToolCallRecord[] = []
      const searchRes = await webSearchFn(
        { query: "Sohizi Studio", includeImages: true },
        { recordedToolCalls: recorded, toolCallId: "tc-web-1" },
      )
      expect(searchRes.success).toBe(true)
      const searchPayload = JSON.parse(searchRes.output)
      expect(searchPayload.imagePreviews).toEqual([
        "https://cdn.example.com/preview.jpg",
      ])

      const extractRes = await webExtractFn(
        {
          urls: ["https://example.com/docs"],
          query: "diagram",
          includeImages: true,
        },
        { recordedToolCalls: recorded, toolCallId: "tc-web-2" },
      )
      expect(extractRes.success).toBe(true)
      const extractPayload = JSON.parse(extractRes.output)
      expect(extractPayload.imagePreviews).toEqual([
        "https://cdn.example.com/diagram.svg",
      ])
      expect(recorded).toHaveLength(2)
    } finally {
      setWebToolDepsForTests(null)
    }
  })
})
