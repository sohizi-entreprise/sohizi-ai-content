import { describe, expect, it } from "bun:test"
import {
  findCuts,
  findLooseTransitions,
  setTransitionAt,
  setTransitionOnEveryCut,
  transitionKind,
} from "./cut-transitions"
import type { HfShaderTransition, HfVideoClip } from "@/shared/api"

function clip(
  clipKey: string,
  startTime: number,
  durationSeconds: number,
  overrides: Partial<HfVideoClip> = {},
): HfVideoClip {
  return {
    id: clipKey,
    compositionId: "c",
    trackId: "t1",
    clipKey,
    name: clipKey,
    type: "video",
    startTime,
    startAnchor: null,
    durationSeconds,
    zIndex: 1,
    parallaxDepth: 0,
    spec: {},
    ...overrides,
  }
}

const whip: HfShaderTransition = {
  id: "old",
  time: 2,
  duration: 0.6,
  shader: "whip-pan",
  ease: "none",
}

describe("cut transitions", () => {
  const clips = [
    clip("a", 0, 4),
    clip("b", 4, 4, { trackId: "t2", type: "motion-graphic" }),
    clip("c", 8, 4),
    clip("music", 0, 12, { type: "audio" }),
    clip("overlay", 1, 2, { trackId: "t3" }),
  ]
  const cuts = findCuts(clips)

  it("finds cuts across tracks and skips overlays, gaps and sound", () => {
    expect(cuts.map((cut) => cut.id)).toEqual(["a:b", "b:c"])
    expect(findCuts([clip("a", 0, 3), clip("b", 4, 4)])).toEqual([])
  })

  it("adds, edits and removes the transition on one cut", () => {
    const added = setTransitionAt([whip], 4, { kind: "wipe" })
    expect(added).toHaveLength(2)
    expect(added[1]).toMatchObject({ time: 4, shader: "wipe", duration: 0.8 })

    const edited = setTransitionAt(added, 4, { duration: 1.2 })
    expect(edited[1]).toMatchObject({ shader: "wipe", duration: 1.2 })

    expect(setTransitionAt(edited, 4, { kind: "cut" })).toEqual([whip])
    expect(setTransitionAt([], 4, { duration: 1 })).toEqual([])
  })

  it("copies one transition to every cut and leaves the rest alone", () => {
    const [source] = setTransitionAt([], 4, { kind: "slide", duration: 1 })
    const all = setTransitionOnEveryCut([whip, source], cuts, source)
    expect(all.map((t) => [t.time, t.shader])).toEqual([
      [2, "whip-pan"],
      [4, "slide"],
      [8, "slide"],
    ])
    expect(new Set(all.map((t) => t.id)).size).toBe(3)
    expect(findLooseTransitions(all, cuts)).toEqual([whip])
  })

  it("has no kind for older effects", () => {
    expect(transitionKind(null)).toBe("cut")
    expect(transitionKind(whip)).toBeNull()
  })
})
