import { Node, mergeAttributes } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"
import {
  parsePaletteItems,
  parsePropertyItems,
  parseSourceItems,
  parseTimelineItems,
  serializePaletteItems,
  serializePropertyItems,
  serializeSourceItems,
  serializeTimelineItems,
} from "@sohizi/ui-v2"
import {
  containerTokenizer,
  cueTokenizer,
  headFromNode,
  headFromToken,
  inlineTokenizer,
  isMediaLine,
  joinBlocks,
  layerFromLine,
  leafTokenizer,
  mediaFromLine,
  renderContainer,
  renderInline,
  renderLayerLine,
  renderLeaf,
  renderMediaLine,
  splitTopLevelLeaves,
} from "../model/koli-syntax"
import { frontmatterTokenizer, renderFrontmatter } from "../model/frontmatter"
import {
  AudioNodeView,
  BadgeNodeView,
  BeatNodeView,
  BrandNodeView,
  CalloutNodeView,
  CharacterNodeView,
  ColNodeView,
  CueNodeView,
  FontNodeView,
  FrontmatterNodeView,
  GalleryNodeView,
  GridNodeView,
  ImageNodeView,
  LocationNodeView,
  MusicNodeView,
  ObjectNodeView,
  PaletteNodeView,
  PromptNodeView,
  PropertiesNodeView,
  RefCardNodeView,
  RefNodeView,
  SfxNodeView,
  ShotNodeView,
  SourcesNodeView,
  TimeNodeView,
  TimelineNodeView,
  VideoNodeView,
  VoiceNodeView,
  YoutubeNodeView,
} from "./koli-node-views"
import type { Attribute, JSONContent, MarkdownToken } from "@tiptap/core"
import type { ReactNodeViewProps } from "@tiptap/react"
import type { ComponentType } from "react"
import type { KoliLayerValue } from "../model/koli-syntax"
import type { BlockDirectiveLine, KoliMediaItem } from "@sohizi/ui-v2"

type ParseHelpers = {
  parseChildren: (tokens: Array<MarkdownToken>) => Array<JSONContent>
  parseInline: (tokens: Array<MarkdownToken>) => Array<JSONContent>
  createNode: (
    type: string,
    attrs?: Record<string, unknown>,
    content?: Array<JSONContent>,
  ) => JSONContent
}

type RenderHelpers = {
  renderChildren: (
    nodes: JSONContent | Array<JSONContent>,
    separator?: string,
  ) => string
}

function parseJson(value: string | null, fallback: unknown): unknown {
  if (value === null) return fallback
  try {
    return JSON.parse(value) as unknown
  } catch {
    return fallback
  }
}

function jsonAttribute(key: string, fallback: unknown): Partial<Attribute> {
  const dataName = `data-${key.toLowerCase()}`
  return {
    default: fallback,
    parseHTML: (element) => parseJson(element.getAttribute(dataName), fallback),
    renderHTML: (attributes) => ({
      [dataName]: JSON.stringify(attributes[key]),
    }),
  }
}

const HEAD_ATTRIBUTES: Record<string, Partial<Attribute>> = {
  label: {
    default: null,
    parseHTML: (element) => element.getAttribute("data-label"),
    renderHTML: (attributes) =>
      typeof attributes.label === "string"
        ? { "data-label": attributes.label }
        : {},
  },
  attributes: jsonAttribute("attributes", {}),
}

function blockContent(children: Array<JSONContent>): Array<JSONContent> {
  return children.length > 0 ? children : [{ type: "paragraph" }]
}

function nodeContent(node: JSONContent): Array<JSONContent> {
  return Array.isArray(node.content) ? node.content : []
}

interface KoliNodeConfig {
  name: string
  directive: string
  view: ComponentType<ReactNodeViewProps>
  kind: "leaf" | "container" | "inline"
  content?: string
  group?: string
  attributes?: Record<string, Partial<Attribute>>
  tokenizer: ReturnType<typeof leafTokenizer>
  parse: (token: MarkdownToken, helpers: ParseHelpers) => JSONContent
  render: (node: JSONContent, helpers: RenderHelpers) => string
}

