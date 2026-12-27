import * as React from "react"
import {
  Image as ImageIcon,
  Layers,
  Monitor,
  Shapes,
  Type,
  Video,
  Wand2,
} from "lucide-react"
import { cn } from "../lib/utils"
import {
  parseKeyValue,
  parseListValue,
  spaceEnum,
  toSeconds,
} from "./directive-grammar"
import {
  KoliEditableText,
  KoliFieldLabel,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import { KoliRefMention } from "./inline"
import { EditableId, MONO_SM, MonoValue } from "./script-parts"
import type { LucideIcon } from "lucide-react"
import type { KoliDirectiveProps } from "./parts"

const LAYER_KIND_ICON = {
  video: Video,
  image: ImageIcon,
  vector_motion: Shapes,
  typography: Type,
  screen_capture: Monitor,
  procedural: Wand2,
} as const

const LAYER_DETAIL_KEYS = ["font", "params", "sync", "pos", "motion"] as const
const LAYER_EDIT_KEYS = [
  "text",
  "graphic",
  "font",
  "color",
  "accent",
  "params",
  "refs",
  "tags",
  "mode",
  "specificity",
  "pos",
  "sync",
  "motion",
] as const

function formatKeyValues(value: string): string {
  return parseKeyValue(value)
    .map(([key, entry]) => (entry ? `${key} ${entry}` : key))
    .join(" · ")
}

function OutlineChip({ name, value }: { name: string; value: string }) {
  if (!value) return null
  return (
    <span
      className={cn(
        MONO_SM,
        "inline-flex items-center gap-1 rounded-xs border border-border-subtle px-1.5 py-0.5",
      )}
    >
      <span className="text-text-tertiary">{name}</span>
      <span className="text-text-secondary">{value}</span>
    </span>
  )
}

export interface KoliLayerProps extends KoliDirectiveProps {
  /** 1-based z position (line order). */
  index?: number
  shotDuration?: string
}

export function KoliLayer({
  label,
  attributes,
  index,
  shotDuration,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliLayerProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const kind = attr(attributes, "kind")
  const KindIcon =
    (LAYER_KIND_ICON as Record<string, LucideIcon | undefined>)[kind] ?? Layers
  const graphic = attr(attributes, "graphic")
  const text = attr(attributes, "text")
  const color = attr(attributes, "color")
  const accent = attr(attributes, "accent")
  const font = attr(attributes, "font")
  const refs = parseListValue(attr(attributes, "refs"))
  const inPoint = toSeconds(attr(attributes, "in")) ?? 0
  const outPoint = toSeconds(attr(attributes, "out")) ?? toSeconds(shotDuration)
  const timing = `${Number(inPoint.toFixed(2))} – ${outPoint === null ? "end" : `${outPoint.toFixed(1)}s`}`

  return (
    <div className={cn("flex w-full items-start gap-3 py-3", className)}>
      <span className={cn(MONO_SM, "w-6 shrink-0 pt-2 text-text-tertiary")}>
        {index ?? ""}
      </span>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-3 text-text-secondary">
        <KindIcon className="size-4" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn(MONO_SM, "text-text-secondary")}>
            <EditableId
              attributes={attributes}
              onAttributeChange={onAttributeChange}
            />
          </span>
          <KoliMonoChip tone="fire">
            <MonoValue
              value={attr(attributes, "role")}
              display={spaceEnum(attr(attributes, "role"))}
              onChange={edit("role")}
              placeholder="role"
            />
          </KoliMonoChip>
          <KoliMonoChip>
            <MonoValue
              value={kind}
              display={spaceEnum(kind)}
              onChange={edit("kind")}
              placeholder="kind"
            />
          </KoliMonoChip>
          <KoliMonoChip>
            <MonoValue
              value={attr(attributes, "look")}
              display={spaceEnum(attr(attributes, "look"))}
              onChange={edit("look")}
              placeholder="look"
            />
          </KoliMonoChip>
          <span className="min-w-px flex-1" />
          {onAttributeChange ? (
            <span
              className={cn(
                MONO_SM,
                "flex items-center gap-1 text-text-tertiary",
              )}
            >
              in{" "}
              <KoliEditableText
                value={attr(attributes, "in")}
                onChange={edit("in")}
                placeholder="0"
              />
              out{" "}
              <KoliEditableText
                value={attr(attributes, "out")}
                onChange={edit("out")}
                placeholder="end"
              />
            </span>
          ) : (
            <span className={cn(MONO_SM, "text-text-tertiary")}>{timing}</span>
          )}
        </div>
        <KoliEditableText
          value={label ?? ""}
          onChange={onLabelChange}
          placeholder="Describe the layer"
          multiline
          block
          className="text-[0.875rem] leading-5.25 text-text-primary"
        />
        {onAttributeChange ? (
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-sm border border-border-subtle bg-surface-1 p-2.5">
            {LAYER_EDIT_KEYS.map((key) => (
              <React.Fragment key={key}>
                <span className={cn(MONO_SM, "text-text-tertiary")}>{key}</span>
                <KoliEditableText
                  value={attr(attributes, key)}
                  onChange={edit(key)}
                  placeholder="—"
                  block
                  className={cn(MONO_SM, "text-text-secondary")}
                />
              </React.Fragment>
            ))}
          </div>
        ) : graphic ? (
          <div className="flex gap-3.5 rounded-sm border border-border-subtle bg-surface-1 p-2.5">
            <div className="relative flex h-25 w-45 shrink-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-xs bg-bg-void">
              <span className="absolute inset-0 bg-bg-void/55" />
              <span
                className="relative px-2 text-center font-mono text-[1.25rem] leading-6 whitespace-pre-line"
                style={{ color: color || undefined }}
              >
                {text}
              </span>
              {accent ? (
                <span
                  className="relative h-0.5 w-12"
                  style={{ backgroundColor: accent }}
                />
              ) : null}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex items-center gap-2">
                <span className="text-[0.75rem] leading-4 font-medium text-text-secondary">
                  {spaceEnum(graphic)}
                </span>
                {[color, accent].filter(Boolean).map((swatch) => (
                  <span
                    key={swatch}
                    className="size-3 rounded-full border border-border-subtle"
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </span>
              {LAYER_DETAIL_KEYS.map((key) => {
                const raw = attr(attributes, key)
                if (!raw) return null
                const value =
                  key === "params" || key === "motion" || key === "sync"
                    ? formatKeyValues(raw)
                    : spaceEnum(raw)
                return (
                  <span key={key} className={cn(MONO_SM, "flex gap-2")}>
                    <span className="w-14 shrink-0 text-text-tertiary">
                      {key}
                    </span>
                    <span className="min-w-0 text-text-secondary">
                      {key === "font" ? font : value}
                    </span>
                  </span>
                )
              })}
            </div>
          </div>
        ) : null}
        {!onAttributeChange &&
        (refs.length > 0 ||
          attr(attributes, "tags") ||
          (!graphic && attr(attributes, "motion"))) ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {refs.length > 0 ? (
              <>
                <KoliFieldLabel>Shows</KoliFieldLabel>
                {refs.map((id) => (
                  <KoliRefMention
                    key={id}
                    attributes={{ slug: id }}
                    size="sm"
                  />
                ))}
              </>
            ) : null}
            <OutlineChip name="tags" value={attr(attributes, "tags")} />
            {!graphic ? (
              <OutlineChip
                name="motion"
                value={formatKeyValues(attr(attributes, "motion"))}
              />
            ) : null}
            {!graphic ? (
              <OutlineChip
                name="sync"
                value={formatKeyValues(attr(attributes, "sync"))}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function KoliShotLayers({
  count,
  children,
  className,
}: {
  count: number
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex items-center gap-2 border-t border-border-subtle bg-surface-1 px-4 py-2.5 text-text-secondary">
        <Layers className="size-3.5" aria-hidden />
        <span className="text-[0.75rem] leading-4 font-medium">Layers</span>
        <span className={cn(MONO_SM, "text-text-tertiary")}>
          {count} · top first
        </span>
      </div>
      <div className="flex flex-col divide-y divide-border-subtle border-t border-border-subtle px-4">
        {children}
      </div>
    </div>
  )
}
