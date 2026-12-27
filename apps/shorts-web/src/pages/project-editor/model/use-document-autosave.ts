import { useQueryClient } from "@tanstack/react-query"
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { mergeDocumentContent } from "./document-merge"
import type { Editor } from "@tiptap/react"
import type { HfDocument, HfDocumentSummary } from "@/shared/api"
import { hfVideoKeys, saveProjectDocument } from "@/shared/api"

export type DocumentSaveStatus = "saved" | "saving" | "failed"

const AUTOSAVE_DELAY_MS = 1000
const RETRY_BASE_DELAY_MS = 2000
const RETRY_MAX_DELAY_MS = 30_000
const MAX_IMMEDIATE_CONFLICT_RETRIES = 5

type Timer = ReturnType<typeof setTimeout>

function clearTimer(ref: { current: Timer | null }) {
  if (ref.current === null) return
  clearTimeout(ref.current)
  ref.current = null
}

/** Round-trips markdown through the editor's parser so it compares equal to `editor.getMarkdown()`. */
function normalizeMarkdown(editor: Editor, markdown: string): string {
  const manager = editor.markdown
  if (!manager || !markdown.trim()) return markdown
  try {
    return manager.serialize(manager.parse(markdown))
  } catch {
    return markdown
  }
}

/**
 * Autosaves the editor against the revision it was loaded from. When someone
 * else (usually Koli) saved in between, the server answers with its copy
 * instead of an error; both sides are merged in the editor and saved again.
 * Network failures keep the edits on screen and retry with backoff.
 */
