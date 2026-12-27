import { describe, expect, it } from "bun:test"
import {
  describeVersionPreview,
  formatVersionDay,
  groupDocumentVersions,
} from "./document-versions"
import type { HfDocumentVersionSummary } from "@/shared/api"

const now = new Date(2026, 11, 19, 15, 0)

function version(
  id: string,
  date: Date,
  overrides: Partial<HfDocumentVersionSummary> = {},
): HfDocumentVersionSummary {
  return {
    id,
    documentId: "doc",
    revision: 1,
    author: "user",
    source: "edit",
    createdAt: date.toISOString(),
    updatedAt: date.toISOString(),
    ...overrides,
  }
}

describe("document versions", () => {
  it("labels today and yesterday", () => {
    expect(formatVersionDay(new Date(2026, 11, 19, 9).toISOString(), now)).toBe(
      "Today",
    )
    expect(
      formatVersionDay(new Date(2026, 11, 18, 23).toISOString(), now),
    ).toBe("Yesterday")
  })

  it("groups versions by day and marks only the newest as latest", () => {
    const groups = groupDocumentVersions(
      [
        version("a", new Date(2026, 11, 19, 14, 32)),
        version("b", new Date(2026, 11, 19, 13, 10), { author: "koli" }),
        version("c", new Date(2026, 11, 18, 18, 20), { source: "restore" }),
      ],
      now,
    )
    expect(groups.map((group) => group.label)).toEqual(["Today", "Yesterday"])
    expect(
      groups[0]?.versions.map((v) => [v.id, v.time, v.kind, v.latest]),
    ).toEqual([
      ["a", "14:32", "user", true],
      ["b", "13:10", "koli", false],
    ])
    expect(groups[1]?.versions[0]?.kind).toBe("restore")
  })

  it("describes the version being previewed", () => {
    expect(
      describeVersionPreview(
        version("b", new Date(2026, 11, 19, 11, 4), { author: "koli" }),
        now,
      ),
    ).toEqual({
      title: "Viewing Today, 11:04",
      detail: "Made by Koli · Read only",
    })
  })
})
