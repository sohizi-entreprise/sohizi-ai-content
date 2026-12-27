import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { ChevronRight, Play } from "lucide-react"
import { cn } from "../lib/utils"
import { formatTime, toSeconds } from "./directive-grammar"
import {
  isKoliRefType,
  koliRefLookupKey,
  koliRefTypeFromKey,
  normalizeBadgeColor,
} from "./model"
import { KOLI_TYPE_META, KoliEditableText, attr } from "./parts"
import { useKoliRef, useKoliRefContext } from "./ref-context"
import type { KoliBadgeColor, KoliRefType } from "./model"
import type { KoliDirectiveProps } from "./parts"
import type { KoliRefData } from "./ref-context"

// Badge

const BADGE_STYLES: Record<KoliBadgeColor, { pill: string; dot: string }> = {
  neutral: {
    pill: "bg-surface-3 text-text-secondary",
    dot: "bg-text-secondary",
  },
  primary: { pill: "bg-surface-fire text-text-fire", dot: "bg-text-fire" },
  success: {
    pill: "bg-status-success-bg text-status-success",
    dot: "bg-status-success",
  },
  warning: {
    pill: "bg-visual-still-bg text-visual-still",
    dot: "bg-visual-still",
  },
  danger: {
    pill: "bg-status-danger-bg text-status-danger",
    dot: "bg-status-danger",
  },
}

const BADGE_COLORS: ReadonlyArray<KoliBadgeColor> = [
  "neutral",
  "primary",
  "success",
  "warning",
  "danger",
]

export function KoliBadge({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliDirectiveProps) {
  const color = normalizeBadgeColor(attr(attributes, "color"))
  const style = BADGE_STYLES[color]
  const nextColor =
    BADGE_COLORS[(BADGE_COLORS.indexOf(color) + 1) % BADGE_COLORS.length]

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 align-middle text-[0.75rem] leading-4 font-medium whitespace-nowrap",
        style.pill,
        className,
      )}
    >
      {onAttributeChange ? (
        <button
          type="button"
          onClick={() => onAttributeChange("color", nextColor)}
          aria-label={`Change colour to ${nextColor}`}
          className={cn("size-1.5 cursor-pointer rounded-full", style.dot)}
        />
      ) : (
        <span className={cn("size-1.5 rounded-full", style.dot)} />
      )}
      {onLabelChange ? (
        <KoliEditableText
          value={label ?? ""}
          onChange={onLabelChange}
          placeholder="Badge"
        />
      ) : (
        label
      )}
    </span>
  )
}

// Time

export function KoliTime({
  label,
  onLabelChange,
  className,
}: KoliDirectiveProps) {
  const { onSeek } = useKoliRefContext()
  const seconds = toSeconds(label)

  if (onLabelChange) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-xs bg-surface-fire px-1.5 py-0.5 align-middle font-mono text-[0.6875rem] leading-4 text-text-fire",
          className,
        )}
      >
        <Play className="size-2.5 fill-current" aria-hidden />
        <KoliEditableText
          value={label ?? ""}
          onChange={onLabelChange}
          placeholder="0"
        />
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => (seconds !== null ? onSeek?.(seconds) : undefined)}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-xs bg-surface-fire px-1.5 py-0.5 align-middle font-mono text-[0.6875rem] leading-4 text-text-fire transition-colors hover:bg-action-fire hover:text-text-on-fire",
        className,
      )}
    >
      <Play className="size-2.5 fill-current" aria-hidden />
      {formatTime(seconds) || label}
    </button>
  )
}

// Ref card content shared by the hover card and `::ref`

function refSummary(data: KoliRefData): string {
  const meta = KOLI_TYPE_META[data.type]
  return [meta.label, data.summary ?? data.description]
    .filter(Boolean)
    .join(" · ")
}

function RefThumbnail({
  data,
  type,
}: {
  data: KoliRefData | null
  type: KoliRefType
}) {
  const meta = KOLI_TYPE_META[type]
  const IconComponent = meta.icon
  if (data?.imageUrl) {
    return (
      <img
        src={data.imageUrl}
        alt=""
        className="h-12 w-16 shrink-0 rounded-xs object-cover"
      />
    )
  }
  return (
    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xs bg-surface-3">
      <IconComponent className={cn("size-4.5", meta.textClass)} aria-hidden />
    </span>
  )
}

