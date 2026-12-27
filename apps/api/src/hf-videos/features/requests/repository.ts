import { db } from "@/db"
import { hfAssets, hfRequests } from "@/db/schema"
import { and, asc, eq, inArray } from "drizzle-orm"
import type {
  HfAssetRow,
  HfAssetSource,
  HfAssetType,
  HfRequestPayload,
  HfRequestRow,
  HfRequestStatus,
} from "./model"

export async function createHfRequestRow(input: {
  projectId: string
  userId?: string | null
  source: HfAssetSource
  assetType: HfAssetType
  status?: HfRequestStatus
  request: HfRequestPayload
}): Promise<HfRequestRow> {
  const [created] = await db
    .insert(hfRequests)
    .values({
      projectId: input.projectId,
      userId: input.userId ?? null,
      source: input.source,
      assetType: input.assetType,
      status: input.status ?? "pending",
      request: input.request,
    })
    .returning()
  if (!created) throw new Error("Failed to insert hf_requests row")
  return created
}

export async function getHfRequestById(
  projectId: string,
  requestId: string,
): Promise<HfRequestRow | null> {
  const [row] = await db
    .select()
    .from(hfRequests)
    .where(
      and(eq(hfRequests.projectId, projectId), eq(hfRequests.id, requestId)),
    )
    .limit(1)
  return row ?? null
}

export async function listHfAssetsByRequestId(
  projectId: string,
  requestId: string,
): Promise<HfAssetRow[]> {
  return db
    .select()
    .from(hfAssets)
    .where(
      and(eq(hfAssets.projectId, projectId), eq(hfAssets.requestId, requestId)),
    )
    .orderBy(asc(hfAssets.createdAt))
}

export async function getHfRequestWithAssets(
  projectId: string,
  requestId: string,
): Promise<{ request: HfRequestRow; assets: HfAssetRow[] } | null> {
  const request = await getHfRequestById(projectId, requestId)
  if (!request) return null
  const assets = await listHfAssetsByRequestId(projectId, requestId)
  return { request, assets }
}

export async function listHfRequestsWithAssetsByIds(
  projectId: string,
  requestIds: string[],
): Promise<Array<{ request: HfRequestRow; assets: HfAssetRow[] }>> {
  if (requestIds.length === 0) return []
  const [requests, assets] = await Promise.all([
    db
      .select()
      .from(hfRequests)
      .where(
        and(
          eq(hfRequests.projectId, projectId),
          inArray(hfRequests.id, requestIds),
        ),
      ),
    db
      .select()
      .from(hfAssets)
      .where(
        and(
          eq(hfAssets.projectId, projectId),
          inArray(hfAssets.requestId, requestIds),
        ),
      )
      .orderBy(asc(hfAssets.createdAt)),
  ])

  const assetsByRequestId = new Map<string, HfAssetRow[]>()
  for (const asset of assets) {
    if (!asset.requestId) continue
    const list = assetsByRequestId.get(asset.requestId) ?? []
    list.push(asset)
    assetsByRequestId.set(asset.requestId, list)
  }

  return requests.map((request) => ({
    request,
    assets: assetsByRequestId.get(request.id) ?? [],
  }))
}
