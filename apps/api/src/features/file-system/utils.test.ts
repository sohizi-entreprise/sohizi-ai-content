import { describe, expect, it } from "bun:test"
import {
  fileNodePathCandidates,
  MAX_FILE_NODE_NAME_LENGTH,
  normalizeAssetFileNodeName,
  normalizeFileNodeName,
} from "./utils"

describe("normalizeFileNodeName", () => {
  it("keeps the final extension in a single ltree label", () => {
    expect(normalizeFileNodeName("Photo.PNG", false)).toBe("photo_png")
    expect(normalizeFileNodeName("report.final.pdf", false)).toBe(
      "report-final_pdf",
    )
    expect(normalizeFileNodeName("archive.tar.gz", false)).toBe(
      "archive-tar_gz",
    )
  })

  it("preserves the current naming rule without an extension", () => {
    expect(normalizeFileNodeName("Read Me", false)).toBe("read-me")
    expect(normalizeFileNodeName(".env", false)).toBe("-env")
    expect(normalizeFileNodeName("photos.final", true)).toBe("photos-final")
  })

  it("is stable when applied more than once", () => {
    const name = normalizeFileNodeName("report.final.pdf", false)
    expect(normalizeFileNodeName(name, false)).toBe(name)
  })
})

describe("normalizeAssetFileNodeName", () => {
  const longName = `${"a-very-long-provider-generated-name-".repeat(3)}.png`

  it("leaves names that already fit untouched", () => {
    expect(normalizeAssetFileNodeName("Photo.PNG")).toBe("photo_png")
  })

  it("shortens long names to the column limit and keeps the extension", () => {
    const name = normalizeAssetFileNodeName(longName)
    expect(longName.length).toBeGreaterThan(MAX_FILE_NODE_NAME_LENGTH)
    expect(name.length).toBeLessThanOrEqual(MAX_FILE_NODE_NAME_LENGTH)
    expect(name.endsWith("_png")).toBe(true)
  })

  it("keeps different long names distinct", () => {
    const first = normalizeAssetFileNodeName(`${longName.slice(0, -4)}-1.png`)
    const second = normalizeAssetFileNodeName(`${longName.slice(0, -4)}-2.png`)
    expect(first).not.toBe(second)
  })

  it("is stable when applied more than once", () => {
    const name = normalizeAssetFileNodeName(longName)
    expect(normalizeAssetFileNodeName(name)).toBe(name)
  })
})

it("looks up exact, new, then legacy paths", () => {
  expect(fileNodePathCandidates(["root", "report.final.pdf"])).toEqual([
    "root.report.final.pdf",
    "root.report-final_pdf",
    "root.report-final-pdf",
  ])
})
