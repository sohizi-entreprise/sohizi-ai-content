import {
  matchContainer,
  parseBlockDirectiveLine,
  parseDirectiveHead,
} from "./directive-grammar"
import {
  KOLI_CONTAINER_DIRECTIVES,
  KOLI_ENTITY_CONTAINERS,
  KOLI_INLINE_DIRECTIVES,
  KOLI_LEAF_DIRECTIVES,
  KOLI_LIST_CONTAINERS,
  isKoliRefType,
  koliRefLookupKey,
  koliRefTypeFromKey,
  parsePaletteItems,
  parsePropertyItems,
  parseSourceItems,
  parseTimelineItems,
} from "./model"
import type { DirectiveAttributes } from "./directive-grammar"
import type { KoliMediaItem } from "./model"

/** Properties set on `koli-*` elements; listed for the sanitizer allow-list. */
export const KOLI_ELEMENT_PROPERTIES = [
  "label",
  "attrs",
  "items",
  "media",
  "variant",
  "index",
  "count",
  "shotdur",
  "references",
] as const

export const KOLI_ELEMENT_TAGS: ReadonlyArray<string> = [
  ...new Set<string>([
    ...KOLI_LEAF_DIRECTIVES,
    ...KOLI_CONTAINER_DIRECTIVES,
    ...KOLI_INLINE_DIRECTIVES,
    "ref-card",
    "shot-layers",
  ]),
].map((name) => `koli-${name}`)

interface Point {
  line: number
  offset?: number
}

/** The subset of mdast (plus remark-directive) this plugin touches. */
interface MdNode {
  type: string
  name?: string
  value?: string
  attributes?: Record<string, string | null | undefined> | null
  children?: Array<MdNode>
  data?: {
    directiveLabel?: boolean
    hName?: string
    hProperties?: Record<string, string>
  }
  position?: { start: Point; end: Point }
}

type DirectiveNode = MdNode & { name: string; children: Array<MdNode> }

const LEAF_NAMES = new Set<string>(KOLI_LEAF_DIRECTIVES)
const CONTAINER_NAMES = new Set<string>(KOLI_CONTAINER_DIRECTIVES)
const INLINE_NAMES = new Set<string>(KOLI_INLINE_DIRECTIVES)
const LIST_NAMES = new Set<string>(KOLI_LIST_CONTAINERS)
const ENTITY_NAMES = new Set<string>(KOLI_ENTITY_CONTAINERS)

function isDirective(node: MdNode): node is DirectiveNode {
  return (
    node.type === "containerDirective" ||
    node.type === "leafDirective" ||
    node.type === "textDirective"
  )
}

function isLeaf(
  node: MdNode | undefined,
  names: ReadonlyArray<string>,
): node is DirectiveNode {
  return node?.type === "leafDirective" && names.includes(node.name ?? "")
}

function isLabelParagraph(node: MdNode): boolean {
  return node.type === "paragraph" && Boolean(node.data?.directiveLabel)
}

function sourceOf(node: MdNode, source: string): string | null {
  const start = node.position?.start.offset
  const end = node.position?.end.offset
  if (start === undefined || end === undefined) return null
  return source.slice(start, end)
}

function plainText(nodes: ReadonlyArray<MdNode>): string {
  return nodes
    .map((node) => node.value ?? plainText(node.children ?? []))
    .join("")
}

/** Reads the head from the source so labels and attributes match the editor grammar. */
function readHead(
  node: DirectiveNode,
  source: string,
): { label: string | null; attributes: DirectiveAttributes } {
  const raw = sourceOf(node, source)
  if (raw !== null) {
    const parsed =
      node.type === "textDirective"
        ? parseDirectiveHead(raw, 1)
        : parseBlockDirectiveLine(raw.split("\n")[0])
    if (parsed) return { label: parsed.label, attributes: parsed.attributes }
  }

  const attributes: DirectiveAttributes = {}
  for (const [key, value] of Object.entries(node.attributes ?? {})) {
    if (typeof value === "string") attributes[key] = value.replace(/\\n/g, "\n")
  }
  const labelNodes =
    node.type === "containerDirective"
      ? node.children.filter(isLabelParagraph)
      : node.children
  return {
    label: labelNodes.length > 0 ? plainText(labelNodes) : null,
    attributes,
  }
}

function setElement(
  node: DirectiveNode,
  name: string,
  properties: Record<string, string | number | undefined>,
) {
  const hProperties: Record<string, string> = {}
  for (const [key, value] of Object.entries(properties)) {
    if (value !== undefined) hProperties[key] = String(value)
  }
  node.data = { ...node.data, hName: `koli-${name}`, hProperties }
}

function setProperty(node: DirectiveNode, key: string, value: string) {
  if (node.data?.hProperties) node.data.hProperties[key] = value
}

function containerBody(node: DirectiveNode, source: string): string {
  const raw = sourceOf(node, source)
  if (raw === null) return ""
  const matched = matchContainer(raw)
  if (matched) return matched.body
  return raw.split("\n").slice(1).join("\n")
}

function mediaItem(node: DirectiveNode, source: string): KoliMediaItem {
  const head = readHead(node, source)
  return {
    kind: node.name === "video" ? "video" : "image",
    label: head.label ?? "",
    src: head.attributes.src || "",
  }
}

