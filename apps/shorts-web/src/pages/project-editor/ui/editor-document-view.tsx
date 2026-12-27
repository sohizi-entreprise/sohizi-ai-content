import { EditorContent, useEditor, useEditorState } from "@tiptap/react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Icon,
  KoliRefResolverProvider,
  PresetsMenu,
  SelectionBar,
  VersionDock,
  VersionHistory,
  collectKoliDefinitions,
} from "@sohizi/ui-v2"
import {
  DOCUMENT_TYPE_LABELS,
  computeToolbarPosition,
  readDocumentSelection,
} from "../model/use-project-documents"
import { useDocumentAutosave } from "../model/use-document-autosave"
import {
  describeVersionPreview,
  groupDocumentVersions,
} from "../model/document-versions"
import type { StreamCursorRect } from "@/features/koli-markdown-editor"
import type { DocumentSaveStatus } from "../model/use-document-autosave"
import type {
  DocumentSelectionContext,
  FloatingToolbarPosition,
} from "../model/use-project-documents"
import type { HfDocument, HfDocumentType } from "@/shared/api"
import {
  getDocumentVersionQueryOptions,
  getProjectDocumentQueryOptions,
  listDocumentVersionsQueryOptions,
  restoreDocumentVersionMutationOptions,
} from "@/shared/api"
import {
  KoliStream,
  applyKoliContent,
  documentEditorExtensions,
  toEditorContent,
} from "@/features/koli-markdown-editor"

export type { DocumentSaveStatus, DocumentSelectionContext }

const TOOLBAR_FALLBACK_WIDTH_PX = 514
const MORE_BUTTON_DEFAULT_OFFSET_X = 340
const CURSOR_VIEWPORT_MARGIN_PX = 96
const SMOOTH_SCROLL_SETTLE_MS = 450

const liveEditorExtensions = [...documentEditorExtensions, KoliStream]

const editorContentClassName = "[&_.tiptap]:min-h-96 [&_.tiptap]:outline-none"

type DocumentCanvasProps = {
  historyOpen: boolean
  onHistoryOpenChange: (open: boolean) => void
  onSaveStatusChange?: (status: DocumentSaveStatus) => void
  onAskKoliWithSelection?: (selection: DocumentSelectionContext) => void
  onRunKoliPreset?: (
    preset: string,
    selection: DocumentSelectionContext,
  ) => void
}

export function EditorDocumentView({
  projectId,
  documentType,
  ...canvasProps
}: DocumentCanvasProps & {
  projectId: string
  documentType: HfDocumentType
}) {
  const documentQuery = useQuery(
    getProjectDocumentQueryOptions(projectId, documentType),
  )

  if (documentQuery.isLoading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2.5 text-[0.875rem] text-text-secondary">
        <Icon name="loader" size={16} className="animate-spin" />
        <span>Loading {DOCUMENT_TYPE_LABELS[documentType].toLowerCase()}…</span>
      </div>
    )
  }

  if (documentQuery.isError || !documentQuery.data) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-[0.875rem] text-status-danger">
          Could not load {DOCUMENT_TYPE_LABELS[documentType].toLowerCase()}.
        </p>
      </div>
    )
  }

  return (
    <DocumentEditorCanvas
      key={`${projectId}:${documentType}`}
      projectId={projectId}
      document={documentQuery.data}
      {...canvasProps}
    />
  )
}

