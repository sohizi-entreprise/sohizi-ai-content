import { z } from "zod"
import type { HfAssetType, HfReferenceType } from "../requests/model"

export type { HfReferenceType }

export const HF_REFERENCE_TYPE_ABBREVIATIONS: Record<HfReferenceType, string> =
  {
    character: "char",
    location: "loc",
    object: "obj",
    brand: "brand",
    voice: "voice",
    font: "font",
  }

export type HfCharacterGender = "male" | "female" | "neutral"

export type HfCharacterAttributes = {
  age: string | number
  gender: HfCharacterGender
  build: string
  hair: string
  skin_tone: string
}

export type HfLocationSetting = "interior" | "exterior" | "mixed"

export type HfLocationAttributes = {
  setting: HfLocationSetting
}

export type HfObjectAttributes = {
  material: string
  scale?: string
}

export type HfBrandAttributes = {
  colors: string[]
}

export type HfVoiceAge =
  "child" | "young_adult" | "adult" | "middle_aged" | "elderly"

export type HfVoicePitch =
  "bass" | "baritone" | "tenor" | "alto" | "mezzo" | "soprano" | "mid"

export type HfVoiceAttributes = {
  gender: HfCharacterGender
  age: HfVoiceAge
  locale: string
  accent: string
  pitch: HfVoicePitch
  timbre: string[]
  wpm: number
  cadence: string
  entity?: string
}

export type HfFontWidth = "condensed" | "normal" | "expanded"

export type HfFontAttributes = {
  size: number
  weight: number
  width: HfFontWidth
}

export type HfReferenceAttributesByType = {
  character: HfCharacterAttributes
  location: HfLocationAttributes
  object: HfObjectAttributes
  brand: HfBrandAttributes
  voice: HfVoiceAttributes
  font: HfFontAttributes
}

export type HfReferenceAttributes = HfReferenceAttributesByType[HfReferenceType]

export type HfReferenceSummary = {
  id: string
  type: HfReferenceType
  name: string
  slug: string
  description: string | null
  attributes: HfReferenceAttributes
  assetId: string
  imageUrl: string | null
}

/** The kind of asset each reference type points to. */
export const REFERENCE_ASSET_TYPES: Record<
  HfReferenceType,
  Extract<HfAssetType, "image" | "audio" | "font">
> = {
  character: "image",
  location: "image",
  object: "image",
  brand: "image",
  voice: "audio",
  font: "font",
}

const text = z.string().trim().min(1).max(200)
const gender = z.enum(["male", "female", "neutral"])

const referenceBase = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).optional(),
  assetId: z.string().uuid(),
})

export const createReferenceSchema = z.discriminatedUnion("type", [
  referenceBase.extend({
    type: z.literal("character"),
    attributes: z.object({
      age: z.union([text, z.number().int().min(0).max(200)]),
      gender,
      build: text,
      hair: text,
      skin_tone: text,
    }),
  }),
  referenceBase.extend({
    type: z.literal("location"),
    attributes: z.object({
      setting: z.enum(["interior", "exterior", "mixed"]),
    }),
  }),
  referenceBase.extend({
    type: z.literal("object"),
    attributes: z.object({ material: text, scale: text.optional() }),
  }),
  referenceBase.extend({
    type: z.literal("brand"),
    attributes: z.object({
      colors: z
        .array(z.string().regex(/^#[0-9a-f]{6}$/i))
        .min(1)
        .max(12),
    }),
  }),
  referenceBase.extend({
    type: z.literal("voice"),
    attributes: z.object({
      gender,
      age: z.enum(["child", "young_adult", "adult", "middle_aged", "elderly"]),
      locale: text,
      accent: text,
      pitch: z.enum([
        "bass",
        "baritone",
        "tenor",
        "alto",
        "mezzo",
        "soprano",
        "mid",
      ]),
      timbre: z.array(text).min(1).max(8),
      wpm: z.number().int().min(60).max(300),
      cadence: text,
      entity: text.optional(),
    }),
  }),
  referenceBase.extend({
    type: z.literal("font"),
    attributes: z.object({
      size: z.number().positive().max(1000),
      weight: z.number().int().min(1).max(1000),
      width: z.enum(["condensed", "normal", "expanded"]),
    }),
  }),
])

export type CreateReferenceInput = z.infer<typeof createReferenceSchema>

function slugifyName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "ref"
}

/** `{type abbreviation}-{slugified name}`, e.g. `char-steve-jobs`. */
export function buildReferenceSlug(
  type: HfReferenceType,
  name: string,
): string {
  return `${HF_REFERENCE_TYPE_ABBREVIATIONS[type]}-${slugifyName(name)}`
}

/** Keeps the slug unique inside a project by appending `-2`, `-3`, … when needed. */
export function uniqueReferenceSlug(
  type: HfReferenceType,
  name: string,
  taken: Iterable<string>,
): string {
  const used = new Set(taken)
  const base = buildReferenceSlug(type, name)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}
