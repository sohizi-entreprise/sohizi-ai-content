import { describe, expect, it } from "bun:test"
import {
  buildAskKoliSelectionPrompt,
  buildSelectionPrompt,
  parseSelectionPrompt,
} from "./document-selection-prompt"

const selection = {
  title: "Script",
  quote: "grain + vignette.",
  documentType: "script" as const,
}

describe("document selection prompts", () => {
  it("round-trips a preset prompt into the selection and its instruction", () => {
    const prompt = buildSelectionPrompt(
      selection,
      "Rewrite this selected passage using simpler, plainer words.",
    )
    expect(prompt).toBe(
      'In the script document, Rewrite this selected passage using simpler, plainer words.\n\n> "grain + vignette."',
    )
    expect(parseSelectionPrompt(prompt)).toEqual({
      selection: { title: "Script", quote: selection.quote },
      request: "Rewrite this selected passage using simpler, plainer words.",
    })
  })

  it("round-trips an Ask Koli prompt into the selection and the user's request", () => {
    const prompt = buildAskKoliSelectionPrompt(
      selection,
      "Make the fire feel faster here",
    )
    expect(parseSelectionPrompt(prompt)).toEqual({
      selection: { title: "Script", quote: selection.quote },
      request: "Make the fire feel faster here",
    })
  })

  it("parses messages saved before documents were referred to by type", () => {
    const saved = `In the script document ("Masutatsu Ōyama — 10-Second Story Script"), Rewrite this selected passage using simpler, plainer words.\n\n> "ain + vignette."`
    expect(parseSelectionPrompt(saved)?.selection).toEqual({
      title: "Masutatsu Ōyama — 10-Second Story Script",
      quote: "ain + vignette.",
    })
  })

  it("leaves ordinary messages alone", () => {
    expect(parseSelectionPrompt("Make it darker")).toBeNull()
  })
})
