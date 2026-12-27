import type { TokenUsage } from "@/type"

export type SummarizerInput = {
  transcript: string
  todosSummary: string
  openTasksSummary: string
  abortSignal: AbortSignal
}

export type SummarizerOutput = {
  summary: string
  usage?: TokenUsage
}

export type StepSummarizerFn = (
  input: SummarizerInput,
) => Promise<SummarizerOutput | null>

export const STEP_SUMMARIZER_SYSTEM_PROMPT = `You compress the middle steps of an autonomous video-production agent's working history so it can continue without losing state.

Rules:
- Keep EVERY concrete identifier verbatim: scene IDs (sc_01), beat IDs (b_hook), shot IDs (s01), clipKeys, track indices, document types/revisions, requestIds, assetIds, artifactIds, and URLs.
- Summarize what has already been read, written, or delegated, and any errors or blockers encountered.
- Do not repeat content that is already stored in project documents or the timeline; cite the record IDs instead.
- Return concise plain markdown bullet points only, with no meta commentary.`
