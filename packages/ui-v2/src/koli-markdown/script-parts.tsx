import { KoliEditableText, attr } from "./parts"
import type { KoliDirectiveProps } from "./parts"

export const MONO_SM = "font-mono text-[0.6875rem] leading-4"
export const NAME_MD =
  "text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em] text-text-primary"

export function EditableId({
  attributes,
  onAttributeChange,
}: Pick<KoliDirectiveProps, "attributes" | "onAttributeChange">) {
  const id = attr(attributes, "id")
  if (!onAttributeChange) return <>{id}</>
  return (
    <KoliEditableText
      value={id}
      onChange={(value) => onAttributeChange("id", value)}
      placeholder="id"
    />
  )
}

/** Mono value that becomes an input in edit mode. */
export function MonoValue({
  value,
  display,
  onChange,
  placeholder,
}: {
  value: string
  display?: string
  onChange?: (value: string) => void
  placeholder?: string
}) {
  if (onChange) {
    return (
      <KoliEditableText
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    )
  }
  return <>{display ?? value}</>
}

export function DeliveryTag({
  value,
  onChange,
  placeholder = "delivery",
}: {
  value: string
  onChange?: (value: string) => void
  placeholder?: string
}) {
  return (
    <span className="inline-flex items-center font-mono text-[0.8125rem] leading-4.5 text-text-fire">
      [
      {onChange ? (
        <KoliEditableText
          value={value}
          onChange={onChange}
          placeholder={placeholder}
        />
      ) : (
        value
      )}
      ]
    </span>
  )
}
