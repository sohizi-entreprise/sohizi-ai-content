import { describe, expect, it } from "bun:test"
import { mergeDocumentContent } from "./document-merge"

const base = [
  "# Script",
  "",
  "Hook line.",
  "",
  "Setup line.",
  "",
  "Ending line.",
].join("\n")

describe("mergeDocumentContent", () => {
  it("keeps both sides when the user and Koli edit different parts", () => {
    const local = base.replace("Hook line.", "Hook line, sharper.")
    const remote = base.replace("Ending line.", "A new ending from Koli.")
    expect(mergeDocumentContent({ base, local, remote })).toBe(
      base
        .replace("Hook line.", "Hook line, sharper.")
        .replace("Ending line.", "A new ending from Koli."),
    )
  })

  it("prefers the user's text when both change the same line", () => {
    const local = base.replace("Setup line.", "User setup.")
    const remote = base.replace("Setup line.", "Koli setup.")
    expect(mergeDocumentContent({ base, local, remote })).toBe(local)
  })

  it("takes the remote copy when there are no local edits", () => {
    const remote = `${base}\n\nAppended by Koli.`
    expect(mergeDocumentContent({ base, local: base, remote })).toBe(remote)
  })

  it("keeps local edits when the remote copy did not change", () => {
    const local = `${base}\n\nTyped by the user.`
    expect(mergeDocumentContent({ base, local, remote: base })).toBe(local)
  })
})
