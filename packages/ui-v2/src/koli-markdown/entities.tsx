import { cn } from "../lib/utils"
import { humanizeEnum, parseListValue } from "./directive-grammar"
import {
  KoliCard,
  KoliEditableText,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import {
  AttributeField,
  BODY,
  EmptyImageTile,
  EntityHeader,
  EntityName,
  MONO_SM,
  MediaImage,
  NAME_LG,
  NAME_MD,
} from "./bible-parts"
import type { KoliMediaItem } from "./model"
import type { KoliDirectiveProps } from "./parts"

export interface KoliEntityProps extends KoliDirectiveProps {
  /** Reference images lifted out of the body (`::image` lines). */
  media?: ReadonlyArray<KoliMediaItem>
}

const CHARACTER_FIELDS: ReadonlyArray<[string, string]> = [
  ["age", "Age"],
  ["gender", "Gender"],
  ["build", "Build"],
  ["hair", "Hair"],
  ["skin_tone", "Skin tone"],
]

export function KoliCharacter({
  label,
  attributes,
  media = [],
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliEntityProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const [portrait, ...thumbnails] = media
  return (
    <KoliCard className={cn("flex w-full gap-5 p-4", className)}>
      <div
        className="flex w-50 shrink-0 flex-col gap-2"
        contentEditable={false}
      >
        <MediaImage item={portrait} className="h-65 w-full rounded-sm" />
        <div className="flex flex-wrap gap-2">
          {thumbnails.map((item, index) => (
            <MediaImage
              key={index}
              item={item}
              className="h-16 w-24 rounded-xs"
            />
          ))}
          {thumbnails.length < 2 ? (
            <EmptyImageTile className="h-16 w-24" />
          ) : null}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-start gap-2" contentEditable={false}>
          <EntityName
            label={label}
            onLabelChange={onLabelChange}
            className={cn(NAME_LG, "min-w-0 flex-1")}
          />
          <EntityHeader
            attributes={attributes}
            onAttributeChange={onAttributeChange}
          />
        </div>
        <div className="flex flex-wrap gap-3" contentEditable={false}>
          {CHARACTER_FIELDS.map(([key, title]) => (
            <AttributeField
              key={key}
              label={title}
              value={
                key === "gender" && !onAttributeChange
                  ? humanizeEnum(attr(attributes, key))
                  : attr(attributes, key)
              }
              onChange={edit(key)}
              className="w-35"
            />
          ))}
        </div>
        <div className={BODY}>{children}</div>
      </div>
    </KoliCard>
  )
}

// Location

export function KoliLocation({
  label,
  attributes,
  media = [],
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliEntityProps) {
  const setting = attr(attributes, "setting")
  return (
    <KoliCard className={cn("flex w-full flex-col overflow-clip", className)}>
      {media[0] ? (
        <div contentEditable={false}>
          <MediaImage item={media[0]} className="h-55 w-full" />
        </div>
      ) : null}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2.5" contentEditable={false}>
          <EntityName
            label={label}
            onLabelChange={onLabelChange}
            className={cn(NAME_MD, "min-w-0 flex-1")}
          />
          {onAttributeChange ? (
            <select
              value={setting || "interior"}
              onChange={(event) =>
                onAttributeChange("setting", event.target.value)
              }
              className={cn(
                MONO_SM,
                "cursor-pointer rounded-xs bg-status-info-bg px-1.5 py-0.5 text-status-info outline-none",
              )}
              aria-label="Setting"
            >
              <option value="interior">Interior</option>
              <option value="exterior">Exterior</option>
              <option value="mixed">Mixed</option>
            </select>
          ) : (
            <KoliMonoChip tone="info">{humanizeEnum(setting)}</KoliMonoChip>
          )}
          <EntityHeader
            attributes={attributes}
            onAttributeChange={onAttributeChange}
          />
        </div>
        <div className={BODY}>{children}</div>
      </div>
    </KoliCard>
  )
}

// Object

export function KoliObject({
  label,
  attributes,
  media = [],
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliEntityProps) {
  const edit = useAttributeEditor(onAttributeChange)
  return (
    <KoliCard className={cn("flex w-full gap-5 p-4", className)}>
      <div contentEditable={false} className="shrink-0">
        <MediaImage item={media[0]} className="size-40 rounded-sm" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start gap-2" contentEditable={false}>
          <EntityName
            label={label}
            onLabelChange={onLabelChange}
            className={cn(NAME_MD, "min-w-0 flex-1")}
          />
          <EntityHeader
            attributes={attributes}
            onAttributeChange={onAttributeChange}
          />
        </div>
        <div className="flex flex-wrap gap-3" contentEditable={false}>
          <AttributeField
            label="Material"
            value={attr(attributes, "material")}
            onChange={edit("material")}
            className="w-55"
          />
          <AttributeField
            label="Scale"
            value={attr(attributes, "scale")}
            onChange={edit("scale")}
            className="w-55"
          />
        </div>
        <div className={BODY}>{children}</div>
      </div>
    </KoliCard>
  )
}

// Brand

export function KoliBrand({
  label,
  attributes,
  media = [],
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliEntityProps) {
  const colors = parseListValue(attr(attributes, "colors"))
  const logo = media.at(0)
  return (
    <KoliCard className={cn("flex w-full gap-5 p-4", className)}>
      <div contentEditable={false} className="shrink-0">
        {logo?.src ? (
          <MediaImage item={logo} className="h-40 w-50 rounded-sm" />
        ) : (
          <span
            className="flex h-40 w-50 items-center justify-center rounded-sm bg-surface-3 p-4 text-center text-[1.25rem] leading-6.5 font-semibold text-text-primary"
            style={{
              backgroundColor: colors[1],
              color: colors[0],
            }}
          >
            {label}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start gap-2" contentEditable={false}>
          <EntityName
            label={label}
            onLabelChange={onLabelChange}
            className={cn(NAME_MD, "min-w-0 flex-1")}
          />
          <EntityHeader
            attributes={attributes}
            onAttributeChange={onAttributeChange}
          />
        </div>
        <div
          className="flex flex-wrap items-center gap-1.5"
          contentEditable={false}
        >
          {onAttributeChange ? (
            <KoliEditableText
              value={attr(attributes, "colors")}
              onChange={(value) => onAttributeChange("colors", value)}
              placeholder="#14110F, #F1E6CF"
              block
              className={cn(MONO_SM, "text-text-secondary")}
            />
          ) : (
            colors.map((color) => (
              <span
                key={color}
                className="inline-flex items-center gap-1.5 rounded-xs bg-surface-3 py-1 pr-2 pl-1"
              >
                <span
                  className="size-4.5 rounded-[0.25rem] border border-border-subtle"
                  style={{ backgroundColor: color }}
                />
                <span className={cn(MONO_SM, "text-text-secondary uppercase")}>
                  {color}
                </span>
              </span>
            ))
          )}
        </div>
        <div className={BODY}>{children}</div>
      </div>
    </KoliCard>
  )
}
