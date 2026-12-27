import { isMap, parse, parseDocument } from "yaml"
import type { MarkdownTokenizer } from "@tiptap/core"

const FRONTMATTER_REGEX = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

function parseYamlObject(yaml: string): Record<string, unknown> | null {
  try {
    const data: unknown = parse(yaml)
    return data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/** Frontmatter is only recognized as the first block of the document. */
export function frontmatterTokenizer(tokenName: string): MarkdownTokenizer {
  return {
    name: tokenName,
    level: "block",
    // Without `start`, @tiptap/markdown builds a throwaway lexer while
    // splitting paragraphs, which drops their inline tokens.
    start: () => -1,
    tokenize: (src, tokens) => {
      if (tokens.length > 0) return undefined
      const match = FRONTMATTER_REGEX.exec(src)
      if (!match || !parseYamlObject(match[1])) return undefined
      return { type: tokenName, raw: match[0], yaml: match[1] }
    },
  }
}

export function readFrontmatter(yaml: string): Record<string, unknown> {
  return parseYamlObject(yaml) ?? {}
}

/** Sets one field, keeping the rest of the YAML (comments, order) as written. */
export function setFrontmatterField(
  yaml: string,
  path: ReadonlyArray<string>,
  value: string,
): string {
  const document = parseDocument(yaml)
  if (!isMap(document.contents)) return yaml
  const previous: unknown = document.getIn(path)
  const numeric = Number(value)
  const next =
    typeof previous === "number" && value.trim() && Number.isFinite(numeric)
      ? numeric
      : value
  document.setIn(path, next)
  return document.toString().trimEnd()
}

export function renderFrontmatter(yaml: string): string {
  return `---\n${yaml.trimEnd()}\n---`
}
