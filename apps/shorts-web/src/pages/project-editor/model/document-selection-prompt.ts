import { DOCUMENT_TYPE_LABELS } from "./use-project-documents"
import type { DocumentSelectionContext } from "./use-project-documents"

export interface ParsedSelectionPrompt {
  selection: { title: string; quote: string }
  request: string
}

const ASK_KOLI_LEAD = "for this selected passage:"

// Koli reads this text as-is, so the wording is part of the agent contract.
const SELECTION_PROMPT_REGEX =
  /^In the (\w+) document(?: \("(.*?)"\))?, ([\s\S]*?)\n\n> "([\s\S]*?)"(?:\n\n([\s\S]*))?$/

export function buildSelectionPrompt(
  selection: DocumentSelectionContext,
  instruction: string,
): string {
  return `In the ${selection.documentType} document, ${instruction}\n\n> "${selection.quote}"`
}

export function buildAskKoliSelectionPrompt(
  selection: DocumentSelectionContext,
  request: string,
): string {
  return `${buildSelectionPrompt(selection, ASK_KOLI_LEAD)}\n\n${request}`
}

export function parseSelectionPrompt(
  message: string,
): ParsedSelectionPrompt | null {
  const match = SELECTION_PROMPT_REGEX.exec(message)
  if (!match) return null
  const [
    ,
    documentType = "",
    quotedTitle = "",
    lead = "",
    quote = "",
    trailing = "",
  ] = match
  const request = lead.trim() === ASK_KOLI_LEAD ? trailing.trim() : lead.trim()
  const typeLabel =
    documentType in DOCUMENT_TYPE_LABELS
      ? DOCUMENT_TYPE_LABELS[documentType as keyof typeof DOCUMENT_TYPE_LABELS]
      : documentType
  return {
    selection: {
      title: quotedTitle.trim() || typeLabel,
      quote,
    },
    request,
  }
}
