import { Mic, Play } from "lucide-react"
import { cn } from "../lib/utils"
import { humanizeEnum, parseListValue, spaceEnum } from "./directive-grammar"
import {
  KoliCard,
  KoliEditableText,
  KoliFieldLabel,
  KoliIdChip,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import { KoliRefMention } from "./inline"
import { AttributeField, MONO_SM } from "./bible-parts"
import type { KoliCompactVariant } from "./bible-parts"
import type { KoliDirectiveProps } from "./parts"

export type { KoliCompactVariant }

export interface KoliVoiceProps extends KoliDirectiveProps {
  variant?: KoliCompactVariant
  onSample?: () => void
}

function voiceSummary(attributes: KoliDirectiveProps["attributes"]): string {
  const voice = [
    humanizeEnum(attr(attributes, "pitch")),
    ...parseListValue(attr(attributes, "timbre")).map(spaceEnum),
  ]
    .filter(Boolean)
    .join(", ")
  const wpm = attr(attributes, "wpm")
  return [voice, attr(attributes, "locale"), wpm ? `${wpm} wpm` : ""]
    .filter(Boolean)
    .join(" · ")
}

function MicCircle({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-status-success-bg text-status-success",
        className,
      )}
    >
      <Mic className="size-1/2" aria-hidden />
    </span>
  )
}

const VOICE_CHIPS: ReadonlyArray<[string, (value: string) => string]> = [
  ["gender", humanizeEnum],
  ["age", spaceEnum],
  ["locale", (value) => value],
  ["pitch", spaceEnum],
  ["wpm", (value) => `${value} wpm`],
]

export function KoliVoice({
  label,
  attributes,
  variant = "card",
  onSample,
  onLabelChange,
  onAttributeChange,
  className,
}: KoliVoiceProps) {
  const id = attr(attributes, "id")
  const entity = attr(attributes, "entity")
  const edit = useAttributeEditor(onAttributeChange)

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex w-full items-center gap-2.5 rounded-sm bg-surface-3 p-2.5",
          className,
        )}
      >
        <MicCircle className="size-7" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.75rem] leading-4 font-medium text-text-primary">
            Voice · {id}
          </span>
          <span className="truncate text-[0.8125rem] leading-4.5 text-text-secondary">
            {voiceSummary(attributes)}
          </span>
        </div>
        {onSample ? (
          <button
            type="button"
            onClick={onSample}
            aria-label="Play voice sample"
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-action-light text-text-on-light"
          >
            <Play className="size-3 fill-current" aria-hidden />
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <KoliCard className={cn("flex w-full flex-col gap-3.5 p-4", className)}>
      <div className="flex items-center gap-3">
        <MicCircle className="size-10" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <KoliEditableText
              value={label ?? ""}
              onChange={onLabelChange}
              placeholder="Voice name"
              className="text-[1rem] leading-5.5 font-medium text-text-primary"
            />
            <KoliIdChip>
              {onAttributeChange ? (
                <KoliEditableText
                  value={id}
                  onChange={edit("id")}
                  placeholder="id"
                />
              ) : (
                id
              )}
            </KoliIdChip>
          </span>
          <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
            {entity ? (
              <>
                Voice of{" "}
                <KoliRefMention
                  attributes={{ id: entity, type: "character" }}
                  size="sm"
                />
              </>
            ) : (
              "Narrator voice"
            )}
          </span>
        </div>
        {onSample ? (
          <button
            type="button"
            onClick={onSample}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-strong px-3 py-1.5 text-[0.75rem] leading-4 font-medium text-text-primary hover:bg-surface-hover"
          >
            <Play className="size-3 fill-current" aria-hidden />
            Sample
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {VOICE_CHIPS.map(([key, format]) => {
          const value = attr(attributes, key)
          if (onAttributeChange) {
            return (
              <KoliMonoChip key={key}>
                <KoliEditableText
                  value={value}
                  onChange={edit(key)}
                  placeholder={key}
                />
              </KoliMonoChip>
            )
          }
          return value ? (
            <KoliMonoChip key={key}>{format(value)}</KoliMonoChip>
          ) : null
        })}
      </div>
      <div className="grid grid-cols-3 gap-4">
        <AttributeField
          label="Accent"
          value={attr(attributes, "accent")}
          onChange={edit("accent")}
        />
        <AttributeField
          label="Cadence"
          value={
            onAttributeChange
              ? attr(attributes, "cadence")
              : spaceEnum(attr(attributes, "cadence"))
          }
          onChange={edit("cadence")}
        />
        <div className="flex flex-col gap-1">
          <KoliFieldLabel>Timbre</KoliFieldLabel>
          {onAttributeChange ? (
            <KoliEditableText
              value={attr(attributes, "timbre")}
              onChange={edit("timbre")}
              placeholder="crisp, warm"
              block
              className={cn(MONO_SM, "text-status-success")}
            />
          ) : (
            <span className="flex flex-wrap gap-1">
              {parseListValue(attr(attributes, "timbre")).map((trait) => (
                <KoliMonoChip key={trait} tone="success">
                  {spaceEnum(trait)}
                </KoliMonoChip>
              ))}
            </span>
          )}
        </div>
      </div>
    </KoliCard>
  )
}