function refsInside(nodes: ReadonlyArray<MdNode>, source: string) {
  const refs: Array<{ id: string; type: string; label?: string }> = []
  const walk = (children: ReadonlyArray<MdNode>) => {
    for (const child of children) {
      if (child.type === "textDirective" && child.name === "ref") {
        const head = readHead(child as DirectiveNode, source)
        const key = koliRefLookupKey(head.attributes)
        const type = isKoliRefType(head.attributes.type)
          ? head.attributes.type
          : koliRefTypeFromKey(key)
        if (key && type) {
          refs.push({ id: key, type, label: head.label ?? undefined })
        }
      }
      if (child.children) walk(child.children)
    }
  }
  walk(nodes)
  return refs
}

/** Moves the paragraph directly below each `::cue` into the cue. */
function pairCues(children: Array<MdNode>) {
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    if (!isLeaf(child, ["cue"])) continue
    const next = children.at(index + 1)
    const adjacent =
      next?.type === "paragraph" &&
      child.position !== undefined &&
      next.position !== undefined &&
      next.position.start.line === child.position.end.line + 1
    if (adjacent) {
      child.children = [next]
      children.splice(index + 1, 1)
    } else {
      child.children = []
    }
  }
}

function restoreAsText(node: DirectiveNode, source: string): MdNode {
  const text: MdNode = {
    type: "text",
    value: sourceOf(node, source) ?? `:${node.name}`,
  }
  if (node.type === "textDirective") return text
  return { type: "paragraph", children: [text] }
}

function transformContainer(
  node: DirectiveNode,
  head: { label: string | null; attributes: DirectiveAttributes },
  source: string,
) {
  node.children = node.children.filter((child) => !isLabelParagraph(child))
  const properties: Record<string, string | number | undefined> = {
    label: head.label ?? undefined,
    attrs: JSON.stringify(head.attributes),
  }

  if (LIST_NAMES.has(node.name)) {
    const body = containerBody(node, source)
    const items =
      node.name === "sources"
        ? parseSourceItems(body)
        : node.name === "palette"
          ? parsePaletteItems(body)
          : node.name === "properties"
            ? parsePropertyItems(body)
            : parseTimelineItems(body)
    properties.items = JSON.stringify(items)
    node.children = []
  }

  if (node.name === "gallery") {
    for (const child of node.children) {
      if (isLeaf(child, ["image", "video"]))
        setProperty(child, "variant", "tile")
    }
  }

  if (ENTITY_NAMES.has(node.name)) {
    const media = node.children
      .filter((child) => isLeaf(child, ["image", "video"]))
      .map((child) => mediaItem(child, source))
    node.children = node.children.filter(
      (child) => !isLeaf(child, ["image", "video"]),
    )
    properties.media = JSON.stringify(media)
    for (const child of node.children) {
      if (isLeaf(child, ["voice", "font"]))
        setProperty(child, "variant", "compact")
    }
  }

  if (node.name === "shot") {
    const preview = node.children.find((child) =>
      isLeaf(child, ["image", "video"]),
    )
    if (preview) {
      properties.media = JSON.stringify([mediaItem(preview, source)])
      node.children = node.children.filter((child) => child !== preview)
    }
    const layers = node.children.filter((child) => isLeaf(child, ["layer"]))
    node.children = node.children.filter((child) => !isLeaf(child, ["layer"]))
    if (layers.length > 0) {
      layers.forEach((layer, index) => {
        setProperty(layer, "index", String(index + 1))
        setProperty(layer, "shotdur", head.attributes.dur || "")
      })
      node.children.push({
        type: "koliShotLayers",
        data: {
          hName: "koli-shot-layers",
          hProperties: { count: String(layers.length) },
        },
        children: [...layers].reverse(),
      })
    }
  }

  if (node.name === "prompt") {
    properties.references = JSON.stringify(refsInside(node.children, source))
  }

  setElement(node, node.name, properties)
}

function transformDirective(node: DirectiveNode, source: string): MdNode {
  const head = readHead(node, source)
  const attrs = JSON.stringify(head.attributes)

  if (node.type === "textDirective") {
    if (!INLINE_NAMES.has(node.name)) return restoreAsText(node, source)
    node.children = []
    setElement(node, node.name, { label: head.label ?? "", attrs })
    return node
  }

  if (node.type === "leafDirective") {
    if (!LEAF_NAMES.has(node.name)) return restoreAsText(node, source)
    if (node.name === "ref") {
      node.children = []
      setElement(node, "ref-card", { attrs })
      return node
    }
    if (node.name !== "cue") node.children = []
    setElement(node, node.name, { label: head.label ?? "", attrs })
    return node
  }

  if (!CONTAINER_NAMES.has(node.name)) {
    return {
      type: "blockquote",
      children: node.children.filter((child) => !isLabelParagraph(child)),
    }
  }

  transformContainer(node, head, source)
  return node
}

function transformChildren(parent: MdNode, source: string) {
  const children = parent.children
  if (!children) return
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    transformChildren(child, source)
    if (isDirective(child)) children[index] = transformDirective(child, source)
  }
  pairCues(children)
}

/**
 * Turns remark-directive nodes into `koli-*` elements. Must run after
 * `remark-directive`.
 */
export function remarkKoli() {
  return (tree: unknown, file: { value: unknown }) => {
    transformChildren(tree as MdNode, String(file.value))
  }
}

const FRONTMATTER_REGEX = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/

/** Chat never shows frontmatter. */
export function stripKoliFrontmatter(markdown: string): string {
  return markdown.replace(FRONTMATTER_REGEX, "")
}
