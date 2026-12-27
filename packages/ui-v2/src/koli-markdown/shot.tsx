import { Image as ImageIcon, Lightbulb } from "lucide-react"
import { cn } from "../lib/utils"
import {
  formatDuration,
  formatRange,
  humanizeEnum,
  parseTypeDuration,
  spaceEnum,
} from "./directive-grammar"
import {
  KoliCard,
  KoliEditableText,
  KoliFieldLabel,
  KoliIdChip,
  attr,
  useAttributeEditor,
} from "./parts"
import { KoliRefMention } from "./inline"
import { EditableId, MONO_SM, NAME_MD } from "./script-parts"
import type { KoliDirectiveProps } from "./parts"
import type { KoliMediaItem } from "./model"

const CAMERA_FIELDS: ReadonlyArray<[string, string]> = [
  ["size", "Size"],
  ["angle", "Angle"],
  ["eyeline", "Eyeline"],
  ["move", "Move"],
  ["lens_mm", "Lens"],
  ["dof", "DoF"],
]

function cameraValue(key: string, value: string): string {
  if (!value) return "—"
  if (key === "lens_mm") return `${value} mm`
  if (key === "size" && /^(extreme_)?cu$|_cu$/.test(value)) {
    return humanizeEnum(value.replace(/cu$/, "close-up"))
  }
  return humanizeEnum(value)
}

function transitionLabel(value: string): string {
  const parsed = parseTypeDuration(value)
  if (!parsed) return ""
  return [
    spaceEnum(parsed.type),
    parsed.seconds !== null ? `${parsed.seconds}s` : "",
  ]
    .filter(Boolean)
    .join(" ")
}

export interface KoliShotProps extends KoliDirectiveProps {
  preview?: KoliMediaItem | null
  /** The layer stack, rendered under the camera rows. */
  layers?: React.ReactNode
}

export function KoliShot({
  label,
  attributes,
  preview,
  layers,
  onLabelChange,
  onAttributeChange,
  children,
  className,
}: KoliShotProps) {
  const edit = useAttributeEditor(onAttributeChange)
  const start = attr(attributes, "start")
  const dur = attr(attributes, "dur")
  const beat = attr(attributes, "beat")
  const transIn = transitionLabel(attr(attributes, "trans_in"))
  const transOut = transitionLabel(attr(attributes, "trans_out"))

  return (
    <KoliCard className={cn("flex w-full flex-col overflow-clip", className)}>
      <div className="flex gap-4 p-4">
        <div
          className="relative h-36 w-64 shrink-0 overflow-hidden rounded-sm bg-surface-3"
          contentEditable={false}
        >
          {preview?.src ? (
            preview.kind === "video" ? (
              <video
                src={preview.src}
                muted
                playsInline
                preload="metadata"
                className="size-full object-cover"
              />
            ) : (
              <img
                src={preview.src}
                alt={preview.label}
                className="size-full object-cover"
              />
            )
          ) : (
            <span className="flex size-full items-center justify-center text-text-tertiary">
              <ImageIcon className="size-5" aria-hidden />
            </span>
          )}
          {transIn ? (
            <span
              className={cn(
                MONO_SM,
                "absolute top-2 left-2 rounded-xs bg-surface-glass-strong px-1.5 py-0.5 text-text-primary",
              )}
            >
              in · {transIn}
            </span>
          ) : null}
          {transOut ? (
            <span
              className={cn(
                MONO_SM,
                "absolute top-2 right-2 rounded-xs bg-surface-glass-strong px-1.5 py-0.5 text-text-primary",
              )}
            >
              out · {transOut}
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-col gap-2" contentEditable={false}>
            <div className="flex items-start gap-2">
              <KoliEditableText
                value={label ?? ""}
                onChange={onLabelChange}
                placeholder="Shot name"
                block
                className={cn(NAME_MD, "min-w-0 flex-1")}
              />
              <KoliIdChip>
                <EditableId
                  attributes={attributes}
                  onAttributeChange={onAttributeChange}
                />
              </KoliIdChip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onAttributeChange ? (
                <span
                  className={cn(
                    MONO_SM,
                    "flex flex-wrap items-center gap-1 text-text-secondary",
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
                  · beat{" "}
                  <KoliEditableText
                    value={beat}
                    onChange={edit("beat")}
                    placeholder="b_"
                  />
                  · in{" "}
                  <KoliEditableText
                    value={attr(attributes, "trans_in")}
                    onChange={edit("trans_in")}
                    placeholder="cut"
                  />
                </span>
              ) : (
                <>
                  <span className={cn(MONO_SM, "text-text-secondary")}>
                    {[formatRange(start, dur), formatDuration(dur)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {beat ? (
                    <>
                      <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
                        in
                      </span>
                      <KoliRefMention
                        attributes={{ id: beat, type: "beat" }}
                        size="sm"
                      />
                    </>
                  ) : null}
                </>
              )}
            </div>
          </div>
          <div className="text-[0.8125rem] leading-4.5 text-text-secondary [&_p]:m-0">
            {children}
          </div>
        </div>
      </div>
      <div className="flex gap-2 px-4 pb-3" contentEditable={false}>
        {CAMERA_FIELDS.map(([key, title]) => (
          <div
            key={key}
            className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm bg-surface-3 px-2.5 py-2"
          >
            <KoliFieldLabel className="font-normal">{title}</KoliFieldLabel>
            {onAttributeChange ? (
              <KoliEditableText
                value={attr(attributes, key)}
                onChange={edit(key)}
                placeholder="—"
                block
                className="text-[0.8125rem] leading-4.5 text-text-primary"
              />
            ) : (
              <span className="truncate text-[0.8125rem] leading-4.5 text-text-primary">
                {cameraValue(key, attr(attributes, key))}
              </span>
            )}
          </div>
        ))}
      </div>
      {attr(attributes, "light") || onAttributeChange ? (
        <div
          className="flex items-start gap-2 px-4 pb-4 text-[0.8125rem] leading-4.5 text-text-secondary"
          contentEditable={false}
        >
          <Lightbulb
            className="mt-0.5 size-3.5 shrink-0 text-text-tertiary"
            aria-hidden
          />
          <KoliEditableText
            value={attr(attributes, "light")}
            onChange={edit("light")}
            placeholder="Lighting"
            block
            className="min-w-0 flex-1"
          />
        </div>
      ) : null}
      {layers}
    </KoliCard>
  )
}
