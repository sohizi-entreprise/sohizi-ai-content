import { describe, expect, it } from "bun:test"
import { BadRequest } from "@/features/error"
import { replaceDocumentText } from "./service"

describe("replaceDocumentText", () => {
  it("rejects an ambiguous replacement unless replaceAll is set", () => {
    expect(() => replaceDocumentText("alpha alpha", "alpha", "beta")).toThrow(
      BadRequest,
    )
    expect(replaceDocumentText("alpha alpha", "alpha", "beta", true)).toBe(
      "beta beta",
    )
  })
})
