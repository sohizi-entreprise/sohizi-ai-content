import type { HfAsset } from "@/shared/api"
import {
  completeAssetUpload,
  createAssetUploadUrl,
  putFileToStorage,
} from "@/shared/api"

export type AssetUploadKind = "image" | "video" | "audio"

const MB = 1024 * 1024
const PROBE_TIMEOUT_MS = 8000

/** Same limits and file types as the API, checked here so nobody waits for a refusal. */
const UPLOAD_RULES: Record<
  AssetUploadKind,
  { maxMb: number; types: Partial<Record<string, string>>; hint: string }
> = {
  image: {
    maxMb: 10,
    types: {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      avif: "image/avif",
      gif: "image/gif",
    },
    hint: "PNG, JPG, WebP, AVIF or GIF, up to 10 MB",
  },
  video: {
    maxMb: 250,
    types: { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" },
    hint: "MP4, WebM or MOV, up to 250 MB",
  },
  audio: {
    maxMb: 250,
    types: {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      m4a: "audio/mp4",
      aac: "audio/aac",
      ogg: "audio/ogg",
      flac: "audio/flac",
    },
    hint: "MP3, WAV, M4A, AAC, OGG or FLAC, up to 250 MB",
  },
}

export function getUploadHint(kind: AssetUploadKind): string {
  return UPLOAD_RULES[kind].hint
}

export function getUploadAccept(kind: AssetUploadKind): string {
  return Object.keys(UPLOAD_RULES[kind].types)
    .map((extension) => `.${extension}`)
    .join(",")
}

/** Browsers name some types differently, or not at all, so the extension decides. */
export function getUploadContentType(
  kind: AssetUploadKind,
  fileName: string,
): string | null {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? ""
  return UPLOAD_RULES[kind].types[extension] ?? null
}

export function getUploadProblem(
  kind: AssetUploadKind,
  file: Pick<File, "name" | "size">,
): string | null {
  const { hint, maxMb } = UPLOAD_RULES[kind]
  if (!getUploadContentType(kind, file.name)) {
    return `This file type isn't supported. Use ${hint}.`
  }
  if (file.size === 0) return "This file is empty."
  if (file.size > maxMb * MB) {
    return `This file is too big. The limit for ${kind} files is ${maxMb} MB.`
  }
  return null
}

type MediaDetails = { width?: number; height?: number; duration?: number }

function readImage(url: string, finish: (details: MediaDetails) => void) {
  const image = new Image()
  image.onload = () =>
    finish({
      width: image.naturalWidth || undefined,
      height: image.naturalHeight || undefined,
    })
  image.onerror = () => finish({})
  image.src = url
}

function readPlayable(
  kind: "video" | "audio",
  url: string,
  finish: (details: MediaDetails) => void,
) {
  const media = document.createElement(kind)
  media.preload = "metadata"
  media.onloadedmetadata = () => {
    const size =
      media instanceof HTMLVideoElement
        ? {
            width: media.videoWidth || undefined,
            height: media.videoHeight || undefined,
          }
        : {}
    const hasDuration = Number.isFinite(media.duration) && media.duration > 0
    finish({ ...size, duration: hasDuration ? media.duration : undefined })
  }
  media.onerror = () => finish({})
  media.src = url
}

/** Best effort: a file the browser can't read is still uploaded, without these. */
async function readMediaDetails(
  kind: AssetUploadKind,
  file: File,
): Promise<MediaDetails> {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<MediaDetails>((resolve) => {
      setTimeout(() => resolve({}), PROBE_TIMEOUT_MS)
      if (kind === "image") readImage(url, resolve)
      else readPlayable(kind, url, resolve)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function uploadProjectAsset(input: {
  projectId: string
  kind: AssetUploadKind
  file: File
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}): Promise<HfAsset> {
  const { projectId, kind, file, onProgress, signal } = input
  const contentType = getUploadContentType(kind, file.name)
  const problem = getUploadProblem(kind, file)
  if (problem || !contentType) {
    throw new Error(problem ?? "This file type isn't supported.")
  }

  const [details, upload] = await Promise.all([
    readMediaDetails(kind, file),
    createAssetUploadUrl(
      projectId,
      { fileName: file.name, contentType, contentLength: file.size },
      signal,
    ),
  ])
  await putFileToStorage({
    url: upload.url,
    file,
    contentType,
    onProgress,
    signal,
  })
  return completeAssetUpload(
    projectId,
    {
      storageKey: upload.storageKey,
      name: file.name.replace(/\.[^.]+$/, "") || file.name,
      ...details,
    },
    signal,
  )
}
