import { Zap } from "lucide-react"
import { cn } from "../lib/utils"
import { formatDuration, formatRange, spaceEnum } from "./directive-grammar"
import {
  KoliCard,
  KoliEditableText,
  KoliFieldLabel,
  KoliIdChip,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import {
  DeliveryTag,
  EditableId,
  MONO_SM,
  MonoValue,
  NAME_MD,
} from "./script-parts"
import type { KoliDirectiveProps } from "./parts"

export function KoliBeat({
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
  const energy = attr(attributes, "energy")

  return (
    <KoliCard className={cn("flex w-full flex-col overflow-clip", className)}>
      <div className="flex flex-col gap-3 p-4" contentEditable={false}>
        <div className="flex items-center gap-3">
          <KoliEditableText
            value={label ?? ""}
            onChange={onLabelChange}
            placeholder="Beat name"
            className={NAME_MD}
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
              <MonoValue
                value={start}
                onChange={edit("start")}
                placeholder="0"
              />
              · dur{" "}
              <MonoValue value={dur} onChange={edit("dur")} placeholder="0" />
            </span>
          ) : (
            <>
              <span className={cn(MONO_SM, "text-text-secondary")}>
                {formatRange(start, dur)}
              </span>
              {dur ? <KoliMonoChip>{formatDuration(dur)}</KoliMonoChip> : null}
            </>
          )}
          <KoliIdChip>
            <EditableId
              attributes={attributes}
              onAttributeChange={onAttributeChange}
            />
          </KoliIdChip>
        </div>
        <KoliEditableText
          value={attr(attributes, "intent")}
          onChange={edit("intent")}
          placeholder="Intent"
          multiline
          block
          className="text-[0.875rem] leading-5.25 text-text-secondary"
        />
        <div className="flex flex-wrap items-center gap-2.5">
          {energy || onAttributeChange ? (
            <KoliMonoChip tone="fire" icon={Zap}>
              <MonoValue
                value={energy}
                display={spaceEnum(energy)}
                onChange={edit("energy")}
                placeholder="energy"
              />
            </KoliMonoChip>
          ) : null}
          <KoliFieldLabel className="font-normal">
            Default delivery
          </KoliFieldLabel>
          <DeliveryTag value={attr(attributes, "cue")} onChange={edit("cue")} />
        </div>
      </div>
      <div className="koli-beat-lines border-t border-border-subtle px-4 py-1">
        {children}
      </div>
    </KoliCard>
  )
}
