import { z } from "zod"

export const listRevisionsSchema = z
  .object({
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .default(20)
      .describe("Maximum number of revision snapshots to return."),
  })
  .describe(
    "List saved revision snapshots for the current composition, ordered from newest to oldest.",
  )

export const restoreRevisionSchema = z
  .object({
    revisionNumber: z
      .number()
      .int()
      .min(1)
      .describe("The revisionNumber to restore the composition to."),
  })
  .describe(
    "Restore composition settings, tracks, and timeline clips to a specific historical revisionNumber, automatically recompiling, validating, and recording a new revision entry.",
  )

export type ListRevisionsInput = z.infer<typeof listRevisionsSchema>
export type RestoreRevisionInput = z.infer<typeof restoreRevisionSchema>
