import { db } from "@/db"
import { hfArtifacts } from "@/db/schema"
import { eq } from "drizzle-orm"
import type { HfArtifactMetadata, HfArtifactRow } from "./model"

export async function getHfArtifactById(
  artifactId: string,
): Promise<HfArtifactRow | null> {
  const [artifact] = await db
    .select()
    .from(hfArtifacts)
    .where(eq(hfArtifacts.id, artifactId))
    .limit(1)
  return artifact ?? null
}

export async function insertHfArtifactsBatch(
  rows: ReadonlyArray<{
    projectId: string
    conversationId?: string | null
    type: string
    metadata: HfArtifactMetadata
    data: Record<string, unknown>
  }>,
): Promise<string[]> {
  if (rows.length === 0) return []
  const inserted = await db
    .insert(hfArtifacts)
    .values(
      rows.map((row) => ({
        projectId: row.projectId,
        conversationId: row.conversationId ?? null,
        type: row.type,
        metadata: row.metadata,
        data: row.data,
      })),
    )
    .returning({ id: hfArtifacts.id })

  return inserted.map((r) => r.id)
}
