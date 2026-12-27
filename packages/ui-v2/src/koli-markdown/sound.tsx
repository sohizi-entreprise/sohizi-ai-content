import * as React from "react"
import { Volume2 } from "lucide-react"
import { cn } from "../lib/utils"
import {
  formatDuration,
  formatRange,
  formatTime,
  parseListValue,
  spaceEnum,
  toSeconds,
} from "./directive-grammar"
import {
  KoliCard,
  KoliEditableText,
  KoliFieldLabel,
  KoliIdChip,
  KoliMonoChip,
  attr,
  useAttributeEditor,
  waveformBars,
} from "./parts"
import type { KoliDirectiveProps } from "./parts"

const MONO_SM = "font-mono text-[0.6875rem] leading-4"

function TagRow({
  title,
  value,
  onChange,
}: {
  title: string
  value: string
  onChange?: (value: string) => void
}) {
  const items = parseListValue(value)
  if (!onChange && items.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <KoliFieldLabel className="w-21 shrink-0">{title}</KoliFieldLabel>
      {onChange ? (
        <KoliEditableText
          value={value}
          onChange={onChange}
          placeholder="comma, separated"
          className={cn(MONO_SM, "min-w-0 flex-1 text-track-music")}
          block
        />
      ) : (
        items.map((item) => (
          <KoliMonoChip key={item} tone="music">
            {spaceEnum(item)}
          </KoliMonoChip>
        ))
      )}
    </div>
  )
}

function timeTicks(start: number, dur: number): Array<string> {
  return [0, 1 / 3, 2 / 3, 1].map((ratio) => formatTime(start + dur * ratio))
}

export function KoliMusic({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliDirectiveProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const start = attr(attributes, "start")
  const dur = attr(attributes, "dur")
  const bpm = attr(attributes, "bpm")
  const id = attr(attributes, "id")
  const bars = React.useMemo(
    () => waveformBars(id || label || "music", 80),
    [id, label],
  )
  const ticks = timeTicks(toSeconds(start) ?? 0, toSeconds(dur) ?? 0)

  return (
    <KoliCard className={cn("flex w-full flex-col gap-3.5 p-4", className)}>
      <div className="flex flex-col gap-3.5" contentEditable={false}>
        <div className="flex items-center gap-3">
          <KoliEditableText
            value={label ?? ""}
            onChange={onLabelChange}
            placeholder="Music name"
            className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em] text-text-primary"
          />
          <span className="min-w-px flex-1" />
          {onAttributeChange ? (
            <span
              className={cn(
                MONO_SM,
                "flex items-center gap-1 text-text-secondary",
              )}
            >
              start{" "}
              <KoliEditableText
                value={start}
                onChange={edit("start")}
                placeholder="0"
              />
              · dur{" "}
              <KoliEditableText
                value={dur}
                onChange={edit("dur")}
                placeholder="0"
              />
            </span>
          ) : (
            <span className={cn(MONO_SM, "text-text-secondary")}>
              {[formatRange(start, dur), formatDuration(dur)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
          <KoliIdChip>
            {onAttributeChange ? (
              <KoliEditableText
                value={id}
                onChange={edit("id")}
                placeholder="mus_01"
              />
            ) : (
              id
            )}
          </KoliIdChip>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex h-6 w-full items-center overflow-hidden rounded-xs border border-track-music bg-track-music-bg px-2">
            <span className="flex h-5 flex-1 items-center gap-0.5 overflow-hidden">
              {bars.map((height, index) => (
                <span
                  key={index}
                  className="w-0.75 shrink-0 rounded-[0.0625rem] bg-track-music"
                  style={{ height: `${height * 100}%` }}
                />
              ))}
            </span>
          </div>
          <div
            className={cn(MONO_SM, "flex justify-between text-text-tertiary")}
          >
            {ticks.map((tick, index) => (
              <span key={index}>{tick}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {onAttributeChange ? (
            <>
              <KoliMonoChip>
                <KoliEditableText
                  value={bpm}
                  onChange={edit("bpm")}
                  placeholder="bpm"
                />{" "}
                bpm
              </KoliMonoChip>
              <KoliMonoChip>
                <KoliEditableText
                  value={attr(attributes, "specificity")}
                  onChange={edit("specificity")}
                  placeholder="generic"
                />
              </KoliMonoChip>
            </>
          ) : (
            <>
              {bpm ? <KoliMonoChip>{bpm} bpm</KoliMonoChip> : null}
              <KoliMonoChip>
                {attr(attributes, "specificity") || "generic"}
              </KoliMonoChip>
            </>
          )}
        </div>
        <TagRow
          title="Mood"
          value={attr(attributes, "mood")}
          onChange={edit("mood")}
        />
        <TagRow
          title="Instruments"
          value={attr(attributes, "instruments")}
          onChange={edit("instruments")}
        />
      </div>
      <div className="text-[0.875rem] leading-5.25 text-text-secondary [&_p]:m-0">
        {children}
      </div>
    </KoliCard>
  )
}

export function KoliSfx({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliDirectiveProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const start = attr(attributes, "start")
  const dur = attr(attributes, "dur")
  const tags = parseListValue(attr(attributes, "tags"))

  return (
    <KoliCard className={cn("flex w-full items-center gap-3 p-3", className)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-track-music-bg text-track-music">
        <Volume2 className="size-4" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <KoliEditableText
          value={label ?? ""}
          onChange={onLabelChange}
          placeholder="Describe the sound"
          block
          className="text-[0.875rem] leading-5.25 text-text-primary"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <KoliMonoChip tone="music">
            {onAttributeChange ? (
              <KoliEditableText
                value={attr(attributes, "cat")}
                onChange={edit("cat")}
                placeholder="cat"
              />
            ) : (
              attr(attributes, "cat") || "sfx"
            )}
          </KoliMonoChip>
          <span className={cn(MONO_SM, "text-text-tertiary")}>
            {onAttributeChange ? (
              <KoliEditableText
                value={attr(attributes, "id")}
                onChange={edit("id")}
                placeholder="sfx_01"
              />
            ) : (
              attr(attributes, "id")
            )}
          </span>
          {onAttributeChange ? (
            <KoliEditableText
              value={attr(attributes, "tags")}
              onChange={edit("tags")}
              placeholder="tags"
              className="text-[0.8125rem] leading-4.5 text-text-tertiary"
            />
          ) : tags.length > 0 ? (
            <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
              · {tags.join(", ")}
            </span>
          ) : null}
        </div>
      </div>
      {onAttributeChange ? (
        <span
          className={cn(
            MONO_SM,
            "flex shrink-0 items-center gap-1 text-text-secondary",
          )}
        >
          <KoliEditableText
            value={start}
            onChange={edit("start")}
            placeholder="start"
          />
          ·{" "}
          <KoliEditableText
            value={dur}
            onChange={edit("dur")}
            placeholder="dur"
          />
          s
        </span>
      ) : (
        <span className={cn(MONO_SM, "shrink-0 text-text-secondary")}>
          {[formatTime(start), formatDuration(dur)].filter(Boolean).join(" · ")}
        </span>
      )}
    </KoliCard>
  )
}
