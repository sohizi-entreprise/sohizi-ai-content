import { parseListRows, serializeListRow, toSeconds } from "./directive-grammar"

export const KOLI_LEAF_DIRECTIVES = [
  "image",
  "video",
  "audio",
  "youtube",
  "voice",
  "font",
  "ref",
  "cue",
  "layer",
  "sfx",
] as const

export const KOLI_CONTAINER_DIRECTIVES = [
  "sources",
  "palette",
  "gallery",
  "grid",
  "col",
  "properties",
  "callout",
  "timeline",
  "character",
  "location",
  "object",
  "brand",
  "beat",
  "shot",
  "prompt",
  "music",
] as const

export const KOLI_INLINE_DIRECTIVES = ["badge", "time", "ref"] as const

export const KOLI_LIST_CONTAINERS = [
  "sources",
  "palette",
  "properties",
  "timeline",
] as const

export const KOLI_ENTITY_CONTAINERS = [
  "character",
  "location",
  "object",
  "brand",
] as const

export type KoliLeafDirective = (typeof KOLI_LEAF_DIRECTIVES)[number]
export type KoliContainerDirective = (typeof KOLI_CONTAINER_DIRECTIVES)[number]
export type KoliListContainer = (typeof KOLI_LIST_CONTAINERS)[number]
export type KoliEntityType = (typeof KOLI_ENTITY_CONTAINERS)[number]

export const KOLI_REF_TYPES = [
  "character",
  "location",
  "object",
  "brand",
  "voice",
  "font",
  "beat",
  "shot",
  "layer",
  "music",
  "sfx",
] as const

export type KoliRefType = (typeof KOLI_REF_TYPES)[number]

export function isKoliRefType(value: unknown): value is KoliRefType {
  return (
    typeof value === "string" &&
    (KOLI_REF_TYPES as ReadonlyArray<string>).includes(value)
  )
}

/** Type prefixes baked into reference slugs, e.g. `char-steve-jobs`. */
export const KOLI_REFERENCE_SLUG_PREFIXES = {
  character: "char",
  location: "loc",
  object: "obj",
  brand: "brand",
  voice: "voice",
  font: "font",
} as const

export type KoliReferenceType = keyof typeof KOLI_REFERENCE_SLUG_PREFIXES

const SLUG_PREFIX_TO_TYPE: Record<string, KoliReferenceType> = {
  char: "character",
  loc: "location",
  obj: "object",
  brand: "brand",
  voice: "voice",
  font: "font",
}

export function isKoliReferenceType(
  value: unknown,
): value is KoliReferenceType {
  return typeof value === "string" && value in KOLI_REFERENCE_SLUG_PREFIXES
}

function slugifyRefName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "ref"
}

/** `{type prefix}-{slugified name}`, e.g. `char-steve-jobs`. */
export function buildKoliRefSlug(
  type: KoliReferenceType,
  name: string,
): string {
  return `${KOLI_REFERENCE_SLUG_PREFIXES[type]}-${slugifyRefName(name)}`
}

/** Keeps a slug unique by appending `-2`, `-3`, … when needed. */
export function uniqueKoliRefSlug(
  type: KoliReferenceType,
  name: string,
  taken: Iterable<string>,
): string {
  const used = new Set(taken)
  const base = buildKoliRefSlug(type, name)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

/** Lookup key from a `ref` directive: `slug`, falling back to `id`. */
export function koliRefLookupKey(
  attributes: { slug?: string; id?: string } | undefined,
): string {
  return attributes?.slug || attributes?.id || ""
}

/**
 * Infers a ref type from a slug prefix or a blueprint id pattern.
 * Used when the markdown omits `type`.
 */
export function koliRefTypeFromKey(key: string): KoliRefType | undefined {
  const prefix = key.split("-")[0]
  if (prefix && prefix in SLUG_PREFIX_TO_TYPE) {
    return SLUG_PREFIX_TO_TYPE[prefix]
  }
  if (/^b_/.test(key)) return "beat"
  if (/^s\d+_l\d+$/.test(key)) return "layer"
  if (/^s\d+$/.test(key)) return "shot"
  if (/^mus_/.test(key)) return "music"
  if (/^sfx_/.test(key)) return "sfx"
  return undefined
}

export type KoliMediaKind = "image" | "video"

export interface KoliMediaItem {
  kind: KoliMediaKind
  label: string
  src: string
}

// Sources: - [Title](url) | description

export interface KoliSourceItem {
  title: string
  url: string
  description: string
}

const SOURCE_LINK_REGEX = /^\[([^\]]*)\]\(([^)\s]*)\)$/

