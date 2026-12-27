import { Eye, Palette, SlidersHorizontal, X } from "lucide-react"
import { cn } from "../lib/utils"
import { formatTime, spaceEnum } from "./directive-grammar"
import { KoliCard, KoliEditableText, KoliIdChip, KoliMonoChip } from "./parts"

export interface KoliBlueprintHeaderData {
  v?: string
  id?: string
  title?: string
  archetype?: string
  w?: string | number
  h?: string | number
  aspect?: string
  fps?: string | number
  dur?: string | number
  look?: Record<string, unknown>
  prefs?: Record<string, unknown>
  style?: {
    desc?: string
    palette?: ReadonlyArray<string>
    avoid?: ReadonlyArray<string>
  }
}

export interface KoliBlueprintHeaderProps {
  data: KoliBlueprintHeaderData
  /** Called with a YAML path, e.g. ["look", "contrast"]. */
  onFieldChange?: (path: Array<string>, value: string) => void
  className?: string
}

const LOOK_LABELS: Record<string, string> = {
  contrast: "Contrast",
  sat: "Saturation",
  shadows: "Shadows",
  highlights: "Highlights",
  texture: "Texture",
}

const PREF_LABELS: Record<string, string> = {
  generic_broll: "Generic b-roll",
  context_broll: "Context b-roll",
  vfx: "VFX",
  graphics: "Graphics",
  slow_scenes: "Slow scenes",
  music: "Music",
}

function prefValue(value: string): string {
  return value
    .split("_")
    .map((word) => (word === "ai" ? "AI" : word))
    .join(" ")
    .replace(" then ", ", then ")
}

function text(value: unknown): string {
  return value === undefined || value === null ? "" : String(value)
}

const MONO_SM = "font-mono text-[0.6875rem] leading-4"

function Field({
  path,
  value,
  display,
  onFieldChange,
  className,
  placeholder,
}: {
  path: Array<string>
  value: string
  display?: string
  onFieldChange?: KoliBlueprintHeaderProps["onFieldChange"]
  className?: string
  placeholder?: string
}) {
  if (!onFieldChange)
    return <span className={className}>{display ?? value}</span>
  return (
    <KoliEditableText
      value={value}
      onChange={(next) => onFieldChange(path, next)}
      placeholder={placeholder ?? path[path.length - 1]}
      className={className}
    />
  )
}

function SettingsColumn({
  icon: IconComponent,
  title,
  group,
  entries,
  labels,
  format,
  onFieldChange,
}: {
  icon: typeof Eye
  title: string
  group: string
  entries: Record<string, unknown> | undefined
  labels: Record<string, string>
  format: (value: string) => string
  onFieldChange?: KoliBlueprintHeaderProps["onFieldChange"]
}) {
  const keys = Array.from(
    new Set([...Object.keys(labels), ...Object.keys(entries ?? {})]),
  )
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="flex items-center gap-1.5 text-text-secondary">
        <IconComponent className="size-3.5" aria-hidden />
        <span className="text-[0.875rem] leading-5 font-medium">{title}</span>
      </span>
      {keys.map((key) => {
        const value = text(entries?.[key])
        if (!value && !onFieldChange) return null
        return (
          <div key={key} className="flex gap-3 text-[0.8125rem] leading-4.5">
            <span className="w-29 shrink-0 text-text-tertiary">
              {labels[key] ?? spaceEnum(key)}
            </span>
            <Field
              path={[group, key]}
              value={value}
              display={format(value)}
              onFieldChange={onFieldChange}
              className="min-w-0 text-text-primary"
            />
          </div>
        )
      })}
    </div>
  )
}

