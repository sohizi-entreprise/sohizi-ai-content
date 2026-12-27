import { cn } from "../lib/utils"
import { normalizeColumns } from "./model"
import { attr } from "./parts"
import { MONO_SM } from "./list-editing"
import type { KoliDirectiveProps } from "./parts"

const GRID_COLS_CLASS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
}

const COL_SPAN_CLASS: Record<number, string> = {
  1: "col-span-1",
  2: "col-span-2",
  3: "col-span-3",
  4: "col-span-4",
}

export function KoliGallery({
  attributes,
  children,
  className,
}: KoliDirectiveProps) {
  const cols = normalizeColumns(attr(attributes, "cols"), 3, 2, 4)
  return (
    <div className={cn("grid w-full gap-2", GRID_COLS_CLASS[cols], className)}>
      {children}
    </div>
  )
}

export function KoliGrid({
  attributes,
  children,
  className,
}: KoliDirectiveProps) {
  const cols = normalizeColumns(attr(attributes, "cols"), 2, 1, 4)
  return (
    <div
      className={cn(
        "grid w-full gap-4 text-[1.0625rem] leading-6.75",
        GRID_COLS_CLASS[cols],
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface KoliColProps extends KoliDirectiveProps {
  editing?: boolean
  maxSpan?: number
}

export function KoliCol({
  attributes,
  children,
  editing,
  maxSpan = 4,
  onAttributeChange,
  className,
}: KoliColProps) {
  const span = normalizeColumns(attr(attributes, "span"), 1, 1, maxSpan)
  return (
    <div
      className={cn(
        "relative min-w-0",
        COL_SPAN_CLASS[span],
        editing &&
          "rounded-sm border border-dashed border-border-strong p-3 pt-5",
        className,
      )}
    >
      {editing ? (
        <span
          contentEditable={false}
          className={cn(
            MONO_SM,
            "absolute -top-2.5 left-2 flex items-center gap-1 rounded-xs bg-surface-2 px-1.5 text-text-tertiary select-none",
          )}
        >
          col · span
          {onAttributeChange ? (
            <select
              value={String(span)}
              onChange={(event) =>
                onAttributeChange("span", event.target.value)
              }
              className="cursor-pointer bg-transparent text-text-secondary outline-none"
              aria-label="Column span"
            >
              {Array.from({ length: maxSpan }, (_, index) => index + 1).map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </select>
          ) : (
            ` ${span}`
          )}
          · editing
        </span>
      ) : null}
      {children}
    </div>
  )
}
