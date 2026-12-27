import { db } from "@/db"
import {
  hfCompositions,
  hfDocuments,
  hfTemplates,
  hfVideoClips,
  hfVideoProjects,
  hfVideoTracks,
} from "@/db/schema"
import { desc, eq, inArray, sql } from "drizzle-orm"
import { DEFAULT_TRACKS, type NewComposition } from "../timeline/model"
import type {
  HfProjectBundle,
  HfProjectListItem,
  HfProjectPatch,
  HfProjectRow,
  HfTemplateRow,
  NewProject,
} from "./model"
import { recordDocumentVersion } from "../documents/repository"
import type { HfDocumentRow } from "../documents/model"

export async function listProjects(
  organizationId: string,
): Promise<HfProjectListItem[]> {
  const rows = await db
    .select({
      project: hfVideoProjects,
      compositionId: hfCompositions.id,
      aspectRatio: hfCompositions.aspectRatio,
      durationSeconds: hfCompositions.durationSeconds,
      lintSummary: hfCompositions.lintSummary,
    })
    .from(hfVideoProjects)
    .leftJoin(hfCompositions, eq(hfCompositions.projectId, hfVideoProjects.id))
    .where(eq(hfVideoProjects.organizationId, organizationId))
    .orderBy(desc(hfVideoProjects.updatedAt))

  if (rows.length === 0) return []

  const compositionIds = rows.flatMap((row) =>
    row.compositionId ? [row.compositionId] : [],
  )

  const counts =
    compositionIds.length > 0
      ? await db
          .select({
            compositionId: hfVideoClips.compositionId,
            count: sql<number>`count(*)::int`,
          })
          .from(hfVideoClips)
          .where(inArray(hfVideoClips.compositionId, compositionIds))
          .groupBy(hfVideoClips.compositionId)
      : []

  const countMap = new Map(counts.map((c) => [c.compositionId, c.count]))

  return rows.map((row) => ({
    ...row.project,
    composition:
      row.compositionId &&
      row.aspectRatio &&
      row.durationSeconds != null &&
      row.lintSummary
        ? {
            id: row.compositionId,
            aspectRatio: row.aspectRatio,
            durationSeconds: row.durationSeconds,
            lintSummary: row.lintSummary,
          }
        : null,
    clipCount: row.compositionId ? (countMap.get(row.compositionId) ?? 0) : 0,
  }))
}

export async function getProjectById(
  projectId: string,
): Promise<HfProjectRow | null> {
  const [project] = await db
    .select()
    .from(hfVideoProjects)
    .where(eq(hfVideoProjects.id, projectId))
    .limit(1)
  return project ?? null
}

export async function createProjectWithComposition(input: {
  project: Pick<
    NewProject,
    | "title"
    | "status"
    | "brief"
    | "fromTemplateId"
    | "userId"
    | "organizationId"
  >
  composition: Omit<NewComposition, "id" | "projectId">
  briefDocument: { content: string } | null
}): Promise<HfProjectBundle> {
  return db.transaction(async (tx) => {
    const [project] = await tx
      .insert(hfVideoProjects)
      .values(input.project)
      .returning()
    if (!project) throw new Error("Failed to insert hf_video_projects row")

    const [composition] = await tx
      .insert(hfCompositions)
      .values({ ...input.composition, projectId: project.id })
      .returning()
    if (!composition) throw new Error("Failed to insert hf_compositions row")

    const tracks = await tx
      .insert(hfVideoTracks)
      .values(
        DEFAULT_TRACKS.map((track) => ({
          ...track,
          compositionId: composition.id,
          parallaxFactor: 1,
        })),
      )
      .returning()

    let brief: HfDocumentRow | null = null
    if (input.briefDocument) {
      const [inserted] = await tx
        .insert(hfDocuments)
        .values({
          projectId: project.id,
          type: "brief",
          content: input.briefDocument.content,
        })
        .returning()
      brief = inserted ?? null
      if (brief) {
        await recordDocumentVersion(tx, {
          document: brief,
          author: "user",
          source: "edit",
        })
      }
    }

    const briefSummary = brief
      ? {
          id: brief.id,
          projectId: brief.projectId,
          type: brief.type,
          revision: brief.revision,
          createdAt: brief.createdAt,
          updatedAt: brief.updatedAt,
        }
      : null

    return {
      project,
      composition,
      tracks,
      clips: [],
      conversation: null,
      messages: [],
      brief,
      documents: briefSummary ? [briefSummary] : [],
    }
  })
}

export async function updateProjectRow(
  projectId: string,
  patch: HfProjectPatch,
): Promise<HfProjectRow | null> {
  const [updated] = await db
    .update(hfVideoProjects)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(hfVideoProjects.id, projectId))
    .returning()
  return updated ?? null
}

export async function getTemplateById(
  templateId: string,
): Promise<HfTemplateRow | null> {
  const [template] = await db
    .select()
    .from(hfTemplates)
    .where(eq(hfTemplates.id, templateId))
    .limit(1)
  return template ?? null
}
