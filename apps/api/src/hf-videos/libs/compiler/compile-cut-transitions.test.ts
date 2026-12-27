import { describe, expect, it } from "bun:test"
import {
  hfClipSpecSchema,
  hfStyleTokensSchema,
  type HfShaderTransition,
} from "@/hf-videos/libs/composition-spec"
import {
  type CompileCompositionInput,
  compileCompositionToHtml,
  compileCutTransitions,
  validateCompiledHyperframeHtml,
} from "./index"

type Clip = CompileCompositionInput["clips"][number]

function clip(
  clipKey: string,
  startTime: number,
  durationSeconds: number,
  spec: Record<string, unknown>,
  overrides: Partial<Clip> = {},
): Clip {
  const parsed = hfClipSpecSchema.parse(spec)
  return {
    id: clipKey,
    clipKey,
    name: clipKey,
    type: parsed.kind,
    startTime,
    startAnchor: null,
    durationSeconds,
    zIndex: 10,
    parallaxDepth: 0,
    trackIndex: 1,
    spec: parsed,
    ...overrides,
  }
}

const video = (hasAudio = false) => ({
  kind: "video",
  src: "https://assets.sohizi.com/a.mp4",
  hasAudio,
})

function transition(
  overrides: Partial<HfShaderTransition> = {},
): HfShaderTransition {
  return {
    id: "tr-1",
    time: 4,
    duration: 0.8,
    shader: "dissolve",
    ease: "power2.inOut",
    ...overrides,
  }
}

function compile(overrides: Partial<CompileCompositionInput>): string {
  return compileCompositionToHtml({
    projectId: "p",
    title: "Cuts",
    width: 1080,
    height: 1920,
    fps: 30,
    durationSeconds: 8,
    backgroundColor: "#09090f",
    motionBlur: false,
    styleTokens: hfStyleTokensSchema.parse({}),
    cameraRig: { enabled: true, waypoints: [] },
    transitions: [],
    variables: [],
    variableValues: {},
    clips: [],
    ...overrides,
  })
}

describe("cut transitions", () => {
  it("holds the outgoing clip for the length of the transition", () => {
    const result = compileCutTransitions(
      [transition()],
      [clip("a", 0, 4, video()), clip("b", 4, 4, video())],
    )
    const [a, b] = result.clips
    expect(a?.holdSeconds).toBe(0.8)
    expect(b?.startTime).toBe(4)
    expect(b?.holdSeconds).toBeUndefined()
    expect([...result.wrappedClipKeys].sort()).toEqual(["a", "b"])
    expect(result.overlayTransitions).toEqual([])
  })

  it("never holds longer than the incoming clip lasts", () => {
    const result = compileCutTransitions(
      [transition({ duration: 3 })],
      [clip("a", 0, 4, video()), clip("b", 4, 1, video())],
    )
    expect(result.clips[0]?.holdSeconds).toBe(1)
  })

  it("animates the front clip out when the outgoing clip is on top", () => {
    const { gsapLines } = compileCutTransitions(
      [transition()],
      [
        clip("a", 0, 4, video(), { zIndex: 20 }),
        clip("b", 4, 4, video(), { zIndex: 5 }),
      ],
    )
    expect(gsapLines[0]).toContain('fromTo("#a-cut", {"opacity":1}')
  })

  it("dips through black when no two clips meet", () => {
    const result = compileCutTransitions(
      [transition({ time: 2 })],
      [clip("a", 0, 8, video())],
    )
    expect(result.overlayTransitions[0]?.shader).toBe("fade")
    expect(result.wrappedClipKeys.size).toBe(0)
  })

  it("fixes the start of clips anchored to a held clip", () => {
    const result = compileCutTransitions(
      [transition()],
      [
        clip("a", 0, 4, video()),
        clip("b", 4, 4, video(), { startAnchor: "a" }),
      ],
    )
    expect(result.clips[1]?.startAnchor).toBeNull()
  })

  it("blends finished scenes, keeping entrances that come after it", () => {
    const scene = {
      kind: "motion-graphic",
      elements: [
        {
          id: "title",
          x: 0,
          y: 0,
          enter: { preset: "fade-up", delay: 0.5 },
          exit: { preset: "fade-out" },
        },
        { id: "sub", x: 0, y: 0, enter: { preset: "fade-up", delay: 1.5 } },
      ],
    }
    const { clips } = compileCutTransitions(
      [transition()],
      [clip("a", 0, 4, scene), clip("b", 4, 4, scene)],
    )
    const [a, b] = clips.map((item) =>
      item.spec.kind === "motion-graphic" ? item.spec.elements : [],
    )
    expect(a?.map((el) => el.enter?.preset)).toEqual(["fade-up", "fade-up"])
    expect(a?.map((el) => el.exit)).toEqual([undefined, undefined])
    expect(b?.map((el) => el.enter?.preset)).toEqual(["none", "fade-up"])
    expect(b?.[0]?.exit?.preset).toBe("fade-out")
  })

  it("only crossfades sound when asked", () => {
    const clips = [clip("a", 0, 4, video(true)), clip("b", 4, 4, video(true))]
    const silent = compile({ clips, transitions: [transition()] })
    expect(silent).toContain('tl.set("#a", { volume: 0 }, 4);')
    const blended = compile({
      clips,
      transitions: [transition({ blendAudio: true })],
    })
    expect(blended).toContain(
      'tl.fromTo("#a", { volume: 1 }, { volume: 0, duration: 0.8',
    )
    expect(blended).toContain(
      'tl.fromTo("#b", { volume: 0 }, { volume: 1, duration: 0.8',
    )
  })

  it.each(["dissolve", "fade", "wipe", "slide", "zoom"] as const)(
    "compiles %s between two videos with zero lint errors",
    async (shader) => {
      const html = compile({
        clips: [clip("a", 0, 4, video(true)), clip("b", 4, 4, video(true))],
        transitions: [
          transition({ shader, direction: "bottom-to-top", blendAudio: true }),
        ],
      })
      const lint = await validateCompiledHyperframeHtml(html)
      expect(lint.findings.filter((f) => f.severity === "error")).toEqual([])
    },
  )
})

describe("variables", () => {
  it("shows the current value and survives quotes and markup", async () => {
    const html = compile({
      variables: [
        { id: "headline", type: "string", label: "Headline", default: "Old" },
      ],
      variableValues: { headline: `It's </style></script> :(` },
      clips: [
        clip("title", 0, 8, {
          kind: "motion-graphic",
          elements: [
            { id: "h", x: 540, y: 960, text: "Old", variableId: "headline" },
          ],
        }),
      ],
    })
    expect(html).not.toContain("It's </style>")
    expect(html.match(/<\/style>/g)?.length).toBe(2)
    expect(html).not.toContain(">Old<")
    expect(html).toContain("&lt;/style&gt;")
  })

  it("fills block templates from their values", () => {
    const html = compile({
      clips: [
        clip("block", 0, 8, {
          kind: "registry-block",
          blockId: "lower-third",
          variableValues: { name: "Lane & Co", tint: "#ff0000" },
          htmlTemplate: "<p>{{name}} {{missing}}</p>",
        }),
      ],
    })
    expect(html).toContain("<p>Lane &amp; Co {{missing}}</p>")
    expect(html).toContain("--hf-tint: #ff0000;")
  })
})
