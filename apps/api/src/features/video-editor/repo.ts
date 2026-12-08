import { db } from "@/db"
import {
  assets,
  fileNodes,
  videoCompositions,
  videoTracks,
  videoClips,
  videoRenderJobs,
} from "@/db/schema"
import {
  eq,
  and,
  lte,
  gt,
  asc,
  desc,
  sql,
  inArray,
  gte,
  isNull,
  isNotNull,
  lt,
  max,
} from "drizzle-orm"
import type {
  AssetMetadata,
  VideoTrackType,
  VideoClipProperties,
  AspectRatio,
} from "@/type"
import type { VideoRenderJobStatus } from "@/db/schema"
import { fileFormat, fileType } from "../file-system/constants"
import { ORDER_GAP } from "../file-system/repo"
import { joinLtree, normalizeAssetFileNodeName } from "../file-system/utils"
import { mergeAssetFileNodeMetadata } from "../media-engine/file-node-metadata"

// ============================================================================
// COMPOSITIONS
// ============================================================================

export const getCompositionById = async (id: string) => {
  const result = await db
    .select()
    .from(videoCompositions)
    .where(eq(videoCompositions.id, id))
  return result[0] ?? null
}

export const getCompositionByFileNodeId = async (fileNodeId: string) => {
  const result = await db
    .select()
    .from(videoCompositions)
    .where(eq(videoCompositions.fileNodeId, fileNodeId))
  return result[0] ?? null
}

export type CreateCompositionData = {
  projectId: string
  fileNodeId: string
  fps?: number
  durationInFrames?: number
  aspectRatio?: AspectRatio
  width?: number
  height?: number
  magnet?: boolean
}

export const createComposition = async (data: CreateCompositionData) => {
  const result = await db.insert(videoCompositions).values(data).returning()
  return result[0]
}

