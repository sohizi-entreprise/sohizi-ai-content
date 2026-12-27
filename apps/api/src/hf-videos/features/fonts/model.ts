import { z } from "zod"

export type HfFontSource = "google"

export type HfFontFile = {
  weight: number
  style: "normal" | "italic"
  storageKey: string
  url: string
  sizeBytes: number
}

export type HfProjectFont = {
  family: string
  files: HfFontFile[]
}

export type GoogleFontFamily = {
  family: string
  version: string
  category?: string
  menu?: string
  files: Record<string, string>
}

export type HfFontListItem = {
  family: string
  category: string | null
  styleCount: number
  /** Tiny font file that only has the letters of the family name. */
  previewUrl: string | null
}

export const listFontsQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
})

export const addFontSchema = z.object({
  family: z.string().trim().min(1).max(200),
})

export const FONTS_PER_PAGE = 30

/** Google names variants "regular", "italic", "700" and "700italic". */
export function parseFontVariant(
  variant: string,
): Pick<HfFontFile, "weight" | "style"> | null {
  if (variant === "regular") return { weight: 400, style: "normal" }
  if (variant === "italic") return { weight: 400, style: "italic" }
  const match = /^([1-9]\d{0,2}|1000)(italic)?$/.exec(variant)
  if (!match) return null
  return { weight: Number(match[1]), style: match[2] ? "italic" : "normal" }
}

export function searchFontFamilies(
  fonts: GoogleFontFamily[],
  query: string,
  page: number,
): { fonts: HfFontListItem[]; hasMore: boolean } {
  const needle = query.toLowerCase()
  const matches = needle
    ? fonts.filter((font) => font.family.toLowerCase().includes(needle))
    : fonts
  const start = (page - 1) * FONTS_PER_PAGE
  return {
    fonts: matches.slice(start, start + FONTS_PER_PAGE).map((font) => ({
      family: font.family,
      category: font.category ?? null,
      styleCount: Object.keys(font.files).length,
      previewUrl: font.menu?.replace(/^http:/, "https:") ?? null,
    })),
    hasMore: matches.length > start + FONTS_PER_PAGE,
  }
}

export function buildFontStorageKey(
  font: Pick<GoogleFontFamily, "family" | "version">,
  file: Pick<HfFontFile, "weight" | "style">,
): string {
  const slug = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return `fonts/google/${slug(font.family)}/${slug(font.version)}/${file.weight}-${file.style}.woff2`
}
