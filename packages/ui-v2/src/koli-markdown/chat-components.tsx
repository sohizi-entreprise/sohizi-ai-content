import * as React from "react"
import { parseMarkdownIntoBlocks } from "streamdown"
import { parseBlockDirectiveLine } from "./directive-grammar"
import {
  KoliAudio,
  KoliCallout,
  KoliCol,
  KoliGallery,
  KoliGrid,
  KoliImage,
  KoliPalette,
  KoliProperties,
  KoliSources,
  KoliTimeline,
  KoliVideo,
  KoliYoutube,
} from "./content"
import { KoliBadge, KoliRefCard, KoliRefMention, KoliTime } from "./inline"
import {
  KoliBrand,
  KoliCharacter,
  KoliFont,
  KoliLocation,
  KoliObject,
  KoliVoice,
} from "./bible"
import {
  KoliBeat,
  KoliCue,
  KoliLayer,
  KoliPrompt,
  KoliShot,
  KoliShotLayers,
} from "./script"
import { KoliMusic, KoliSfx } from "./sound"
import { KOLI_ELEMENT_PROPERTIES, KOLI_ELEMENT_TAGS } from "./remark-koli"
import type { Components } from "streamdown"
import type { KoliPromptReference } from "./script"
import type {
  KoliMediaItem,
  KoliPaletteItem,
  KoliPropertyItem,
  KoliSourceItem,
  KoliTimelineItem,
} from "./model"
import type { DirectiveAttributes } from "./directive-grammar"

interface KoliElementProps {
  label?: string
  attrs?: string
  items?: string
  media?: string
  variant?: string
  index?: string
  count?: string
  shotdur?: string
  references?: string
  children?: React.ReactNode
  node?: unknown
}

