import type { HfCompositionVariable, HfVideoClip } from "@/shared/api"

type Spec = Record<string, unknown>

export interface MotionElement {
  id: string
  type?: string
  text?: string
  variableId?: string
  svgContent?: string
  counter?: { to: number } & Spec
  style?: { color?: string } & Spec
  enter?: { preset?: string; duration?: number } & Spec
}

function isRecord(value: unknown): value is Spec {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Same rules as the server: records merge, everything else is replaced. */
export function mergeSpec(base: Spec, patch: Spec): Spec {
  const result: Spec = { ...base }
  for (const [key, next] of Object.entries(patch)) {
    if (next === undefined) continue
    const current = result[key]
    result[key] =
      isRecord(current) && isRecord(next) ? mergeSpec(current, next) : next
  }
  return result
}

export function readNumber(spec: Spec, key: string, fallback: number): number {
  const value = spec[key]
  return typeof value === "number" ? value : fallback
}

export function readString(spec: Spec, key: string, fallback: string): string {
  const value = spec[key]
  return typeof value === "string" ? value : fallback
}

export function readPreset(spec: Spec, key: "enter" | "exit"): string {
  const value = spec[key]
  return isRecord(value) ? readString(value, "preset", "none") : "none"
}

// --- Motion graphic elements ---------------------------------------------

export function readElements(spec: Spec): Array<MotionElement> {
  return Array.isArray(spec.elements)
    ? (spec.elements as Array<MotionElement>)
    : []
}

export function updateElement(
  spec: Spec,
  elementId: string,
  update: (element: MotionElement) => MotionElement,
): Spec {
  return {
    elements: readElements(spec).map((element) =>
      element.id === elementId ? update(element) : element,
    ),
  }
}

export type MotionPace = "slow" | "medium" | "fast"

const PACE_SECONDS: Record<MotionPace, number> = {
  slow: 1,
  medium: 0.65,
  fast: 0.35,
}

function isEntering(element: MotionElement) {
  return Boolean(element.enter) && element.enter?.preset !== "none"
}

export function readPace(spec: Spec): MotionPace {
  const durations = readElements(spec)
    .filter(isEntering)
    .map((element) => element.enter?.duration ?? PACE_SECONDS.medium)
  if (durations.length === 0) return "medium"
  const average = durations.reduce((sum, d) => sum + d, 0) / durations.length
  if (average >= 0.85) return "slow"
  return average <= 0.45 ? "fast" : "medium"
}

export function setPace(spec: Spec, pace: MotionPace): Spec {
  return {
    elements: readElements(spec).map((element) =>
      isEntering(element)
        ? {
            ...element,
            enter: { ...element.enter, duration: PACE_SECONDS[pace] },
          }
        : element,
    ),
  }
}

/** Lines and drawings have entrances of their own that suit nothing else. */
function takesSharedEntrance(element: MotionElement) {
  return element.type !== "line" && !element.enter?.preset?.startsWith("draw-")
}

export function readEntrance(spec: Spec): string {
  return (
    readElements(spec).find(
      (element) => takesSharedEntrance(element) && isEntering(element),
    )?.enter?.preset ?? "none"
  )
}

export function setEntrance(spec: Spec, preset: string): Spec {
  return {
    elements: readElements(spec).map((element) =>
      takesSharedEntrance(element)
        ? { ...element, enter: { ...element.enter, preset } }
        : element,
    ),
  }
}

// --- Words written straight into markup ----------------------------------

const MARKUP_TOKENS =
  /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<[^>]*>|[^<]+/gi

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": "\u00a0",
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u

/** `{{name}}` spots are filled from the block's own values, so they don't count. */
function isWords(token: string) {
  return (
    !token.startsWith("<") &&
    LETTER_OR_DIGIT.test(token.replace(/&#?\w+;|\{\{[^}]*\}\}/g, ""))
  )
}

export function readMarkupWords(markup: string): Array<string> {
  return (markup.match(MARKUP_TOKENS) ?? [])
    .filter(isWords)
    .map((token) =>
      token
        .trim()
        .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITIES[e]),
    )
}

/** Blank words are ignored: an empty spot could never be found and filled again. */
export function setMarkupWords(
  markup: string,
  index: number,
  words: string,
): string {
  if (!LETTER_OR_DIGIT.test(words)) return markup
  const escaped = words
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
  let seen = -1
  return markup.replace(MARKUP_TOKENS, (token: string) => {
    if (!isWords(token)) return token
    seen += 1
    if (seen !== index) return token
    const lead = /^\s*/.exec(token)?.[0] ?? ""
    const trail = /\s*$/.exec(token)?.[0] ?? ""
    return `${lead}${escaped}${trail}`
  })
}

// --- Colours -------------------------------------------------------------

const COLOR_TOKENS =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6})(?![0-9a-z_-])|rgba?\(\s*\d+[\s,]+\d+[\s,]+\d+[^)]*\)/gi
const SHORT_HEX = /^#[0-9a-f]{3}$/i
const SKIPPED_KEYS = new Set(["src", "id", "variableId", "blockId", "text"])
const MAX_COLORS = 8

