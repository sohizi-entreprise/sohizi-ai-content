import * as React from "react"
import { Icon } from "./icon"
import { cn } from "./lib/utils"

export interface SelectOption {
  value: string
  label: string
  hint?: string
}

export interface SelectProps {
  className?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  options?: Array<SelectOption>
  placeholder?: string
  icon?: React.ReactNode
  state?: "Default" | "Open"
  label?: string
}

export function Select({
  className,
  value,
  defaultValue,
  onValueChange,
  options = [],
  placeholder = "Select",
  icon,
  state,
  label,
}: SelectProps) {
  const [internalOpen, setInternalOpen] = React.useState(false)
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "")
  const containerRef = React.useRef<HTMLDivElement>(null)

  const isOpen = state === "Open" || internalOpen
  const selectedVal = value ?? internalValue
  const selectedOption = options.find((o) => o.value === selectedVal)
  const displayLabel = selectedOption?.label ?? (selectedVal || placeholder)

  React.useEffect(() => {
    if (!internalOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setInternalOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [internalOpen])

  return (
    <div
      ref={containerRef}
      className={cn("relative inline-flex flex-col gap-2", className)}
    >
      {label ? (
        <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary">
          {label}
        </span>
      ) : null}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={label ? `${label}: ${displayLabel}` : undefined}
        onClick={() => {
          if (options.length > 0) setInternalOpen((v) => !v)
        }}
        className={cn(
          "flex h-11 w-60 cursor-pointer items-center gap-2.5 rounded-md border bg-surface-2 px-3.5 text-left transition-colors",
          isOpen
            ? "border-border-fire"
            : "border-border-subtle hover:border-border-strong",
        )}
      >
        {icon ? (
          <span className="inline-flex shrink-0 text-text-secondary [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5.25 text-text-primary">
          {displayLabel}
        </span>
        <Icon
          name="chevron-down"
          size={16}
          className={cn(
            "text-text-secondary transition-transform",
            isOpen && "rotate-180",
          )}
        />
      </button>

      {internalOpen && options.length > 0 ? (
        <div className="shadow-float absolute top-full left-0 z-50 mt-1.5 w-full rounded-md border border-border-subtle bg-surface-2 p-1.5">
          {options.map((opt) => {
            const active = opt.value === selectedVal
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setInternalValue(opt.value)
                  onValueChange?.(opt.value)
                  setInternalOpen(false)
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-left text-[0.875rem] leading-5 transition-colors",
                  active
                    ? "bg-surface-selected text-text-primary"
                    : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
                )}
              >
                <span>{opt.label}</span>
                {active ? (
                  <Icon name="check" size={14} className="text-text-fire" />
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
