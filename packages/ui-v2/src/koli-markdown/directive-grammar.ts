export type DirectiveAttributes = Record<string, string>

export interface DirectiveHead {
  name: string
  label: string | null
  attributes: DirectiveAttributes
}

export interface ParsedDirectiveHead extends DirectiveHead {
  /** Index just past the attributes (or label/name when absent). */
  end: number
}

const NAME_START_REGEX = /[a-zA-Z]/
const NAME_CHAR_REGEX = /[\w-]/

function unescapeValue(value: string): string {
  return value.replace(/\\(n|\\)/g, (_, char: string) =>
    char === "n" ? "\n" : "\\",
  )
}

function escapeValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n")
}

export function quoteAttributeValue(value: string): string {
  const escaped = escapeValue(value)
  if (escaped.includes('"') && !escaped.includes("'")) return `'${escaped}'`
  return `"${escaped.replace(/"/g, "&quot;")}"`
}

/**
 * Parses the inside of `{...}`. Returns null when the source is not a valid
 * attribute list so callers can fall back to plain text.
 */
export function parseAttributes(source: string): DirectiveAttributes | null {
  const attributes: DirectiveAttributes = {}
  let index = 0
  const length = source.length

  while (index < length) {
    while (index < length && /\s/.test(source[index] ?? "")) index += 1
    if (index >= length) break

    const keyStart = index
    while (index < length && /[\w:.-]/.test(source[index] ?? "")) index += 1
    const key = source.slice(keyStart, index)
    if (!key) return null

    if (source[index] !== "=") {
      attributes[key] = ""
      continue
    }
    index += 1

    const quote = source[index]
    if (quote === '"' || quote === "'") {
      index += 1
      let value = ""
      while (index < length && source[index] !== quote) {
        if (source[index] === "\\" && index + 1 < length) {
          value += source.slice(index, index + 2)
          index += 2
          continue
        }
        value += source[index]
        index += 1
      }
      if (index >= length) return null
      index += 1
      attributes[key] = unescapeValue(value).replace(/&quot;/g, '"')
      continue
    }

    const valueStart = index
    while (index < length && !/\s/.test(source[index] ?? "")) index += 1
    attributes[key] = unescapeValue(source.slice(valueStart, index))
  }

  return attributes
}

export function serializeAttributes(attributes: DirectiveAttributes): string {
  const entries = Object.entries(attributes).filter(([key]) => key)
  if (entries.length === 0) return ""
  return `{${entries
    .map(([key, value]) => `${key}=${quoteAttributeValue(String(value))}`)
    .join(" ")}}`
}

function readBalanced(
  source: string,
  start: number,
  open: string,
  close: string,
): { value: string; end: number } | null {
  if (source[start] !== open) return null
  let depth = 0
  let quote: string | null = null
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]
    if (char === "\\") {
      index += 1
      continue
    }
    if (open === "{") {
      if (quote) {
        if (char === quote) quote = null
        continue
      }
      if (char === '"' || char === "'") {
        quote = char
        continue
      }
    }
    if (char === "\n" && open === "[") return null
    if (char === open) depth += 1
    else if (char === close) {
      depth -= 1
      if (depth === 0) {
        return { value: source.slice(start + 1, index), end: index + 1 }
      }
    }
  }
  return null
}

/** Parses `name[label]{attrs}` starting at `start` (just after the colons). */
export function parseDirectiveHead(
  source: string,
  start = 0,
): ParsedDirectiveHead | null {
  if (!NAME_START_REGEX.test(source[start] ?? "")) return null
  let index = start + 1
  while (index < source.length && NAME_CHAR_REGEX.test(source[index] ?? "")) {
    index += 1
  }
  const name = source.slice(start, index)

  let label: string | null = null
  const labelMatch = readBalanced(source, index, "[", "]")
  if (labelMatch) {
    label = labelMatch.value
    index = labelMatch.end
  }

  let attributes: DirectiveAttributes = {}
  const attributesMatch = readBalanced(source, index, "{", "}")
  if (attributesMatch) {
    const parsed = parseAttributes(attributesMatch.value)
    if (!parsed) return null
    attributes = parsed
    index = attributesMatch.end
  }

  return { name, label, attributes, end: index }
}

