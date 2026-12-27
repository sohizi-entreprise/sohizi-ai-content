import { db } from "@/db"
import { hfAssets } from "@/db/schema"
import { and, desc, eq, sql } from "drizzle-orm"
import type { HfAssetRow } from "../requests/model"
import type { HfAssetProvider, HfAssetView } from "./model"

type NewAsset = typeof hfAssets.$inferInsert

export function toAssetView(row: HfAssetRow): HfAssetView {
  const { aiAnalysisMetadata: _analysis, requestId: _requestId, ...view } = row
  return view
}

export async function listProjectAssets(
  projectId: string,
): Promise<HfAssetView[]> {
  const rows = await db
    .select()
    .from(hfAssets)
    .where(eq(hfAssets.projectId, projectId))
    .orderBy(desc(hfAssets.createdAt))
  return rows.map(toAssetView)
}

export async function getProjectAsset(
  projectId: string,
  assetId: string,
): Promise<HfAssetRow | null> {
  const [row] = await db
    .select()
    .from(hfAssets)
    .where(and(eq(hfAssets.projectId, projectId), eq(hfAssets.id, assetId)))
    .limit(1)
  return row ?? null
}

export async function findAssetByStorageKey(
  projectId: string,
  storageKey: string,
): Promise<HfAssetRow | null> {
  const [row] = await db
    .select()
    .from(hfAssets)
    .where(
      and(
        eq(hfAssets.projectId, projectId),
        eq(hfAssets.storageKey, storageKey),
      ),
    )
    .limit(1)
  return row ?? null
}

export async function findAssetByExternalId(
  projectId: string,
  provider: HfAssetProvider,
  externalId: string,
): Promise<HfAssetRow | null> {
  const [row] = await db
    .select()
    .from(hfAssets)
    .where(
      and(
        eq(hfAssets.projectId, projectId),
        sql`${hfAssets.attribution}->>'provider' = ${provider}`,
        sql`${hfAssets.attribution}->>'externalId' = ${externalId}`,
      ),
    )
    .limit(1)
  return row ?? null
}

export async function insertAsset(values: NewAsset): Promise<HfAssetRow> {
  const [row] = await db.insert(hfAssets).values(values).returning()
  if (!row) throw new Error("Failed to insert hf_assets row")
  return row
}
