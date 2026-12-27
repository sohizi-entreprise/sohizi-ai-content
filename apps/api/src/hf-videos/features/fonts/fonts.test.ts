import {
  afterAll,
  afterEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from "bun:test"
import * as storage from "@/features/media-engine/storage"
import * as assetsRepo from "../assets/repository"
import type { HfAssetRow } from "../requests/model"
import * as timelineRepo from "../timeline/service"
import {
  buildFontStorageKey,
  parseFontVariant,
  searchFontFamilies,
  type GoogleFontFamily,
} from "./model"
import * as fontsRepo from "./repository"
import { addFontToProject } from "./service"

const PROJECT_A = "11111111-1111-4111-8111-111111111111"
const PROJECT_B = "22222222-2222-4222-8222-222222222222"

const lora: GoogleFontFamily = {
  family: "Lora",
  version: "v37",
  category: "serif",
  menu: "http://fonts.gstatic.com/menu.woff2",
  files: {
    regular: "https://fonts.gstatic.com/lora-400.woff2",
    "700italic": "https://fonts.gstatic.com/lora-700i.woff2",
  },
}

const originalFetch = globalThis.fetch
const originalKey = process.env.GOOGLE_FONT_KEY

afterEach(() => {
  mock.restore()
})

afterAll(() => {
  globalThis.fetch = originalFetch
  if (originalKey === undefined) delete process.env.GOOGLE_FONT_KEY
  else process.env.GOOGLE_FONT_KEY = originalKey
})

describe("font list", () => {
  it("reads Google's variant names", () => {
    expect(parseFontVariant("regular")).toEqual({
      weight: 400,
      style: "normal",
    })
    expect(parseFontVariant("italic")).toEqual({ weight: 400, style: "italic" })
    expect(parseFontVariant("700italic")).toEqual({
      weight: 700,
      style: "italic",
    })
    expect(parseFontVariant("wide")).toBeNull()
  })

  it("searches by family name and pages the results", () => {
    const fonts = Array.from({ length: 35 }, (_, index) => ({
      ...lora,
      family: `Sans ${index}`,
    }))
    const first = searchFontFamilies([...fonts, lora], "sans", 1)
    expect(first.fonts).toHaveLength(30)
    expect(first.hasMore).toBe(true)
    expect(searchFontFamilies([...fonts, lora], "sans", 2)).toMatchObject({
      hasMore: false,
    })
    const [match] = searchFontFamilies([...fonts, lora], "LOR", 1).fonts
    expect(match?.previewUrl).toBe("https://fonts.gstatic.com/menu.woff2")
  })

  it("keeps every version and style in its own file", () => {
    expect(
      buildFontStorageKey(
        { family: "Playfair Display", version: "v40" },
        { weight: 700, style: "italic" },
      ),
    ).toBe("fonts/google/playfair-display/v40/700-italic.woff2")
  })
})

describe("adding a font", () => {
  it("copies the files once and reuses them for other projects", async () => {
    process.env.GOOGLE_FONT_KEY = "secret-key"
    globalThis.fetch = (async (input: RequestInfo | URL) =>
      String(input).includes("googleapis.com")
        ? Response.json({ items: [lora] })
        : new Response("font")) as typeof fetch

    let saved: fontsRepo.HfFontRow | null = null
    spyOn(fontsRepo, "findProjectFontAsset").mockResolvedValue(null)
    spyOn(fontsRepo, "findFont").mockImplementation(async () => saved)
    spyOn(fontsRepo, "saveFont").mockImplementation(async (values) => {
      saved = { id: "font-1", ...values } as fontsRepo.HfFontRow
      return saved
    })
    spyOn(timelineRepo, "getCompositionByProjectId").mockResolvedValue(null)
    spyOn(assetsRepo, "insertAsset").mockImplementation(
      async (values) => ({ id: "asset", ...values }) as unknown as HfAssetRow,
    )
    const upload = spyOn(storage, "uploadFromBuffer").mockImplementation(
      async (_buffer, key) =>
        ({ url: `https://cdn/${key}`, storageKey: key, size: 4 }) as Awaited<
          ReturnType<typeof storage.uploadFromBuffer>
        >,
    )

    const first = await addFontToProject(PROJECT_A, "Lora")
    const second = await addFontToProject(PROJECT_B, "Lora")

    expect(upload).toHaveBeenCalledTimes(2)
    expect(first.fontId).toBe("font-1")
    expect(second.fontId).toBe("font-1")
    expect(second.url).toBe(
      "https://cdn/fonts/google/lora/v37/400-normal.woff2",
    )
    // Deleting one project's asset must never delete the shared file.
    expect(second.storageKey).toBeNull()
  })

  it("refuses a family that Google doesn't list", async () => {
    spyOn(fontsRepo, "findProjectFontAsset").mockResolvedValue(null)
    await expect(addFontToProject(PROJECT_A, "Nope")).rejects.toThrow(
      "not found",
    )
  })
})
