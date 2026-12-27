import { fetchProviderJson } from "@/hf-videos/libs/provider-fetch"
import type { HfStockItem, SearchStockInput } from "./model"
import { STOCK_PER_PAGE } from "./model"

const API = "https://freesound.org/apiv2"
const FIELDS =
  "id,name,url,username,license,duration,samplerate,channels,previews"

export type FreesoundSound = {
  id: number
  name: string
  url: string
  username: string
  license: string
  duration: number
  previews?: { "preview-hq-mp3"?: string }
}

/**
 * Only licences that allow commercial use. Freesound returns either a name or a
 * Creative Commons URL; anything not recognised here is rejected.
 */
export function parseFreesoundLicense(
  license: string,
): { license: string; licenseUrl: string } | null {
  const value = license.trim()
  if (
    value === "Creative Commons 0" ||
    /^https?:\/\/creativecommons\.org\/publicdomain\/zero\//.test(value)
  ) {
    return {
      license: "CC0",
      licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    }
  }
  const match = /^https?:\/\/creativecommons\.org\/licenses\/by\/(\d\.\d)/.exec(
    value,
  )
  if (match || value === "Attribution") {
    const version = match?.[1] ?? "4.0"
    return {
      license: match ? `CC BY ${version}` : "CC BY",
      licenseUrl: `https://creativecommons.org/licenses/by/${version}/`,
    }
  }
  return null
}

export function mapFreesoundSound(
  sound: FreesoundSound,
  type: "audio" | "sound_effect",
): HfStockItem | null {
  const license = parseFreesoundLicense(sound.license)
  const fileUrl = sound.previews?.["preview-hq-mp3"]
  if (!license || !fileUrl) return null
  return {
    id: String(sound.id),
    type,
    title: sound.name.replace(/\.(wav|aiff?|ogg|mp3|m4a|flac)$/i, ""),
    previewUrl: fileUrl,
    playbackUrl: fileUrl,
    fileUrl,
    usage: type === "sound_effect" ? "sfx" : "music",
    metadata: {
      type: "audio",
      mimeType: "audio/mpeg",
      duration: sound.duration,
    },
    attribution: {
      provider: "freesound",
      externalId: String(sound.id),
      sourceUrl: sound.url,
      author: sound.username,
      authorUrl: `https://freesound.org/people/${encodeURIComponent(sound.username)}/`,
      ...license,
    },
  }
}

export async function searchFreesound(
  apiKey: string,
  input: SearchStockInput,
): Promise<{ items: HfStockItem[]; hasMore: boolean }> {
  const type = input.type === "sound_effect" ? "sound_effect" : "audio"
  const category = type === "sound_effect" ? "Sound effects" : "Music"
  const params = new URLSearchParams({
    query: input.q,
    page: String(input.page),
    page_size: String(STOCK_PER_PAGE),
    fields: FIELDS,
    filter: `category:"${category}" license:("Creative Commons 0" OR "Attribution")`,
  })
  const data = await fetchProviderJson<{
    results: FreesoundSound[]
    next: string | null
  }>("Freesound", `${API}/search/?${params}`, {
    Authorization: `Token ${apiKey}`,
  })
  return {
    items: data.results
      .map((sound) => mapFreesoundSound(sound, type))
      .filter((item) => item !== null),
    hasMore: Boolean(data.next),
  }
}

export async function getFreesoundItem(
  apiKey: string,
  type: "audio" | "sound_effect",
  id: string,
): Promise<HfStockItem | null> {
  const sound = await fetchProviderJson<FreesoundSound>(
    "Freesound",
    `${API}/sounds/${id}/?fields=${FIELDS}`,
    { Authorization: `Token ${apiKey}` },
  )
  return mapFreesoundSound(sound, type)
}
