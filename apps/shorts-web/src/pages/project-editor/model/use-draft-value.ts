import { useCallback, useEffect, useRef, useState } from "react"

const COMMIT_DELAY_MS = 500

/**
 * Keeps typing and dragging instant while saving only once things settle.
 * An unsaved draft is committed on `flush` and when the field goes away.
 */
export function useDraftValue<T>(value: T, onCommit: (value: T) => void) {
  const [draft, setDraft] = useState<{ value: T } | null>(null)
  const pendingRef = useRef<{ value: T } | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commitRef = useRef(onCommit)

  useEffect(() => {
    commitRef.current = onCommit
  })

  const flush = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    const pending = pendingRef.current
    if (!pending) return
    pendingRef.current = null
    commitRef.current(pending.value)
    setDraft(null)
  }, [])

  const change = useCallback(
    (next: T) => {
      pendingRef.current = { value: next }
      setDraft({ value: next })
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(flush, COMMIT_DELAY_MS)
    },
    [flush],
  )

  useEffect(() => flush, [flush])

  return { value: draft ? draft.value : value, change, flush }
}
