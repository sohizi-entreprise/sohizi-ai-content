import * as React from "react"
import { Type } from "lucide-react"
import { cn } from "../lib/utils"
import {
  KoliCard,
  KoliEditableText,
  KoliIdChip,
  KoliMonoChip,
  attr,
  useAttributeEditor,
} from "./parts"
import { NAME_MD } from "./bible-parts"
import type { KoliCompactVariant } from "./bible-parts"
import type { KoliDirectiveProps } from "./parts"

const loadedFonts = new Set<string>()

function useGoogleFont(family: string, weight: string) {
  React.useEffect(() => {
    if (!family || typeof document === "undefined") return
    const key = `${family}:${weight}`
    if (loadedFonts.has(key)) return
    loadedFonts.add(key)
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${weight || "400"}&display=swap`
    document.head.appendChild(link)
  }, [family, weight])
}

export interface KoliFontProps extends KoliDirectiveProps {
  variant?: KoliCompactVariant
  sample?: string
}

export function KoliFont({
  label,
  attributes,
  variant = "card",
  sample = "Sphinx of black quartz, judge my vow",
  onLabelChange,
  onAttributeChange,
  className,
}: KoliFontProps) {
  const family = label ?? ""
  const size = attr(attributes, "size")
  const weight = attr(attributes, "weight") || "400"
  const width = attr(attributes, "width") || "normal"
  const edit = useAttributeEditor(onAttributeChange)
  useGoogleFont(family, weight)
  const fontStyle: React.CSSProperties = {
    fontFamily: family ? `"${family}", var(--font-sans)` : undefined,
    fontWeight: Number(weight) || undefined,
  }

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex items-center gap-1.5 text-[0.8125rem] leading-4.5 text-text-secondary",
          className,
        )}
      >
        <Type className="size-3.5 shrink-0 text-text-tertiary" aria-hidden />
        {[family, weight, size ? `${size} px` : ""].filter(Boolean).join(" · ")}
      </div>
    )
  }

  return (
    <KoliCard className={cn("flex w-full gap-6 p-5", className)}>
      <span
        className="flex size-35 shrink-0 items-center justify-center rounded-sm bg-surface-3 text-[4.5rem] leading-none text-text-primary"
        style={fontStyle}
      >
        Aa
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start gap-2">
          <KoliEditableText
            value={family}
            onChange={onLabelChange}
            placeholder="Font family"
            block
            className={cn(NAME_MD, "min-w-0 flex-1")}
          />
          <KoliIdChip>
            {onAttributeChange ? (
              <KoliEditableText
                value={attr(attributes, "id")}
                onChange={edit("id")}
                placeholder="id"
              />
            ) : (
              attr(attributes, "id")
            )}
          </KoliIdChip>
        </div>
        <p
          className="m-0 truncate text-[2.25rem] leading-11 text-text-primary"
          style={fontStyle}
        >
          {sample}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {onAttributeChange ? (
            <>
              <KoliMonoChip>
                <KoliEditableText
                  value={size}
                  onChange={edit("size")}
                  placeholder="size"
                />{" "}
                px
              </KoliMonoChip>
              <KoliMonoChip>
                <KoliEditableText
                  value={weight}
                  onChange={edit("weight")}
                  placeholder="weight"
                />
              </KoliMonoChip>
              <KoliMonoChip>
                <KoliEditableText
                  value={width}
                  onChange={edit("width")}
                  placeholder="width"
                />
              </KoliMonoChip>
            </>
          ) : (
            <>
              {size ? <KoliMonoChip>{size} px</KoliMonoChip> : null}
              <KoliMonoChip>{weight}</KoliMonoChip>
              <KoliMonoChip>{width}</KoliMonoChip>
            </>
          )}
        </div>
      </div>
    </KoliCard>
  )
}
