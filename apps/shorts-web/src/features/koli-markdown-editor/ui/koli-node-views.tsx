import { NodeViewContent, NodeViewWrapper } from "@tiptap/react"
import { useMemo } from "react"
import {
  KoliAudio,
  KoliBadge,
  KoliBeat,
  KoliBlueprintHeader,
  KoliBrand,
  KoliCallout,
  KoliCharacter,
  KoliCol,
  KoliCue,
  KoliFont,
  KoliGallery,
  KoliGenericFrontmatter,
  KoliGrid,
  KoliImage,
  KoliLayer,
  KoliLocation,
  KoliMusic,
  KoliObject,
  KoliPalette,
  KoliPrompt,
  KoliProperties,
  KoliRefCard,
  KoliRefMention,
  KoliSfx,
  KoliShot,
  KoliShotLayers,
  KoliSources,
  KoliTime,
  KoliTimeline,
  KoliVideo,
  KoliVoice,
  KoliYoutube,
  isKoliRefType,
  koliFrontmatterVariant,
  koliRefLookupKey,
  koliRefTypeFromKey,
  normalizeCalloutType,
  normalizeColumns,
} from "@sohizi/ui-v2"
import { readFrontmatter, setFrontmatterField } from "../model/frontmatter"
import type { ComponentType } from "react"
import type {
  DirectiveAttributes,
  KoliDirectiveProps,
  KoliEntityProps,
  KoliMediaItem,
  KoliPaletteItem,
  KoliPromptReference,
  KoliPropertyItem,
  KoliSourceItem,
  KoliTimelineItem,
} from "@sohizi/ui-v2"
import type { ReactNodeViewProps } from "@tiptap/react"
import type { KoliLayerValue } from "../model/koli-syntax"

export const KOLI_ENTITY_NODES = [
  "koliCharacter",
  "koliLocation",
  "koliObject",
  "koliBrand",
]

function withAttribute(
  attributes: DirectiveAttributes,
  key: string,
  value: string,
): DirectiveAttributes {
  const next = { ...attributes }
  if (value) next[key] = value
  else delete next[key]
  return next
}

function directiveProps({
  node,
  editor,
  updateAttributes,
}: ReactNodeViewProps): KoliDirectiveProps {
  const label = node.attrs.label as string | null
  const attributes = node.attrs.attributes as DirectiveAttributes
  if (!editor.isEditable) return { label, attributes }
  return {
    label,
    attributes,
    onLabelChange: (next) => updateAttributes({ label: next }),
    onAttributeChange: (key, value) =>
      updateAttributes({ attributes: withAttribute(attributes, key, value) }),
  }
}

function parentNode({ editor, getPos }: ReactNodeViewProps) {
  const pos = getPos()
  if (typeof pos !== "number") return null
  return editor.state.doc.resolve(pos).parent
}

function itemsProps<T>(props: ReactNodeViewProps) {
  const items = props.node.attrs.items as Array<T>
  return {
    items,
    onItemsChange: props.editor.isEditable
      ? (next: Array<T>) => props.updateAttributes({ items: next })
      : undefined,
  }
}

function Content({ className }: { className?: string }) {
  return <NodeViewContent className={className} />
}

// Leaves

function mediaView(Component: typeof KoliImage | typeof KoliVideo) {
  return function MediaNodeView(props: ReactNodeViewProps) {
    const tile = parentNode(props)?.type.name === "koliGallery"
    return (
      <NodeViewWrapper>
        <Component
          {...directiveProps(props)}
          variant={tile ? "tile" : "block"}
        />
      </NodeViewWrapper>
    )
  }
}

export const ImageNodeView = mediaView(KoliImage)
export const VideoNodeView = mediaView(KoliVideo)

function leafView(Component: ComponentType<KoliDirectiveProps>) {
  return function LeafNodeView(props: ReactNodeViewProps) {
    return (
      <NodeViewWrapper>
        <Component {...directiveProps(props)} />
      </NodeViewWrapper>
    )
  }
}

