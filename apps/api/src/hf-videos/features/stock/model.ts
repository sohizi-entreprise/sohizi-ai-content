import { z } from "zod"
import type { HfAssetAttribution, HfAssetProvider } from "../assets/model"
import type { HfAssetMetadata, HfAssetUsage } from "../requests/model"

export const HF_STOCK_TYPES = [
  "image",
  "video",
  "audio",
  "sound_effect",
  "gif",
  "sticker",
  "clip",
] as const

export type HfStockType = (typeof HF_STOCK_TYPES)[number]
export type HfStockProvider = Exclude<HfAssetProvider, "google_fonts">

export const HF_STOCK_PROVIDERS: Record<HfStockType, HfStockProvider> = {
  image: "pixabay",
  video: "pixabay",
  audio: "freesound",
  sound_effect: "freesound",
  gif: "klipy",
  sticker: "klipy",
  clip: "klipy",
}

/** Narrows a search; types that aren't listed have no filter. */
export const HF_STOCK_FILTERS = {
  image: ["all", "photo", "illustration", "vector"],
  video: ["all", "film", "animation"],
} as const

export type HfStockFilter =
  (typeof HF_STOCK_FILTERS)[keyof typeof HF_STOCK_FILTERS][number]

const ALL_FILTERS = [
  ...new Set<HfStockFilter>(Object.values(HF_STOCK_FILTERS).flat()),
]

function isFilterFor(type: HfStockType, filter: HfStockFilter): boolean {
  if (type !== "image" && type !== "video") return false
  const allowed: ReadonlyArray<HfStockFilter> = HF_STOCK_FILTERS[type]
  return allowed.includes(filter)
}

/** A provider's item with everything needed to show it and to save it. */
export type HfStockItem = {
  id: string
  type: HfStockType
  title: string
  previewUrl: string
  /** Plays on hover or click, when the preview is only a still. */
  playbackUrl: string | null
  fileUrl: string
  usage: HfAssetUsage
  metadata: HfAssetMetadata
  attribution: HfAssetAttribution
}

export type HfStockSearchItem = Pick<
  HfStockItem,
  "id" | "type" | "title" | "previewUrl" | "playbackUrl" | "attribution"
> & { width?: number; height?: number; duration?: number }

export type HfStockSearchResult = {
  provider: HfStockProvider
  /** False when the server has no key for this provider. */
  available: boolean
  items: HfStockSearchItem[]
  hasMore: boolean
}

export const STOCK_PER_PAGE = 24

export const searchStockQuerySchema = z
  .object({
    type: z.enum(HF_STOCK_TYPES),
    q: z.string().trim().min(1).max(100),
    page: z.coerce.number().int().min(1).max(200).default(1),
    filter: z.enum(ALL_FILTERS).optional(),
  })
  .refine(({ type, filter }) => !filter || isFilterFor(type, filter), {
    message: "This filter doesn't fit the content type",
    path: ["filter"],
  })

export const importStockSchema = z
  .object({
    type: z.enum(HF_STOCK_TYPES),
    id: z.string().min(1).max(200),
  })
  .refine(
    ({ type, id }) =>
      HF_STOCK_PROVIDERS[type] === "klipy"
        ? /^[\w-]+$/.test(id)
        : /^\d{1,18}$/.test(id),
    { message: "Invalid stock item id", path: ["id"] },
  )

export type SearchStockInput = z.infer<typeof searchStockQuerySchema>
export type ImportStockInput = z.infer<typeof importStockSchema>

export function toStockSearchItem(item: HfStockItem): HfStockSearchItem {
  const { metadata } = item
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    previewUrl: item.previewUrl,
    playbackUrl: item.playbackUrl,
    attribution: item.attribution,
    ...("width" in metadata ? { width: metadata.width } : {}),
    ...("height" in metadata ? { height: metadata.height } : {}),
    ...("duration" in metadata ? { duration: metadata.duration } : {}),
  }
}