function koliNode(config: KoliNodeConfig) {
  const inline = config.kind === "inline"
  const tag = inline ? "span" : "div"
  return Node.create({
    name: config.name,
    group: config.group ?? (inline ? "inline" : "block"),
    inline,
    content: config.content,
    atom: !config.content,
    selectable: true,
    defining: Boolean(config.content),
    isolating: Boolean(config.content),

    addAttributes() {
      return { ...HEAD_ATTRIBUTES, ...config.attributes }
    },

    parseHTML() {
      return [{ tag: `${tag}[data-koli="${config.name}"]` }]
    },

    renderHTML({ HTMLAttributes }) {
      const attributes = mergeAttributes(HTMLAttributes, {
        "data-koli": config.name,
      })
      return config.content ? [tag, attributes, 0] : [tag, attributes]
    },

    addNodeView() {
      return ReactNodeViewRenderer(config.view)
    },

    markdownTokenizer: config.tokenizer,
    parseMarkdown: (token, helpers) =>
      config.parse(token, helpers as unknown as ParseHelpers),
    renderMarkdown: (node, helpers) =>
      config.render(node, helpers as RenderHelpers),
  })
}

function leafNode(
  name: string,
  directive: string,
  view: ComponentType<ReactNodeViewProps>,
  group?: string,
) {
  return koliNode({
    name,
    directive,
    view,
    kind: "leaf",
    group,
    tokenizer: leafTokenizer(name, directive),
    parse: (token, helpers) => helpers.createNode(name, headFromToken(token)),
    render: (node) => renderLeaf(directive, headFromNode(node)),
  })
}

function inlineNode(
  name: string,
  directive: string,
  view: ComponentType<ReactNodeViewProps>,
) {
  return koliNode({
    name,
    directive,
    view,
    kind: "inline",
    tokenizer: inlineTokenizer(name, directive),
    parse: (token, helpers) => helpers.createNode(name, headFromToken(token)),
    render: (node) => renderInline(directive, headFromNode(node)),
  })
}

function containerNode(
  name: string,
  directive: string,
  view: ComponentType<ReactNodeViewProps>,
  options: { content?: string; colons?: number; group?: string } = {},
) {
  return koliNode({
    name,
    directive,
    view,
    kind: "container",
    content: options.content ?? "block+",
    group: options.group,
    tokenizer: containerTokenizer(name, directive),
    parse: (token, helpers) =>
      helpers.createNode(
        name,
        headFromToken(token),
        blockContent(helpers.parseChildren(token.tokens ?? [])),
      ),
    render: (node, helpers) =>
      renderContainer(
        directive,
        headFromNode(node),
        helpers.renderChildren(nodeContent(node), "\n\n"),
        options.colons,
      ),
  })
}

function listNode<T>(
  name: string,
  directive: string,
  view: ComponentType<ReactNodeViewProps>,
  parseItems: (body: string) => Array<T>,
  serializeItems: (items: ReadonlyArray<T>) => string,
) {
  return koliNode({
    name,
    directive,
    view,
    kind: "leaf",
    attributes: { items: jsonAttribute("items", []) },
    tokenizer: containerTokenizer(name, directive, (match) => ({
      items: parseItems(match.body),
    })),
    parse: (token, helpers) =>
      helpers.createNode(name, {
        ...headFromToken(token),
        items: Array.isArray(token.items) ? token.items : [],
      }),
    render: (node) =>
      renderContainer(
        directive,
        headFromNode(node),
        serializeItems((node.attrs?.items ?? []) as Array<T>),
      ),
  })
}

function entityNode(
  name: string,
  directive: string,
  view: ComponentType<ReactNodeViewProps>,
) {
  return koliNode({
    name,
    directive,
    view,
    kind: "container",
    content: "block+",
    attributes: { media: jsonAttribute("media", []) },
    tokenizer: containerTokenizer(name, directive, (match, lexer) => {
      const split = splitTopLevelLeaves(match.body, isMediaLine)
      return {
        media: split.picked.map(mediaFromLine),
        tokens: lexer.blockTokens(split.rest),
      }
    }),
    parse: (token, helpers) =>
      helpers.createNode(
        name,
        { ...headFromToken(token), media: token.media ?? [] },
        blockContent(helpers.parseChildren(token.tokens ?? [])),
      ),
    render: (node, helpers) => {
      const media = (node.attrs?.media ?? []) as Array<KoliMediaItem>
      return renderContainer(
        directive,
        headFromNode(node),
        joinBlocks([
          helpers.renderChildren(nodeContent(node), "\n\n"),
          media.map(renderMediaLine).join("\n"),
        ]),
      )
    },
  })
}

