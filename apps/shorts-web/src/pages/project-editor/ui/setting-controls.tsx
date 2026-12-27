import { ColorSwatch, SettingRow, SettingSlider } from "@sohizi/ui-v2"
import { useDraftValue } from "../model/use-draft-value"

/** Settings that change continuously, so they save once the hand comes off. */

export function WordsSetting({
  label,
  value,
  onCommit,
  children,
}: {
  label: string
  value: string
  onCommit: (value: string) => void
  children?: React.ReactNode
}) {
  const draft = useDraftValue(value, onCommit)
  return (
    <div className="flex items-start gap-2 rounded-sm border border-border-subtle bg-surface-2 p-3 transition-colors focus-within:border-border-fire">
      <textarea
        aria-label={label}
        value={draft.value}
        rows={1}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={draft.flush}
        className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none bg-transparent text-[0.8125rem] leading-4.5 text-text-primary placeholder:text-text-tertiary focus:outline-none"
      />
      {children}
    </div>
  )
}

export function ColorSetting({
  label,
  value,
  onCommit,
}: {
  label: string
  value: string
  onCommit: (value: string) => void
}) {
  const draft = useDraftValue(value, onCommit)
  return (
    <ColorSwatch
      label={label}
      value={draft.value}
      onValueChange={draft.change}
    />
  )
}

export function RangeSetting({
  label,
  value,
  min,
  max,
  step,
  formatValue,
  disabled,
  onCommit,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  formatValue: (value: number) => string
  disabled?: boolean
  onCommit: (value: number) => void
}) {
  const draft = useDraftValue(value, onCommit)
  return (
    <SettingSlider
      label={label}
      value={draft.value}
      min={min}
      max={max}
      step={step}
      valueLabel={formatValue(draft.value)}
      disabled={disabled}
      onValueChange={draft.change}
    />
  )
}

export function NumberSetting({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onCommit: (value: number) => void
}) {
  // Kept as text so a half-typed number is neither rounded nor sent.
  const draft = useDraftValue(String(value), (text) => {
    const next = Number(text)
    if (!text.trim() || !Number.isFinite(next)) return
    onCommit(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next)))
  })
  return (
    <SettingRow label={label}>
      <input
        type="number"
        aria-label={label}
        value={draft.value}
        min={min}
        max={max}
        step={step ?? "any"}
        onChange={(event) => draft.change(event.target.value)}
        onBlur={draft.flush}
        className="h-8 w-22 rounded-sm border border-border-subtle bg-surface-2 px-2.5 text-right font-mono text-[0.75rem] leading-4 text-text-primary tabular-nums hover:border-border-strong focus:border-border-fire focus:outline-none"
      />
    </SettingRow>
  )
}
