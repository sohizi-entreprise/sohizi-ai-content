import { InternalServerError, NotFound } from "@/features/error"
import { uploadFromBuffer } from "@/features/media-engine/storage"
import { withProjectMutationLock } from "@/hf-videos/libs/project-lock"
import { fetchProviderJson } from "@/hf-videos/libs/provider-fetch"
import type { HfAssetView } from "../assets/model"
import { insertAsset, toAssetView } from "../assets/repository"
import {
  buildFontStorageKey,
  parseFontVariant,
  searchFontFamilies,
  type GoogleFontFamily,
  type HfFontFile,
  type HfFontListItem,
} from "./model"
import * as fontsRepo from "./repository"

const CATALOG_TTL_MS = 24 * 60 * 60 * 1000
const COPY_CONCURRENCY = 4
const FONT_HOST = "fonts.gstatic.com"

let catalog: { fonts: GoogleFontFamily[]; expiresAt: number } | null = null
let catalogRequest: Promise<GoogleFontFamily[]> | null = null
const fontCopies = new Map<string, Promise<fontsRepo.HfFontRow>>()

async function fetchCatalog(apiKey: string): Promise<GoogleFontFamily[]> {
  const params = new URLSearchParams({
    key: apiKey,
    capability: "WOFF2",
    sort: "popularity",
  })
  const data = await fetchProviderJson<{ items?: GoogleFontFamily[] }>(
    "Google Fonts",
    `https://www.googleapis.com/webfonts/v1/webfonts?${params}`,
  )
  const fonts = data.items ?? []
  if (fonts.length > 0) {
    catalog = { fonts, expiresAt: Date.now() + CATALOG_TTL_MS }
  }
  return fonts
}

async function getCatalog(): Promise<GoogleFontFamily[] | null> {
  if (catalog && catalog.expiresAt > Date.now()) return catalog.fonts
  const apiKey = process.env.GOOGLE_FONT_KEY
  if (!apiKey) return null
  catalogRequest ??= fetchCatalog(apiKey).finally(() => {
    catalogRequest = null
  })
  return catalogRequest
}

export async function searchFonts(
  query: string,
  page: number,
): Promise<{ available: boolean; fonts: HfFontListItem[]; hasMore: boolean }> {
  const fonts = await getCatalog()
  if (!fonts) return { available: false, fonts: [], hasMore: false }
  return { available: true, ...searchFontFamilies(fonts, query, page) }
}

async function copyFontFile(
  font: GoogleFontFamily,
  variant: string,
  sourceUrl: string,
): Promise<HfFontFile | null> {
  const style = parseFontVariant(variant)
  if (!style) return null
  const url = new URL(sourceUrl.replace(/^http:/, "https:"))
  if (url.protocol !== "https:" || url.hostname !== FONT_HOST) {
    throw new InternalServerError("Google Fonts returned an unexpected file.")
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) {
    throw new InternalServerError(`Couldn't download ${font.family}.`)
  }
  const uploaded = await uploadFromBuffer(
    Buffer.from(await response.arrayBuffer()),
    buildFontStorageKey(font, style),
    "font/woff2",
  )
  return {
    ...style,
    storageKey: uploaded.storageKey,
    url: uploaded.url,
    sizeBytes: uploaded.size,
  }
}

async function copyFont(font: GoogleFontFamily): Promise<fontsRepo.HfFontRow> {
  const variants = Object.entries(font.files)
  const files: HfFontFile[] = []
  for (let i = 0; i < variants.length; i += COPY_CONCURRENCY) {
    const batch = await Promise.all(
      variants
        .slice(i, i + COPY_CONCURRENCY)
        .map(([variant, url]) => copyFontFile(font, variant, url)),
    )
    files.push(...batch.filter((file) => file !== null))
  }
  if (files.length === 0) {
    throw new InternalServerError(`${font.family} has no usable font files.`)
  }
  files.sort((a, b) => a.weight - b.weight || a.style.localeCompare(b.style))
  return fontsRepo.saveFont({
    source: "google",
    family: font.family,
    version: font.version,
    category: font.category ?? null,
    files,
  })
}

/** Returns the shared copy of a font, making it the first time any project needs it. */
async function ensureFont(
  font: GoogleFontFamily,
): Promise<fontsRepo.HfFontRow> {
  const stored = await fontsRepo.findFont("google", font.family, font.version)
  if (stored) return stored

  const key = `${font.family}@${font.version}`
  const running = fontCopies.get(key)
  if (running) return running
  const copy = copyFont(font).finally(() => fontCopies.delete(key))
  fontCopies.set(key, copy)
  return copy
}

/** A project that already uses this family should switch to our copy right away. */
async function recompileIfUsed(projectId: string, family: string) {
  try {
    const { getCompositionByProjectId, recompileAndValidateProject } =
      await import("../timeline/service")
    const composition = await getCompositionByProjectId(projectId)
    if (composition?.compiledHtml.includes(`font-family: '${family}'`)) {
      await recompileAndValidateProject(projectId)
    }
  } catch (error) {
    console.error("Recompiling after adding a font failed", error)
  }
}

export async function addFontToProject(
  projectId: string,
  family: string,
): Promise<HfAssetView> {
  const existing = await fontsRepo.findProjectFontAsset(projectId, family)
  if (existing) return toAssetView(existing)

  const fonts = await getCatalog()
  if (!fonts) throw new InternalServerError("Google Fonts isn't set up.")
  const match = fonts.find((font) => font.family === family)
  if (!match) throw new NotFound(`Font "${family}" not found`)
  const font = await ensureFont(match)

  return withProjectMutationLock(projectId, async () => {
    const added = await fontsRepo.findProjectFontAsset(projectId, family)
    if (added) return toAssetView(added)

    const preview =
      font.files.find((f) => f.weight === 400 && f.style === "normal") ??
      font.files[0]
    if (!preview) throw new InternalServerError(`${family} has no font files.`)

    const asset = await insertAsset({
      projectId,
      fontId: font.id,
      name: font.family,
      type: "font",
      source: "stock",
      usage: "typography",
      url: preview.url,
      // The file is shared between projects, so this asset doesn't own it.
      storageKey: null,
      metadata: {
        type: "font",
        mimeType: "font/woff2",
        fontFamily: font.family,
        weights: [...new Set(font.files.map((f) => f.weight))],
        styles: [...new Set(font.files.map((f) => f.style))],
      },
      attribution: {
        provider: "google_fonts",
        externalId: font.family,
        sourceUrl: `https://fonts.google.com/specimen/${font.family.replace(/ /g, "+")}`,
      },
    })
    await recompileIfUsed(projectId, font.family)
    return toAssetView(asset)
  })
}
