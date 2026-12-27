import type {
  HfAsset,
  HfAssetAttribution,
  HfAssetProvider,
  HfStockFilter,
  HfStockType,
} from "@/shared/api"

const PROVIDERS: Record<HfAssetProvider, { name: string; url: string }> = {
  pixabay: { name: "Pixabay", url: "https://pixabay.com" },
  freesound: { name: "Freesound", url: "https://freesound.org" },
  klipy: { name: "KLIPY", url: "https://klipy.com" },
  google_fonts: { name: "Google Fonts", url: "https://fonts.google.com" },
}

export type AssetCreditLink = { label: string; url?: string }

/**
 * Pixabay asks us to show where its media is from; Creative Commons sounds need
 * the author, source and licence; KLIPY needs its name shown.
 */
export function getAssetCredit(
  attribution: HfAssetAttribution,
): Array<AssetCreditLink> {
  const credit: Array<AssetCreditLink> = []
  if (attribution.author) {
    credit.push({
      label: attribution.author,
      url: attribution.authorUrl ?? attribution.sourceUrl,
    })
  }
  credit.push({
    label: PROVIDERS[attribution.provider].name,
    url: attribution.sourceUrl,
  })
  if (attribution.provider === "freesound" && attribution.license) {
    credit.push({ label: attribution.license, url: attribution.licenseUrl })
  }
  return credit
}

/** Each type is searched at one provider, so KLIPY results are never mixed with others. */
const STOCK_PROVIDERS: Record<HfStockType, HfAssetProvider> = {
  sound_effect: "freesound",
  audio: "freesound",
  video: "pixabay",
  image: "pixabay",
  gif: "klipy",
  sticker: "klipy",
  clip: "klipy",
}

export const STOCK_TYPE_OPTIONS: Array<{ value: HfStockType; label: string }> =
  [
    { value: "sound_effect", label: "Sound effect" },
    { value: "audio", label: "Audio" },
    { value: "video", label: "Video" },
    { value: "image", label: "Image" },
    { value: "gif", label: "GIF" },
    { value: "sticker", label: "Stickers" },
    { value: "clip", label: "Clips" },
  ]

type StockFilterOption = { value: HfStockFilter; label: string }

const STOCK_FILTER_OPTIONS: Partial<
  Record<HfStockType, Array<StockFilterOption>>
> = {
  image: [
    { value: "all", label: "All" },
    { value: "photo", label: "Photos" },
    { value: "illustration", label: "Illustrations" },
    { value: "vector", label: "Vectors" },
  ],
  video: [
    { value: "all", label: "All" },
    { value: "film", label: "Film" },
    { value: "animation", label: "Animation" },
  ],
}

/** Empty for types that can't be narrowed down. */
export function getStockFilterOptions(
  type: HfStockType,
): Array<StockFilterOption> {
  return STOCK_FILTER_OPTIONS[type] ?? []
}

export function getStockSource(type: HfStockType) {
  const provider = STOCK_PROVIDERS[type]
  const { name, url } = PROVIDERS[provider]
  return {
    name,
    url,
    searchPlaceholder: `Search ${name}`,
    creditLabel:
      provider === "klipy" ? "Powered by KLIPY" : `Provided by ${name}`,
  }
}

/** Identifies a stock item, to show which results are already in the project. */
export function attributionKey(attribution: HfAssetAttribution): string {
  return `${attribution.provider}:${attribution.externalId}`
}

export function getAddedStockKeys(assets: ReadonlyArray<HfAsset>): Set<string> {
  return new Set(
    assets.flatMap((asset) =>
      asset.attribution ? [attributionKey(asset.attribution)] : [],
    ),
  )
}
