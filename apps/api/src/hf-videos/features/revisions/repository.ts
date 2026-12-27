import { db } from "@/db"
import {
  hfCompositions,
  hfVideoClips,
  hfVideoRevisions,
  hfVideoTracks,
} from "@/db/schema"
import { and, desc, eq } from "drizzle-orm"
import type { HfLintSummary } from "@/hf-videos/libs/composition-spec"
import { DEFAULT_TRACKS } from "../timeline/model"
import type { HfVideoClipType, HfVideoTrackType } from "../timeline/model"
import type { HfRevisionRow, HfVideoRevisionSnapshot } from "./model"

export async function insertRevisionRow(input: {
  compositionId: string
  revisionNumber: number
  label: string
  specSnapshot: HfVideoRevisionSnapshot
  compiledHtml: string
  lintSummary: HfLintSummary
}): Promise<HfRevisionRow> {
  const [rev] = await db
    .insert(hfVideoRevisions)
    .values(input)
    .onConflictDoUpdate({
      target: [hfVideoRevisions.compositionId, hfVideoRevisions.revisionNumber],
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

export async function listRevisionsByCompositionId(
  compositionId: string,
  limit = 20,
): Promise<HfRevisionRow[]> {
  return db
    .select()
    .from(hfVideoRevisions)
    .where(eq(hfVideoRevisions.compositionId, compositionId))
    .orderBy(desc(hfVideoRevisions.revisionNumber))
    .limit(limit)
}

export async function getRevisionByNumber(
  compositionId: string,
  revisionNumber: number,
): Promise<HfRevisionRow | null> {
  const [revision] = await db
    .select()
    .from(hfVideoRevisions)
    .where(
      and(
        eq(hfVideoRevisions.compositionId, compositionId),
        eq(hfVideoRevisions.revisionNumber, revisionNumber),
      ),
    )
    .limit(1)
  return revision ?? null
}

export async function restoreCompositionSnapshot(
  compositionId: string,
  snapshot: HfVideoRevisionSnapshot,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(hfCompositions)
      .set({
        aspectRatio: snapshot.aspectRatio,
        width: snapshot.width,
        height: snapshot.height,
        fps: snapshot.fps,
        durationSeconds: snapshot.durationSeconds,
        backgroundColor: snapshot.backgroundColor,
        motionBlur: snapshot.motionBlur,
        styleTokens: snapshot.styleTokens,
        cameraRig: snapshot.cameraRig,
        transitions: snapshot.transitions,
        variables: snapshot.variables,
        variableValues: snapshot.variableValues,
        updatedAt: new Date(),
      })
      .where(eq(hfCompositions.id, compositionId))

    await tx
      .delete(hfVideoClips)
      .where(eq(hfVideoClips.compositionId, compositionId))
    await tx
      .delete(hfVideoTracks)
      .where(eq(hfVideoTracks.compositionId, compositionId))

    const trackIdMap = new Map<string, string>()

    if (snapshot.tracks.length > 0) {
      for (const track of snapshot.tracks) {
        const [insertedTrack] = await tx
          .insert(hfVideoTracks)
          .values({
            compositionId,
            name: track.name,
            type: track.type as HfVideoTrackType,
            trackIndex: track.trackIndex,
            zIndex: track.zIndex,
            parallaxFactor: track.parallaxFactor,
            muted: track.muted,
            hidden: track.hidden,
            locked: track.locked,
          })
          .returning()
        if (insertedTrack) {
          trackIdMap.set(track.id, insertedTrack.id)
        }
      }
    } else {
      const insertedTracks = await tx
        .insert(hfVideoTracks)
        .values(
          DEFAULT_TRACKS.map((t) => ({
            ...t,
            compositionId,
            parallaxFactor: 1,
          })),
        )
        .returning()
      for (const t of insertedTracks) {
        trackIdMap.set(t.id, t.id)
      }
    }

    const fallbackTrackId = Array.from(trackIdMap.values())[0]
    if (snapshot.clips.length > 0 && fallbackTrackId) {
      for (const clip of snapshot.clips) {
        const mappedTrackId = trackIdMap.get(clip.trackId) ?? fallbackTrackId
        await tx.insert(hfVideoClips).values({
          compositionId,
          trackId: mappedTrackId,
          clipKey: clip.clipKey,
          name: clip.name,
          type: clip.type as HfVideoClipType,
          startTime: clip.startTime,
          startAnchor: clip.startAnchor ?? null,
          durationSeconds: clip.durationSeconds,
          zIndex: clip.zIndex,
          parallaxDepth: clip.parallaxDepth,
          spec: clip.spec,
        })
      }
    }
  })
}
