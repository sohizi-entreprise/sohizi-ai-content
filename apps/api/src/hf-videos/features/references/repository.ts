import { db } from "@/db"
import { hfAssets, hfReferences } from "@/db/schema"
import { and, asc, eq } from "drizzle-orm"
import type { HfReferenceSummary } from "./model"

export async function listProjectReferences(
  projectId: string,
): Promise<HfReferenceSummary[]> {
  const rows = await db
    .select({
      id: hfReferences.id,
      type: hfReferences.type,
      name: hfReferences.name,
      slug: hfReferences.slug,
      description: hfReferences.description,
      attributes: hfReferences.attributes,
      assetId: hfReferences.assetId,
      assetType: hfAssets.type,
      assetUrl: hfAssets.url,
    })
    .from(hfReferences)
    .leftJoin(
      hfAssets,
      and(
        eq(hfAssets.id, hfReferences.assetId),
        eq(hfAssets.projectId, hfReferences.projectId),
      ),
    )
    .where(eq(hfReferences.projectId, projectId))
    .orderBy(asc(hfReferences.createdAt))

  return rows.map(({ assetType, assetUrl, ...reference }) => ({
    ...reference,
    imageUrl: assetType === "image" ? assetUrl : null,
  }))
}

export async function insertReference(
  values: typeof hfReferences.$inferInsert,
): Promise<typeof hfReferences.$inferSelect> {
  const [row] = await db.insert(hfReferences).values(values).returning()
  if (!row) throw new Error("Failed to insert hf_references row")
  return row
}