function RefCardBody({
  lookupKey,
  type,
  data,
  missing,
}: {
  lookupKey: string
  type: KoliRefType
  data: KoliRefData | null
  missing: boolean
}) {
  return (
    <>
      <RefThumbnail data={data} type={type} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "truncate text-[0.875rem] leading-5 font-medium",
              missing ? "text-status-danger line-through" : "text-text-primary",
            )}
          >
            {data?.name ?? lookupKey}
          </span>
          <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
            {data?.slug ?? lookupKey}
          </span>
        </span>
        <span className="truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {missing
            ? "Not found in this project"
            : data
              ? refSummary(data)
              : KOLI_TYPE_META[type].label}
        </span>
      </span>
    </>
  )
}

function resolveRefType(
  rawType: string,
  lookupKey: string,
  data: KoliRefData | null,
): KoliRefType {
  if (data?.type) return data.type
  if (isKoliRefType(rawType)) return rawType
  return koliRefTypeFromKey(lookupKey) ?? "character"
}

export function KoliRefCard({ attributes, className }: KoliDirectiveProps) {
  const lookupKey = koliRefLookupKey(attributes)
  const rawType = attr(attributes, "type")
  const requestedType = isKoliRefType(rawType)
    ? rawType
    : koliRefTypeFromKey(lookupKey)
  const { data, missing } = useKoliRef(lookupKey, requestedType)
  const { onOpenRef } = useKoliRefContext()
  const type = resolveRefType(rawType, lookupKey, data)

  return (
    <button
      type="button"
      onClick={() => (data ? onOpenRef?.(data) : undefined)}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 rounded-md border p-2.5 transition-colors",
        missing
          ? "border-status-danger bg-status-danger-bg"
          : "border-border-subtle bg-surface-2 hover:border-border-strong",
        className,
      )}
    >
      <RefCardBody
        lookupKey={lookupKey}
        type={type}
        data={data}
        missing={missing}
      />
      <ChevronRight
        className="size-4 shrink-0 text-text-tertiary"
        aria-hidden
      />
    </button>
  )
}

// Inline mention

export interface KoliRefMentionProps extends KoliDirectiveProps {
  /** Overrides the inherited text size, e.g. in cue speaker labels. */
  size?: "inherit" | "sm"
}

export function KoliRefMention({
  label,
  attributes,
  onLabelChange,
  size = "inherit",
  className,
}: KoliRefMentionProps) {
  const lookupKey = koliRefLookupKey(attributes)
  const rawType = attr(attributes, "type")
  const requestedType = isKoliRefType(rawType)
    ? rawType
    : koliRefTypeFromKey(lookupKey)
  const { data, missing } = useKoliRef(lookupKey, requestedType)
  const { onOpenRef } = useKoliRefContext()
  const type = resolveRefType(rawType, lookupKey, data)
  const meta = KOLI_TYPE_META[type]
  const IconComponent = meta.icon
  const text = label || data?.name || lookupKey

  const chip = (
    <span
      role={onLabelChange ? undefined : "button"}
      tabIndex={onLabelChange ? undefined : 0}
      onClick={() => (data && !onLabelChange ? onOpenRef?.(data) : undefined)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && data && !onLabelChange) onOpenRef?.(data)
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 rounded-xs py-px pr-1.5 pl-1 align-baseline",
        missing
          ? "bg-status-danger-bg text-status-danger line-through"
          : "bg-surface-3 text-text-primary hover:bg-surface-4",
        size === "sm" && "text-[0.8125rem] leading-4.5",
        className,
      )}
    >
      <IconComponent
        className={cn(
          "size-3 shrink-0 self-center",
          missing ? "text-status-danger" : meta.textClass,
        )}
        aria-hidden
      />
      {onLabelChange ? (
        <KoliEditableText
          value={label ?? ""}
          onChange={onLabelChange}
          placeholder={lookupKey}
        />
      ) : (
        text
      )}
    </span>
  )

  if (onLabelChange) return chip

  return (
    <TooltipPrimitive.Provider delayDuration={250}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{chip}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="top"
            sideOffset={6}
            className="z-50 flex w-80 items-center gap-3 rounded-md border border-border-subtle bg-surface-2 p-2.5 shadow-lg"
          >
            <RefCardBody
              lookupKey={lookupKey}
              type={type}
              data={data}
              missing={missing}
            />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
