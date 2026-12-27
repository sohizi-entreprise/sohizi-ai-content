import { Image as ImageIcon } from "lucide-react"
import { cn } from "../lib/utils"
import { KoliEditableText, KoliFieldLabel, KoliIdChip, attr } from "./parts"
import type { KoliMediaItem } from "./model"
import type { KoliDirectiveProps } from "./parts"

export const NAME_LG =
  "text-[1.75rem] leading-8.5 tracking-[-0.02em] text-text-primary"
export const NAME_MD =
  "text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em] text-text-primary"
export const BODY =
  "text-[0.875rem] leading-5.25 text-text-secondary [&_p]:m-0 flex flex-col gap-1.5"
export const MONO_SM = "font-mono text-[0.6875rem] leading-4"

export function EntityHeader({
  attributes,
  onAttributeChange,
}: {
  attributes: KoliDirectiveProps["attributes"]
  onAttributeChange: KoliDirectiveProps["onAttributeChange"]
}) {
  const id = attr(attributes, "id")
  if (!id && !onAttributeChange) return null
  return (
    <KoliIdChip>
      {onAttributeChange ? (
        <KoliEditableText
          value={id}
          onChange={(value) => onAttributeChange("id", value)}
          placeholder="id"
        />
      ) : (
        id
      )}
    </KoliIdChip>
  )
}

export function AttributeField({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: string
  onChange?: (value: string) => void
  className?: string
}) {
  if (!value && !onChange) return null
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <KoliFieldLabel>{label}</KoliFieldLabel>
      <KoliEditableText
        value={value}
        onChange={onChange}
        placeholder="—"
        block
        className="text-[0.875rem] leading-5.25 text-text-primary"
      />
    </div>
  )
}

export function EntityName({
  label,
  onLabelChange,
  className,
}: {
  label: string | null | undefined
  onLabelChange?: (value: string) => void
  className: string
}) {
  return (
    <KoliEditableText
      value={label ?? ""}
      onChange={onLabelChange}
      placeholder="Name"
      block
      className={className}
    />
  )
}

export function EmptyImageTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xs bg-surface-3 text-text-tertiary",
        className,
      )}
    >
      <ImageIcon className="size-4" aria-hidden />
    </span>
  )
}

export function MediaImage({
  item,
  className,
}: {
  item: KoliMediaItem | undefined
  className: string
}) {
  if (!item?.src) return <EmptyImageTile className={className} />
  if (item.kind === "video") {
    return (
      <video
        src={item.src}
        muted
        playsInline
        className={cn("object-cover", className)}
      />
    )
  }
  return (
    <img
      src={item.src}
      alt={item.label}
      className={cn("object-cover", className)}
    />
  )
}

export type KoliCompactVariant = "card" | "compact"