const KoliImageNode = leafNode(
  "koliImage",
  "image",
  ImageNodeView,
  "block koliMedia",
)
const KoliVideoNode = leafNode(
  "koliVideo",
  "video",
  VideoNodeView,
  "block koliMedia",
)
const KoliAudioNode = leafNode("koliAudio", "audio", AudioNodeView)
const KoliYoutubeNode = leafNode("koliYoutube", "youtube", YoutubeNodeView)
const KoliRefCardNode = leafNode("koliRefCard", "ref", RefCardNodeView)
const KoliVoiceNode = leafNode("koliVoice", "voice", VoiceNodeView)
const KoliFontNode = leafNode("koliFont", "font", FontNodeView)
const KoliSfxNode = leafNode("koliSfx", "sfx", SfxNodeView)

const KoliCueNode = koliNode({
  name: "koliCue",
  directive: "cue",
  view: CueNodeView,
  kind: "container",
  content: "inline*",
  tokenizer: cueTokenizer("koliCue"),
  parse: (token, helpers) =>
    helpers.createNode(
      "koliCue",
      headFromToken(token),
      helpers.parseInline(token.tokens ?? []),
    ),
  render: (node, helpers) => {
    const line = renderLeaf("cue", headFromNode(node))
    const text = helpers.renderChildren(nodeContent(node))
    return text.trim() ? `${line}\n${text}` : line
  },
})

const KoliSourcesNode = listNode(
  "koliSources",
  "sources",
  SourcesNodeView,
  parseSourceItems,
  serializeSourceItems,
)
const KoliPaletteNode = listNode(
  "koliPalette",
  "palette",
  PaletteNodeView,
  parsePaletteItems,
  serializePaletteItems,
)
const KoliPropertiesNode = listNode(
  "koliProperties",
  "properties",
  PropertiesNodeView,
  parsePropertyItems,
  serializePropertyItems,
)
const KoliTimelineNode = listNode(
  "koliTimeline",
  "timeline",
  TimelineNodeView,
  parseTimelineItems,
  serializeTimelineItems,
)

const KoliGalleryNode = koliNode({
  name: "koliGallery",
  directive: "gallery",
  view: GalleryNodeView,
  kind: "container",
  content: "koliMedia+",
  tokenizer: containerTokenizer("koliGallery", "gallery"),
  parse: (token, helpers) => {
    const media = helpers
      .parseChildren(token.tokens ?? [])
      .filter(
        (child) => child.type === "koliImage" || child.type === "koliVideo",
      )
    return helpers.createNode(
      "koliGallery",
      headFromToken(token),
      media.length > 0 ? media : [{ type: "koliImage" }],
    )
  },
  render: (node, helpers) =>
    renderContainer(
      "gallery",
      headFromNode(node),
      helpers.renderChildren(nodeContent(node), "\n"),
    ),
})

const KoliColNode = containerNode("koliCol", "col", ColNodeView, {
  group: "koliGridItem",
})

const KoliGridNode = koliNode({
  name: "koliGrid",
  directive: "grid",
  view: GridNodeView,
  kind: "container",
  content: "koliCol+",
  tokenizer: containerTokenizer("koliGrid", "grid"),
  parse: (token, helpers) => {
    const cols = helpers
      .parseChildren(token.tokens ?? [])
      .filter((child) => child.type === "koliCol")
    return helpers.createNode(
      "koliGrid",
      headFromToken(token),
      cols.length > 0
        ? cols
        : [{ type: "koliCol", content: [{ type: "paragraph" }] }],
    )
  },
  render: (node, helpers) =>
    renderContainer(
      "grid",
      headFromNode(node),
      helpers.renderChildren(nodeContent(node), "\n"),
      4,
    ),
})

