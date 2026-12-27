import { describe, expect, it } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import {
  KoliRefResolverProvider,
  MessageResponse,
  createKoliMarkdownSpecimen,
  splitKoliMarkdownBlocks,
} from "@sohizi/ui-v2"
import type { KoliRefData } from "@sohizi/ui-v2"

function render(markdown: string, refs?: Array<KoliRefData>) {
  const resolve = refs
    ? (key: string) =>
        refs.find((ref) => ref.slug === key || ref.id === key) ?? null
    : undefined
  return renderToStaticMarkup(
    <KoliRefResolverProvider resolve={resolve}>
      <MessageResponse mode="static">{markdown}</MessageResponse>
    </KoliRefResolverProvider>,
  )
}

const specimen = createKoliMarkdownSpecimen()
const specimenMarkdown = (id: string) => {
  const item = specimen
    .flatMap((group) => group.items)
    .find((entry) => entry.id === id)
  if (!item) throw new Error(`Missing specimen ${id}`)
  return item.markdown
}

describe("Koli markdown in chat", () => {
  it("keeps containers with blank lines in a single block", () => {
    const blocks = splitKoliMarkdownBlocks(
      [
        "Intro paragraph.",
        "",
        specimenMarkdown("beat"),
        "",
        "Outro paragraph.",
      ].join("\n"),
    ).filter((block) => block.trim())
    expect(blocks).toHaveLength(3)
    expect(blocks[1]).toContain(":::beat")
    expect(blocks[1]?.trimEnd().endsWith(":::")).toBe(true)
  })

  it("renders media, sources and palette", () => {
    const html = render(
      [
        specimenMarkdown("image"),
        specimenMarkdown("youtube"),
        specimenMarkdown("sources"),
        specimenMarkdown("palette"),
      ].join("\n\n"),
    )
    expect(html).toContain("/design-system/koli-markdown/lane-night.jpg")
    expect(html).toContain("Pudding Lane at night, the bakery glowing")
    expect(html).toContain("i.ytimg.com/vi/pmOKNpwqmZs")
    expect(html).toContain("youtube.com")
    expect(html).toContain("museumoflondon.org.uk")
    expect(html).toContain("Museum of London overview")
    expect(html).toContain("background-color:#D97B29")
    expect(html).toContain("Ember")
  })

  it("renders gallery tiles, grid columns and every properties layout", () => {
    const html = render(
      [
        specimenMarkdown("gallery"),
        specimenMarkdown("grid"),
        specimenMarkdown("properties"),
      ].join("\n\n"),
    )
    expect(html).toContain("grid-cols-3")
    expect(html).toContain("h-42.5")
    expect(html).toContain("col-span-2")
    expect(html).toMatch(/<strong[^>]*>Pudding Lane<\/strong>/)
    expect(html).toContain("auto-cols-fr")
    expect(html).toContain("w-40")
    expect(html).toContain("Why it matters")
  })

  it("renders callouts, timeline and inline badge, time and ref", () => {
    const html = render(
      [
        specimenMarkdown("callout"),
        specimenMarkdown("timeline"),
        specimenMarkdown("badge"),
        specimenMarkdown("time"),
        specimenMarkdown("ref"),
      ].join("\n\n"),
      [
        {
          id: "ent_farriner",
          slug: "char-thomas-farriner",
          type: "character",
          name: "Thomas Farriner",
          summary: "52",
        },
      ],
    )
    expect(html).toContain("bg-status-info-bg")
    expect(html).toContain("bg-status-success-bg")
    expect(html).toContain("bg-visual-still-bg")
    expect(html).toMatch(/<strong[^>]*>before<\/strong>/)
    expect(html).toContain("The spark on Pudding Lane")
    expect(html).toContain("no beat yet")
    expect(html).toContain("Approved")
    expect(html).toContain("0:28")
    expect(html).toContain("1:03")
    expect(html).toContain("Farriner")
    expect(html).toContain("line-through")
    expect(html).toContain("Character · 52")
  })

  it("renders bible entities with lifted media and compact voice and font", () => {
    const html = render(
      [
        specimenMarkdown("character"),
        specimenMarkdown("location"),
        specimenMarkdown("brand"),
        specimenMarkdown("voice"),
        specimenMarkdown("font"),
      ].join("\n\n"),
    )
    expect(html).toContain("Thomas Farriner")
    expect(html).toContain("stocky, broad shoulders")
    expect(html).toContain("/design-system/koli-markdown/baker.jpg")
    expect(html).toContain("Voice · voice_farriner")
    expect(html).toContain("Baritone, gravelly, weary · en-GB · 138 wpm")
    expect(html).toContain("Interior")
    expect(html).toContain("Playfair Display · 700 · 96 px")
    expect(html).toContain("#F1E6CF")
    expect(html).toContain("Narrator voice")
    expect(html).toContain("measured authority")
    expect(html).toContain("116 px")
  })

  it("renders beats with paired cues, shots with top-first layers, and prompts", () => {
    const html = render(
      [
        specimenMarkdown("character"),
        specimenMarkdown("beat"),
        specimenMarkdown("shot"),
        specimenMarkdown("prompt"),
      ].join("\n\n"),
    )
    expect(html).toContain("koli-beat-lines")
    expect(html).toContain("[low, close to the mic]")
    expect(html).toContain("At one in the morning, London was asleep.")
    expect(html).toContain("dlg_01 · 2.4s · on screen · small bakery room")
    expect(html).toContain("curious intrigue")

    expect(html).toContain("in · fade black 0.4s")
    expect(html).toContain("0:00 – 0:03 · 3.2s")
    expect(html).toContain("Eye level")
    expect(html).toContain("Slow push in")
    expect(html).toContain("35 mm")
    expect(html).toContain("2 · top first")
    const titleLayer = html.indexOf("s01_l2")
    const footageLayer = html.indexOf("s01_l1")
    expect(titleLayer).toBeGreaterThan(-1)
    expect(titleLayer).toBeLessThan(footageLayer)
    expect(html).toContain("2 September 1666")
    expect(html).toContain("headline title")

    expect(html).toContain("References attached")
    expect(html).toContain("Thomas Farriner")
  })

  it("renders music and sfx, and strips frontmatter", () => {
    const html = render(
      [
        specimenMarkdown("frontmatter"),
        specimenMarkdown("music"),
        specimenMarkdown("sfx"),
      ].join("\n\n"),
    )
    expect(html).not.toContain("great-fire-of-london-1666")
    expect(html).toContain("Embers and bells")
    expect(html).toContain("72 bpm")
    expect(html).toContain("low strings")
    expect(html).toContain("0:00 – 0:30 · 30s")
    expect(html).toContain("ambience")
    expect(html).toContain("0:00 · 6.5s")
  })

  it("leaves unknown directives and colon text as plain text", () => {
    const html = render(
      "Note:something stays. Times like 10:30 too.\n\n::unknown[x]",
    )
    expect(html).toContain("Note:something stays.")
    expect(html).toContain("10:30")
    expect(html).toContain("::unknown[x]")
  })
})