export type UpdateCompositionData = {
  fps?: number
  durationInFrames?: number
  aspectRatio?: AspectRatio
  width?: number
  height?: number
  magnet?: boolean
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

async function applyUpdateComposition(
  tx: DbTransaction,
  id: string,
  data: UpdateCompositionData,
) {
  const existingRows = await tx
    .select({
      fps: videoCompositions.fps,
      durationInFrames: videoCompositions.durationInFrames,
    })
    .from(videoCompositions)
    .where(eq(videoCompositions.id, id))
  const existing = existingRows[0]
  if (!existing) return null

  const patch: UpdateCompositionData = { ...data }

  if (
    data.fps !== undefined &&
    data.fps > 0 &&
    existing.fps > 0 &&
    data.fps !== existing.fps
  ) {
    const scale = data.fps / existing.fps
    if (patch.durationInFrames === undefined) {
      patch.durationInFrames = Math.max(
        1,
        Math.round(existing.durationInFrames * scale),
      )
    }

    const scaledStart = sql<number>`GREATEST(0, FLOOR((${videoClips.startFrame}::double precision * ${scale}::double precision) + 0.5)::int)`
    const scaledEnd = sql<number>`GREATEST(${scaledStart} + 1, FLOOR((${videoClips.endFrame}::double precision * ${scale}::double precision) + 0.5)::int)`
    const scaledSourceStart = sql<number>`GREATEST(0, FLOOR((${videoClips.sourceStartFrame}::double precision * ${scale}::double precision) + 0.5)::int)`
    const scaledSourceDuration = sql<number>`GREATEST(1, FLOOR((${videoClips.sourceDurationInFrames}::double precision * ${scale}::double precision) + 0.5)::int)`

    await tx
      .update(videoClips)
      .set({
        startFrame: scaledStart,
        endFrame: scaledEnd,
        sourceStartFrame: scaledSourceStart,
        sourceDurationInFrames: scaledSourceDuration,
      })
      .where(eq(videoClips.compositionId, id))
  }

  const result = await tx
    .update(videoCompositions)
    .set({ ...patch, version: sql`${videoCompositions.version} + 1` })
    .where(eq(videoCompositions.id, id))
    .returning()
  return result[0] ?? null
}

export const updateComposition = async (
  id: string,
  data: UpdateCompositionData,
) => {
  return db.transaction((tx) => applyUpdateComposition(tx, id, data))
}

// ============================================================================
// TRACKS
// ============================================================================

export const getTracksByCompositionId = async (
  compositionId: string,
  position?: { min?: number; max?: number },
) => {
  const minPosition = position?.min
  const maxPosition = position?.max
  return db
    .select()
    .from(videoTracks)
    .where(
      and(
        eq(videoTracks.compositionId, compositionId),
        minPosition !== undefined
          ? gte(videoTracks.position, minPosition)
          : undefined,
        maxPosition !== undefined
          ? lte(videoTracks.position, maxPosition)
          : undefined,
      ),
    )
    .orderBy(asc(videoTracks.position))
}

export const getTrackById = async (id: string) => {
  const result = await db
    .select()
    .from(videoTracks)
    .where(eq(videoTracks.id, id))
  return result[0] ?? null
}

export const getNextTrackPosition = async (compositionId: string) => {
  const result = await db
    .select({ maxPos: sql<number>`coalesce(max(${videoTracks.position}), -1)` })
    .from(videoTracks)
    .where(eq(videoTracks.compositionId, compositionId))
  return (result[0]?.maxPos ?? -1) + 1
}

export type CreateTrackData = {
  id?: string
  compositionId: string
  type: VideoTrackType
  name?: string
  position?: number
  muted?: boolean
  hidden?: boolean
}

export const createTrack = async (data: CreateTrackData) => {
  const result = await db.insert(videoTracks).values(data).returning()
  return result[0]
}

export type UpdateTrackData = {
  name?: string
  position?: number
  muted?: boolean
  hidden?: boolean
}

export const updateTrack = async (id: string, data: UpdateTrackData) => {
  const result = await db
    .update(videoTracks)
    .set(data)
    .where(eq(videoTracks.id, id))
    .returning()
  return result[0] ?? null
}

export const deleteTrack = async (id: string) => {
  const result = await db
    .delete(videoTracks)
    .where(eq(videoTracks.id, id))
    .returning({ id: videoTracks.id })
  return result.length > 0
}

// ============================================================================
// CLIPS
// ============================================================================

export const getClipsByCompositionId = async (compositionId: string) => {
  return db
    .select()
    .from(videoClips)
    .where(eq(videoClips.compositionId, compositionId))
    .orderBy(asc(videoClips.startFrame))
}

export const getClipsByTrackId = async (trackId: string) => {
  return db
    .select()
    .from(videoClips)
    .where(eq(videoClips.trackId, trackId))
    .orderBy(asc(videoClips.startFrame))
}

export const getClipsAtFrame = async (compositionId: string, frame: number) => {
  return db
    .select()
    .from(videoClips)
    .where(
      and(
        eq(videoClips.compositionId, compositionId),
        lte(videoClips.startFrame, frame),
        gt(videoClips.endFrame, frame),
      ),
    )
    .orderBy(asc(videoClips.startFrame))
}

export type ClipFilters = {
  trackId?: string
  type?: VideoTrackType
  fromFrame?: number
  toFrame?: number
}

export const getClipsByFilters = async (
  compositionId: string,
  filters: ClipFilters,
) => {
  const conditions = [eq(videoClips.compositionId, compositionId)]

  if (filters.trackId) {
    conditions.push(eq(videoClips.trackId, filters.trackId))
  }
  if (filters.type) {
    conditions.push(eq(videoClips.type, filters.type))
  }
  if (filters.fromFrame !== undefined) {
    conditions.push(gt(videoClips.endFrame, filters.fromFrame))
  }
  if (filters.toFrame !== undefined) {
    conditions.push(lte(videoClips.startFrame, filters.toFrame))
  }

  return db
    .select()
    .from(videoClips)
    .where(and(...conditions))
    .orderBy(asc(videoClips.startFrame))
}

export const getClipById = async (id: string) => {
  const result = await db.select().from(videoClips).where(eq(videoClips.id, id))
  return result[0] ?? null
}

export type CreateClipData = {
  id?: string
  trackId: string
  compositionId: string
  type: VideoTrackType
  startFrame: number
  endFrame: number
  sourceStartFrame?: number
  sourceDurationInFrames: number
  properties: VideoClipProperties
}

export const createClip = async (data: CreateClipData) => {
  const result = await db.insert(videoClips).values(data).returning()
  return result[0]
}

export const createClipsBulk = async (data: CreateClipData[]) => {
  if (data.length === 0) return []
  return db.insert(videoClips).values(data).returning()
}

export type UpdateClipData = {
  trackId?: string
  startFrame?: number
  endFrame?: number
  sourceStartFrame?: number
  sourceDurationInFrames?: number
  properties?: Record<string, unknown>
}

export const updateClip = async (id: string, data: UpdateClipData) => {
  const { properties, ...scalarFields } = data

  const setClause: Record<string, unknown> = { ...scalarFields }

  if (properties) {
    setClause.properties = sql`${videoClips.properties} || ${JSON.stringify(properties)}::jsonb`
  }

  const result = await db
    .update(videoClips)
    .set(setClause)
    .where(eq(videoClips.id, id))
    .returning()
  return result[0] ?? null
}

export const deleteClip = async (id: string) => {
  const result = await db
    .delete(videoClips)
    .where(eq(videoClips.id, id))
    .returning({ id: videoClips.id })
  return result.length > 0
}

export const deleteClipsBulk = async (ids: string[]) => {
  if (ids.length === 0) return 0
  const result = await db
    .delete(videoClips)
    .where(inArray(videoClips.id, ids))
    .returning({ id: videoClips.id })
  return result.length
}

// ============================================================================
// COMPOSITE READS
// ============================================================================

export const getFullComposition = async (compositionId: string) => {
  const [composition, tracks, clips] = await Promise.all([
    getCompositionById(compositionId),
    getTracksByCompositionId(compositionId),
    getClipsByCompositionId(compositionId),
  ])
  return { composition, tracks, clips }
}

export const getFullCompositionByFileNodeId = async (fileNodeId: string) => {
  const composition = await getCompositionByFileNodeId(fileNodeId)
  if (!composition) return null
  const [tracks, clips] = await Promise.all([
    getTracksByCompositionId(composition.id),
    getClipsByCompositionId(composition.id),
  ])
  return { composition, tracks, clips }
}

// ============================================================================
// RENDER JOBS
// ============================================================================

const ACTIVE_RENDER_STATUSES = [
  "queued",
  "rendering",
] as const satisfies readonly VideoRenderJobStatus[]

export type CreateRenderJobData = {
  id: string
  projectId: string
  compositionId: string
  folderId?: string | null
  fileNodeId?: string | null
  compositionHash?: string | null
  userId: string
  analyticsConsentId?: string | null
  status?: VideoRenderJobStatus
  progress?: number
  compositionVersion: number
  fps: number
  width: number
  height: number
  durationInFrames: number
  fileName: string
  remoteJobId: string
  billingReservationId?: string | null
  outputBucket?: string | null
  functionName?: string | null
  outputKey?: string | null
  outputUrl?: string | null
  outputStorageKey?: string | null
  outputSizeInBytes?: number | null
  startedAt?: Date | null
  finishedAt?: Date | null
  capacityAccountId?: string | null
  capacityLease?: {
    poolId: string
    holderId: string
    leaseId: string
    epoch: number
    expiresAtMs: number
  } | null
  userLease?: {
    poolId: string
    holderId: string
    leaseId: string
    epoch: number
    expiresAtMs: number
  } | null
  submitState?: string | null
}

export const createRenderJob = async (data: CreateRenderJobData) => {
  const result = await db.insert(videoRenderJobs).values(data).returning()
  return result[0]
}

export const getRenderJobById = async (id: string) => {
  const result = await db
    .select()
    .from(videoRenderJobs)
    .where(eq(videoRenderJobs.id, id))
  return result[0] ?? null
}

export const getActiveRenderJobForComposition = async (
  compositionId: string,
) => {
  const result = await db
    .select()
    .from(videoRenderJobs)
    .where(
      and(
        eq(videoRenderJobs.compositionId, compositionId),
        inArray(videoRenderJobs.status, [...ACTIVE_RENDER_STATUSES]),
      ),
    )
    .orderBy(desc(videoRenderJobs.createdAt))
    .limit(1)
  return result[0] ?? null
}

export const getCompletedRenderJobByHash = async (
  compositionId: string,
  compositionHash: string,
) => {
  const result = await db
    .select()
    .from(videoRenderJobs)
    .where(
      and(
        eq(videoRenderJobs.compositionId, compositionId),
        eq(videoRenderJobs.compositionHash, compositionHash),
        eq(videoRenderJobs.status, "completed"),
        isNotNull(videoRenderJobs.outputUrl),
        isNotNull(videoRenderJobs.outputStorageKey),
      ),
    )
    .orderBy(desc(videoRenderJobs.createdAt))
    .limit(1)
  return result[0] ?? null
}

export const listRenderJobsForComposition = async (
  compositionId: string,
  limit = 10,
) => {
  return db
    .select()
    .from(videoRenderJobs)
    .where(eq(videoRenderJobs.compositionId, compositionId))
    .orderBy(desc(videoRenderJobs.createdAt))
    .limit(limit)
}

export type UpdateRenderJobData = {
  status?: VideoRenderJobStatus
  progress?: number
  folderId?: string | null
  fileNodeId?: string | null
  fileName?: string
  compositionHash?: string | null
  remoteJobId?: string
  billingReservationId?: string | null
  outputBucket?: string | null
  functionName?: string | null
  outputKey?: string | null
  outputUrl?: string | null
  outputStorageKey?: string | null
  outputSizeInBytes?: number | null
  failureCode?: string | null
  failureMessage?: string | null
  startedAt?: Date | null
  finishedAt?: Date | null
  capacityAccountId?: string | null
  capacityLease?: CreateRenderJobData["capacityLease"]
  userLease?: CreateRenderJobData["userLease"]
  submitState?: string | null
  cancelRequestedAt?: Date | null
  pollerEnqueuedAt?: Date | null
}

export const updateRenderJob = async (
  id: string,
  data: UpdateRenderJobData,
) => {
  const result = await db
    .update(videoRenderJobs)
    .set(data)
    .where(eq(videoRenderJobs.id, id))
    .returning()
  return result[0] ?? null
}

export const listRendersMissingPoller = async (olderThan: Date, limit = 20) => {
  return db
    .select()
    .from(videoRenderJobs)
    .where(
      and(
        inArray(videoRenderJobs.status, [...ACTIVE_RENDER_STATUSES]),
        isNull(videoRenderJobs.pollerEnqueuedAt),
        lt(videoRenderJobs.createdAt, olderThan),
      ),
    )
    .limit(limit)
}

export class FileNodeDirectoryConflictError extends Error {
  constructor(
    message = "A folder with this name already exists in the selected location.",
  ) {
    super(message)
    this.name = "FileNodeDirectoryConflictError"
  }
}

export const getFolderById = async (projectId: string, folderId: string) => {
  const rows = await db
    .select()
    .from(fileNodes)
    .where(and(eq(fileNodes.projectId, projectId), eq(fileNodes.id, folderId)))
    .limit(1)
  const folder = rows[0]
  if (!folder || !folder.directory) return null
  return folder
}

export type UpsertExportedVideoInput = {
  projectId: string
  folderId: string
  fileName: string
  url: string
  storageKey: string
  sizeInBytes: number | null
}

export const upsertExportedVideoInFolder = async (
  input: UpsertExportedVideoInput,
) => {
  const { projectId, folderId, fileName, url, storageKey, sizeInBytes } = input
  const normalizedName = normalizeAssetFileNodeName(fileName)
  if (!normalizedName) {
    throw new Error("Invalid file name")
  }

  const assetMetadata: AssetMetadata = {
    contentType: "video/mp4",
    size: sizeInBytes ?? 0,
  }

  return db.transaction(async (tx) => {
    const folderRows = await tx
      .select({
        id: fileNodes.id,
        path: fileNodes.path,
        directory: fileNodes.directory,
      })
      .from(fileNodes)
      .where(
        and(eq(fileNodes.projectId, projectId), eq(fileNodes.id, folderId)),
      )
      .limit(1)
    const folder = folderRows[0]
    if (!folder || !folder.directory) {
      throw new Error("Folder not found")
    }

    const existingRows = await tx
      .select()
      .from(fileNodes)
      .where(
        and(
          eq(fileNodes.projectId, projectId),
          eq(fileNodes.parentId, folderId),
          eq(fileNodes.name, normalizedName),
        ),
      )
      .limit(1)
    const existingFileNode = existingRows[0]

    if (existingFileNode) {
      if (existingFileNode.directory) {
        throw new FileNodeDirectoryConflictError()
      }

      const updatedNodes = await tx
        .update(fileNodes)
        .set({
          type: fileType.VIDEO,
          format: fileFormat.FILE,
          metadata: mergeAssetFileNodeMetadata(existingFileNode.metadata, {
            metadata: assetMetadata,
            url,
            storageKey,
          }),
          updatedAt: new Date(),
        })
        .where(eq(fileNodes.id, existingFileNode.id))
        .returning()
      const fileNode = updatedNodes[0] ?? existingFileNode

      const existingAssets = await tx
        .select()
        .from(assets)
        .where(
          and(
            eq(assets.projectId, projectId),
            eq(assets.fileNodeId, existingFileNode.id),
            isNull(assets.expireAt),
          ),
        )
        .limit(1)
      const existingAsset = existingAssets[0]

      if (existingAsset) {
        const updatedAssets = await tx
          .update(assets)
          .set({
            name: fileName,
            type: "video",
            url,
            storageKey,
            metadata: assetMetadata,
            updatedAt: new Date(),
          })
          .where(eq(assets.id, existingAsset.id))
          .returning()
        return { fileNode, asset: updatedAssets[0] ?? existingAsset }
      }

      const insertedAssets = await tx
        .insert(assets)
        .values({
          projectId,
          name: fileName,
          type: "video",
          url,
          storageKey,
          source: "user-uploaded",
          fileNodeId: existingFileNode.id,
          metadata: assetMetadata,
        })
        .returning()
      return { fileNode, asset: insertedAssets[0] }
    }

    const posRows = await tx
      .select({ maxPosition: max(fileNodes.position) })
      .from(fileNodes)
      .where(
        and(
          eq(fileNodes.projectId, projectId),
          eq(fileNodes.parentId, folderId),
        ),
      )
    const filePosition = (posRows[0]?.maxPosition ?? 0) + ORDER_GAP

    const insertedNodes = await tx
      .insert(fileNodes)
      .values({
        projectId,
        name: normalizedName,
        parentId: folderId,
        type: fileType.VIDEO,
        format: fileFormat.FILE,
        editable: true,
        position: filePosition,
        path: joinLtree(folder.path, normalizedName),
        metadata: mergeAssetFileNodeMetadata(null, {
          metadata: assetMetadata,
          url,
          storageKey,
        }),
      })
      .returning()
    const fileNode = insertedNodes[0]
    if (!fileNode) {
      throw new Error("Failed to create file node")
    }

    const insertedAssets = await tx
      .insert(assets)
      .values({
        projectId,
        name: fileName,
        type: "video",
        url,
        storageKey,
        source: "user-uploaded",
        fileNodeId: fileNode.id,
        metadata: assetMetadata,
      })
      .returning()
    return { fileNode, asset: insertedAssets[0] }
  })
}

// ============================================================================
// BATCH TRANSACTION
// ============================================================================

export type BatchOperation =
  | { op: "create_track"; data: CreateTrackData }
  | { op: "update_track"; id: string; data: UpdateTrackData }
  | { op: "delete_track"; id: string }
  | { op: "create_clip"; data: CreateClipData }
  | { op: "update_clip"; id: string; data: UpdateClipData }
  | { op: "delete_clip"; id: string }
  | { op: "update_composition"; id: string; data: UpdateCompositionData }

const OP_ORDER: Record<BatchOperation["op"], number> = {
  create_track: 0,
  update_composition: 1,
  update_clip: 2,
  update_track: 3,
  delete_clip: 4,
  delete_track: 5,
  create_clip: 6,
}

export const executeBatch = async (operations: BatchOperation[]) => {
  const sorted = [...operations].sort((a, b) => OP_ORDER[a.op] - OP_ORDER[b.op])

  return db.transaction(async (tx) => {
    const results: Record<string, unknown>[] = []

    for (const operation of sorted) {
      switch (operation.op) {
        case "create_track": {
          const r = await tx
            .insert(videoTracks)
            .values(operation.data)
            .returning()
          results.push({ op: "create_track", id: r[0].id })
          break
        }
        case "update_track": {
          await tx
            .update(videoTracks)
            .set(operation.data)
            .where(eq(videoTracks.id, operation.id))
          results.push({ op: "update_track", id: operation.id })
          break
        }
        case "delete_track": {
          await tx.delete(videoTracks).where(eq(videoTracks.id, operation.id))
          results.push({ op: "delete_track", id: operation.id })
          break
        }
        case "create_clip": {
          const r = await tx
            .insert(videoClips)
            .values(operation.data)
            .returning()
          results.push({ op: "create_clip", id: r[0].id })
          break
        }
        case "update_clip": {
          const { properties, ...scalarFields } = operation.data
          const setClause: Record<string, unknown> = { ...scalarFields }
          if (properties) {
            setClause.properties = sql`${videoClips.properties} || ${JSON.stringify(properties)}::jsonb`
          }
          await tx
            .update(videoClips)
            .set(setClause)
            .where(eq(videoClips.id, operation.id))
          results.push({ op: "update_clip", id: operation.id })
          break
        }
        case "delete_clip": {
          await tx.delete(videoClips).where(eq(videoClips.id, operation.id))
          results.push({ op: "delete_clip", id: operation.id })
          break
        }
        case "update_composition": {
          await applyUpdateComposition(tx, operation.id, operation.data)
          results.push({ op: "update_composition", id: operation.id })
          break
        }
      }
    }

    return results
  })
}
