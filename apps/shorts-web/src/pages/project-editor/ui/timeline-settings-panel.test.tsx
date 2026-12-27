import { describe, expect, it } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import { EditorTimeline } from "./editor-timeline"
import { TimelineSettingsPanel } from "./timeline-settings-panel"
import type { TimelineSelection } from "../model/timeline"
import type {
  HfComposition,
  HfShaderTransition,
  HfVideoClip,
} from "@/shared/api"

function clip(overrides: Partial<HfVideoClip>): HfVideoClip {
  return {
    id: overrides.clipKey ?? "clip",
    compositionId: "c",
    trackId: "t",
    clipKey: "clip",
    name: "Clip",
    type: "video",
    startTime: 0,
    startAnchor: null,
    durationSeconds: 4,
    zIndex: 1,
    parallaxDepth: 0,
    spec: { kind: "video", hasAudio: true, volume: 0.5 },
    ...overrides,
  }
}

const clips = [
  clip({ clipKey: "baker", name: "Baker" }),
  clip({
    clipKey: "lane",
    name: "Lane",
    type: "motion-graphic",
    startTime: 4,
    spec: {
      kind: "motion-graphic",
      elements: [
        { id: "a", type: "text", text: "Pudding", style: { color: "#ff6a14" } },
        { id: "b", type: "text", text: "Old", variableId: "headline" },
      ],
    },
  }),
]

const wipe: HfShaderTransition = {
  id: "w",
  time: 4,
  duration: 0.8,
  shader: "wipe",
  ease: "power2.inOut",
}

function panel(
  selection: TimelineSelection | null,
  transitions: Array<HfShaderTransition> = [],
) {
  return renderToStaticMarkup(
    <TimelineSettingsPanel
      selection={selection}
      clips={clips}
      composition={
        {
          transitions,
          variables: [
            { id: "headline", type: "string", label: "H", default: "Old" },
          ],
          variableValues: { headline: "Great Fire" },
        } as unknown as HfComposition
      }
      isStreaming={false}
      saveFailed={false}
      onEditClip={() => {}}
      onEditComposition={() => {}}
      onAskKoli={() => {}}
      onClose={() => {}}
    />,
  )
}

describe("TimelineSettingsPanel", () => {
  it("shows a motion graphic's words, current variable values and colours", () => {
    const html = panel({ type: "clip", clipKey: "lane" })
    expect(html).toContain("0:04 to 0:08")
    expect(html).toContain("Pudding")
    expect(html).toContain("Great Fire")
    expect(html).toContain('value="#ff6a14"')
    expect(html).toContain("Pace")
    expect(html).not.toContain("Volume")
  })

  it("shows sound settings for a video", () => {
    const html = panel({ type: "clip", clipKey: "baker" })
    expect(html).toContain('aria-valuetext="50%"')
    expect(html).toContain("Sound from the clip")
  })

  it("offers kinds on a plain cut and full settings on a transition", () => {
    const selection = { type: "cut", cutId: "baker:lane" } as const
    const plain = panel(selection)
    expect(plain).toContain("Baker to Lane")
    expect(plain).toContain("Suggest a transition")
    expect(plain).not.toContain("Length")

    const withWipe = panel(selection, [wipe])
    expect(withWipe).toContain("Length")
    expect(withWipe).toContain("Left to right")
    expect(withWipe).toContain("Blend the sound too")
  })

  it("renders nothing when the selected clip is gone", () => {
    expect(panel({ type: "clip", clipKey: "deleted" })).toBe("")
  })
})

describe("EditorTimeline", () => {
  const render = (transitions: Array<HfShaderTransition>) =>
    renderToStaticMarkup(
      <EditorTimeline
        clips={clips}
        transitions={transitions}
        durationSeconds={8}
        currentTime={0}
        isPlaying={false}
        timelineZoom={0}
        selection={{ type: "cut", cutId: "baker:lane" }}
        isDeletingClip={false}
        onTimelineZoomChange={() => {}}
        onSelect={() => {}}
        onDeleteClip={() => {}}
        onSeek={() => {}}
        onTogglePlay={() => {}}
      />,
    )

  it("draws a marker on a plain cut and a tile on a transition", () => {
    expect(render([])).toContain('aria-label="Cut, Baker to Lane"')
    const html = render([wipe])
    expect(html).toContain('aria-label="Wipe, Baker to Lane"')
    expect(html).toContain("0.8s")
  })
})
