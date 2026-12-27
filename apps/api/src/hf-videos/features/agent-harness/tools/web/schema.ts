import { z } from "zod"

export const webSearchSchema = z
  .object({
    query: z
      .string()
      .min(1)
      .describe(
        "The live web search query (facts, brands, topics, references).",
      ),
    includeImages: z
      .boolean()
      .default(true)
      .describe("Whether to include discovered image URLs in search results."),
  })
  .describe(
    "Search the live web for up-to-date information, facts, brand guidelines, or reference image URLs.",
  )

export const webExtractSchema = z
  .object({
    urls: z
      .array(z.string().url())
      .min(1)
      .max(10)
      .describe("One to ten web page URLs to extract."),
    query: z
      .string()
      .optional()
      .describe(
        "Optional query intent used to prioritize and rerank relevant passages from the extracted pages.",
      ),
    includeImages: z
      .boolean()
      .default(true)
      .describe(
        "Whether to parse and return discovered image preview URLs from the extracted page content.",
      ),
  })
  .describe(
    "Extract full webpage content as clean Markdown along with discovered image preview URLs.",
  )

export type WebSearchInput = z.infer<typeof webSearchSchema>
export type WebExtractInput = z.infer<typeof webExtractSchema>
