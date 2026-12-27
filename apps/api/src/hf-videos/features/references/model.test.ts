import { describe, expect, it } from "bun:test"
import { buildReferenceSlug, uniqueReferenceSlug } from "./model"

describe("reference slugs", () => {
  it("combines the type abbreviation with a slugified name", () => {
    expect(buildReferenceSlug("character", "Steve Jobs")).toBe(
      "char-steve-jobs",
    )
    expect(buildReferenceSlug("object", "Apple I Computer")).toBe(
      "obj-apple-i-computer",
    )
    expect(buildReferenceSlug("location", "Los Altos Family Garage")).toBe(
      "loc-los-altos-family-garage",
    )
    expect(buildReferenceSlug("brand", "Apple Computer Co.")).toBe(
      "brand-apple-computer-co",
    )
    expect(buildReferenceSlug("voice", "Narrator")).toBe("voice-narrator")
    expect(buildReferenceSlug("font", "Playfair Display")).toBe(
      "font-playfair-display",
    )
  })

  it("appends a numeric suffix when the slug is already taken in the project", () => {
    expect(
      uniqueReferenceSlug("character", "Steve Jobs", ["char-steve-jobs"]),
    ).toBe("char-steve-jobs-2")
    expect(
      uniqueReferenceSlug("character", "Steve Jobs", [
        "char-steve-jobs",
        "char-steve-jobs-2",
      ]),
    ).toBe("char-steve-jobs-3")
  })
})
