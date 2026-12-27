import { describe, expect, it } from "bun:test"
import {
  getAssetCredit,
  getStockFilterOptions,
  getStockSource,
} from "./asset-credit"
import {
  buildAssetSections,
  countAssets,
  getVisibleSections,
} from "./asset-sections"
import { getUploadContentType, getUploadProblem } from "./asset-upload"
import {
  FIELD_PATTERNS,
  REFERENCE_FIELDS,
  buildReferenceAttributes,
} from "./reference-form"
import { getTabAfterClose, isDocumentTab } from "./right-panel-tab"
import type { HfAsset, HfAssetType, HfReference } from "@/shared/api"

const MB = 1024 * 1024

function asset(id: string, type: HfAssetType): HfAsset {
  return {
    id,
    name: id,
    type,
    source: "user_uploaded",
    usage: null,
    url: `https://cdn/${id}`,
    metadata: {},
    attribution: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  }
}

const reference: HfReference = {
  id: "r",
  type: "location",
  name: "Harbour",
  slug: "harbour",
  description: null,
  attributes: { setting: "exterior" },
  assetId: "photo",
  imageUrl: null,
}

describe("asset sections", () => {
  const sections = buildAssetSections(
    [asset("photo", "image"), asset("cat", "gif"), asset("clip", "video")],
    [reference],
  )

  it("puts GIFs with images and counts everything shown", () => {
    const images = sections.find((section) => section.kind === "images")
    expect(images?.items.map((item) => item.id)).toEqual(["photo", "cat"])
    expect(countAssets(sections)).toBe(4)
  })

  it("hides empty sections under All, in a fixed order", () => {
    const kinds = getVisibleSections(sections, "all").map(
      (section) => section.kind,
    )
    expect(kinds).toEqual(["references", "images", "video"])
  })

  it("shows one section for a filter, or none when it is empty", () => {
    expect(getVisibleSections(sections, "video")).toHaveLength(1)
    expect(getVisibleSections(sections, "audio")).toHaveLength(0)
  })
})

describe("right panel tabs", () => {
  it("doesn't treat Assets as a document", () => {
    expect(isDocumentTab("assets")).toBe(false)
    expect(isDocumentTab("script")).toBe(true)
  })

  it("falls back to what is still open when the active tab closes", () => {
    const open = { openDocumentTabs: ["script"] as const, assetsTabOpen: true }
    expect(
      getTabAfterClose({ ...open, closing: "assets", active: "assets" }),
    ).toBe("script")
    expect(
      getTabAfterClose({ ...open, closing: "script", active: "script" }),
    ).toBe("assets")
    expect(
      getTabAfterClose({
        openDocumentTabs: [],
        assetsTabOpen: true,
        closing: "assets",
        active: "assets",
      }),
    ).toBe("video")
  })

  it("keeps the active tab when another one closes", () => {
    expect(
      getTabAfterClose({
        openDocumentTabs: ["script"],
        assetsTabOpen: true,
        closing: "script",
        active: "assets",
      }),
    ).toBe("assets")
  })
})

describe("attribution", () => {
  it("credits the author, source and licence for Creative Commons sounds", () => {
    const labels = getAssetCredit({
      provider: "freesound",
      externalId: "1",
      author: "bob",
      license: "CC BY 4.0",
    }).map((part) => part.label)
    expect(labels).toEqual(["bob", "Freesound", "CC BY 4.0"])
  })

  it("names KLIPY in the search box and beside its results", () => {
    for (const type of ["gif", "sticker", "clip"] as const) {
      expect(getStockSource(type)).toMatchObject({
        searchPlaceholder: "Search KLIPY",
        creditLabel: "Powered by KLIPY",
      })
    }
    expect(getStockSource("image").creditLabel).toBe("Provided by Pixabay")
  })

  it("offers filters for images and videos only", () => {
    const values = (type: "image" | "video" | "gif") =>
      getStockFilterOptions(type).map((option) => option.value)
    expect(values("image")).toEqual(["all", "photo", "illustration", "vector"])
    expect(values("video")).toEqual(["all", "film", "animation"])
    expect(values("gif")).toEqual([])
  })
})

describe("uploads", () => {
  it("checks size and type before sending", () => {
    expect(
      getUploadProblem("image", { name: "a.PNG", size: 10 * MB }),
    ).toBeNull()
    expect(
      getUploadProblem("image", { name: "a.png", size: 10 * MB + 1 }),
    ).toContain("10 MB")
    expect(
      getUploadProblem("audio", { name: "a.mp3", size: 250 * MB + 1 }),
    ).toContain("250 MB")
    expect(getUploadProblem("image", { name: "a.svg", size: 1 })).toContain(
      "isn't supported",
    )
  })

  it("names M4A files the way the API expects", () => {
    expect(getUploadContentType("audio", "voice.m4a")).toBe("audio/mp4")
  })
})

describe("reference form", () => {
  it("turns text into numbers and lists, and uses defaults", () => {
    expect(
      buildReferenceAttributes("voice", {
        locale: "en-US",
        accent: "Kenyan",
        timbre: "warm, , raspy ",
        cadence: "calm",
        entity: " ",
      }),
    ).toEqual({
      gender: "female",
      age: "adult",
      locale: "en-US",
      accent: "Kenyan",
      pitch: "mid",
      timbre: ["warm", "raspy"],
      wpm: 150,
      cadence: "calm",
    })
  })

  it("gives every menu a valid default", () => {
    for (const fields of Object.values(REFERENCE_FIELDS)) {
      for (const field of fields.filter((item) => item.input === "select")) {
        const values = field.options?.map((option) => option.value)
        expect(values).toContain(field.defaultValue ?? "")
      }
    }
  })

  it("accepts hex colors only", () => {
    const colors = new RegExp(`^(?:${FIELD_PATTERNS.colors})$`, "v")
    expect(colors.test("#FF6A14, #0b0a09")).toBe(true)
    expect(colors.test("orange")).toBe(false)
    expect(colors.test("#FF6A14,")).toBe(false)
  })
})
