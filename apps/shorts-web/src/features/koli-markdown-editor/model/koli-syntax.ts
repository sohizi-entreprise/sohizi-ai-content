import {
  findBlockDirectiveStart,
  findInlineDirective,
  matchContainer,
  parseBlockDirectiveLine,
  serializeBlockDirectiveLine,
  serializeInlineDirective,
} from "@sohizi/ui-v2"
import type {
  BlockDirectiveLine,
  ContainerMatch,
  DirectiveAttributes,
  KoliMediaItem,
} from "@sohizi/ui-v2"
import type {
  JSONContent,
  MarkdownLexerConfiguration,
  MarkdownToken,
  MarkdownTokenizer,
} from "@tiptap/core"

export type KoliHead = {
  label: string | null
  attributes: DirectiveAttributes
}

export interface KoliLayerValue {
  label: string
  attributes: DirectiveAttributes
}

const CLOSE_FENCE_REGEX = /^(:{3,})[ \t]*$/
const CODE_FENCE_REGEX = /^[ \t]{0,3}(```|~~~)/

function firstLine(src: string): { line: string; raw: string } {
  const newline = src.indexOf("\n")
  if (newline === -1) return { line: src, raw: src }
  return { line: src.slice(0, newline), raw: src.slice(0, newline + 1) }
}

/** Reads a `::name[label]{attrs}` line at the start of `src`. */
export function readLeafLine(
  src: string,
  names: ReadonlyArray<string>,
): (BlockDirectiveLine & { raw: string }) | null {
  const { line, raw } = firstLine(src)
  const parsed = parseBlockDirectiveLine(line)
  if (!parsed || parsed.colons !== 2 || !names.includes(parsed.name)) {
    return null
  }
  return { ...parsed, raw }
}

export function leafTokenizer(
  tokenName: string,
  directive: string,
): MarkdownTokenizer {
  return {
    name: tokenName,
    level: "block",
    start: (src) => findBlockDirectiveStart(src, [directive], 2, 2),
    tokenize: (src) => {
      const leaf = readLeafLine(src, [directive])
      if (!leaf) return undefined
      return {
        type: tokenName,
        raw: leaf.raw,
        label: leaf.label,
        attributes: leaf.attributes,
      }
    },
  }
}

export function containerTokenizer(
  tokenName: string,
  directive: string,
  build: (
    match: ContainerMatch,
    lexer: MarkdownLexerConfiguration,
  ) => Record<string, unknown> = (match, lexer) => ({
    tokens: lexer.blockTokens(match.body),
  }),
): MarkdownTokenizer {
  return {
    name: tokenName,
    level: "block",
    start: (src) => findBlockDirectiveStart(src, [directive], 3),
    tokenize: (src, _tokens, lexer) => {
      const match = matchContainer(src, [directive])
      if (!match) return undefined
      const after = src.slice(match.raw.length)
      return {
        type: tokenName,
        raw: after.startsWith("\n") ? `${match.raw}\n` : match.raw,
        label: match.label,
        attributes: match.attributes,
        ...build(match, lexer),
      }
    },
  }
}

export function inlineTokenizer(
  tokenName: string,
  directive: string,
): MarkdownTokenizer {
  return {
    name: tokenName,
    level: "inline",
    start: (src) => findInlineDirective(src, [directive])?.index ?? -1,
    tokenize: (src) => {
      const match = findInlineDirective(src, [directive])
      if (!match || match.index !== 0) return undefined
      return {
        type: tokenName,
        raw: match.raw,
        label: match.label,
        attributes: match.attributes,
      }
    },
  }
}

/** `::cue[…]{…}` plus the lines directly below it, up to a blank line. */
export function cueTokenizer(tokenName: string): MarkdownTokenizer {
  return {
    name: tokenName,
    level: "block",
    start: (src) => findBlockDirectiveStart(src, ["cue"], 2, 2),
    tokenize: (src, _tokens, lexer) => {
      const leaf = readLeafLine(src, ["cue"])
      if (!leaf) return undefined
      const lines: Array<string> = []
      let raw = leaf.raw
      if (raw.endsWith("\n")) {
        for (const line of src.slice(raw.length).split("\n")) {
          if (!line.trim() || parseBlockDirectiveLine(line)) break
          lines.push(line)
        }
        if (lines.length > 0) {
          raw += lines.join("\n")
          if (src.length > raw.length) raw += "\n"
        }
      }
      return {
        type: tokenName,
        raw,
        label: leaf.label,
        attributes: leaf.attributes,
        tokens: lexer.inlineTokens(lines.join("\n")),
      }
    },
  }
}

export function headFromToken(token: MarkdownToken): KoliHead {
  return {
    label: typeof token.label === "string" ? token.label : null,
    attributes: (token.attributes ?? {}) as DirectiveAttributes,
  }
}

export function headFromNode(node: JSONContent): KoliHead {
  const label: unknown = node.attrs?.label
  const attributes: unknown = node.attrs?.attributes
  return {
    label: typeof label === "string" ? label : null,
    attributes:
      attributes && typeof attributes === "object"
        ? (attributes as DirectiveAttributes)
        : {},
  }
}

export function renderLeaf(name: string, head: KoliHead): string {
  return serializeBlockDirectiveLine({ colons: 2, name, ...head })
}

export function renderInline(name: string, head: KoliHead): string {
  return serializeInlineDirective({ name, ...head })
}

export function renderContainer(
  name: string,
  head: KoliHead,
  body: string,
  colons = 3,
): string {
  const opener = serializeBlockDirectiveLine({ colons, name, ...head })
  const fence = ":".repeat(colons)
  const trimmed = body.replace(/^\n+|\n+$/g, "")
  return trimmed ? `${opener}\n${trimmed}\n${fence}` : `${opener}\n${fence}`
}

export interface TopLevelSplit {
  picked: Array<BlockDirectiveLine>
  rest: string
}

/**
 * Pulls `::leaf` lines that match `pick` out of a container body, skipping
 * nested containers and code fences.
 */
export function splitTopLevelLeaves(
  body: string,
  pick: (line: BlockDirectiveLine) => boolean,
): TopLevelSplit {
  const picked: Array<BlockDirectiveLine> = []
  const rest: Array<string> = []
  const stack: Array<number> = []
  let inCode: string | null = null

  for (const line of body.split("\n")) {
    const code = CODE_FENCE_REGEX.exec(line)
    if (code) {
      const fence = code[1]
      if (!inCode) inCode = fence
      else if (fence === inCode) inCode = null
      rest.push(line)
      continue
    }
    if (inCode) {
      rest.push(line)
      continue
    }
    const close = CLOSE_FENCE_REGEX.exec(line)
    if (close) {
      if (stack.length > 0 && close[1].length >= stack[stack.length - 1]) {
        stack.pop()
      }
      rest.push(line)
      continue
    }
    const parsed = parseBlockDirectiveLine(line)
    if (parsed && parsed.colons >= 3) stack.push(parsed.colons)
    if (parsed && parsed.colons === 2 && stack.length === 0 && pick(parsed)) {
      picked.push(parsed)
      continue
    }
    rest.push(line)
  }

  return { picked, rest: rest.join("\n") }
}

export function isMediaLine(line: BlockDirectiveLine): boolean {
  return line.name === "image" || line.name === "video"
}

export function mediaFromLine(line: BlockDirectiveLine): KoliMediaItem {
  return {
    kind: line.name === "video" ? "video" : "image",
    label: line.label ?? "",
    src: line.attributes.src || "",
  }
}

export function renderMediaLine(item: KoliMediaItem): string {
  return renderLeaf(item.kind, {
    label: item.label,
    attributes: item.src ? { src: item.src } : {},
  })
}

export function layerFromLine(line: BlockDirectiveLine): KoliLayerValue {
  return { label: line.label ?? "", attributes: line.attributes }
}

export function renderLayerLine(layer: KoliLayerValue): string {
  return renderLeaf("layer", layer)
}

export function joinBlocks(parts: ReadonlyArray<string>): string {
  return parts.filter((part) => part.trim()).join("\n\n")
}
