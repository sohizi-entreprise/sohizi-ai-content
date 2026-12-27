import { prepareAudioMap } from "@/hf-videos/features/media-analysis/jobs"
import { BadRequest, InternalServerError, NotFound } from "@/features/error"
import { deleteFile, uploadFromUrl } from "@/features/media-engine/storage"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import {
  buildProjectAssetKey,
  getUploadKind,
  HF_UPLOAD_MAX_BYTES,
  uploadTooLargeMessage,
  type HfAssetView,
} from "../assets/model"
import {
  findAssetByExternalId,
  insertAsset,
  toAssetView,
} from "../assets/repository"
import { getFreesoundItem, searchFreesound } from "./freesound"
import { getKlipyItem, searchKlipy } from "./klipy"
import {
  HF_STOCK_PROVIDERS,
  toStockSearchItem,
  type HfStockItem,
  type HfStockProvider,
  type HfStockSearchResult,
  type HfStockType,
  type ImportStockInput,
  type SearchStockInput,
} from "./model"
import { getPixabayItem, searchPixabay } from "./pixabay"

const API_KEY_ENV: Record<HfStockProvider, string> = {
  pixabay: "PIXABAY_KEY",
  freesound: "FREESOUND_API_KEY",
  klipy: "KLIPY_KEY",
}

function getApiKey(provider: HfStockProvider): string | null {
  return process.env[API_KEY_ENV[provider]]?.trim() || null
}

export async function searchStock(
  input: SearchStockInput,
  userId: string,
): Promise<HfStockSearchResult> {
  const provider = HF_STOCK_PROVIDERS[input.type]
  const apiKey = getApiKey(provider)
  if (!apiKey) return { provider, available: false, items: [], hasMore: false }

  const result =
    provider === "pixabay"
      ? await searchPixabay(apiKey, input)
      : provider === "freesound"
        ? await searchFreesound(apiKey, input)
        : await searchKlipy(apiKey, input, userId)
  return {
    provider,
    available: true,
    items: result.items.map(toStockSearchItem),
    hasMore: result.hasMore,
  }
}

function getStockItem(
  apiKey: string,
  type: HfStockType,
  id: string,
): Promise<HfStockItem | null> {
  switch (type) {
    case "image":
    case "video":
      return getPixabayItem(apiKey, type, id)
    case "audio":
    case "sound_effect":
      return getFreesoundItem(apiKey, type, id)
    case "gif":
    case "sticker":
    case "clip":
      return getKlipyItem(apiKey, type, id)
  }
}

async function copyStockFile(projectId: string, item: HfStockItem) {
  const kind =
    item.type === "image" ? "image" : item.type === "video" ? "video" : "audio"
  const isPng =
    "mimeType" in item.metadata && item.metadata.mimeType === "image/png"
  const extension = {
    image: isPng ? "png" : "jpg",
    video: "mp4",
    audio: "mp3",
  }[kind]
  const uploaded = await uploadFromUrl(
    item.fileUrl,
    buildProjectAssetKey(
      projectId,
      `${item.attribution.provider}-${item.id}.${extension}`,
    ),
  )
  const { contentType } = uploaded
  const isUnknownType = contentType === "application/octet-stream"
  if (!isUnknownType && getUploadKind(contentType) !== kind) {
    await deleteFile(uploaded.storageKey)
    throw new InternalServerError("The stock library sent an unexpected file.")
  }
  if (uploaded.size > HF_UPLOAD_MAX_BYTES[kind]) {
    await deleteFile(uploaded.storageKey)
    throw new BadRequest(uploadTooLargeMessage(kind))
  }
  return {
    ...uploaded,
    mimeType: isUnknownType ? undefined : contentType,
  }
}

/** Pixabay image links expire, so a failed copy is tried once more with a new link. */
async function copyWithFreshLink(
  projectId: string,
  item: HfStockItem,
  apiKey: string,
) {
  try {
    return await copyStockFile(projectId, item)
  } catch (error) {
    const { type } = item
    if (error instanceof BadRequest || (type !== "image" && type !== "video")) {
      throw error
    }
    const fresh = await getPixabayItem(apiKey, type, item.id, { refresh: true })
    if (!fresh) throw new NotFound("This stock item isn't available.")
    return copyStockFile(projectId, fresh)
  }
}

export async function importStockItem(
  projectId: string,
  input: ImportStockInput,
): Promise<HfAssetView> {
  const provider = HF_STOCK_PROVIDERS[input.type]
  const apiKey = getApiKey(provider)
  if (!apiKey) throw new InternalServerError(`${provider} isn't set up.`)

  const item = await getStockItem(apiKey, input.type, input.id)
  if (!item) throw new NotFound("This stock item isn't available.")

  const findExisting = () =>
    findAssetByExternalId(projectId, provider, item.attribution.externalId)
  const existing = await findExisting()
  if (existing) return toAssetView(existing)

  // KLIPY's terms don't allow storing its content, so those assets keep its URL.
  const copy =
    provider === "klipy"
      ? null
      : await copyWithFreshLink(projectId, item, apiKey)

  return withProjectMutationLock(projectId, async () => {
    const added = await findExisting()
    if (added) {
      if (copy) await deleteFile(copy.storageKey)
      return toAssetView(added)
    }
    const asset = await insertAsset({
      projectId,
      name: item.title.slice(0, 255),
      type: item.metadata.type,
      source: "stock",
      usage: item.usage,
      url: copy?.url ?? item.fileUrl,
      storageKey: copy?.storageKey ?? null,
      metadata: copy
        ? {
            ...item.metadata,
            ...(copy.mimeType ? { mimeType: copy.mimeType } : {}),
            sizeBytes: copy.size,
          }
        : item.metadata,
      attribution: item.attribution,
    })
    // Sounds left on the provider's servers are not ours to measure.
    if (copy) prepareAudioMap(asset)
    return toAssetView(asset)
  })
}
