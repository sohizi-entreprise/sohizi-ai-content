import { describe, expect, it } from "bun:test"
import {
  hfCamera2DRigSchema,
  hfClipSpecSchema,
} from "@/hf-videos/libs/composition-spec"
import {
  computeSplitSpecs,
  generateRightClipKey,
  rescaleCameraRigForDimensions,
  rescaleClipSpecForDimensions,
} from "./model"

describe("timeline rules", () => {
  it("rescales camera waypoints and clip layout when the stage size changes", () => {
    const rig = rescaleCameraRigForDimensions(
      hfCamera2DRigSchema.parse({
        enabled: true,
        worldWidth: 1920,
        waypoints: [{ time: 0, focusX: 960, focusY: 540 }],
      }),
      0.5,
      2,
    )
    expect(rig.worldWidth).toBe(960)
    expect(rig.waypoints?.[0]?.focusX).toBe(480)
    expect(rig.waypoints?.[0]?.focusY).toBe(1080)

    const spec = rescaleClipSpecForDimensions(
      hfClipSpecSchema.parse({
        kind: "image",
        src: "still.png",
        layout: { x: 100, y: 40, width: 200, height: 80 },
      }),
      2,
      2,
    )
    expect(spec.kind).toBe("image")
    if (spec.kind === "image") {
      expect(spec.layout).toEqual({ x: 200, y: 80, width: 400, height: 160 })
    }
  })

  it("advances media start on the right half of a split video clip", () => {
    const spec = hfClipSpecSchema.parse({
      kind: "video",
      src: "clip.mp4",
      mediaStart: 1.5,
      fadeIn: 0.2,
      fadeOut: 0.4,
    })
    const { leftSpec, rightSpec } = computeSplitSpecs(spec, 2)
    expect(leftSpec.kind).toBe("video")
    expect(rightSpec.kind).toBe("video")
    if (leftSpec.kind === "video" && rightSpec.kind === "video") {
      expect(leftSpec.fadeOut).toBe(0)
      expect(rightSpec.mediaStart).toBe(3.5)
      expect(rightSpec.fadeIn).toBe(0)
    }
    expect(
      generateRightClipKey("intro", new Set(["intro", "intro-part-2"])),
    ).toBe("intro-part-3")
  })
})