/** Any hex or rgb colour as `#rrggbb`, or null when it is something else. */
export function toHexColor(color: string): string | null {
  const value = color.trim().toLowerCase()
  if (SHORT_HEX.test(value)) {
    return `#${[...value.slice(1)].map((digit) => digit + digit).join("")}`
  }
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(value)) return value.slice(0, 7)
  const channels = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(value)
  if (!channels) return null
  return `#${channels
    .slice(1, 4)
    .map((channel) =>
      Math.min(255, Number(channel)).toString(16).padStart(2, "0"),
    )
    .join("")}`
}

/** Writes `hex` in the same notation as `original`, keeping its transparency. */
export function recolor(original: string, hex: string): string {
  const value = original.trim()
  if (/^#[0-9a-f]{8}$/i.test(value)) return `${hex}${value.slice(7)}`
  if (!value.toLowerCase().startsWith("rgb")) return hex
  const alpha = /[,/]\s*([\d.]+%?)\s*\)$/.exec(value)?.[1]
  const parts = value.match(/[\d.]+/g) ?? []
  if (!alpha || parts.length < 4) return hex
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function mapStrings(
  value: unknown,
  update: (text: string) => string,
  key?: string,
): unknown {
  if (key && SKIPPED_KEYS.has(key)) return value
  if (typeof value === "string") return update(value)
  if (Array.isArray(value)) {
    return value.map((item) => mapStrings(item, update))
  }
  if (!isRecord(value)) return value
  return Object.fromEntries(
    Object.entries(value).map(([k, item]) => [k, mapStrings(item, update, k)]),
  )
}

function replaceColors(text: string, update: (color: string) => string) {
  return SHORT_HEX.test(text.trim())
    ? update(text.trim())
    : text.replace(COLOR_TOKENS, update)
}

/** The distinct colours in a clip, in the order they appear. */
export function readColors(spec: Spec): Array<string> {
  const colors = new Set<string>()
  mapStrings(spec, (text) =>
    replaceColors(text, (color) => {
      const hex = toHexColor(color)
      if (hex) colors.add(hex)
      return color
    }),
  )
  return [...colors].slice(0, MAX_COLORS)
}

/** Swaps one colour everywhere in the clip, tints included. */
export function replaceColor(spec: Spec, from: string, to: string): Spec {
  return mapStrings(spec, (text) =>
    replaceColors(text, (color) =>
      toHexColor(color) === from ? recolor(color, to) : color,
    ),
  ) as Spec
}

// --- Project variables ---------------------------------------------------

/** Variables this clip reads, leaving out ones already shown as its words. */
export function findClipVariables(
  clip: HfVideoClip,
  variables: ReadonlyArray<HfCompositionVariable>,
): Array<HfCompositionVariable> {
  const bound = new Set(
    readElements(clip.spec).map((element) => element.variableId),
  )
  const source = JSON.stringify(clip.spec)
  return variables.filter((variable) => {
    if (bound.has(variable.id)) return false
    const id = variable.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    return new RegExp(
      `--hf-${id}(?![\\w-])|data-hf-var=\\\\?["']${id}\\\\?["']`,
    ).test(source)
  })
}
