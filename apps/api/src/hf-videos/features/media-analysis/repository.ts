import { db } from "@/db"
import { hfMediaJobs, hfStyleBlueprints } from "@/db/schema"
import { and, desc, eq, inArray } from "drizzle-orm"
import type {
  HfMediaJobKind,
  HfMediaJobResult,
  HfMediaJobRow,
  HfStyleBlueprintRow,
} from "./model"

/** A run that has not reported for this long has died with its worker. */
const STALE_JOB_MS = 30 * 60 * 1000

type JobKey = {
  projectId: string
  assetId: string | null
  kind: HfMediaJobKind
  inputHash: string
}

/**
 * Returns the one job for this input. `claimed` is true for exactly one
 * caller, which must then start the work.
 */
export async function claimMediaJob(
  key: JobKey,
): Promise<{ job: HfMediaJobRow; claimed: boolean }> {
  const [created] = await db
    .insert(hfMediaJobs)
    .values(key)
    .onConflictDoNothing()
    .returning()
  if (created) return { job: created, claimed: true }

  return db.transaction(async (tx) => {
    const [job] = await tx
      .select()
      .from(hfMediaJobs)
      .where(
        and(
          eq(hfMediaJobs.projectId, key.projectId),
          eq(hfMediaJobs.kind, key.kind),
          eq(hfMediaJobs.inputHash, key.inputHash),
        ),
      )
      .limit(1)
      .for("update")
    if (!job) throw new Error("Media job disappeared")

    const isOpen = job.status === "pending" || job.status === "processing"
    const isStale =
      isOpen && Date.now() - job.updatedAt.getTime() > STALE_JOB_MS
    if (job.status !== "failed" && !isStale) return { job, claimed: false }

    const [reset] = await tx
      .update(hfMediaJobs)
      .set({ status: "pending", stage: null, error: null, result: null })
      .where(eq(hfMediaJobs.id, job.id))
      .returning()
    return { job: reset ?? job, claimed: true }
  })
}

export async function getMediaJob(
  projectId: string,
  id: string,
): Promise<HfMediaJobRow | null> {
  const [job] = await db
    .select()
    .from(hfMediaJobs)
    .where(and(eq(hfMediaJobs.projectId, projectId), eq(hfMediaJobs.id, id)))
    .limit(1)
  return job ?? null
}

export async function findMediaJob(
  key: Omit<JobKey, "assetId">,
): Promise<HfMediaJobRow | null> {
  const [job] = await db
    .select()
    .from(hfMediaJobs)
    .where(
      and(
        eq(hfMediaJobs.projectId, key.projectId),
        eq(hfMediaJobs.kind, key.kind),
        eq(hfMediaJobs.inputHash, key.inputHash),
      ),
    )
    .limit(1)
  return job ?? null
}

export async function listMediaJobsByIds(
  projectId: string,
  ids: string[],
): Promise<HfMediaJobRow[]> {
  if (ids.length === 0) return []
  return db
    .select()
    .from(hfMediaJobs)
    .where(
      and(eq(hfMediaJobs.projectId, projectId), inArray(hfMediaJobs.id, ids)),
    )
}

export async function setMediaJobStage(
  id: string,
  stage: string,
): Promise<void> {
  await db
    .update(hfMediaJobs)
    .set({ status: "processing", stage })
    .where(eq(hfMediaJobs.id, id))
}

export async function completeMediaJob(
  id: string,
  result: HfMediaJobResult,
): Promise<void> {
  await db
    .update(hfMediaJobs)
    .set({ status: "completed", stage: null, error: null, result })
    .where(eq(hfMediaJobs.id, id))
}

export async function failMediaJob(id: string, error: string): Promise<void> {
  await db
    .update(hfMediaJobs)
    .set({ status: "failed", stage: null, error: error.slice(0, 1000) })
    .where(eq(hfMediaJobs.id, id))
}

export async function saveStyleBlueprint(
  values: typeof hfStyleBlueprints.$inferInsert,
): Promise<HfStyleBlueprintRow> {
  const [row] = await db
    .insert(hfStyleBlueprints)
    .values(values)
    .onConflictDoUpdate({
      target: hfStyleBlueprints.assetId,
      set: {
        blueprint: values.blueprint,
        measurements: values.measurements,
        analyzerVersion: values.analyzerVersion,
        updatedAt: new Date(),
      },
    })
    .returning()
  if (!row) throw new Error("Failed to save the style blueprint")
  return row
}

export async function listStyleBlueprints(
  projectId: string,
): Promise<HfStyleBlueprintRow[]> {
  return db
    .select()
    .from(hfStyleBlueprints)
    .where(eq(hfStyleBlueprints.projectId, projectId))
    .orderBy(desc(hfStyleBlueprints.updatedAt))
}