export function KoliBlueprintHeader({
  data,
  onFieldChange,
  className,
}: KoliBlueprintHeaderProps) {
  const palette = data.style?.palette ?? []
  const avoid = data.style?.avoid ?? []
  const format: Array<[string, string, Array<string>, string]> = [
    ["Size", `${text(data.w)} × ${text(data.h)}`, [], ""],
    ["Aspect", text(data.aspect), ["aspect"], text(data.aspect)],
    ["Frame rate", `${text(data.fps)} fps`, ["fps"], text(data.fps)],
    ["Length", formatTime(text(data.dur)), ["dur"], text(data.dur)],
  ]

  return (
    <KoliCard className={cn("flex w-full flex-col overflow-clip", className)}>
      <div className="flex flex-col gap-2 p-5">
        <div className="flex items-start gap-2">
          <Field
            path={["title"]}
            value={text(data.title)}
            onFieldChange={onFieldChange}
            className="min-w-0 flex-1 text-[1.75rem] leading-8.5 tracking-[-0.02em] text-text-primary"
          />
          {data.v ? <KoliIdChip>v{text(data.v)}</KoliIdChip> : null}
        </div>
        <div className="flex items-center gap-2">
          <Field
            path={["id"]}
            value={text(data.id)}
            onFieldChange={onFieldChange}
            className={cn(MONO_SM, "text-text-tertiary")}
          />
          <KoliMonoChip>
            <Field
              path={["archetype"]}
              value={text(data.archetype)}
              display={spaceEnum(text(data.archetype))}
              onFieldChange={onFieldChange}
            />
          </KoliMonoChip>
        </div>
      </div>
      <div className="flex gap-2 px-5 pb-5">
        {format.map(([title, display, path, raw]) => (
          <div
            key={title}
            className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm bg-surface-3 px-3 py-2.5 font-medium"
          >
            <span className="text-[0.75rem] leading-4 text-text-tertiary">
              {title}
            </span>
            {onFieldChange && title === "Size" ? (
              <span className="flex items-center gap-1 text-[1rem] leading-5.5 tracking-[-0.005em] text-text-primary">
                <Field
                  path={["w"]}
                  value={text(data.w)}
                  onFieldChange={onFieldChange}
                />
                ×
                <Field
                  path={["h"]}
                  value={text(data.h)}
                  onFieldChange={onFieldChange}
                />
              </span>
            ) : (
              <Field
                path={path}
                value={raw}
                display={display}
                onFieldChange={path.length > 0 ? onFieldChange : undefined}
                className="text-[1rem] leading-5.5 tracking-[-0.005em] text-text-primary"
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-6 border-t border-border-subtle p-5">
        <SettingsColumn
          icon={Eye}
          title="Look"
          group="look"
          entries={data.look}
          labels={LOOK_LABELS}
          format={spaceEnum}
          onFieldChange={onFieldChange}
        />
        <SettingsColumn
          icon={SlidersHorizontal}
          title="Fulfilment"
          group="prefs"
          entries={data.prefs}
          labels={PREF_LABELS}
          format={prefValue}
          onFieldChange={onFieldChange}
        />
      </div>
      <div className="flex flex-col gap-3 border-t border-border-subtle p-5">
        <span className="flex items-center gap-1.5 text-text-secondary">
          <Palette className="size-3.5" aria-hidden />
          <span className="text-[0.875rem] leading-5 font-medium">Style</span>
        </span>
        <Field
          path={["style", "desc"]}
          value={text(data.style?.desc)}
          onFieldChange={onFieldChange}
          className="text-[0.875rem] leading-5.25 text-text-primary"
        />
        {palette.length > 0 ? (
          <div className="flex gap-1.5">
            {palette.map((color) => (
              <div key={color} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span
                  className="h-9 w-full rounded-xs border border-border-subtle"
                  style={{ backgroundColor: color }}
                />
                <span className={cn(MONO_SM, "text-text-tertiary uppercase")}>
                  {color}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {avoid.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[0.75rem] leading-4 text-text-tertiary">
              Never show
            </span>
            {avoid.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-xs bg-status-danger-bg px-1.5 py-0.5 text-[0.8125rem] leading-4.5 text-status-danger"
              >
                <X className="size-3" aria-hidden />
                {item}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </KoliCard>
  )
}
