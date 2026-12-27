import { ArrowRight, BookOpen, Globe, Zap } from "lucide-react"
import { cn } from "../lib/utils"
import { formatTime } from "./directive-grammar"
import { normalizePropertiesLayout, sourceDomain } from "./model"
import { KoliCard, KoliEditableText, KoliMonoChip } from "./parts"
import {
  AddRowButton,
  MONO_SM,
  RemoveRowButton,
  useListEditing,
} from "./list-editing"
import type { KoliListProps } from "./list-editing"
import type {
  KoliPaletteItem,
  KoliPropertyItem,
  KoliSourceItem,
  KoliTimelineItem,
} from "./model"

export function KoliSources({
  items,
  onItemsChange,
  className,
}: KoliListProps<KoliSourceItem>) {
  const editing = useListEditing(items, onItemsChange)
  return (
    <KoliCard className={cn("flex flex-col overflow-clip", className)}>
      <div className="flex items-center gap-2 px-4 py-3 text-text-secondary">
        <BookOpen className="size-4" aria-hidden />
        <span className="text-[0.875rem] leading-5 font-medium">Sources</span>
        <span className={cn(MONO_SM, "text-text-tertiary")}>
          {items.length}
        </span>
      </div>
      {items.map((item, index) => {
        const content = (
          <>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-3 text-text-tertiary">
              <Globe className="size-4" aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <KoliEditableText
                value={item.title}
                onChange={
                  editing
                    ? (title) => editing.update(index, { title })
                    : undefined
                }
                placeholder="Title"
                block
                className="text-[0.875rem] leading-5 font-medium text-text-primary"
              />
              <KoliEditableText
                value={item.description}
                onChange={
                  editing
                    ? (description) => editing.update(index, { description })
                    : undefined
                }
                placeholder="Description"
                block
                className="text-[0.8125rem] leading-4.5 text-text-secondary"
              />
              {editing ? (
                <KoliEditableText
                  value={item.url}
                  onChange={(url) => editing.update(index, { url })}
                  placeholder="https://…"
                  block
                  className={cn(MONO_SM, "text-text-tertiary")}
                />
              ) : (
                <span className={cn(MONO_SM, "truncate text-text-tertiary")}>
                  {sourceDomain(item.url)}
                </span>
              )}
            </span>
          </>
        )
        return (
          <div
            key={index}
            className="flex items-center gap-3 border-t border-border-subtle px-4 py-3"
          >
            {editing ? (
              <>
                {content}
                <RemoveRowButton
                  onClick={() => editing.remove(index)}
                  label="Remove source"
                />
              </>
            ) : (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="group/source flex min-w-0 flex-1 items-center gap-3 text-inherit no-underline"
              >
                {content}
                <ArrowRight
                  className="size-4 shrink-0 text-text-tertiary group-hover/source:text-text-primary"
                  aria-hidden
                />
              </a>
            )}
          </div>
        )
      })}
      {editing ? (
        <div className="border-t border-border-subtle px-3 py-2">
          <AddRowButton
            onClick={() => editing.add({ title: "", url: "", description: "" })}
            label="Add source"
          />
        </div>
      ) : null}
    </KoliCard>
  )
}

// Palette

export function KoliPalette({
  items,
  onItemsChange,
  className,
}: KoliListProps<KoliPaletteItem>) {
  const editing = useListEditing(items, onItemsChange)
  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <div className="flex w-full gap-2">
        {items.map((item, index) => (
          <div
            key={index}
            className="group/swatch relative flex min-w-0 flex-1 flex-col gap-1.5"
          >
            <span
              className="h-24 w-full rounded-sm border border-border-subtle"
              style={{ backgroundColor: item.color }}
            />
            <KoliEditableText
              value={item.label}
              onChange={
                editing
                  ? (label) => editing.update(index, { label })
                  : undefined
              }
              placeholder="Label"
              block
              className="truncate text-[0.75rem] leading-4 font-medium text-text-primary"
            />
            <KoliEditableText
              value={item.color}
              onChange={
                editing
                  ? (color) => editing.update(index, { color })
                  : undefined
              }
              placeholder="#000000"
              block
              className={cn(MONO_SM, "text-text-tertiary uppercase")}
            />
            {editing ? (
              <span className="absolute top-1 right-1 hidden group-hover/swatch:block">
                <RemoveRowButton
                  onClick={() => editing.remove(index)}
                  label="Remove colour"
                />
              </span>
            ) : null}
          </div>
        ))}
      </div>
      {editing ? (
        <AddRowButton
          onClick={() => editing.add({ color: "#000000", label: "" })}
          label="Add colour"
        />
      ) : null}
    </div>
  )
}

export interface KoliPropertiesProps extends KoliListProps<KoliPropertyItem> {
  layout?: string
}

