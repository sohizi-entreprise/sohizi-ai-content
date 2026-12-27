import { describe, expect, it } from "bun:test"
import {
  findClipVariables,
  mergeSpec,
  readColors,
  readMarkupWords,
  recolor,
  replaceColor,
  setEntrance,
  setMarkupWords,
  setPace,
} from "./clip-settings"
import type { HfVideoClip } from "@/shared/api"

describe("clip settings", () => {
  it("merges records and replaces arrays", () => {
    expect(
      mergeSpec({ a: { b: 1, c: 2 }, d: [1, 2] }, { a: { b: 3 }, d: [4] }),
    ).toEqual({ a: { b: 3, c: 2 }, d: [4] })
  })

  it("swaps a colour everywhere and keeps its transparency", () => {
    const spec = {
      background: { gradient: "linear-gradient(#6366f1, #000000)" },
      elements: [
        { id: "a", text: "#6366f1", style: { color: "#6366F1" } },
        { id: "b", style: { backgroundColor: "rgba(99, 102, 241, 0.2)" } },
      ],
    }
    expect(readColors(spec)).toEqual(["#6366f1", "#000000"])
    expect(replaceColor(spec, "#6366f1", "#ff0000")).toEqual({
      background: { gradient: "linear-gradient(#ff0000, #000000)" },
      elements: [
        { id: "a", text: "#6366f1", style: { color: "#ff0000" } },
        { id: "b", style: { backgroundColor: "rgba(255, 0, 0, 0.2)" } },
      ],
    })
    expect(recolor("#6366f180", "#ff0000")).toBe("#ff000080")
  })

  it("edits words in markup without touching tags, scripts or styles", () => {
    const html =
      "<style>.a{color:red}</style><p> Tom &amp; Lane </p><b>{{name}}</b><i>&nbsp;</i><span>Two</span>"
    expect(readMarkupWords(html)).toEqual(["Tom & Lane", "Two"])
    const next = setMarkupWords(html, 1, "a < b")
    expect(next).toContain("<span>a &lt; b</span>")
    expect(next).toContain("<p> Tom &amp; Lane </p>")
    expect(setMarkupWords(html, 1, "  ")).toBe(html)
    expect(setMarkupWords("<p>x</p>", 0, "$& cash")).toBe("<p>$&amp; cash</p>")
  })

  it("leaves drawn lines out of shared entrances", () => {
    const spec = {
      elements: [
        { id: "t", type: "text", enter: { preset: "fade-up", duration: 0.6 } },
        { id: "l", type: "line", enter: { preset: "draw-line" } },
        { id: "s", type: "shape" },
      ],
    }
    expect(setEntrance(spec, "blur-in").elements).toEqual([
      { id: "t", type: "text", enter: { preset: "blur-in", duration: 0.6 } },
      { id: "l", type: "line", enter: { preset: "draw-line" } },
      { id: "s", type: "shape", enter: { preset: "blur-in" } },
    ])
    const paced = setPace(spec, "fast").elements as Array<{
      enter?: { duration?: number }
    }>
    expect(paced.map((el) => el.enter?.duration)).toEqual([
      0.35,
      0.35,
      undefined,
    ])
  })

  it("finds the variables a clip reads", () => {
    const clip = {
      spec: {
        elements: [{ id: "h", variableId: "headline" }],
        customFragment: {
          html: '<p data-hf-var="caption">x</p>',
          css: "p{color:var(--hf-brand)}",
        },
      },
    } as unknown as HfVideoClip
    const variable = (id: string) => ({
      id,
      type: "string" as const,
      label: id,
      default: "",
    })
    expect(
      findClipVariables(
        clip,
        ["headline", "caption", "brand", "bran", "other"].map(variable),
      ).map((item) => item.id),
    ).toEqual(["caption", "brand"])
  })
})
