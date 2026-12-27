import { describe, expect, test } from "bun:test"
import { MarkdownManager } from "@tiptap/markdown"
import {
  createKoliMarkdownSpecimen,
  koliMarkdownSpecimenDocument,
} from "@sohizi/ui-v2"
import { documentEditorExtensions } from "./model/editor-extensions"
import { setFrontmatterField } from "./model/frontmatter"
import type { JSONContent } from "@tiptap/core"

const manager = new MarkdownManager({
  extensions: documentEditorExtensions,
  markedOptions: { gfm: true },
})

const specimen = createKoliMarkdownSpecimen()

function specimenMarkdown(id: string): string {
  for (const group of specimen) {
    const item = group.items.find((entry) => entry.id === id)
    if (item) return item.markdown
  }
  throw new Error(`Unknown specimen ${id}`)
}

function roundTrip(markdown: string): string {
  return manager.serialize(manager.parse(markdown))
}

function topTypes(markdown: string): Array<string | undefined> {
  return (manager.parse(markdown).content ?? []).map((node) => node.type)
}

function findNode(node: JSONContent, type: string): JSONContent | undefined {
  if (node.type === type) return node
  for (const child of node.content ?? []) {
    const found = findNode(child, type)
    if (found) return found
  }
  return undefined
}

const ITEM_NODES: Record<string, string> = {
  frontmatter: "koliFrontmatter",
  "generic-frontmatter": "koliFrontmatter",
  image: "koliImage",
  video: "koliVideo",
  audio: "koliAudio",
  youtube: "koliYoutube",
  sources: "koliSources",
  palette: "koliPalette",
  gallery: "koliGallery",
  grid: "koliGrid",
  properties: "koliProperties",
  callout: "koliCallout",
  timeline: "koliTimeline",
  badge: "koliBadge",
  time: "koliTime",
  ref: "koliRef",
  character: "koliCharacter",
  location: "koliLocation",
  object: "koliObject",
  brand: "koliBrand",
  voice: "koliVoice",
  font: "koliFont",
  beat: "koliBeat",
  shot: "koliShot",
  prompt: "koliPrompt",
  music: "koliMusic",
  sfx: "koliSfx",
}

describe("Koli markdown editor nodes", () => {
  for (const group of specimen) {
    for (const item of group.items) {
      test(`parses and round-trips ${item.id}`, () => {
        const doc = manager.parse(item.markdown)
        const type = ITEM_NODES[item.id]
        expect(type).toBeDefined()
        expect(findNode(doc, type)).toBeDefined()

        const once = manager.serialize(doc)
        expect(roundTrip(once)).toBe(once)
        expect(manager.parse(once)).toEqual(doc)
      })
    }
  }

  test("round-trips the whole specimen document", () => {
    const markdown = koliMarkdownSpecimenDocument(specimen)
    const doc = manager.parse(markdown)
    expect(manager.serialize(doc)).toBe(markdown)
  })

  test("keeps canonical leaf, list and container markdown unchanged", () => {
    const samples = [
      '::image[A red bicycle]{src="https://example.com/bike.jpg"}',
      [
        ":::palette",
        "- #1A1A1A | Background noir",
        "- #C4A574 | Muted tan/sand-gold",
        ":::",
      ].join("\n"),
      [':::callout{type="tip"}', "The note goes **here**.", ":::"].join("\n"),
      'Approved :badge[Approved]{color="success"} at :time[28].',
    ]
    for (const sample of samples) expect(roundTrip(sample)).toBe(sample)
  })

  test("pairs a cue with the line below it inside a beat", () => {
    const doc = manager.parse(specimenMarkdown("beat"))
    const beat = findNode(doc, "koliBeat")
    const cue = beat && findNode(beat, "koliCue")
    expect(cue?.attrs?.label).toBeTruthy()
    expect(cue?.content?.length).toBeGreaterThan(0)
  })

  test("lifts shot preview and layers into attributes, bottom to top", () => {
    const doc = manager.parse(specimenMarkdown("shot"))
    const shot = findNode(doc, "koliShot")
    expect(shot?.attrs?.preview).toMatchObject({ kind: "image" })
    const layers = shot?.attrs?.layers as Array<{ attributes: { id: string } }>
    expect(layers.map((layer) => layer.attributes.id)).toEqual([
      "s01_l1",
      "s01_l2",
    ])
    expect(findNode(shot ?? {}, "koliImage")).toBeUndefined()
  })

  test("lifts entity reference images and keeps voices in the body", () => {
    const doc = manager.parse(specimenMarkdown("character"))
    const character = findNode(doc, "koliCharacter")
    expect((character?.attrs?.media as Array<unknown>).length).toBeGreaterThan(
      0,
    )
    expect(findNode(character ?? {}, "koliImage")).toBeUndefined()
  })

  test("keeps gallery and grid children", () => {
    expect(topTypes(specimenMarkdown("gallery"))).toContain("koliGallery")
    const grid = findNode(manager.parse(specimenMarkdown("grid")), "koliGrid")
    expect(grid?.content?.every((child) => child.type === "koliCol")).toBe(true)
    expect(roundTrip(specimenMarkdown("grid"))).toContain("::::grid")
  })

  test("only reads frontmatter at the top of the document", () => {
    expect(topTypes("Intro\n\n---\na: b\n---")).not.toContain("koliFrontmatter")
  })

  test("leaves unknown directives as text", () => {
    const markdown = '::unknown[x]{a="b"}\n\nRatio 16:9 at 10:30.'
    expect(topTypes(markdown)).toEqual(["paragraph", "paragraph"])
  })

  test("edits one frontmatter field and keeps the rest", () => {
    const yaml = "title: Old\nfps: 30\nlook:\n  contrast: warm # keep\n"
    const next = setFrontmatterField(
      setFrontmatterField(yaml, ["look", "contrast"], "cool"),
      ["fps", ""].slice(0, 1),
      "24",
    )
    expect(next).toContain("fps: 24")
    expect(next).toContain("contrast: cool # keep")
    expect(next).toContain("title: Old")
  })
})