export const AudioNodeView = leafView(KoliAudio)
export const YoutubeNodeView = leafView(KoliYoutube)
export const RefCardNodeView = leafView(KoliRefCard)
export const SfxNodeView = leafView(KoliSfx)

function compactView(Component: typeof KoliVoice | typeof KoliFont) {
  return function CompactNodeView(props: ReactNodeViewProps) {
    const parent = parentNode(props)?.type.name ?? ""
    return (
      <NodeViewWrapper>
        <Component
          {...directiveProps(props)}
          variant={KOLI_ENTITY_NODES.includes(parent) ? "compact" : "card"}
        />
      </NodeViewWrapper>
    )
  }
}

export const VoiceNodeView = compactView(KoliVoice)
export const FontNodeView = compactView(KoliFont)

export function CueNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliCue {...directiveProps(props)}>
        <Content />
      </KoliCue>
    </NodeViewWrapper>
  )
}

// Lists

export function SourcesNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliSources {...itemsProps<KoliSourceItem>(props)} />
    </NodeViewWrapper>
  )
}

export function PaletteNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliPalette {...itemsProps<KoliPaletteItem>(props)} />
    </NodeViewWrapper>
  )
}

export function PropertiesNodeView(props: ReactNodeViewProps) {
  const { attributes } = directiveProps(props)
  return (
    <NodeViewWrapper>
      <KoliProperties
        {...itemsProps<KoliPropertyItem>(props)}
        layout={attributes?.layout}
      />
    </NodeViewWrapper>
  )
}

export function TimelineNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliTimeline {...itemsProps<KoliTimelineItem>(props)} />
    </NodeViewWrapper>
  )
}

// Layout

export function GalleryNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliGallery {...directiveProps(props)}>
        <Content className="koli-node-contents" />
      </KoliGallery>
    </NodeViewWrapper>
  )
}

export function GridNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliGrid {...directiveProps(props)}>
        <Content className="koli-node-contents" />
      </KoliGrid>
    </NodeViewWrapper>
  )
}

export function ColNodeView(props: ReactNodeViewProps) {
  const grid = parentNode(props)
  const gridAttributes = grid?.attrs.attributes as
    DirectiveAttributes | undefined
  const maxSpan = normalizeColumns(gridAttributes?.cols, 2, 1, 4)
  return (
    <NodeViewWrapper>
      <KoliCol
        {...directiveProps(props)}
        editing={props.editor.isEditable}
        maxSpan={maxSpan}
      >
        <Content />
      </KoliCol>
    </NodeViewWrapper>
  )
}

const CALLOUT_TYPES = ["note", "tip", "warning"] as const