export function KoliProperties({
  items,
  layout,
  onItemsChange,
  className,
}: KoliPropertiesProps) {
  const editing = useListEditing(items, onItemsChange)
  const mode = normalizePropertiesLayout(layout)

  const label = (item: KoliPropertyItem, index: number, labelClass: string) => (
    <KoliEditableText
      value={item.label}
      onChange={
        editing ? (value) => editing.update(index, { label: value }) : undefined
      }
      placeholder="Label"
      block={mode !== "inline"}
      className={labelClass}
    />
  )
  const value = (item: KoliPropertyItem, index: number, valueClass: string) => (
    <KoliEditableText
      value={item.value}
      onChange={
        editing ? (next) => editing.update(index, { value: next }) : undefined
      }
      placeholder="Value"
      block={mode !== "inline"}
      multiline={mode === "stacked" && Boolean(editing)}
      className={valueClass}
    />
  )
  const remove = (index: number) =>
    editing ? (
      <RemoveRowButton
        onClick={() => editing.remove(index)}
        label="Remove property"
      />
    ) : null
  const add = editing ? (
    <AddRowButton
      onClick={() => editing.add({ label: "", value: "" })}
      label="Add property"
    />
  ) : null

  if (mode === "grid") {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        <div className="grid w-full auto-cols-fr grid-flow-col gap-2">
          {items.map((item, index) => (
            <div
              key={index}
              className="group/property relative flex min-w-0 flex-col gap-1 rounded-sm border border-border-subtle bg-surface-2 p-3"
            >
              {label(
                item,
                index,
                "text-[0.75rem] leading-4 font-medium text-text-tertiary",
              )}
              {value(
                item,
                index,
                "text-[0.875rem] leading-5 font-medium text-text-primary",
              )}
              {editing ? (
                <span className="absolute top-1 right-1 hidden group-hover/property:block">
                  {remove(index)}
                </span>
              ) : null}
            </div>
          ))}
        </div>
        {add}
      </div>
    )
  }

  if (mode === "list") {
    return (
      <div className={cn("flex w-full flex-col", className)}>
        {items.map((item, index) => (
          <div
            key={index}
            className={cn(
              "flex items-start gap-4 py-2.5 text-[0.875rem] leading-5.25",
              index > 0 && "border-t border-border-subtle",
            )}
          >
            <span className="w-40 shrink-0">
              {label(item, index, "text-text-tertiary")}
            </span>
            <span className="min-w-0 flex-1">
              {value(item, index, "text-text-primary")}
            </span>
            {remove(index)}
          </div>
        ))}
        {add}
      </div>
    )
  }

  if (mode === "inline") {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        <div className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 text-[0.875rem] leading-5.25">
          {items.map((item, index) => (
            <span key={index} className="inline-flex items-center gap-1.5">
              {label(item, index, "text-text-tertiary")}
              {value(item, index, "font-medium text-text-primary")}
              {remove(index)}
            </span>
          ))}
        </div>
        {add}
      </div>
    )
  }

  return (
    <div className={cn("flex w-full flex-col gap-4", className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {label(
              item,
              index,
              "text-[0.75rem] leading-4 font-medium text-text-tertiary",
            )}
            {value(
              item,
              index,
              "text-[1.0625rem] leading-6.75 text-text-primary",
            )}
          </div>
          {remove(index)}
        </div>
      ))}
      {add}
    </div>
  )
}

export function KoliTimeline({
  items,
  onItemsChange,
  className,
}: KoliListProps<KoliTimelineItem>) {
  const editing = useListEditing(items, onItemsChange)
  return (
    <div className={cn("flex w-full flex-col", className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1
        return (
          <div key={index} className="flex items-stretch gap-4">
            <div className="w-14 shrink-0 pt-0.5">
              {editing ? (
                <KoliMonoChip tone="fire">
                  <KoliEditableText
                    value={item.start}
                    onChange={(start) => editing.update(index, { start })}
                    placeholder="0"
                    className="w-8"
                  />
                </KoliMonoChip>
              ) : (
                <KoliMonoChip tone="fire">
                  {formatTime(item.start) || "0:00"}
                </KoliMonoChip>
              )}
            </div>
            <div className="relative flex w-3 shrink-0 justify-center">
              {!isLast ? (
                <span className="absolute top-3 bottom-0 w-0.5 bg-border-strong" />
              ) : null}
              <span
                className={cn(
                  "relative mt-1.5 size-2.5 rounded-full",
                  item.beat
                    ? "bg-action-fire"
                    : "border-2 border-border-strong bg-surface-2",
                )}
              />
            </div>
            <div
              className={cn(
                "flex min-w-0 flex-1 flex-col gap-1.5",
                !isLast && "pb-5",
              )}
            >
              <KoliEditableText
                value={item.label}
                onChange={
                  editing
                    ? (label) => editing.update(index, { label })
                    : undefined
                }
                placeholder="Label"
                block
                className="text-[1rem] leading-5.5 font-medium tracking-[-0.005em] text-text-primary"
              />
              {editing ? (
                <span className="flex items-center gap-2">
                  <KoliMonoChip tone="outline" icon={Zap}>
                    <KoliEditableText
                      value={item.beat}
                      onChange={(beat) => editing.update(index, { beat })}
                      placeholder="beat id"
                    />
                  </KoliMonoChip>
                  <RemoveRowButton
                    onClick={() => editing.remove(index)}
                    label="Remove item"
                  />
                </span>
              ) : item.beat ? (
                <KoliMonoChip tone="outline" icon={Zap} className="self-start">
                  {item.beat}
                </KoliMonoChip>
              ) : (
                <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
                  no beat yet
                </span>
              )}
            </div>
          </div>
        )
      })}
      {editing ? (
        <AddRowButton
          onClick={() => editing.add({ start: "", label: "", beat: "" })}
          label="Add item"
        />
      ) : null}
    </div>
  )
}