function parseJson<T>(value: string | undefined, fallback: T): T {
  if (!value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

function directiveProps(props: KoliElementProps) {
  return {
    label: props.label ?? null,
    attributes: parseJson<DirectiveAttributes>(props.attrs, {}),
  }
}

function mediaVariant(variant: string | undefined) {
  return variant === "tile" ? "tile" : "block"
}

function compactVariant(variant: string | undefined) {
  return variant === "compact" ? "compact" : "card"
}

function isTag(child: React.ReactNode, tagName: string): boolean {
  if (!React.isValidElement<{ node?: { tagName?: string } }>(child))
    return false
  return child.props.node?.tagName === tagName
}

function ShotElement(props: KoliElementProps) {
  const children = React.Children.toArray(props.children)
  const layers = children.filter((child) => isTag(child, "koli-shot-layers"))
  const rest = children.filter((child) => !isTag(child, "koli-shot-layers"))
  return (
    <KoliShot
      {...directiveProps(props)}
      preview={parseJson<Array<KoliMediaItem>>(props.media, [])[0] ?? null}
      layers={layers}
    >
      {rest}
    </KoliShot>
  )
}

function ShotLayersElement(props: KoliElementProps) {
  return (
    <KoliShotLayers count={Number(props.count) || 0}>
      {props.children}
    </KoliShotLayers>
  )
}

const koliElementComponents: Record<
  string,
  React.ComponentType<KoliElementProps>
> = {
  "koli-image": (props) => (
    <KoliImage
      {...directiveProps(props)}
      variant={mediaVariant(props.variant)}
    />
  ),
  "koli-video": (props) => (
    <KoliVideo
      {...directiveProps(props)}
      variant={mediaVariant(props.variant)}
    />
  ),
  "koli-audio": (props) => <KoliAudio {...directiveProps(props)} />,
  "koli-youtube": (props) => <KoliYoutube {...directiveProps(props)} />,
  "koli-sources": (props) => (
    <KoliSources items={parseJson<Array<KoliSourceItem>>(props.items, [])} />
  ),
  "koli-palette": (props) => (
    <KoliPalette items={parseJson<Array<KoliPaletteItem>>(props.items, [])} />
  ),
  "koli-gallery": (props) => (
    <KoliGallery {...directiveProps(props)}>{props.children}</KoliGallery>
  ),
  "koli-grid": (props) => (
    <KoliGrid {...directiveProps(props)}>{props.children}</KoliGrid>
  ),
  "koli-col": (props) => (
    <KoliCol {...directiveProps(props)}>{props.children}</KoliCol>
  ),
  "koli-properties": (props) => (
    <KoliProperties
      items={parseJson<Array<KoliPropertyItem>>(props.items, [])}
      layout={directiveProps(props).attributes.layout}
    />
  ),
  "koli-callout": (props) => (
    <KoliCallout {...directiveProps(props)}>{props.children}</KoliCallout>
  ),
  "koli-timeline": (props) => (
    <KoliTimeline items={parseJson<Array<KoliTimelineItem>>(props.items, [])} />
  ),
  "koli-badge": (props) => <KoliBadge {...directiveProps(props)} />,
  "koli-time": (props) => <KoliTime {...directiveProps(props)} />,
  "koli-ref": (props) => <KoliRefMention {...directiveProps(props)} />,
  "koli-ref-card": (props) => <KoliRefCard {...directiveProps(props)} />,
  "koli-character": (props) => (
    <KoliCharacter
      {...directiveProps(props)}
      media={parseJson<Array<KoliMediaItem>>(props.media, [])}
    >
      {props.children}
    </KoliCharacter>
  ),
  "koli-location": (props) => (
    <KoliLocation
      {...directiveProps(props)}
      media={parseJson<Array<KoliMediaItem>>(props.media, [])}
    >
      {props.children}
    </KoliLocation>
  ),
  "koli-object": (props) => (
    <KoliObject
      {...directiveProps(props)}
      media={parseJson<Array<KoliMediaItem>>(props.media, [])}
    >
      {props.children}
    </KoliObject>
  ),
  "koli-brand": (props) => (
    <KoliBrand
      {...directiveProps(props)}
      media={parseJson<Array<KoliMediaItem>>(props.media, [])}
    >
      {props.children}
    </KoliBrand>
  ),
  "koli-voice": (props) => (
    <KoliVoice
      {...directiveProps(props)}
      variant={compactVariant(props.variant)}
    />
  ),
  "koli-font": (props) => (
    <KoliFont
      {...directiveProps(props)}
      variant={compactVariant(props.variant)}
    />
  ),
  "koli-beat": (props) => (
    <KoliBeat {...directiveProps(props)}>{props.children}</KoliBeat>
  ),
  "koli-cue": (props) => (
    <KoliCue {...directiveProps(props)}>{props.children}</KoliCue>
  ),
  "koli-shot": ShotElement,
  "koli-shot-layers": ShotLayersElement,
  "koli-layer": (props) => (
    <KoliLayer
      {...directiveProps(props)}
      index={Number(props.index) || undefined}
      shotDuration={props.shotdur}
    />
  ),
  "koli-prompt": (props) => (
    <KoliPrompt
      {...directiveProps(props)}
      references={parseJson<Array<KoliPromptReference>>(props.references, [])}
    >
      {props.children}
    </KoliPrompt>
  ),
  "koli-music": (props) => (
    <KoliMusic {...directiveProps(props)}>{props.children}</KoliMusic>
  ),
  "koli-sfx": (props) => <KoliSfx {...directiveProps(props)} />,
}

/** Streamdown `components` entries for every `koli-*` element. */
export const koliChatMarkdownComponents =
  koliElementComponents as unknown as Components

/** Sanitizer allow-list (Streamdown `allowedTags`) for the `koli-*` elements. */
export const KOLI_ALLOWED_TAGS: Record<
  string,
  Array<string>
> = Object.fromEntries(
  KOLI_ELEMENT_TAGS.map((tag) => [tag, [...KOLI_ELEMENT_PROPERTIES]]),
)

const CLOSE_FENCE_REGEX = /^(:{3,})[ \t]*$/
const CODE_FENCE_REGEX = /^[ \t]{0,3}(```|~~~)/

/**
 * Streamdown splits on blank lines; containers can hold blank lines, so
 * merge blocks until every container that opened has closed.
 */
export function splitKoliMarkdownBlocks(markdown: string): Array<string> {
  const blocks = parseMarkdownIntoBlocks(markdown)
  const merged: Array<string> = []
  const stack: Array<number> = []
  let inCode: string | null = null
  let pending = ""

  for (const block of blocks) {
    pending += block
    for (const line of block.split("\n")) {
      const code = CODE_FENCE_REGEX.exec(line)
      if (code) {
        const fence = code[1]
        if (!inCode) inCode = fence
        else if (fence === inCode) inCode = null
        continue
      }
      if (inCode) continue
      const close = CLOSE_FENCE_REGEX.exec(line)
      if (close) {
        if (stack.length > 0 && close[1].length >= stack[stack.length - 1]) {
          stack.pop()
        }
        continue
      }
      const opener = parseBlockDirectiveLine(line)
      if (opener && opener.colons >= 3) stack.push(opener.colons)
    }
    if (stack.length === 0 && !inCode) {
      merged.push(pending)
      pending = ""
    }
  }
  if (pending) merged.push(pending)
  return merged
}
