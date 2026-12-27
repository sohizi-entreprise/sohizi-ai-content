import * as React from "react"
import { Plus, X } from "lucide-react"

const MONO_SM = "font-mono text-[0.6875rem] leading-4"

export interface KoliListProps<T> {
  items: ReadonlyArray<T>
  onItemsChange?: (items: Array<T>) => void
  className?: string
}

export function useListEditing<T>(
  items: ReadonlyArray<T>,
  onItemsChange: ((items: Array<T>) => void) | undefined,
) {
  return React.useMemo(() => {
    if (!onItemsChange) return null
    return {
      update: (index: number, patch: Partial<T>) =>
        onItemsChange(
          items.map((item, current) =>
            current === index ? { ...item, ...patch } : item,
          ),
        ),
      remove: (index: number) =>
        onItemsChange(items.filter((_, current) => current !== index)),
      add: (item: T) => onItemsChange([...items, item]),
    }
  }, [items, onItemsChange])
}

export function RemoveRowButton({
  onClick,
  label,
}: {
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-xs text-text-tertiary hover:bg-surface-hover hover:text-text-primary"
    >
      <X className="size-3.5" aria-hidden />
    </button>
  )
}

export function AddRowButton({
  onClick,
  label,
}: {
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xs px-1.5 py-1 text-[0.75rem] leading-4 font-medium text-text-tertiary hover:bg-surface-hover hover:text-text-primary"
    >
      <Plus className="size-3.5" aria-hidden />
      {label}
    </button>
  )
}

export { MONO_SM }
