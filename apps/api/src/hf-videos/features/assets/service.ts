import { prepareAudioMap } from "@/hf-videos/features/media-analysis/jobs"
import { BadRequest, NotFound } from "@/features/error"
import * as storage from "@/features/media-engine/storage"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import {
  buildProjectAssetKey,
  buildUploadMetadata,
  getUploadKind,
  HF_UPLOAD_MAX_BYTES,
  isProjectAssetKey,
  uploadTooLargeMessage,
  type CompleteUploadInput,
  type CreateUploadUrlInput,
  type HfAssetView,
} from "./model"
import * as assetsRepo from "./repository"

const UNSUPPORTED_FILE = "This file type isn't supported."

export async function createAssetUploadUrl(
  projectId: string,
  input: CreateUploadUrlInput,
): Promise<{ url: string; storageKey: string }> {
  const kind = getUploadKind(input.contentType)
  if (!kind) throw new BadRequest(UNSUPPORTED_FILE)
  const maxBytes = HF_UPLOAD_MAX_BYTES[kind]
  if (input.contentLength > maxBytes) {
    throw new BadRequest(uploadTooLargeMessage(kind))
  }
  return storage.generateSignedUploadUrl(
    input.fileName,
    input.contentType,
    input.contentLength,
    { maxBytes, storageKey: buildProjectAssetKey(projectId, input.fileName) },
  )
}

export async function completeAssetUpload(
  projectId: string,
  input: CompleteUploadInput,
): Promise<HfAssetView> {
  const { storageKey } = input
  if (!isProjectAssetKey(projectId, storageKey)) {
    throw new BadRequest("This upload doesn't belong to the project.")
  }

  return withProjectMutationLock(projectId, async () => {
    const existing = await assetsRepo.findAssetByStorageKey(
      projectId,
      storageKey,
    )
    if (existing) return assetsRepo.toAssetView(existing)

    if (!(await storage.fileExists(storageKey))) {
      throw new NotFound("The uploaded file wasn't found.")
    }
    const stat = await storage.getFileStat(storageKey)
    const kind = getUploadKind(stat.contentType)
    if (!kind || stat.size > HF_UPLOAD_MAX_BYTES[kind]) {
      await storage.deleteFile(storageKey)
      throw new BadRequest(
        kind ? uploadTooLargeMessage(kind) : UNSUPPORTED_FILE,
      )
    }

    const metadata = buildUploadMetadata({
      kind,
      mimeType: stat.contentType,
      sizeBytes: stat.size,
      width: input.width,
      height: input.height,
      duration: input.duration,
    })
    const asset = await assetsRepo.insertAsset({
      projectId,
      name: input.name,
      type: metadata.type,
      source: "user_uploaded",
      url: storage.buildPublicUrl(storageKey),
      storageKey,
      metadata,
    })
    prepareAudioMap(asset)
    return assetsRepo.toAssetView(asset)
  })
}
