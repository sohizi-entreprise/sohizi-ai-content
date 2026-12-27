import type {
  HfAsset,
  HfReferenceAttributes,
  HfReferenceType,
} from "@/shared/api"

export type ReferenceField = {
  key: string
  label: string
  input: "text" | "number" | "select" | "list" | "colors"
  placeholder?: string
  helper?: string
  defaultValue?: string
  optional?: boolean
  min?: number
  max?: number
  options?: Array<{ value: string; label: string }>
}

function options<T extends string>(
  ...values: Array<T>
): Array<{ value: T; label: string }> {
  return values.map((value) => {
    const words = value.replace(/_/g, " ")
    return { value, label: words.charAt(0).toUpperCase() + words.slice(1) }
  })
}

export const REFERENCE_TYPE_OPTIONS = options<HfReferenceType>(
  "character",
  "location",
  "object",
  "brand",
  "voice",
  "font",
)

const GENDER: ReferenceField = {
  key: "gender",
  label: "Gender",
  input: "select",
  defaultValue: "female",
  options: options("female", "male", "neutral"),
}

function textField(
  key: string,
  label: string,
  placeholder: string,
  optional = false,
): ReferenceField {
  return { key, label, input: "text", placeholder, optional }
}

export const REFERENCE_FIELDS: Record<
  HfReferenceType,
  Array<ReferenceField>
> = {
  character: [
    textField("age", "Age", "Early 30s"),
    GENDER,
    textField("build", "Build", "Slim, tall"),
    textField("hair", "Hair", "Short black curls"),
    textField("skin_tone", "Skin tone", "Deep brown"),
  ],
  location: [
    {
      key: "setting",
      label: "Setting",
      input: "select",
      defaultValue: "interior",
      options: options("interior", "exterior", "mixed"),
    },
  ],
  object: [
    textField("material", "Material", "Brushed steel"),
    textField("scale", "Scale", "Fits in one hand", true),
  ],
  brand: [
    {
      key: "colors",
      label: "Colors",
      input: "colors",
      placeholder: "#FF6A14, #0B0A09",
      helper: "Hex codes, separated by commas",
    },
  ],
  voice: [
    GENDER,
    {
      key: "age",
      label: "Age",
      input: "select",
      defaultValue: "adult",
      options: options(
        "child",
        "young_adult",
        "adult",
        "middle_aged",
        "elderly",
      ),
    },
    textField("locale", "Language", "en-US"),
    textField("accent", "Accent", "General American"),
    {
      key: "pitch",
      label: "Pitch",
      input: "select",
      defaultValue: "mid",
      options: options(
        "bass",
        "baritone",
        "tenor",
        "mid",
        "alto",
        "mezzo",
        "soprano",
      ),
    },
    {
      key: "timbre",
      label: "Tone",
      input: "list",
      placeholder: "Warm, raspy",
      helper: "Up to 8 words, separated by commas",
    },
    {
      key: "wpm",
      label: "Words per minute",
      input: "number",
      defaultValue: "150",
      min: 60,
      max: 300,
    },
    textField("cadence", "Cadence", "Calm, with short pauses"),
    textField("entity", "Who is speaking", "The narrator", true),
  ],
  font: [
    {
      key: "size",
      label: "Size in pixels",
      input: "number",
      defaultValue: "48",
      min: 1,
      max: 1000,
    },
    {
      key: "weight",
      label: "Weight",
      input: "number",
      defaultValue: "400",
      min: 1,
      max: 1000,
    },
    {
      key: "width",
      label: "Width",
      input: "select",
      defaultValue: "normal",
      options: options("condensed", "normal", "expanded"),
    },
  ],
}

/** For the `pattern` attribute, so the browser checks these before sending. */
export const FIELD_PATTERNS: Partial<Record<ReferenceField["input"], string>> =
  {
    text: ".*\\S.*",
    list: "\\s*[^,\\s][^,]*(,\\s*[^,\\s][^,]*){0,7}",
    colors: "\\s*#[0-9a-fA-F]{6}(\\s*,\\s*#[0-9a-fA-F]{6}){0,11}\\s*",
  }

export const REFERENCE_ASSET_TYPE: Record<
  HfReferenceType,
  "image" | "audio" | "font"
> = {
  character: "image",
  location: "image",
  object: "image",
  brand: "image",
  voice: "audio",
  font: "font",
}

export function getReferenceAssets(
  type: HfReferenceType,
  assets: ReadonlyArray<HfAsset>,
): Array<HfAsset> {
  return assets.filter((asset) => asset.type === REFERENCE_ASSET_TYPE[type])
}

export type ReferenceFieldValues = Partial<Record<string, string>>

/** The API checks these again, so the cast only skips a second copy of its schema. */
export function buildReferenceAttributes(
  type: HfReferenceType,
  values: ReferenceFieldValues,
): HfReferenceAttributes {
  const entries: Array<[string, string | number | Array<string>]> = []
  for (const field of REFERENCE_FIELDS[type]) {
    const value = (values[field.key] ?? field.defaultValue ?? "").trim()
    if (!value) continue
    if (field.input === "number") {
      entries.push([field.key, Number(value)])
    } else if (field.input === "list" || field.input === "colors") {
      const items = value.split(",").map((item) => item.trim())
      entries.push([field.key, items.filter(Boolean)])
    } else {
      entries.push([field.key, value])
    }
  }
  return Object.fromEntries(entries) as unknown as HfReferenceAttributes
}
