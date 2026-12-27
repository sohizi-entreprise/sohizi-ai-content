import { Play } from "lucide-react"
import { cn } from "../lib/utils"
import {
  formatDuration,
  formatTime,
  spaceEnum,
  toSeconds,
} from "./directive-grammar"
import { KoliEditableText, attr, useAttributeEditor } from "./parts"
import { useKoliRefContext } from "./ref-context"
import { DeliveryTag, MONO_SM } from "./script-parts"
import type { KoliDirectiveProps } from "./parts"

const CUE_MODE_LABEL: Record<string, string> = {
  diegetic_on_screen: "on screen",
  diegetic_off_screen: "off screen",
}

export function KoliCue({
  label,
  attributes,
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliDirectiveProps) {
  const { onSeek } = useKoliRefContext()
  const edit = useAttributeEditor(onAttributeChange)
  const start = attr(attributes, "start")
  const startSeconds = toSeconds(start)
  const dur = attr(attributes, "dur")
  const mode = attr(attributes, "mode")

  const meta = [
    attr(attributes, "id"),
    dur ? formatDuration(dur) : "",
    CUE_MODE_LABEL[mode] ?? "",
    spaceEnum(attr(attributes, "room")),
    attr(attributes, "voice"),
  ].filter(Boolean)

  return (
    <div className={cn("koli-cue group/cue flex w-full gap-4 py-3", className)}>
      <div className="w-12 shrink-0 pt-0.5" contentEditable={false}>
        {onAttributeChange ? (
          <span className={cn(MONO_SM, "text-text-tertiary")}>
            <KoliEditableText
              value={start}
              onChange={edit("start")}
              placeholder="start"
              className="w-10"
            />
          </span>
        ) : startSeconds !== null ? (
          <button
            type="button"
            onClick={() => onSeek?.(startSeconds)}
            className={cn(
              MONO_SM,
              "inline-flex cursor-pointer items-center gap-1 rounded-xs text-text-tertiary group-hover/cue:text-text-fire",
            )}
            aria-label={`Play from ${formatTime(startSeconds)}`}
          >
            <Play
              className="hidden size-2.5 fill-current group-hover/cue:block"
              aria-hidden
            />
            {formatTime(startSeconds)}
          </button>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div
          className="flex flex-wrap items-center gap-2"
          contentEditable={false}
        >
          <DeliveryTag value={label ?? ""} onChange={onLabelChange} />
          {onAttributeChange ? (
            <span
              className={cn(
                MONO_SM,
                "flex items-center gap-1 text-text-tertiary",
              )}
            >
              <KoliEditableText
                value={attr(attributes, "id")}
                onChange={edit("id")}
                placeholder="id"
              />
              ·{" "}
              <KoliEditableText
                value={dur}
                onChange={edit("dur")}
                placeholder="dur"
              />
              s
            </span>
          ) : meta.length > 0 ? (
            <span className={cn(MONO_SM, "text-text-tertiary")}>
              {meta.join(" · ")}
            </span>
          ) : null}
        </div>
        <div className="text-[1.0625rem] leading-6.75 text-text-primary [&_p]:m-0">
          {children}
        </div>
      </div>
    </div>
  )
}
