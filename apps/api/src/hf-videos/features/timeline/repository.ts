import { db } from "@/db"
import { hfCompositions, hfVideoClips, hfVideoTracks } from "@/db/schema"
import { and, asc, eq, inArray } from "drizzle-orm"
import type { HfClipSpec } from "@/hf-videos/libs/composition-spec"
import type {
  HfClipRow,
  HfCompositionPatch,
  HfCompositionRow,
  HfTrackRow,
  HfVideoClipType,
  HfVideoTrackType,
} from "./model"

export type TimelineExecutor =
  typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

export async function withTimelineTransaction<T>(
  fn: (tx: TimelineExecutor) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => fn(tx))
}

export async function getCompositionByProjectId(
  projectId: string,
): Promise<HfCompositionRow | null> {
  const [composition] = await db
    .select()
    .from(hfCompositions)
    .where(eq(hfCompositions.projectId, projectId))
    .limit(1)
  return composition ?? null
}

export async function updateCompositionRow(
  compositionId: string,
  patch: HfCompositionPatch,
  executor: TimelineExecutor = db,
): Promise<HfCompositionRow | null> {
  const [updated] = await executor
    .update(hfCompositions)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(hfCompositions.id, compositionId))
    .returning()
  return updated ?? null
}

export async function upsertClipRow(
  input: {
    compositionId: string
    trackId: string
    clipKey: string
    name: string
    type: HfVideoClipType
    startTime: number
    startAnchor?: string | null
    durationSeconds: number
    zIndex: number
    parallaxDepth: number
    spec: HfClipSpec
  },
  executor: TimelineExecutor = db,
): Promise<HfClipRow> {
  const values = {
    trackId: input.trackId,
    name: input.name,
    type: input.type,
    startTime: input.startTime,
    startAnchor: input.startAnchor ?? null,
    durationSeconds: input.durationSeconds,
    zIndex: input.zIndex,
    parallaxDepth: input.parallaxDepth,
    spec: input.spec,
  }

  const [clip] = await executor
    .insert(hfVideoClips)
    .values({
      ...values,
      compositionId: input.compositionId,
      clipKey: input.clipKey,
    })
    .onConflictDoUpdate({
      target: [hfVideoClips.compositionId, hfVideoClips.clipKey],
      set: { ...values, updatedAt: new Date() },
    })
    .returning()

  if (!clip) throw new Error("Failed to upsert clip")
  return clip
}

export async function listClipsByCompositionId(
  compositionId: string,
): Promise<HfClipRow[]> {
  return db
    .select()
    .from(hfVideoClips)
    .where(eq(hfVideoClips.compositionId, compositionId))
    .orderBy(asc(hfVideoClips.startTime), asc(hfVideoClips.zIndex))
}

export async function deleteClipsByKeys(
  compositionId: string,
  clipKeys: string[],
  executor: TimelineExecutor = db,
): Promise<number> {
  if (clipKeys.length === 0) return 0
  const deleted = await executor
    .delete(hfVideoClips)
    .where(
      and(
        eq(hfVideoClips.compositionId, compositionId),
        inArray(hfVideoClips.clipKey, clipKeys),
      ),
    )
    .returning({ id: hfVideoClips.id })
  return deleted.length
}

export async function listTracksByCompositionId(
  compositionId: string,
): Promise<HfTrackRow[]> {
  return db
    .select()
    .from(hfVideoTracks)
    .where(eq(hfVideoTracks.compositionId, compositionId))
    .orderBy(asc(hfVideoTracks.trackIndex))
}

export async function createTrackRow(
  input: {
    compositionId: string
    name: string
    type: HfVideoTrackType
    trackIndex: number
    zIndex?: number
    parallaxFactor?: number
    muted?: boolean
    hidden?: boolean
    locked?: boolean
  },
  executor: TimelineExecutor = db,
): Promise<HfTrackRow> {
  const [created] = await executor
    .insert(hfVideoTracks)
    .values({
      compositionId: input.compositionId,
      name: input.name,
      type: input.type,
      trackIndex: input.trackIndex,
      zIndex: input.zIndex ?? 20,
      parallaxFactor: input.parallaxFactor ?? 1,
      muted: input.muted ?? false,
      hidden: input.hidden ?? false,
      locked: input.locked ?? false,
    })
    .returning()
  if (!created) throw new Error("Failed to create track")
  return created
}

export async function updateTrackRow(
  compositionId: string,
  identifier: { trackId?: string; trackIndex?: number },
  patch: Partial<
    Pick<
      HfTrackRow,
      | "name"
      | "trackIndex"
      | "zIndex"
      | "parallaxFactor"
      | "muted"
      | "hidden"
      | "locked"
    >
  >,
  executor: TimelineExecutor = db,
): Promise<HfTrackRow | null> {
  const condition = identifier.trackId
    ? and(
        eq(hfVideoTracks.compositionId, compositionId),
        eq(hfVideoTracks.id, identifier.trackId),
      )
    : identifier.trackIndex !== undefined
      ? and(
          eq(hfVideoTracks.compositionId, compositionId),
          eq(hfVideoTracks.trackIndex, identifier.trackIndex),
        )
      : null
  if (!condition) return null

  const [updated] = await executor
    .update(hfVideoTracks)
    .set({ ...patch, updatedAt: new Date() })
    .where(condition)
    .returning()
  return updated ?? null
}

export async function deleteTrackRow(
  compositionId: string,
  identifier: { trackId?: string; trackIndex?: number },
  executor: TimelineExecutor = db,
): Promise<HfTrackRow | null> {
  const condition = identifier.trackId
    ? and(
        eq(hfVideoTracks.compositionId, compositionId),
        eq(hfVideoTracks.id, identifier.trackId),
      )
    : identifier.trackIndex !== undefined
      ? and(
          eq(hfVideoTracks.compositionId, compositionId),
          eq(hfVideoTracks.trackIndex, identifier.trackIndex),
        )
      : null
  if (!condition) return null

  const [deleted] = await executor
    .delete(hfVideoTracks)
    .where(condition)
    .returning()
  return deleted ?? null
}
