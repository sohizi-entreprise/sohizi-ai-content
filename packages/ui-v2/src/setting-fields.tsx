import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import * as React from "react"
import { Icon } from "./icon"
import { Slider } from "./slider"
import { cn } from "./lib/utils"

export interface SettingRowProps {
  className?: string
  label: string
  children: React.ReactNode
}

/** One setting: its name on the left, its control on the right. */
export function SettingRow({ className, label, children }: SettingRowProps) {
  return (
    <div
      className={cn(
        "flex min-h-8 items-center justify-between gap-3",
        className,
      )}
    >
      <span className="min-w-0 truncate text-[0.8125rem] leading-4.5 text-text-secondary">
        {label}
      </span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}

export interface SettingSliderProps {
  className?: string
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  /** The value as people read it, e.g. "0.8s". */
  valueLabel: string
  disabled?: boolean
  onValueChange: (value: number) => void
}

export function SettingSlider({
  className,
  label,
  value,
  min,
  max,
  step,
  valueLabel,
  disabled,
  onValueChange,
}: SettingSliderProps) {
  const id = React.useId()
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="text-[0.8125rem] leading-4.5 text-text-secondary"
        >
          {label}
        </label>
        <span className="font-mono text-[0.75rem] leading-4 text-text-primary tabular-nums">
          {valueLabel}
        </span>
      </div>
      <Slider
        id={id}
        value={value}
        min={min}
        max={max}
        step={step}
        valueText={valueLabel}
        disabled={disabled}
        onValueChange={onValueChange}
        className="w-full"
      />
    </div>
  )
}

export interface MenuFieldProps<TValue extends string> {
  className?: string
  label: string
  value: TValue
  options: ReadonlyArray<{ value: TValue; label: string }>
  onValueChange: (value: TValue) => void
}

/** Compact menu for picking one value inside a settings row. */
export function MenuField<TValue extends string>({
  className,
  label,
  value,
  options,
  onValueChange,
}: MenuFieldProps<TValue>) {
  const current = options.find((option) => option.value === value)
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`${label}: ${current?.label ?? value}`}
        className={cn(
          "flex h-8 max-w-40 cursor-pointer items-center gap-1.5 rounded-sm border border-border-subtle bg-surface-2 pr-2 pl-2.5 text-[0.8125rem] leading-4.5 text-text-primary transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire data-[state=open]:border-border-strong",
          className,
        )}
      >
        <span className="min-w-0 truncate">{current?.label ?? value}</span>
        <Icon name="chevron-down" size={14} className="text-text-secondary" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="shadow-float z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-40 overflow-y-auto rounded-md border border-border-strong bg-surface-3 p-1 text-text-primary"
        >
          <DropdownMenu.RadioGroup
            value={value}
            onValueChange={(next) => {
              const match = options.find((option) => option.value === next)
              if (match) onValueChange(match.value)
            }}
          >
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 text-[0.8125rem] leading-4.5 outline-none select-none data-highlighted:bg-surface-hover data-[state=checked]:bg-surface-selected"
              >
                {option.label}
                <DropdownMenu.ItemIndicator>
                  <Icon name="check" size={14} className="text-text-fire" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export interface ColorSwatchProps {
  className?: string
  label: string
  /** A `#rrggbb` colour. */
  value: string
  onValueChange: (value: string) => void
}

/** Round swatch that opens the system colour picker. */
export function ColorSwatch({
  className,
  label,
  value,
  onValueChange,
}: ColorSwatchProps) {
  return (
    <span
      className={cn(
        "relative inline-flex size-5.5 shrink-0 rounded-full border border-border-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-fire",
        className,
      )}
      style={{ backgroundColor: value }}
    >
      <input
        type="color"
        aria-label={label}
        title={label}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </span>
  )
}
