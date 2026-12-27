import * as React from "react"
import { CircleAlert, Lightbulb } from "lucide-react"
import { cn } from "../lib/utils"
import { normalizeCalloutType } from "./model"
import { attr } from "./parts"
import type { KoliDirectiveProps } from "./parts"

const CALLOUT_STYLES = {
  note: {
    title: "Note",
    icon: CircleAlert,
    box: "border-status-info bg-status-info-bg",
    accent: "text-status-info",
  },
  tip: {
    title: "Tip",
    icon: Lightbulb,
    box: "border-status-success bg-status-success-bg",
    accent: "text-status-success",
  },
  warning: {
    title: "Warning",
    icon: CircleAlert,
    box: "border-visual-still bg-visual-still-bg",
    accent: "text-visual-still",
  },
} as const

export interface KoliCalloutProps extends KoliDirectiveProps {
  typeControl?: React.ReactNode
}

export function KoliCallout({
  attributes,
  children,
  className,
  typeControl,
}: KoliCalloutProps) {
  const style = CALLOUT_STYLES[normalizeCalloutType(attr(attributes, "type"))]
  const IconComponent = style.icon
  return (
    <div
      className={cn(
        "flex w-full gap-3 rounded-md border p-4",
        style.box,
        className,
      )}
    >
      <IconComponent
        className={cn("mt-px size-4.5 shrink-0", style.accent)}
        aria-hidden
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2" contentEditable={false}>
          <span
            className={cn(
              "text-[0.875rem] leading-5 font-medium select-none",
              style.accent,
            )}
          >
            {style.title}
          </span>
          {typeControl}
        </div>
        <div className="text-[0.875rem] leading-5.25 text-text-primary [&_p]:m-0">
          {children}
        </div>
      </div>
    </div>
  )
}