export function serializeDirectiveHead(head: DirectiveHead): string {
  const label = head.label === null ? "" : `[${head.label}]`
  return `${head.name}${label}${serializeAttributes(head.attributes)}`
}

export interface BlockDirectiveLine extends DirectiveHead {
  colons: number
}

const BLOCK_LINE_REGEX = /^(:{2,})(?=[a-zA-Z])/

/** Matches a full `::leaf` or `:::container` opening line. */
export function parseBlockDirectiveLine(
  line: string,
): BlockDirectiveLine | null {
  const trimmed = line.trimEnd()
  const match = BLOCK_LINE_REGEX.exec(trimmed)
  if (!match) return null
  const colons = match[1].length
  const head = parseDirectiveHead(trimmed, colons)
  if (!head || head.end !== trimmed.length) return null
  return {
    colons,
    name: head.name,
    label: head.label,
    attributes: head.attributes,
  }
}

export function serializeBlockDirectiveLine(line: BlockDirectiveLine): string {
  return `${":".repeat(line.colons)}${serializeDirectiveHead(line)}`
}

const CLOSE_FENCE_REGEX = /^(:{3,})[ \t]*$/
const CODE_FENCE_REGEX = /^[ \t]{0,3}(```|~~~)/

export interface ContainerMatch extends BlockDirectiveLine {
  raw: string
  body: string
}

/**
 * Matches a container that opens on the first line of `source`. Nested
 * containers close before their parent; a closing fence needs at least as
 * many colons as its opener.
 */
export function matchContainer(
  source: string,
  names?: ReadonlyArray<string>,
): ContainerMatch | null {
  const normalized = source.replace(/\r\n/g, "\n")
  const lines = normalized.split("\n")
  const opener = parseBlockDirectiveLine(lines[0] ?? "")
  if (!opener || opener.colons < 3) return null
  if (names && !names.includes(opener.name)) return null

  const stack: Array<number> = [opener.colons]
  let inCode: string | null = null

  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index] ?? ""
    const codeMatch = CODE_FENCE_REGEX.exec(line)
    if (codeMatch) {
      const fence = codeMatch[1]
      if (!inCode) inCode = fence
      else if (fence === inCode) inCode = null
      continue
    }
    if (inCode) continue

    const close = CLOSE_FENCE_REGEX.exec(line)
    if (close) {
      const count = close[1].length
      if (count >= (stack[stack.length - 1] ?? 0)) stack.pop()
      if (stack.length === 0) {
        return {
          ...opener,
          raw: lines.slice(0, index + 1).join("\n"),
          body: lines.slice(1, index).join("\n"),
        }
      }
      continue
    }

    const nested = parseBlockDirectiveLine(line)
    if (nested && nested.colons >= 3) stack.push(nested.colons)
  }

  return null
}

/** Index of the first line in `source` that opens one of `names`, or -1. */
export function findBlockDirectiveStart(
  source: string,
  names: ReadonlyArray<string>,
  minColons = 2,
  maxColons = Number.POSITIVE_INFINITY,
): number {
  let offset = 0
  for (const line of source.split("\n")) {
    const parsed = parseBlockDirectiveLine(line)
    if (
      parsed &&
      parsed.colons >= minColons &&
      parsed.colons <= maxColons &&
      names.includes(parsed.name)
    ) {
      return offset
    }
    offset += line.length + 1
  }
  return -1
}

export interface InlineDirectiveMatch extends DirectiveHead {
  raw: string
  index: number
}

const INLINE_START_REGEX = /(^|[^:\w\\]):(?=[a-zA-Z])/g

/** Finds the next `:name[label]{attrs}` among `names`. */
export function findInlineDirective(
  source: string,
  names: ReadonlyArray<string>,
): InlineDirectiveMatch | null {
  INLINE_START_REGEX.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = INLINE_START_REGEX.exec(source)) !== null) {
    const colonIndex = match.index + match[1].length
    const head = parseDirectiveHead(source, colonIndex + 1)
    if (!head || !names.includes(head.name)) continue
    if (head.label === null && Object.keys(head.attributes).length === 0) {
      continue
    }
    if (
      source[head.end] === ":" &&
      /[a-zA-Z]/.test(source[head.end + 1] ?? "")
    ) {
      continue
    }
    return {
      name: head.name,
      label: head.label,
      attributes: head.attributes,
      raw: source.slice(colonIndex, head.end),
      index: colonIndex,
    }
  }
  return null
}

export function serializeInlineDirective(head: DirectiveHead): string {
  return `:${serializeDirectiveHead(head)}`
}

// Mini-syntaxes

export function parseListValue(value: string | undefined): Array<string> {
  if (!value) return []
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
}

export function serializeListValue(items: ReadonlyArray<string>): string {
  return items
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ")
}

export function parseKeyValue(
  value: string | undefined,
): Array<[string, string]> {
  if (!value) return []
  const entries: Array<[string, string]> = []
  for (const part of value.split(";")) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const colon = trimmed.indexOf(":")
    if (colon === -1) {
      entries.push([trimmed, ""])
      continue
    }
    entries.push([
      trimmed.slice(0, colon).trim(),
      trimmed.slice(colon + 1).trim(),
    ])
  }
  return entries
}

export function serializeKeyValue(
  entries: ReadonlyArray<readonly [string, string]>,
): string {
  return entries
    .filter(([key]) => key.trim())
    .map(([key, value]) => (value ? `${key}: ${value}` : key))
    .join("; ")
}

export interface TypeDuration {
  type: string
  seconds: number | null
}

export function parseTypeDuration(
  value: string | undefined,
): TypeDuration | null {
  if (!value?.trim()) return null
  const parts = value.trim().split(/\s+/)
  const parsed = parts.length > 1 ? Number(parts[1]) : null
  return {
    type: parts[0],
    seconds: parsed === null || Number.isNaN(parsed) ? null : parsed,
  }
}

// List rows (`- a | b | c`)

const ROW_SEPARATOR = " | "

export function parseListRows(body: string): Array<Array<string>> {
  const rows: Array<Array<string>> = []
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("-")) continue
    const content = trimmed.replace(/^-\s?/, "")
    rows.push(content.split(ROW_SEPARATOR).map((field) => field.trim()))
  }
  return rows
}

export function serializeListRow(fields: ReadonlyArray<string>): string {
  const cleaned = fields.map((field) =>
    field
      .replace(/[\r\n]+/g, " ")
      .replace(/\s\|\s/g, " / ")
      .trim(),
  )
  while (cleaned.length > 1 && !cleaned[cleaned.length - 1]) cleaned.pop()
  return `- ${cleaned.join(ROW_SEPARATOR)}`.trimEnd()
}

export function serializeListRows(
  rows: ReadonlyArray<ReadonlyArray<string>>,
): string {
  return rows.map(serializeListRow).join("\n")
}

// Display helpers

export function toSeconds(
  value: string | number | undefined | null,
): number | null {
  if (value === undefined || value === null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function formatTime(value: string | number | undefined | null): string {
  const seconds = toSeconds(value)
  if (seconds === null) return ""
  const whole = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(whole / 60)
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`
}

export function formatDuration(
  value: string | number | undefined | null,
): string {
  const seconds = toSeconds(value)
  if (seconds === null) return ""
  return `${Number(seconds.toFixed(2))}s`
}

export function formatRange(
  start: string | number | undefined | null,
  dur: string | number | undefined | null,
): string {
  const from = toSeconds(start)
  const length = toSeconds(dur)
  if (from === null) return ""
  if (length === null) return formatTime(from)
  return `${formatTime(from)} – ${formatTime(from + length)}`
}

export function humanizeEnum(value: string | undefined | null): string {
  if (!value) return ""
  const spaced = value.replace(/_/g, " ").trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function spaceEnum(value: string | undefined | null): string {
  return value ? value.replace(/_/g, " ").trim() : ""
}
