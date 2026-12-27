import { describe, expect, it } from "bun:test"
import { buildHfProjectBriefContent } from "./service"

describe("buildHfProjectBriefContent", () => {
  it("renders specs, creative direction, and the user's idea in the project brief format", () => {
    const content = buildHfProjectBriefContent({
      prompt: "Laika, the stray dog who went to space. Warm, sad, no gore.",
      format: "Documentary",
      audience: "History fans",
      aspectRatio: "9:16",
      targetDurationSeconds: 90,
      additionalSettings: {
        template: {
          name: "One fact, big ending",
          keep: ["structure", "music"],
        },
        approvalMode: "every-step",
      },
    })

    expect(content).toBe(
      [
        "# Project Brief",
        "",
        ":::properties",
        "title: Production Specifications",
        "layout: grid",
        "- Format: Documentary",
        "- Length: 90 seconds",
        "- Aspect Ratio: 9:16",
        "- Audience: History fans",
        "- Template: One fact, big ending",
        "- Approval: Approve every step",
        ":::",
        "",
        ":::attributes",
        "title: Creative Direction",
        "",
        "- Format:",
        "  Present real events as observed fact. Use evidence, context, and a neutral narrator.",
        "",
        "- Audience:",
        "  Write for history fans. Favor precise dates, places, and sources, and reward prior knowledge.",
        "",
        "- Keep Structure:",
        "  Keep the template's beat structure and scene order.",
        "",
        "- Keep Music:",
        "  Keep the template's music and sound design.",
        ":::",
        "",
        "Laika, the stray dog who went to space. Warm, sad, no gore.",
        "",
      ].join("\n"),
    )
  })

  it("returns an empty string when the user entered nothing", () => {
    expect(buildHfProjectBriefContent({})).toBe("")
  })
})
