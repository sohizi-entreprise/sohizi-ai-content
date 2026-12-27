import * as React from "react"
import {
  Bookmark,
  Clapperboard,
  Layers,
  MapPin,
  Mic,
  Music,
  Package,
  Sparkles,
  Type,
  User,
  Volume2,
  Zap,
} from "lucide-react"
import { cn } from "../lib/utils"
import type { LucideIcon } from "lucide-react"
import type { DirectiveAttributes } from "./directive-grammar"
import type { KoliRefType } from "./model"

export type KoliTypeKey = KoliRefType | "prompt"

export interface KoliTypeMeta {
  label: string
  icon: LucideIcon
  textClass: string
}

export const KOLI_TYPE_META: Record<KoliTypeKey, KoliTypeMeta> = {
  character: { label: "Character", icon: User, textClass: "text-text-fire" },
  location: { label: "Location", icon: MapPin, textClass: "text-status-info" },
  object: { label: "Object", icon: Package, textClass: "text-visual-still" },
  brand: { label: "Brand", icon: Bookmark, textClass: "text-visual-motion" },
  voice: { label: "Voice", icon: Mic, textClass: "text-status-success" },
  font: { label: "Font", icon: Type, textClass: "text-text-secondary" },
  beat: { label: "Beat", icon: Zap, textClass: "text-text-fire" },
  shot: { label: "Shot", icon: Clapperboard, textClass: "text-visual-video" },
  layer: { label: "Layer", icon: Layers, textClass: "text-text-secondary" },
  music: { label: "Music", icon: Music, textClass: "text-track-music" },
  sfx: { label: "SFX", icon: Volume2, textClass: "text-track-music" },
  prompt: { label: "Prompt", icon: Sparkles, textClass: "text-text-fire" },
}

/**
 * Shared props for every directive view. Views are read-only unless the
 * change handlers are passed (the Tiptap node views pass them).
 */
export interface KoliDirectiveProps {
  label?: string | null
  attributes?: DirectiveAttributes
  onLabelChange?: (label: string) => void
  onAttributeChange?: (key: string, value: string) => void
  children?: React.ReactNode
  className?: string
}

export function attr(
  attributes: DirectiveAttributes | undefined,
  key: string,
): string {
  return attributes?.[key] ?? ""
}

export function KoliCard({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-md border border-border-subtle bg-surface-2 text-text-primary",
        className,
      )}
      {...props}
    />
  )
}

export function KoliIdChip({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  if (!children) return null
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-xs bg-surface-3 px-1.5 py-0.5 font-mono text-[0.6875rem] leading-4 whitespace-nowrap text-text-tertiary",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function KoliMonoChip({
  children,
  tone = "neutral",
  icon: IconComponent,
  className,
}: {
  children: React.ReactNode
  tone?: "neutral" | "fire" | "info" | "success" | "music" | "outline"
  icon?: LucideIcon
  className?: string
}) {
  if (children === null || children === undefined || children === "")
    return null
  const toneClass = {
    neutral: "bg-surface-3 text-text-secondary",
    fire: "bg-surface-fire text-text-fire",
    info: "bg-status-info-bg text-status-info",
    success: "bg-status-success-bg text-status-success",
    music: "bg-track-music-bg text-track-music",
    outline: "border border-border-subtle text-text-secondary",
  }[tone]
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-xs px-1.5 py-0.5 font-mono text-[0.6875rem] leading-4 whitespace-nowrap",
        toneClass,
        className,
      )}
    >
      {IconComponent ? <IconComponent className="size-3" aria-hidden /> : null}
      {children}
    </span>
  )
}

export function KoliFieldLabel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "text-[0.75rem] leading-4 font-medium tracking-[0.002em] text-text-tertiary",
        className,
      )}
    >
      {children}
    </span>
  )
}

export interface KoliEditableTextProps {
  value: string
  onChange?: (value: string) => void
  placeholder?: string
  multiline?: boolean
  className?: string
  /** Stretch the input to the available width instead of sizing to content. */
  block?: boolean
  "aria-label"?: string
}

/**
 * Text that renders as plain text in read mode and as an inline input when
 * an `onChange` handler is provided.
 */
export function KoliEditableText({
  value,
  onChange,
  placeholder,
  multiline,
  className,
  block,
  ...props
}: KoliEditableTextProps) {
  if (!onChange) {
    if (!value) return null
    return (
      <span className={cn(multiline && "whitespace-pre-line", className)}>
        {value}
      </span>
    )
  }

  const shared = cn(
    "min-w-[2ch] rounded-xs bg-transparent p-0 outline-none placeholder:text-text-disabled hover:bg-surface-hover focus:bg-surface-hover",
    block ? "w-full" : "field-sizing-content max-w-full",
    className,
  )

  if (multiline) {
    return (
      <textarea
        value={value}
        placeholder={placeholder}
        rows={1}
        onChange={(event) => onChange(event.target.value)}
        className={cn("field-sizing-content block w-full resize-none", shared)}
        aria-label={props["aria-label"] ?? placeholder}
      />
    )
  }

  return (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={shared}
      aria-label={props["aria-label"] ?? placeholder}
    />
  )
}

export function useAttributeEditor(
  onAttributeChange: KoliDirectiveProps["onAttributeChange"],
) {
  return React.useCallback(
    (key: string) =>
      onAttributeChange
        ? (value: string) => onAttributeChange(key, value)
        : undefined,
    [onAttributeChange],
  )
}

/** Deterministic pseudo-random bar heights for decorative waveforms. */
export function waveformBars(seed: string, count: number): Array<number> {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  const bars: Array<number> = []
  for (let index = 0; index < count; index += 1) {
    hash ^= hash << 13
    hash ^= hash >>> 17
    hash ^= hash << 5
    const noise = ((hash >>> 0) % 1000) / 1000
    const envelope =
      0.35 + 0.65 * Math.sin((Math.PI * (index + 1)) / (count + 1))
    bars.push(Math.max(0.15, Math.min(1, envelope * (0.55 + noise * 0.45))))
  }
  return bars
}