export function parseSourceItems(body: string): Array<KoliSourceItem> {
  return parseListRows(body).map(([head = "", description = ""]) => {
    const link = SOURCE_LINK_REGEX.exec(head)
    if (link) {
      return { title: link[1], url: link[2], description }
    }
    return { title: head, url: head, description }
  })
}

export function serializeSourceItems(
  items: ReadonlyArray<KoliSourceItem>,
): string {
  return items
    .map((item) =>
      serializeListRow([
        `[${item.title.replace(/[[\]]/g, "") || item.url}](${item.url.trim()})`,
        item.description,
      ]),
    )
    .join("\n")
}

export function sourceDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

// Palette: - #RRGGBB | label

export interface KoliPaletteItem {
  color: string
  label: string
}

export function parsePaletteItems(body: string): Array<KoliPaletteItem> {
  return parseListRows(body)
    .filter(([color]) => Boolean(color))
    .map(([color = "", label = ""]) => ({ color, label }))
}

export function serializePaletteItems(
  items: ReadonlyArray<KoliPaletteItem>,
): string {
  return items
    .map((item) => serializeListRow([item.color, item.label]))
    .join("\n")
}

// Properties: - Label: value

export interface KoliPropertyItem {
  label: string
  value: string
}

export type KoliPropertiesLayout = "grid" | "list" | "inline" | "stacked"

export function normalizePropertiesLayout(
  value: unknown,
): KoliPropertiesLayout {
  return value === "list" || value === "inline" || value === "stacked"
    ? value
    : "grid"
}

export function parsePropertyItems(body: string): Array<KoliPropertyItem> {
  const items: Array<KoliPropertyItem> = []
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("-")) continue
    const content = trimmed.replace(/^-\s?/, "")
    const split = content.indexOf(": ")
    if (split === -1) {
      items.push({ label: content.replace(/:$/, ""), value: "" })
      continue
    }
    items.push({
      label: content.slice(0, split).trim(),
      value: content.slice(split + 2).trim(),
    })
  }
  return items
}

export function serializePropertyItems(
  items: ReadonlyArray<KoliPropertyItem>,
): string {
  return items
    .map((item) => {
      const label = item.label.replace(/[\r\n]+/g, " ").trim()
      const value = item.value.replace(/[\r\n]+/g, " ").trim()
      return `- ${label}: ${value}`.trimEnd()
    })
    .join("\n")
}

// Timeline: - start | label | beat id

export interface KoliTimelineItem {
  start: string
  label: string
  beat: string
}

export function parseTimelineItems(body: string): Array<KoliTimelineItem> {
  return parseListRows(body).map(([start = "", label = "", beat = ""]) => ({
    start,
    label,
    beat,
  }))
}

export function serializeTimelineItems(
  items: ReadonlyArray<KoliTimelineItem>,
): string {
  return items
    .map((item) => serializeListRow([item.start, item.label, item.beat]))
    .join("\n")
}

// Callout / badge / gallery / grid enums

export type KoliCalloutType = "note" | "tip" | "warning"

export function normalizeCalloutType(value: unknown): KoliCalloutType {
  return value === "tip" || value === "warning" ? value : "note"
}

export type KoliBadgeColor =
  "neutral" | "primary" | "success" | "warning" | "danger"

export function normalizeBadgeColor(value: unknown): KoliBadgeColor {
  return value === "primary" ||
    value === "success" ||
    value === "warning" ||
    value === "danger"
    ? value
    : "neutral"
}

export function normalizeColumns(
  value: unknown,
  fallback: number,
  min = 1,
  max = 4,
): number {
  const parsed = toSeconds(typeof value === "string" ? value : undefined)
  if (parsed === null) return fallback
  return Math.min(max, Math.max(min, Math.round(parsed)))
}

export function youtubeEmbedId(src: string): string | null {
  try {
    const url = new URL(src)
    if (url.hostname.includes("youtu.be")) return url.pathname.slice(1) || null
    if (url.pathname.startsWith("/embed/")) {
      return url.pathname.split("/")[2] ?? null
    }
    return url.searchParams.get("v")
  } catch {
    return null
  }
}

export function youtubeThumbnail(src: string): string | null {
  const id = youtubeEmbedId(src)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}