export function CalloutNodeView(props: ReactNodeViewProps) {
  const directive = directiveProps(props)
  const { onAttributeChange } = directive
  const type = normalizeCalloutType(directive.attributes?.type)
  return (
    <NodeViewWrapper>
      <KoliCallout
        {...directive}
        typeControl={
          onAttributeChange ? (
            <select
              value={type}
              onChange={(event) =>
                onAttributeChange("type", event.target.value)
              }
              className="cursor-pointer bg-transparent text-[0.75rem] text-text-tertiary outline-none"
              aria-label="Callout type"
            >
              {CALLOUT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        <Content />
      </KoliCallout>
    </NodeViewWrapper>
  )
}

// Bible

function entityView(Component: ComponentType<KoliEntityProps>) {
  return function EntityNodeView(props: ReactNodeViewProps) {
    return (
      <NodeViewWrapper>
        <Component
          {...directiveProps(props)}
          media={props.node.attrs.media as Array<KoliMediaItem>}
        >
          <Content />
        </Component>
      </NodeViewWrapper>
    )
  }
}

export const CharacterNodeView = entityView(KoliCharacter)
export const LocationNodeView = entityView(KoliLocation)
export const ObjectNodeView = entityView(KoliObject)
export const BrandNodeView = entityView(KoliBrand)

// Script and sound

export function BeatNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliBeat {...directiveProps(props)}>
        <Content />
      </KoliBeat>
    </NodeViewWrapper>
  )
}

export function ShotNodeView(props: ReactNodeViewProps) {
  const { node, editor, updateAttributes } = props
  const layers = node.attrs.layers as Array<KoliLayerValue>
  const preview = node.attrs.preview as KoliMediaItem | null
  const directive = directiveProps(props)

  const updateLayer = (index: number, patch: Partial<KoliLayerValue>) =>
    updateAttributes({
      layers: layers.map((layer, position) =>
        position === index ? { ...layer, ...patch } : layer,
      ),
    })

  const layerViews = layers
    .map((layer, index) => (
      <KoliLayer
        key={index}
        label={layer.label}
        attributes={layer.attributes}
        index={index + 1}
        shotDuration={directive.attributes?.dur}
        onLabelChange={
          editor.isEditable
            ? (label) => updateLayer(index, { label })
            : undefined
        }
        onAttributeChange={
          editor.isEditable
            ? (key, value) =>
                updateLayer(index, {
                  attributes: withAttribute(layer.attributes, key, value),
                })
            : undefined
        }
      />
    ))
    .reverse()

  return (
    <NodeViewWrapper>
      <KoliShot
        {...directive}
        preview={preview}
        layers={
          layers.length > 0 ? (
            <KoliShotLayers count={layers.length}>{layerViews}</KoliShotLayers>
          ) : null
        }
      >
        <Content />
      </KoliShot>
    </NodeViewWrapper>
  )
}

export function PromptNodeView(props: ReactNodeViewProps) {
  const { node } = props
  const references = useMemo(() => {
    const refs: Array<KoliPromptReference> = []
    node.descendants((child) => {
      if (child.type.name !== "koliRef") return
      const attributes = child.attrs.attributes as DirectiveAttributes
      const key = koliRefLookupKey(attributes)
      const type = isKoliRefType(attributes.type)
        ? attributes.type
        : koliRefTypeFromKey(key)
      if (key && type) {
        refs.push({
          id: key,
          type,
          label: (child.attrs.label as string | null) ?? undefined,
        })
      }
    })
    return refs
  }, [node])

  return (
    <NodeViewWrapper>
      <KoliPrompt {...directiveProps(props)} references={references}>
        <Content />
      </KoliPrompt>
    </NodeViewWrapper>
  )
}

export function MusicNodeView(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper>
      <KoliMusic {...directiveProps(props)}>
        <Content />
      </KoliMusic>
    </NodeViewWrapper>
  )
}

// Inline

function inlineView(Component: ComponentType<KoliDirectiveProps>) {
  return function InlineNodeView(props: ReactNodeViewProps) {
    return (
      <NodeViewWrapper as="span">
        <Component {...directiveProps(props)} />
      </NodeViewWrapper>
    )
  }
}

export const BadgeNodeView = inlineView(KoliBadge)
export const TimeNodeView = inlineView(KoliTime)
export const RefNodeView = inlineView(KoliRefMention)

// Frontmatter

export function FrontmatterNodeView({
  node,
  editor,
  updateAttributes,
}: ReactNodeViewProps) {
  const yaml = node.attrs.yaml as string
  const data = useMemo(() => readFrontmatter(yaml), [yaml])
  const onFieldChange = editor.isEditable
    ? (path: Array<string>, value: string) =>
        updateAttributes({
          yaml: setFrontmatterField(yaml, path, value),
        })
    : undefined
  return (
    <NodeViewWrapper>
      {koliFrontmatterVariant(data) === "generic" ? (
        <KoliGenericFrontmatter data={data} onFieldChange={onFieldChange} />
      ) : (
        <KoliBlueprintHeader data={data} onFieldChange={onFieldChange} />
      )}
    </NodeViewWrapper>
  )
}
