import { z } from "zod"

export const getArtifactSchema = z
  .object({
    artifactId: z
      .uuid()
      .describe(
        "The UUID of the stored artifact to retrieve (for example from a truncated tool output or analysis result).",
      ),
  })
  .describe(
    "Read the full payload of a stored project artifact by its artifactId. Artifacts expire 24 hours after they are saved.",
  )

export type GetArtifactInput = z.infer<typeof getArtifactSchema>