export function useDocumentAutosave({
  projectId,
  docRecord,
  editor,
  applyExternalContent,
}: {
  projectId: string
  docRecord: HfDocument
  editor: Editor
  applyExternalContent: (
    markdown: string,
    options: { animate: boolean },
  ) => void
}) {
  const queryClient = useQueryClient()
  const documentType = docRecord.type
  const [saveStatus, setSaveStatus] = useState<DocumentSaveStatus>("saved")

  const baseRef = useRef<{ revision: number; content: string } | null>(null)
  if (baseRef.current === null) {
    baseRef.current = {
      revision: docRecord.revision,
      content: editor.getMarkdown(),
    }
  }
  const latestContentRef = useRef<string | null>(null)
  const dirtyRef = useRef(false)
  const savingRef = useRef(false)
  const isApplyingRef = useRef(false)
  const debounceRef = useRef<Timer | null>(null)
  const retryRef = useRef<Timer | null>(null)
  const failuresRef = useRef(0)
  const conflictStreakRef = useRef(0)
  const runSaveRef = useRef<() => Promise<void>>(async () => {})

  const getBase = () => baseRef.current ?? { revision: 0, content: "" }

  const readLocalContent = useCallback(
    () =>
      editor.isDestroyed
        ? (latestContentRef.current ?? getBase().content)
        : editor.getMarkdown(),
    [editor],
  )

  const writeCache = useCallback(
    (updated: HfDocument) => {
      queryClient.setQueryData(
        hfVideoKeys.document(projectId, updated.type),
        updated,
      )
      queryClient.setQueryData<Array<HfDocumentSummary>>(
        hfVideoKeys.documents(projectId),
        (prev) => {
          if (!prev) return prev
          const { content: _content, ...summary } = updated
          const exists = prev.some((d) => d.type === updated.type)
          if (!exists) return [...prev, summary]
          return prev.map((d) => (d.type === updated.type ? summary : d))
        },
      )
    },
    [projectId, queryClient],
  )

  const applyToEditor = useCallback(
    (markdown: string, animate: boolean) => {
      if (editor.isDestroyed) {
        latestContentRef.current = markdown
        return
      }
      isApplyingRef.current = true
      try {
        applyExternalContent(markdown, { animate })
      } finally {
        isApplyingRef.current = false
      }
      latestContentRef.current = editor.getMarkdown()
    },
    [applyExternalContent, editor],
  )

  /** Rebases the editor on `remote`, keeping any local edits that are not saved yet. */
  const adoptRemote = useCallback(
    (remote: HfDocument) => {
      const remoteContent = normalizeMarkdown(editor, remote.content)
      const local = readLocalContent()
      const merged = mergeDocumentContent({
        base: getBase().content,
        local,
        remote: remoteContent,
      })
      baseRef.current = { revision: remote.revision, content: remoteContent }
      if (merged !== local) applyToEditor(merged, true)
      dirtyRef.current = readLocalContent() !== remoteContent
    },
    [applyToEditor, editor, readLocalContent],
  )

  const startDebounce = useCallback(() => {
    clearTimer(debounceRef)
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      void runSaveRef.current()
    }, AUTOSAVE_DELAY_MS)
  }, [])

  const syncRemote = useCallback(
    (remote: HfDocument | undefined) => {
      if (!remote || savingRef.current) return
      if (remote.revision <= getBase().revision) return
      adoptRemote(remote)
      if (
        dirtyRef.current &&
        debounceRef.current === null &&
        retryRef.current === null
      ) {
        startDebounce()
      }
    },
    [adoptRemote, startDebounce],
  )

  const runSave = useCallback(async () => {
    if (savingRef.current || !dirtyRef.current) return
    clearTimer(debounceRef)
    clearTimer(retryRef)
    dirtyRef.current = false
    savingRef.current = true

    const content = readLocalContent()
    latestContentRef.current = content
    setSaveStatus((prev) => (prev === "failed" ? prev : "saving"))
    queryClient.setQueryData<HfDocument>(
      hfVideoKeys.document(projectId, documentType),
      (prev) => (prev ? { ...prev, content } : prev),
    )

    let retryDelay: number | null = null
    try {
      const result = await saveProjectDocument({
        projectId,
        type: documentType,
        content,
        baseRevision: getBase().revision,
      })
      failuresRef.current = 0
      if (result.conflict) {
        conflictStreakRef.current += 1
        dirtyRef.current = true
        adoptRemote(result.document)
        writeCache({ ...result.document, content: readLocalContent() })
        if (conflictStreakRef.current > MAX_IMMEDIATE_CONFLICT_RETRIES) {
          retryDelay = RETRY_BASE_DELAY_MS
        }
      } else {
        conflictStreakRef.current = 0
        baseRef.current = { revision: result.document.revision, content }
        writeCache(result.document)
        void queryClient.invalidateQueries({
          queryKey: hfVideoKeys.documentVersions(projectId, documentType),
        })
      }
    } catch {
      dirtyRef.current = true
      failuresRef.current += 1
      retryDelay = Math.min(
        RETRY_MAX_DELAY_MS,
        RETRY_BASE_DELAY_MS * 2 ** (failuresRef.current - 1),
      )
      setSaveStatus("failed")
    } finally {
      savingRef.current = false
    }

    syncRemote(
      queryClient.getQueryData<HfDocument>(
        hfVideoKeys.document(projectId, documentType),
      ),
    )

    if (!dirtyRef.current) {
      setSaveStatus("saved")
      return
    }
    if (retryDelay !== null) {
      retryRef.current = setTimeout(() => {
        retryRef.current = null
        void runSaveRef.current()
      }, retryDelay)
      return
    }
    if (debounceRef.current === null) void runSaveRef.current()
  }, [
    adoptRemote,
    documentType,
    projectId,
    queryClient,
    readLocalContent,
    syncRemote,
    writeCache,
  ])
  runSaveRef.current = runSave

  const scheduleSave = useCallback(
    (content: string) => {
      if (isApplyingRef.current) return
      latestContentRef.current = content
      dirtyRef.current = true
      if (retryRef.current !== null) return
      startDebounce()
    },
    [startDebounce],
  )

  const flushSave = useCallback(() => {
    clearTimer(debounceRef)
    clearTimer(retryRef)
    return runSaveRef.current()
  }, [])

  /** Shows a server copy as-is (e.g. after a restore), dropping unsaved local edits. */
  const replaceWithServerDocument = useCallback(
    (doc: HfDocument) => {
      clearTimer(debounceRef)
      clearTimer(retryRef)
      dirtyRef.current = false
      failuresRef.current = 0
      conflictStreakRef.current = 0
      applyToEditor(doc.content, false)
      baseRef.current = { revision: doc.revision, content: readLocalContent() }
      writeCache(doc)
      setSaveStatus("saved")
    },
    [applyToEditor, readLocalContent, writeCache],
  )

  useLayoutEffect(() => {
    return () => {
      void flushSave()
    }
  }, [flushSave])

  useEffect(() => {
    const handlePageHide = () => {
      void flushSave()
    }
    const handleOnline = () => {
      if (retryRef.current !== null) void flushSave()
    }
    window.addEventListener("pagehide", handlePageHide)
    window.addEventListener("online", handleOnline)
    return () => {
      window.removeEventListener("pagehide", handlePageHide)
      window.removeEventListener("online", handleOnline)
    }
  }, [flushSave])

  useEffect(() => {
    syncRemote(docRecord)
  }, [docRecord, syncRemote])

  return { scheduleSave, flushSave, saveStatus, replaceWithServerDocument }
}
