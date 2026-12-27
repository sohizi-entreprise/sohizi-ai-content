import { afterEach, describe, expect, it, mock, spyOn } from "bun:test"
import * as storage from "@/features/media-engine/storage"
import type { HfAssetRow } from "../requests/model"
import {
  buildProjectAssetKey,
  getUploadKind,
  HF_UPLOAD_MAX_BYTES,
  isProjectAssetKey,
} from "./model"
import * as assetsRepo from "./repository"
import { completeAssetUpload, createAssetUploadUrl } from "./service"

const PROJECT = "11111111-1111-4111-8111-111111111111"
const OTHER_PROJECT = "22222222-2222-4222-8222-222222222222"
const MB = 1024 * 1024

afterEach(() => {
  mock.restore()
})

function fakeInsert() {
  return spyOn(assetsRepo, "insertAsset").mockImplementation(
    async (values) => ({ id: "asset", ...values }) as unknown as HfAssetRow,
  )
}

describe("upload limits", () => {
  it("allows 10 MB images and 250 MB video and audio", () => {
    expect(HF_UPLOAD_MAX_BYTES).toEqual({
      image: 10 * MB,
      video: 250 * MB,
      audio: 250 * MB,
    })
  })

  it("refuses a file one byte over the limit before signing", async () => {
    const sign = spyOn(storage, "generateSignedUploadUrl")
    for (const [contentType, limit] of [
      ["image/png", 10 * MB],
      ["video/mp4", 250 * MB],
      ["audio/mpeg", 250 * MB],
    ] as const) {
      await expect(
        createAssetUploadUrl(PROJECT, {
          fileName: "file",
          contentType,
          contentLength: limit + 1,
        }),
      ).rejects.toThrow("too big")
    }
    expect(sign).not.toHaveBeenCalled()
  })

  it("signs a large audio file under the project's own folder", async () => {
    const sign = spyOn(storage, "generateSignedUploadUrl").mockResolvedValue({
      url: "https://signed",
      storageKey: "key",
    })
    await createAssetUploadUrl(PROJECT, {
      fileName: "song.mp3",
      contentType: "audio/mpeg",
      contentLength: 200 * MB,
    })
    const override = sign.mock.calls[0]?.[3]
    expect(override?.maxBytes).toBe(250 * MB)
    expect(isProjectAssetKey(PROJECT, override?.storageKey ?? "")).toBe(true)
  })

  it("doesn't accept SVG or other files", () => {
    expect(getUploadKind("image/svg+xml")).toBeNull()
    expect(getUploadKind("application/pdf")).toBeNull()
    expect(getUploadKind("image/PNG; charset=binary")).toBe("image")
  })
})

describe("project storage keys", () => {
  it("cleans up file names", () => {
    const key = buildProjectAssetKey(PROJECT, "../../Été photo (1).PNG")
    expect(key).toMatch(/\/assets\/[0-9a-f-]{36}\/[a-z0-9._-]+\.png$/)
    expect(isProjectAssetKey(PROJECT, key)).toBe(true)
  })

  it("rejects keys from another project, other folders and path tricks", () => {
    const id = crypto.randomUUID()
    for (const key of [
      buildProjectAssetKey(OTHER_PROJECT, "a.png"),
      `projects/${PROJECT}/other/${id}/a.png`,
      `projects/${PROJECT}/assets/${id}/../../../a.png`,
      `projects/${PROJECT}/assets/${id}/deep/a.png`,
      "fonts/google/inter/v1/400-normal.woff2",
    ]) {
      expect(isProjectAssetKey(PROJECT, key)).toBe(false)
    }
  })
})

describe("completing an upload", () => {
  it("refuses a key that isn't the project's without reading storage", async () => {
    const exists = spyOn(storage, "fileExists")
    await expect(
      completeAssetUpload(PROJECT, {
        storageKey: buildProjectAssetKey(OTHER_PROJECT, "a.png"),
        name: "a",
      }),
    ).rejects.toThrow("doesn't belong")
    expect(exists).not.toHaveBeenCalled()
  })

  it("deletes a stored file that turns out to be too big", async () => {
    const storageKey = buildProjectAssetKey(PROJECT, "a.png")
    spyOn(assetsRepo, "findAssetByStorageKey").mockResolvedValue(null)
    spyOn(storage, "fileExists").mockResolvedValue(true)
    spyOn(storage, "getFileStat").mockResolvedValue({
      contentType: "image/png",
      size: 10 * MB + 1,
    })
    const remove = spyOn(storage, "deleteFile").mockResolvedValue(undefined)
    const insert = fakeInsert()
    await expect(
      completeAssetUpload(PROJECT, { storageKey, name: "a" }),
    ).rejects.toThrow("too big")
    expect(remove).toHaveBeenCalledWith(storageKey)
    expect(insert).not.toHaveBeenCalled()
  })

  it("saves a GIF as a gif, with the size measured by storage", async () => {
    const storageKey = buildProjectAssetKey(PROJECT, "a.gif")
    spyOn(assetsRepo, "findAssetByStorageKey").mockResolvedValue(null)
    spyOn(storage, "fileExists").mockResolvedValue(true)
    spyOn(storage, "getFileStat").mockResolvedValue({
      contentType: "image/gif",
      size: 1234,
    })
    spyOn(storage, "buildPublicUrl").mockReturnValue("https://cdn/a.gif")
    fakeInsert()
    const asset = await completeAssetUpload(PROJECT, {
      storageKey,
      name: "a",
      width: 20,
      height: 10,
    })
    expect(asset.type).toBe("gif")
    expect(asset.metadata).toMatchObject({ sizeBytes: 1234, width: 20 })
  })
})
