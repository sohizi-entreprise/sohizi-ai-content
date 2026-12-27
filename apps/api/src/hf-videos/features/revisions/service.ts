import { NotFound } from "@/features/error"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import * as timelineService from "../timeline/service"
import * as revisionsRepo from "./repository"

export async function listRevisions(projectId: string, limit = 20) {
  const composition = await timelineService.getCompositionByProjectId(projectId)
  if (!composition) {
    throw new NotFound(`Composition for project ${projectId} not found`)
  }

  const rows = await revisionsRepo.listRevisionsByCompositionId(
    composition.id,
    limit,
  )
  return {
    compositionId: composition.id,
    currentRevision: composition.currentRevision,
    revisions: rows.map((rev) => ({
      revisionNumber: rev.revisionNumber,
      label: rev.label,
      createdAt: rev.createdAt,
      aspectRatio: rev.specSnapshot.aspectRatio,
      durationSeconds: rev.specSnapshot.durationSeconds,
      trackCount: rev.specSnapshot.tracks.length,
      clipCount: rev.specSnapshot.clips.length,
      lintOk: rev.lintSummary.ok,
      lintErrorCount: rev.lintSummary.errorCount,
    })),
  }
}

export async function insertRevision(
  input: Parameters<typeof revisionsRepo.insertRevisionRow>[0],
) {
  return revisionsRepo.insertRevisionRow(input)
}

export async function restoreRevision(
  projectId: string,
  revisionNumber: number,
) {
  return withProjectMutationLock(projectId, async () => {
    const composition =
      await timelineService.getCompositionByProjectId(projectId)
    if (!composition) {
      throw new NotFound(`Composition for project ${projectId} not found`)
    }

    const target = await revisionsRepo.getRevisionByNumber(
      composition.id,
      revisionNumber,
    )
    if (!target) {
      throw new NotFound(
        `Revision #${revisionNumber} not found for composition ${composition.id}`,
      )
    }

    await revisionsRepo.restoreCompositionSnapshot(
      composition.id,
      target.specSnapshot,
    )

    const { bundle, lintSummary } =
      await timelineService.recompileAndValidateProject(projectId, {
        saveRevision: true,
        revisionLabel: `Restored revision #${revisionNumber} (${target.label})`,
      })

    return {
      status: "restored" as const,
      restoredFromRevision: revisionNumber,
      currentRevision: bundle.composition.currentRevision,
      durationSeconds: bundle.composition.durationSeconds,
      trackCount: bundle.tracks.length,
      clipCount: bundle.clips.length,
      lintSummary,
      bundle,
    }
  })
}
