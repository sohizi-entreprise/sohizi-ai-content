import { db } from "@/db"
import { hfAssets, hfFonts } from "@/db/schema"
import { and, eq } from "drizzle-orm"
import type { HfAssetRow } from "../requests/model"
import type { HfFontSource, HfProjectFont } from "./model"

export type HfFontRow = typeof hfFonts.$inferSelect

export async function findFont(
  source: HfFontSource,
  family: string,
  version: string,
): Promise<HfFontRow | null> {
  const [row] = await db
    .select()
    .from(hfFonts)
    .where(
      and(
        eq(hfFonts.source, source),
        eq(hfFonts.family, family),
        eq(hfFonts.version, version),
      ),
    )
    .limit(1)
  return row ?? null
}

/** Another server may save the same font first; its row then wins. */
export async function saveFont(
  values: typeof hfFonts.$inferInsert,
): Promise<HfFontRow> {
  const [created] = await db
    .insert(hfFonts)
    .values(values)
    .onConflictDoNothing()
    .returning()
  const row =
    created ?? (await findFont(values.source, values.family, values.version))
  if (!row) throw new Error("Failed to save hf_fonts row")
  return row
}

export async function findProjectFontAsset(
  projectId: string,
  family: string,
): Promise<HfAssetRow | null> {
  const [row] = await db
    .select({ asset: hfAssets })
    .from(hfAssets)
    .innerJoin(hfFonts, eq(hfFonts.id, hfAssets.fontId))
    .where(and(eq(hfAssets.projectId, projectId), eq(hfFonts.family, family)))
    .limit(1)
  return row?.asset ?? null
}

export async function listProjectFonts(
  projectId: string,
): Promise<HfProjectFont[]> {
  return db
    .select({ family: hfFonts.family, files: hfFonts.files })
    .from(hfAssets)
    .innerJoin(hfFonts, eq(hfFonts.id, hfAssets.fontId))
    .where(eq(hfAssets.projectId, projectId))
}
