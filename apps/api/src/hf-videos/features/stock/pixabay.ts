import { fetchProviderJson } from "@/hf-videos/libs/provider-fetch"
import { cacheStock } from "./cache"
import type { HfStockItem, SearchStockInput } from "./model"
import { STOCK_PER_PAGE } from "./model"

const IMAGE_API = "https://pixabay.com/api/"
const VIDEO_API = "https://pixabay.com/api/videos/"
const LARGE_IMAGE_SIDE = 1280
const FULL_HD_SIDE = 1920
/** Pixabay never returns more than this many results for one search. */
const MAX_RESULTS = 500
const LICENSE = {
  license: "Pixabay Content License",
  licenseUrl: "https://pixabay.com/service/license-summary/",
}

type PixabayHit = {
  id: number
  pageURL: string
  tags: string
  user_id: number
  user: string
}

export type PixabayImage = PixabayHit & {
  webformatURL: string
  largeImageURL: string
  /** Only sent to accounts with full API access. */
  fullHDURL?: string
  imageWidth: number
  imageHeight: number
}

export type PixabayVideoFile = {
  /** Empty when this size doesn't exist. */
  url: string
  width: number
  height: number
  size: number
  thumbnail: string
}

export type PixabayVideo = PixabayHit & {
  duration: number
  videos: Partial<
    Record<"large" | "medium" | "small" | "tiny", PixabayVideoFile>
  >
}

type PixabayResponse<T> = { totalHits: number; hits: T[] }
type PixabayType = "image" | "video"

/** "blossom, bloom, flower" reads as "Blossom, bloom, flower". */
function titleFromTags(hit: PixabayHit, fallback: string): string {
  const tags = hit.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(", ")
  return tags
    ? tags.charAt(0).toUpperCase() + tags.slice(1)
    : `${fallback} by ${hit.user}`
}

function attributionFor(hit: PixabayHit, type: PixabayType) {
  return {
    provider: "pixabay" as const,
    // Images and videos are numbered separately, so the number isn't enough.
    externalId: `${type}-${hit.id}`,
    sourceUrl: hit.pageURL,
    author: hit.user,
    authorUrl: `https://pixabay.com/users/${encodeURIComponent(hit.user)}-${hit.user_id}/`,
    ...LICENSE,
  }
}

export function mapPixabayImage(image: PixabayImage): HfStockItem {
  const fileUrl = image.fullHDURL || image.largeImageURL
  const maxSide = image.fullHDURL ? FULL_HD_SIDE : LARGE_IMAGE_SIDE
  const scale = Math.min(
    1,
    maxSide / Math.max(image.imageWidth, image.imageHeight),
  )
  const isPng = new URL(fileUrl).pathname.toLowerCase().endsWith(".png")
  return {
    id: String(image.id),
    type: "image",
    title: titleFromTags(image, "Image"),
    previewUrl: image.webformatURL,
    playbackUrl: null,
    fileUrl,
    usage: "b_roll",
    metadata: {
      type: "image",
      mimeType: isPng ? "image/png" : "image/jpeg",
      width: Math.round(image.imageWidth * scale),
      height: Math.round(image.imageHeight * scale),
    },
    attribution: attributionFor(image, "image"),
  }
}

const longSide = (file: PixabayVideoFile) => Math.max(file.width, file.height)

/** Largest version up to Full HD, or the smallest one when they are all bigger. */
export function pickPixabayVideoFile(
  videos: PixabayVideo["videos"],
): PixabayVideoFile | null {
  const sorted = Object.values(videos)
    .filter((file) => Boolean(file?.url))
    .sort((a, b) => longSide(a) - longSide(b))
  return (
    sorted.filter((file) => longSide(file) <= FULL_HD_SIDE).at(-1) ??
    sorted[0] ??
    null
  )
}

export function mapPixabayVideo(video: PixabayVideo): HfStockItem | null {
  const file = pickPixabayVideoFile(video.videos)
  if (!file) return null
  const preview = video.videos.tiny?.url ? video.videos.tiny : file
  return {
    id: String(video.id),
    type: "video",
    title: titleFromTags(video, "Video"),
    previewUrl: preview.thumbnail,
    playbackUrl: preview.url,
    fileUrl: file.url,
    usage: "b_roll",
    metadata: {
      type: "video",
      mimeType: "video/mp4",
      width: file.width,
      height: file.height,
      duration: video.duration,
    },
    attribution: attributionFor(video, "video"),
  }
}

async function request(
  apiKey: string,
  type: PixabayType,
  query: Record<string, string>,
): Promise<{ items: HfStockItem[]; totalHits: number }> {
  const params = new URLSearchParams({ key: apiKey, ...query })
  if (type === "video") {
    const data = await fetchProviderJson<PixabayResponse<PixabayVideo>>(
      "Pixabay",
      `${VIDEO_API}?${params}`,
    )
    return {
      items: data.hits.map(mapPixabayVideo).filter((item) => item !== null),
      totalHits: data.totalHits,
    }
  }
  const data = await fetchProviderJson<PixabayResponse<PixabayImage>>(
    "Pixabay",
    `${IMAGE_API}?${params}`,
  )
  return { items: data.hits.map(mapPixabayImage), totalHits: data.totalHits }
}

/** Pixabay requires results to be cached for 24 hours. */
export function searchPixabay(
  apiKey: string,
  input: SearchStockInput,
): Promise<{ items: HfStockItem[]; hasMore: boolean }> {
  const type = input.type === "video" ? "video" : "image"
  const filter = input.filter ?? "all"
  const q = input.q.trim().toLowerCase().replace(/\s+/g, " ")
  return cacheStock(
    ["pixabay", "search", type, filter, q, input.page],
    async () => {
      const { items, totalHits } = await request(apiKey, type, {
        q,
        [type === "video" ? "video_type" : "image_type"]: filter,
        safesearch: "true",
        page: String(input.page),
        per_page: String(STOCK_PER_PAGE),
      })
      return {
        items,
        hasMore: input.page * STOCK_PER_PAGE < Math.min(totalHits, MAX_RESULTS),
      }
    },
  )
}

/** Image links expire, so `refresh` asks Pixabay again instead of the cache. */
export function getPixabayItem(
  apiKey: string,
  type: PixabayType,
  id: string,
  options?: { refresh?: boolean },
): Promise<HfStockItem | null> {
  return cacheStock(
    ["pixabay", "item", type, id],
    async () => (await request(apiKey, type, { id })).items[0] ?? null,
    options,
  )
}