function DocumentEditorCanvas({
  projectId,
  document: docRecord,
  historyOpen,
  onHistoryOpenChange,
  onSaveStatusChange,
  onAskKoliWithSelection,
  onRunKoliPreset,
}: DocumentCanvasProps & {
  projectId: string
  document: HfDocument
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const floatingToolbarRef = useRef<HTMLDivElement | null>(null)
  const moreButtonRef = useRef<HTMLButtonElement | null>(null)

  const [presetsOpen, setPresetsOpen] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)
  const [selectedQuote, setSelectedQuote] = useState("")
  const [toolbarPos, setToolbarPos] = useState<FloatingToolbarPosition | null>(
    null,
  )

  const lastSelectionKeyRef = useRef("")
  const scheduleSaveRef = useRef<(content: string) => void>(() => {})

  const [initialEditorContent] = useState(() =>
    toEditorContent(docRecord.content),
  )
  const documentDefinitions = useMemo(
    () => collectKoliDefinitions(docRecord.content),
    [docRecord.content],
  )

  const editor = useEditor({
    immediatelyRender: true,
    extensions: liveEditorExtensions,
    content: initialEditorContent.content,
    contentType: initialEditorContent.contentType,
    editorProps: {
      attributes: {
        class: "tiptap-editor-content focus:outline-none",
      },
    },
    onUpdate: ({ editor: updatedEditor }) => {
      scheduleSaveRef.current(updatedEditor.getMarkdown())
    },
  })

  const smoothScrollUntilRef = useRef(0)
  const followKoliCursor = useCallback((rect: StreamCursorRect) => {
    const scrollEl = scrollContainerRef.current
    if (!scrollEl || performance.now() < smoothScrollUntilRef.current) return
    const view = scrollEl.getBoundingClientRect()
    const isAbove = rect.top < view.top + CURSOR_VIEWPORT_MARGIN_PX / 2
    const isBelow = rect.bottom > view.bottom - CURSOR_VIEWPORT_MARGIN_PX
    if (!isAbove && !isBelow) return

    const isFar =
      rect.bottom < view.top || rect.top > view.bottom + view.height / 2
    if (isFar) {
      smoothScrollUntilRef.current = performance.now() + SMOOTH_SCROLL_SETTLE_MS
      scrollEl.scrollTo({
        top: scrollEl.scrollTop + rect.top - view.top - view.height / 3,
        behavior: "smooth",
      })
      return
    }
    scrollEl.scrollTop += isBelow
      ? rect.bottom - (view.bottom - CURSOR_VIEWPORT_MARGIN_PX)
      : rect.top - (view.top + CURSOR_VIEWPORT_MARGIN_PX / 2)
  }, [])

  const applyExternalContent = useCallback(
    (markdown: string, { animate }: { animate: boolean }) => {
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
      applyKoliContent(editor, markdown, {
        animate: animate && !prefersReducedMotion,
        onCursorMove: animate ? followKoliCursor : undefined,
      })
    },
    [editor, followKoliCursor],
  )

  const { scheduleSave, flushSave, saveStatus, replaceWithServerDocument } =
    useDocumentAutosave({
      projectId,
      docRecord,
      editor,
      applyExternalContent,
    })
  scheduleSaveRef.current = scheduleSave

  useEffect(() => {
    onSaveStatusChange?.(saveStatus)
  }, [onSaveStatusChange, saveStatus])

  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null)
  const versionsQuery = useQuery({
    ...listDocumentVersionsQueryOptions(projectId, docRecord.type),
    enabled: historyOpen || previewVersionId !== null,
  })
  const versions = versionsQuery.data
  const latestVersionId = versions?.[0]?.id ?? null
  const versionGroups = useMemo(
    () => groupDocumentVersions(versions ?? []),
    [versions],
  )
  const previewSummary = versions?.find((v) => v.id === previewVersionId)
  const previewQuery = useQuery({
    ...getDocumentVersionQueryOptions(
      projectId,
      docRecord.type,
      previewVersionId ?? "",
    ),
    enabled: previewVersionId !== null,
  })
  const restoreMutation = useMutation(
    restoreDocumentVersionMutationOptions(projectId, docRecord.type),
  )

  const handleSelectVersion = useCallback(
    (versionId: string) => {
      setPreviewVersionId(versionId === latestVersionId ? null : versionId)
    },
    [latestVersionId],
  )

  const handleMakeLatest = useCallback(async () => {
    if (!previewVersionId || restoreMutation.isPending) return
    await flushSave()
    const restored = await restoreMutation
      .mutateAsync(previewVersionId)
      .catch(() => null)
    if (!restored) return
    replaceWithServerDocument(restored)
    setPreviewVersionId(null)
  }, [flushSave, previewVersionId, replaceWithServerDocument, restoreMutation])

  useEffect(() => {
    if (previewVersionId && versions && !previewSummary) {
      setPreviewVersionId(null)
    }
  }, [previewSummary, previewVersionId, versions])

  const activeFormats = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => ({
      textStyle: currentEditor.isActive("heading"),
      bold: currentEditor.isActive("bold"),
      italic: currentEditor.isActive("italic"),
      list: currentEditor.isActive("bulletList"),
      link: currentEditor.isActive("link"),
    }),
  })

  const updateSelectionToolbar = useCallback(() => {
    const containerEl = containerRef.current
    const scrollEl = scrollContainerRef.current
    if (!containerEl || !scrollEl || editor.isDestroyed) {
      setSelectedQuote("")
      setToolbarPos(null)
      setPresetsOpen(false)
      return
    }

    const selection = readDocumentSelection(editor, scrollEl)
    if (!selection) {
      lastSelectionKeyRef.current = ""
      setSelectedQuote("")
      setToolbarPos(null)
      setPresetsOpen(false)
      setIsDismissed(false)
      return
    }

    const { from, to } = editor.state.selection
    const selectionKey = `${from}:${to}:${selection.quote}`
    if (selectionKey !== lastSelectionKeyRef.current) {
      lastSelectionKeyRef.current = selectionKey
      setIsDismissed(false)
      setPresetsOpen(false)
    }

    setSelectedQuote(selection.quote)

    const toolbarWidth =
      floatingToolbarRef.current?.offsetWidth || TOOLBAR_FALLBACK_WIDTH_PX
    const moreOffsetLeft =
      moreButtonRef.current && floatingToolbarRef.current
        ? moreButtonRef.current.offsetLeft
        : MORE_BUTTON_DEFAULT_OFFSET_X

    setToolbarPos(
      computeToolbarPosition(
        selection.anchorRect,
        containerEl.getBoundingClientRect(),
        toolbarWidth,
        moreOffsetLeft,
      ),
    )
  }, [editor])

  useEffect(() => {
    if (editor.isDestroyed) return
    const scrollEl = scrollContainerRef.current
    const handleSelectionChange = () => {
      queueMicrotask(updateSelectionToolbar)
    }

    editor.on("selectionUpdate", handleSelectionChange)
    editor.on("transaction", handleSelectionChange)
    document.addEventListener("selectionchange", handleSelectionChange)
    document.addEventListener("select", handleSelectionChange, true)
    window.addEventListener("resize", handleSelectionChange)
    scrollEl?.addEventListener("scroll", handleSelectionChange, {
      passive: true,
    })

    return () => {
      editor.off("selectionUpdate", handleSelectionChange)
      editor.off("transaction", handleSelectionChange)
      document.removeEventListener("selectionchange", handleSelectionChange)
      document.removeEventListener("select", handleSelectionChange, true)
      window.removeEventListener("resize", handleSelectionChange)
      scrollEl?.removeEventListener("scroll", handleSelectionChange)
    }
  }, [editor, updateSelectionToolbar])

  useEffect(() => {
    if (!selectedQuote || isDismissed) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      if (presetsOpen) {
        setPresetsOpen(false)
      } else {
        setIsDismissed(true)
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (floatingToolbarRef.current?.contains(target)) return
      if (presetsOpen) {
        setPresetsOpen(false)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("mousedown", handlePointerDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("mousedown", handlePointerDown)
    }
  }, [isDismissed, presetsOpen, selectedQuote])

  const buildSelectionContext =
    useCallback((): DocumentSelectionContext | null => {
      const quote =
        selectedQuote ||
        (readDocumentSelection(editor, scrollContainerRef.current)?.quote ?? "")
      if (!quote) return null
      return {
        title: DOCUMENT_TYPE_LABELS[docRecord.type],
        quote,
        documentType: docRecord.type,
      }
    }, [docRecord.type, editor, selectedQuote])

  const clearEditorSelection = useCallback(() => {
    setPresetsOpen(false)
    setIsDismissed(true)
    if (!editor.isDestroyed && !editor.state.selection.empty) {
      editor.commands.setTextSelection(editor.state.selection.to)
    }
    if (typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges()
    }
  }, [editor])

  const handleToggleHeading = useCallback(() => {
    if (editor.isActive("heading")) {
      editor.chain().focus().setParagraph().run()
    } else {
      editor.chain().focus().toggleHeading({ level: 2 }).run()
    }
  }, [editor])

  const handleToggleLink = useCallback(() => {
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run()
      return
    }
    const existingHref = editor.getAttributes("link").href as string | undefined
    const candidate = selectedQuote.trim()
    if (/^https?:\/\/\S+$/i.test(candidate)) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: candidate })
        .run()
      return
    }
    if (typeof window !== "undefined") {
      const url = window.prompt(
        "Paste or enter a link",
        existingHref ?? "https://",
      )
      if (url && url.trim()) {
        editor
          .chain()
          .focus()
          .extendMarkRange("link")
          .setLink({ href: url.trim() })
          .run()
      }
    }
  }, [editor, selectedQuote])

  const handleTriggerPreset = useCallback(
    (presetLabel: string) => {
      const context = buildSelectionContext()
      if (!context) return
      if (presetLabel === "Save your own preset") {
        onAskKoliWithSelection?.(context)
        clearEditorSelection()
        return
      }
      onRunKoliPreset?.(presetLabel, context)
      clearEditorSelection()
    },
    [
      buildSelectionContext,
      clearEditorSelection,
      onAskKoliWithSelection,
      onRunKoliPreset,
    ],
  )

  const handleAskKoli = useCallback(() => {
    const context = buildSelectionContext()
    if (!context) return
    onAskKoliWithSelection?.(context)
    clearEditorSelection()
  }, [buildSelectionContext, clearEditorSelection, onAskKoliWithSelection])

  const showSelectionToolbar =
    Boolean(selectedQuote) && !isDismissed && toolbarPos !== null

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-bg-canvas"
    >
      <div
        ref={scrollContainerRef}
        className={
          previewVersionId
            ? "hidden"
            : "min-h-0 flex-1 overflow-y-auto overscroll-none p-10"
        }
      >
        <div className="mx-auto w-full max-w-190">
          <KoliRefResolverProvider refs={documentDefinitions}>
            <EditorContent editor={editor} className={editorContentClassName} />
          </KoliRefResolverProvider>
        </div>
      </div>

      {previewVersionId ? (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-none px-10 pt-10 pb-36">
          <div className="mx-auto w-full max-w-190">
            {previewQuery.data ? (
              <DocumentVersionPreview
                key={previewQuery.data.id}
                content={previewQuery.data.content}
              />
            ) : (
              <div className="flex items-center gap-2.5 text-[0.875rem] text-text-secondary">
                <Icon name="loader" size={16} className="animate-spin" />
                <span>Opening version…</span>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {previewSummary ? (
        <div className="pointer-events-none absolute inset-x-6 bottom-6 z-30 flex justify-center">
          <VersionDock
            {...describeVersionPreview(previewSummary)}
            restoring={restoreMutation.isPending}
            onBackToLatest={() => setPreviewVersionId(null)}
            onMakeLatest={() => void handleMakeLatest()}
            className="pointer-events-auto"
          />
        </div>
      ) : null}

      {historyOpen ? (
        <VersionHistory
          groups={versionGroups}
          selectedId={previewVersionId ?? latestVersionId}
          loading={versionsQuery.isLoading}
          onSelect={handleSelectVersion}
          onClose={() => onHistoryOpenChange(false)}
          className="absolute top-2 right-2.5 z-40 max-h-[calc(100%-1rem)]"
        />
      ) : null}

      {showSelectionToolbar && !previewVersionId ? (
        <div
          ref={floatingToolbarRef}
          style={{
            top: `${toolbarPos.top / 16}rem`,
            left: `${toolbarPos.left / 16}rem`,
          }}
          onMouseDown={(event) => {
            event.preventDefault()
          }}
          className="absolute z-30"
        >
          {presetsOpen ? (
            <div
              style={{
                left: `${toolbarPos.menuLeft / 16}rem`,
              }}
              className={
                toolbarPos.menuPlacement === "above"
                  ? "absolute bottom-full z-40 mb-2"
                  : "absolute top-full z-40 mt-2"
              }
            >
              <PresetsMenu onSelectPreset={handleTriggerPreset} />
            </div>
          ) : null}

          <SelectionBar
            presetsOpen={presetsOpen}
            moreButtonRef={moreButtonRef}
            activeFormats={activeFormats}
            onTextStyle={handleToggleHeading}
            onBold={() => editor.chain().focus().toggleBold().run()}
            onItalic={() => editor.chain().focus().toggleItalic().run()}
            onList={() => editor.chain().focus().toggleBulletList().run()}
            onLink={handleToggleLink}
            onShorter={() => handleTriggerPreset("Shorter")}
            onPunchier={() => handleTriggerPreset("Punchier")}
            onMorePresets={() => setPresetsOpen((open) => !open)}
            onAskKoli={handleAskKoli}
          />
        </div>
      ) : null}
    </div>
  )
}

function DocumentVersionPreview({ content }: { content: string }) {
  const [initialContent] = useState(() => toEditorContent(content))
  const editor = useEditor({
    immediatelyRender: true,
    editable: false,
    extensions: documentEditorExtensions,
    content: initialContent.content,
    contentType: initialContent.contentType,
    editorProps: {
      attributes: {
        class: "tiptap-editor-content focus:outline-none",
        "aria-readonly": "true",
      },
    },
  })
  return <EditorContent editor={editor} className={editorContentClassName} />
}