const KoliCalloutNode = containerNode("koliCallout", "callout", CalloutNodeView)
const KoliCharacterNode = entityNode(
  "koliCharacter",
  "character",
  CharacterNodeView,
)
const KoliLocationNode = entityNode(
  "koliLocation",
  "location",
  LocationNodeView,
)
const KoliObjectNode = entityNode("koliObject", "object", ObjectNodeView)
const KoliBrandNode = entityNode("koliBrand", "brand", BrandNodeView)
const KoliBeatNode = containerNode("koliBeat", "beat", BeatNodeView)
const KoliPromptNode = containerNode("koliPrompt", "prompt", PromptNodeView)
const KoliMusicNode = containerNode("koliMusic", "music", MusicNodeView)

const KoliShotNode = koliNode({
  name: "koliShot",
  directive: "shot",
  view: ShotNodeView,
  kind: "container",
  content: "block+",
  attributes: {
    preview: jsonAttribute("preview", null),
    layers: jsonAttribute("layers", []),
  },
  tokenizer: containerTokenizer("koliShot", "shot", (match, lexer) => {
    let preview: KoliMediaItem | null = null
    const layers: Array<KoliLayerValue> = []
    const split = splitTopLevelLeaves(
      match.body,
      (line: BlockDirectiveLine) => {
        if (line.name === "layer") return true
        return isMediaLine(line) && preview === null
      },
    )
    for (const line of split.picked) {
      if (line.name === "layer") layers.push(layerFromLine(line))
      else preview = mediaFromLine(line)
    }
    return { preview, layers, tokens: lexer.blockTokens(split.rest) }
  }),
  parse: (token, helpers) =>
    helpers.createNode(
      "koliShot",
      {
        ...headFromToken(token),
        preview: token.preview ?? null,
        layers: token.layers ?? [],
      },
      blockContent(helpers.parseChildren(token.tokens ?? [])),
    ),
  render: (node, helpers) => {
    const preview = (node.attrs?.preview ?? null) as KoliMediaItem | null
    const layers = (node.attrs?.layers ?? []) as Array<KoliLayerValue>
    return renderContainer(
      "shot",
      headFromNode(node),
      joinBlocks([
        preview ? renderMediaLine(preview) : "",
        helpers.renderChildren(nodeContent(node), "\n\n"),
        layers.map(renderLayerLine).join("\n"),
      ]),
    )
  },
})

const KoliBadgeNode = inlineNode("koliBadge", "badge", BadgeNodeView)
const KoliTimeNode = inlineNode("koliTime", "time", TimeNodeView)
const KoliRefNode = inlineNode("koliRef", "ref", RefNodeView)

const KoliFrontmatterNode = Node.create({
  name: "koliFrontmatter",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      yaml: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-yaml") ?? "",
        renderHTML: (attributes) => ({
          "data-yaml": attributes.yaml as string,
        }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-koli="koliFrontmatter"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-koli": "koliFrontmatter" }),
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(FrontmatterNodeView)
  },

  markdownTokenizer: frontmatterTokenizer("koliFrontmatter"),
  parseMarkdown: (token, helpers) =>
    helpers.createNode("koliFrontmatter", {
      yaml: typeof token.yaml === "string" ? token.yaml : "",
    }),
  renderMarkdown: (node) => renderFrontmatter(String(node.attrs?.yaml ?? "")),
})

export const koliMarkdownNodes = [
  KoliFrontmatterNode,
  KoliImageNode,
  KoliVideoNode,
  KoliAudioNode,
  KoliYoutubeNode,
  KoliRefCardNode,
  KoliVoiceNode,
  KoliFontNode,
  KoliSfxNode,
  KoliCueNode,
  KoliSourcesNode,
  KoliPaletteNode,
  KoliPropertiesNode,
  KoliTimelineNode,
  KoliGalleryNode,
  KoliGridNode,
  KoliColNode,
  KoliCalloutNode,
  KoliCharacterNode,
  KoliLocationNode,
  KoliObjectNode,
  KoliBrandNode,
  KoliBeatNode,
  KoliShotNode,
  KoliPromptNode,
  KoliMusicNode,
  KoliBadgeNode,
  KoliTimeNode,
  KoliRefNode,
]
