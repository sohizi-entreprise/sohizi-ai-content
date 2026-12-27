import { useSyncExternalStore } from "react"

const COMPACT_QUERY = "(max-width: 84.9375rem)"

function subscribeToCompactQuery(onChange: () => void) {
  const query = window.matchMedia(COMPACT_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export function useCompactLayout() {
  return useSyncExternalStore(
    subscribeToCompactQuery,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  )
}

const SIDEBAR_STORAGE_KEY = "sohizi:sidebar-size"
const SIDEBAR_CHANGE_EVENT = "sohizi:sidebar-size-change"

export type SidebarSize = "Full" | "Rail"

function readSidebarPreference(): SidebarSize | null {
  const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY)
  return stored === "Full" || stored === "Rail" ? stored : null
}

function subscribeToSidebarPreference(onChange: () => void) {
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function useSidebarSize() {
  const isCompact = useCompactLayout()
  const preference = useSyncExternalStore(
    subscribeToSidebarPreference,
    readSidebarPreference,
    () => null,
  )
  const size: SidebarSize = preference ?? (isCompact ? "Rail" : "Full")

  const toggle = () => {
    window.localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      size === "Full" ? "Rail" : "Full",
    )
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT))
  }

  return { size, toggle }
}
