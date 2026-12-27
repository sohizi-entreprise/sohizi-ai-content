import { fetchProviderJson } from "@/hf-videos/libs/provider-fetch"
import type { HfStockItem, SearchStockInput } from "./model"
import { STOCK_PER_PAGE } from "./model"

const API = "https://api.klipy.com/api/v1"
const LICENSE = {
  license: "KLIPY API Terms",
  licenseUrl: "https://klipy.com/support/api-terms",
}

type KlipyType = "gif" | "sticker" | "clip"

const PATHS: Record<KlipyType, string> = {
  gif: "gifs",
  sticker: "stickers",
  clip: "clips",
}

type KlipyFile = { url: string; width: number; height: number; size?: number }
type KlipySizes = Partial<
  Record<"hd" | "md" | "sm" | "xs", Partial<Record<string, KlipyFile>>>
>

export type KlipyItem = {
  slug: string
  title?: string
  url?: string
  file: KlipySizes | { mp4?: string; gif?: string; webp?: string }
  file_meta?: Partial<Record<string, Omit<KlipyFile, "url">>>
}

function attribution(item: KlipyItem, type: KlipyType, id: string) {
  return {
    provider: "klipy" as const,
    externalId: id,
    sourceUrl: item.url ?? `https://klipy.com/${PATHS[type]}/${id}`,
    ...LICENSE,
  }
}

/** Search adds a tracking suffix to slugs ("cat-1--kXyz"); the item's own slug has none. */
function itemId(slug: string): string {
  return slug.replace(/--k\w+$/, "")
}

export function mapKlipyItem(
  item: KlipyItem,
  type: KlipyType,
): HfStockItem | null {
  const id = itemId(item.slug)
  const title = item.title?.trim() || "Untitled"

  if (type === "clip") {
    const file = item.file as { mp4?: string; gif?: string; webp?: string }
    if (typeof file.mp4 !== "string") return null
    const meta = item.file_meta?.mp4
    return {
      id,
      type,
      title,
      previewUrl: file.webp ?? file.gif ?? file.mp4,
      playbackUrl: file.mp4,
      fileUrl: file.mp4,
      usage: "b_roll",
      metadata: {
        type: "video",
        mimeType: "video/mp4",
        sizeBytes: meta?.size,
        width: meta?.width,
        height: meta?.height,
        hasAudio: true,
      },
      attribution: attribution(item, type, id),
    }
  }

  const sizes = item.file as KlipySizes
  // WebP keeps soft transparent edges, which matter for stickers but not GIFs.
  const formats = type === "sticker" ? ["webp", "gif"] : ["gif", "webp"]
  const best = sizes.hd ?? sizes.md ?? sizes.sm
  const small = sizes.sm ?? sizes.md ?? sizes.hd
  const format = formats.find((name) => best?.[name])
  const file = format ? best?.[format] : undefined
  if (!format || !file) return null
  return {
    id,
    type,
    title,
    previewUrl: (small?.webp ?? small?.gif ?? file).url,
    playbackUrl: null,
    fileUrl: file.url,
    usage: type === "sticker" ? "sticker" : "overlay",
    metadata: {
      type: "gif",
      mimeType: `image/${format}`,
      sizeBytes: file.size,
      width: file.width,
      height: file.height,
    },
    attribution: attribution(item, type, id),
  }
}

type KlipyResponse = { data?: { data?: KlipyItem[]; has_next?: boolean } }

export async function searchKlipy(
  apiKey: string,
  input: SearchStockInput,
  userId: string,
): Promise<{ items: HfStockItem[]; hasMore: boolean }> {
  const type = input.type as KlipyType
  const params = new URLSearchParams({
    q: input.q,
    page: String(input.page),
    per_page: String(STOCK_PER_PAGE),
    customer_id: userId,
    content_filter: "medium",
  })
  const { data } = await fetchProviderJson<KlipyResponse>(
    "KLIPY",
    `${API}/${encodeURIComponent(apiKey)}/${PATHS[type]}/search?${params}`,
  )
  return {
    items: (data?.data ?? [])
      .filter((item) => Boolean(item.slug && item.file))
      .map((item) => mapKlipyItem(item, type))
      .filter((item) => item !== null),
    hasMore: Boolean(data?.has_next),
  }
}

export async function getKlipyItem(
  apiKey: string,
  type: KlipyType,
  id: string,
): Promise<HfStockItem | null> {
  const { data } = await fetchProviderJson<KlipyResponse>(
    "KLIPY",
    `${API}/${encodeURIComponent(apiKey)}/${PATHS[type]}/items?slugs=${encodeURIComponent(id)}`,
  )
  const item = data?.data?.[0]
  return item ? mapKlipyItem(item, type) : null
}
