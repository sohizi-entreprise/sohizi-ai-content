import { db } from "@/db"
import {
  hfVideoAssets,
  hfVideoClips,
  hfVideoMessages,
  hfVideoProjects,
  hfVideoRevisions,
  hfVideoTracks,
  type HfVideoRevisionSnapshot,
} from "@/db/schema"
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import type {
  HfAspectRatio,
  HfCamera2DRig,
  HfClipSpec,
  HfCompositionVariable,
  HfLintSummary,
  HfShaderTransition,
  HfStyleTokens,
  HfToolCallRecord,
} from "../schemas/composition-spec"

export type HfProjectRow = typeof hfVideoProjects.$inferSelect
export type HfTrackRow = typeof hfVideoTracks.$inferSelect
export type HfClipRow = typeof hfVideoClips.$inferSelect
export type HfMessageRow = typeof hfVideoMessages.$inferSelect
export type HfRevisionRow = typeof hfVideoRevisions.$inferSelect

export interface HfProjectBundle {
  project: HfProjectRow
  tracks: HfTrackRow[]
  clips: HfClipRow[]
  messages: HfMessageRow[]
}

export async function listProjects(): Promise<
  Array<HfProjectRow & { clipCount: number }>
> {
  const projects = await db
    .select()
    .from(hfVideoProjects)
    .orderBy(desc(hfVideoProjects.updatedAt))

  if (projects.length === 0) return []

  const counts = await db
    .select({
      projectId: hfVideoClips.projectId,
      count: sql<number>`count(*)::int`,
    })
    .from(hfVideoClips)
    .where(
      inArray(
        hfVideoClips.projectId,
        projects.map((p) => p.id),
      ),
    )
    .groupBy(hfVideoClips.projectId)

  const countMap = new Map(counts.map((c) => [c.projectId, c.count]))

  return projects.map((p) => ({
    ...p,
    clipCount: countMap.get(p.id) ?? 0,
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

export async function getProjectBundle(
  projectId: string,
): Promise<HfProjectBundle | null> {
  const project = await getProjectById(projectId)
  if (!project) return null

  const [tracks, clips, messages] = await Promise.all([
    db
      .select()
      .from(hfVideoTracks)
      .where(eq(hfVideoTracks.projectId, projectId))
      .orderBy(asc(hfVideoTracks.trackIndex)),
    db
      .select()
      .from(hfVideoClips)
      .where(eq(hfVideoClips.projectId, projectId))
      .orderBy(asc(hfVideoClips.startTime), asc(hfVideoClips.zIndex)),
    db
      .select()
      .from(hfVideoMessages)
      .where(eq(hfVideoMessages.projectId, projectId))
      .orderBy(asc(hfVideoMessages.createdAt)),
  ])

  return { project, tracks, clips, messages }
}

export async function createProjectWithDefaultTracks(input: {
  title: string
  description?: string
  aspectRatio: HfAspectRatio
  width: number
  height: number
  fps: number
  durationSeconds: number
  backgroundColor: string
  styleTokens: HfStyleTokens
  cameraRig: HfCamera2DRig
  compiledHtml: string
  lintSummary: HfLintSummary
}): Promise<HfProjectBundle> {
  const [project] = await db
    .insert(hfVideoProjects)
    .values({
      title: input.title,
      description: input.description ?? null,
      status: "ready",
      aspectRatio: input.aspectRatio,
      width: input.width,
      height: input.height,
      fps: input.fps,
      durationSeconds: input.durationSeconds,
      backgroundColor: input.backgroundColor,
      styleTokens: input.styleTokens,
      cameraRig: input.cameraRig,
      compiledHtml: input.compiledHtml,
      lintSummary: input.lintSummary,
    })
    .returning()

  if (!project) {
    throw new Error("Failed to insert hf_video_projects row")
  }

  const defaultTracks = [
    {
      projectId: project.id,
      name: "2D Stage Camera",
      type: "camera" as const,
      trackIndex: 0,
      zIndex: 100,
      parallaxFactor: 1,
    },
    {
      projectId: project.id,
      name: "Motion Graphics & Titles",
      type: "motion-graphic" as const,
      trackIndex: 1,
      zIndex: 30,
      parallaxFactor: 1,
    },
    {
      projectId: project.id,
      name: "3D Scenes (Three.js)",
      type: "three-scene" as const,
      trackIndex: 2,
      zIndex: 20,
      parallaxFactor: 1,
    },
    {
      projectId: project.id,
      name: "Video & B-Roll",
      type: "video" as const,
      trackIndex: 3,
      zIndex: 10,
      parallaxFactor: 1,
    },
    {
      projectId: project.id,
      name: "Audio & Soundtracks",
      type: "audio" as const,
      trackIndex: 4,
      zIndex: 1,
      parallaxFactor: 1,
    },
  ]

  const tracks = await db
    .insert(hfVideoTracks)
    .values(defaultTracks)
    .returning()

  return {
    project,
    tracks,
    clips: [],
    messages: [],
  }
}

export async function updateProjectRow(
  projectId: string,
  patch: Partial<{
    title: string
    description: string | null
    status: "draft" | "generating" | "ready" | "failed"
    aspectRatio: HfAspectRatio
    width: number
    height: number
    fps: number
    durationSeconds: number
    backgroundColor: string
    motionBlur: boolean
    styleTokens: HfStyleTokens
    cameraRig: HfCamera2DRig
    transitions: HfShaderTransition[]
    variables: HfCompositionVariable[]
    variableValues: Record<string, string | number | boolean>
    compiledHtml: string
    lintSummary: HfLintSummary
    currentRevision: number
  }>,
): Promise<HfProjectRow | null> {
  const [updated] = await db
    .update(hfVideoProjects)
    .set({
      ...patch,
      updatedAt: new Date(),
    })
    .where(eq(hfVideoProjects.id, projectId))
    .returning()
  return updated ?? null
}

export async function ensureTrackForClipType(
  projectId: string,
  clipType:
    | "video"
    | "audio"
    | "image"
    | "motion-graphic"
    | "three-scene"
    | "registry-block",
  preferredTrackIndex?: number,
): Promise<HfTrackRow> {
  const tracks = await db
    .select()
    .from(hfVideoTracks)
    .where(eq(hfVideoTracks.projectId, projectId))
    .orderBy(asc(hfVideoTracks.trackIndex))

  const targetTrackType =
    clipType === "three-scene"
      ? "three-scene"
      : clipType === "video" || clipType === "image"
        ? "video"
        : clipType === "audio"
          ? "audio"
          : "motion-graphic"

  const byType = tracks.find((t) => t.type === targetTrackType)
  if (byType) return byType

  if (preferredTrackIndex != null) {
    const byIdx = tracks.find((t) => t.trackIndex === preferredTrackIndex)
    if (byIdx) return byIdx
  }

  const nextTrackIndex =
    tracks.length > 0 ? Math.max(...tracks.map((t) => t.trackIndex)) + 1 : 1

  const [created] = await db
    .insert(hfVideoTracks)
    .values({
      projectId,
      name: `${targetTrackType} track`,
      type: targetTrackType,
      trackIndex: nextTrackIndex,
      zIndex: targetTrackType === "motion-graphic" ? 30 : 20,
      parallaxFactor: 1,
    })
    .returning()

  if (!created) throw new Error("Failed to create track")
  return created
}

export async function upsertClipRow(input: {
  projectId: string
  trackId: string
  clipKey: string
  name: string
  type:
    | "video"
    | "audio"
    | "image"
    | "motion-graphic"
    | "three-scene"
    | "registry-block"
  startTime: number
  startAnchor?: string | null
  durationSeconds: number
  zIndex: number
  parallaxDepth: number
  spec: HfClipSpec
}): Promise<HfClipRow> {
  const [existing] = await db
    .select()
    .from(hfVideoClips)
    .where(
      and(
        eq(hfVideoClips.projectId, input.projectId),
        eq(hfVideoClips.clipKey, input.clipKey),
      ),
    )
    .limit(1)

  if (existing) {
    const [updated] = await db
      .update(hfVideoClips)
      .set({
        trackId: input.trackId,
        name: input.name,
        type: input.type,
        startTime: input.startTime,
        startAnchor: input.startAnchor ?? null,
        durationSeconds: input.durationSeconds,
        zIndex: input.zIndex,
        parallaxDepth: input.parallaxDepth,
        spec: input.spec,
        updatedAt: new Date(),
      })
      .where(eq(hfVideoClips.id, existing.id))
      .returning()
    if (!updated) throw new Error("Failed to update clip")
    return updated
  }

  const [inserted] = await db
    .insert(hfVideoClips)
    .values({
      projectId: input.projectId,
      trackId: input.trackId,
      clipKey: input.clipKey,
      name: input.name,
      type: input.type,
      startTime: input.startTime,
      startAnchor: input.startAnchor ?? null,
      durationSeconds: input.durationSeconds,
      zIndex: input.zIndex,
      parallaxDepth: input.parallaxDepth,
      spec: input.spec,
    })
    .returning()

  if (!inserted) throw new Error("Failed to insert clip")
  return inserted
}

export async function deleteClipsByKeys(
  projectId: string,
  clipKeys: string[],
): Promise<number> {
  if (clipKeys.length === 0) return 0
  const deleted = await db
    .delete(hfVideoClips)
    .where(
      and(
        eq(hfVideoClips.projectId, projectId),
        inArray(hfVideoClips.clipKey, clipKeys),
      ),
    )
    .returning({ id: hfVideoClips.id })
  return deleted.length
}

export async function insertMessageRow(input: {
  projectId: string
  role: "user" | "assistant" | "system" | "tool"
  content: string
  toolCalls?: HfToolCallRecord[]
}): Promise<HfMessageRow> {
  const [msg] = await db
    .insert(hfVideoMessages)
    .values({
      projectId: input.projectId,
      role: input.role,
      content: input.content,
      toolCalls: input.toolCalls ?? [],
    })
    .returning()
  if (!msg) throw new Error("Failed to insert message")
  return msg
}

export async function insertRevisionRow(input: {
  projectId: string
  revisionNumber: number
  label: string
  specSnapshot: HfVideoRevisionSnapshot
  compiledHtml: string
  lintSummary: HfLintSummary
}): Promise<HfRevisionRow> {
  const [rev] = await db
    .insert(hfVideoRevisions)
    .values({
      projectId: input.projectId,
      revisionNumber: input.revisionNumber,
      label: input.label,
      specSnapshot: input.specSnapshot,
      compiledHtml: input.compiledHtml,
      lintSummary: input.lintSummary,
    })
    .onConflictDoUpdate({
      target: [hfVideoRevisions.projectId, hfVideoRevisions.revisionNumber],
      set: {
        label: input.label,
        specSnapshot: input.specSnapshot,
        compiledHtml: input.compiledHtml,
        lintSummary: input.lintSummary,
      },
    })
    .returning()
  if (!rev) throw new Error("Failed to insert revision")
  return rev
}

export { hfVideoAssets }
