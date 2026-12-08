import { useEffect } from "react"
import { useVideoEditorStore } from "../store/editor-store"

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
}

/** Keyboard shortcuts for the video editor (Delete selected clips, etc.). */
export function useVideoEditorHotkeys() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return

      if (e.key === "Delete" || e.key === "Backspace") {
        const { selection, deleteClip } = useVideoEditorStore.getState()
        if (selection.clipIds.length === 0) return
        e.preventDefault()
        for (const id of [...selection.clipIds]) deleteClip(id)
        return
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        const { selection, duplicateClip, selectClip } =
          useVideoEditorStore.getState()
        if (selection.clipIds.length === 0) return
        e.preventDefault()
        const newIds: Array<string> = []
        for (const id of [...selection.clipIds]) {
          const createdId = duplicateClip(id)
          if (createdId) newIds.push(createdId)
        }
        if (newIds.length > 1) {
          selectClip(newIds[0], false)
          for (let i = 1; i < newIds.length; i += 1) {
            selectClip(newIds[i], true)
          }
        }
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])
}
