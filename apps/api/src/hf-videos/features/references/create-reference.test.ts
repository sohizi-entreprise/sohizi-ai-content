import { afterEach, describe, expect, it, mock, spyOn } from "bun:test"
import * as assetsRepo from "../assets/repository"
import type { HfAssetRow } from "../requests/model"
import { createReferenceSchema } from "./model"
import * as referencesRepo from "./repository"
import { createProjectReference } from "./service"

const PROJECT = "11111111-1111-4111-8111-111111111111"
const ASSET = "33333333-3333-4333-8333-333333333333"

const location = createReferenceSchema.parse({
  type: "location",
  name: "Old Harbour",
  assetId: ASSET,
  attributes: { setting: "exterior" },
})

afterEach(() => {
  mock.restore()
})

function mockAsset(asset: Partial<HfAssetRow> | null) {
  spyOn(assetsRepo, "getProjectAsset").mockResolvedValue(
    asset as HfAssetRow | null,
  )
  spyOn(referencesRepo, "listProjectReferences").mockResolvedValue([])
  return spyOn(referencesRepo, "insertReference").mockImplementation(
    async (values) =>
      ({ id: "ref", description: null, ...values }) as Awaited<
        ReturnType<typeof referencesRepo.insertReference>
      >,
  )
}

describe("createReferenceSchema", () => {
  it("checks attributes against the reference type", () => {
    const parse = (type: string, attributes: unknown) =>
      createReferenceSchema.safeParse({
        type,
        name: "Name",
        assetId: ASSET,
        attributes,
      }).success
    expect(parse("brand", { colors: ["#FF6A14"] })).toBe(true)
    expect(parse("brand", { colors: ["orange"] })).toBe(false)
    expect(parse("brand", { setting: "interior" })).toBe(false)
    expect(parse("font", { size: 48, weight: 400, width: "normal" })).toBe(true)
    expect(parse("font", { size: 48, weight: 4000, width: "normal" })).toBe(
      false,
    )
    expect(parse("spaceship", {})).toBe(false)
  })

  it("needs a name and a real asset id", () => {
    expect(
      createReferenceSchema.safeParse({ ...location, name: "  " }).success,
    ).toBe(false)
    expect(
      createReferenceSchema.safeParse({ ...location, assetId: "x" }).success,
    ).toBe(false)
  })
})

describe("createProjectReference", () => {
  it("links the asset and takes its source and picture", async () => {
    mockAsset({ id: ASSET, type: "image", source: "stock", url: "https://a" })
    const reference = await createProjectReference(PROJECT, location)
    expect(reference).toMatchObject({ assetId: ASSET, imageUrl: "https://a" })
    expect(reference.slug.length).toBeGreaterThan(0)
  })

  it("refuses an asset from another project", async () => {
    const insert = mockAsset(null)
    await expect(createProjectReference(PROJECT, location)).rejects.toThrow(
      "from this project",
    )
    expect(insert).not.toHaveBeenCalled()
  })

  it("refuses the wrong kind of asset", async () => {
    const insert = mockAsset({ id: ASSET, type: "audio", source: "stock" })
    await expect(createProjectReference(PROJECT, location)).rejects.toThrow(
      "needs an image",
    )
    expect(insert).not.toHaveBeenCalled()
  })
})
