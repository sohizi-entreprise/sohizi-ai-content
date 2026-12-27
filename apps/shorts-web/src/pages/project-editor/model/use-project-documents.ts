import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { TextSelection } from "@tiptap/pm/state"
import type { Editor } from "@tiptap/react"
import type { ProjectSidebarItem } from "@sohizi/ui-v2"
import type {
  HfDocumentSummary,
  HfDocumentType,
  HfProjectBundle,
} from "@/shared/api"
import { listProjectDocumentsQueryOptions } from "@/shared/api"
import { formatRelativeTime } from "@/shared/lib"

export const DOCUMENT_TYPE_LABELS: Record<HfDocumentType, string> = {
  brief: "Brief",
  research: "Research",
  script: "Script",
  plan: "Plan",
  storyboard: "Storyboard",
  review: "Review",
}

export interface DocumentSelectionContext {
  title: string
  quote: string
  documentType: HfDocumentType
}

export type SelectionAnchorRect = {
  top: number
  bottom: number
  centerX: number
}

export type FloatingToolbarPosition = {
  top: number
  left: number
  menuLeft: number
  menuPlacement: "above" | "below"
}

const TOOLBAR_HEIGHT_PX = 48
const PRESETS_MENU_WIDTH_PX = 248
const PRESETS_MENU_HEIGHT_PX = 243
const SELECTION_GAP_PX = 8
const CONTAINER_EDGE_PADDING_PX = 16

function formatDocumentMeta(doc: HfDocumentSummary): string {
  return formatRelativeTime(
    doc.updatedAt || doc.createdAt || new Date().toISOString(),
  )
}

export function useProjectDocuments(input: {
  projectId: string
  bundleData: HfProjectBundle | undefined
  activeDocumentType?: HfDocumentType | null
  onSelectDocument?: (type: HfDocumentType) => void
}) {
  const { projectId, bundleData, activeDocumentType, onSelectDocument } = input
  const documentsQuery = useQuery(listProjectDocumentsQueryOptions(projectId))

  const documents = useMemo<Array<HfDocumentSummary>>(() => {
    if (documentsQuery.data) return documentsQuery.data
    if (bundleData?.documents) return bundleData.documents
    if (bundleData?.brief) {
      const { content: _content, ...briefSummary } = bundleData.brief
      return [briefSummary]
    }
    return []
  }, [documentsQuery.data, bundleData?.documents, bundleData?.brief])

  const sidebarDocuments: Array<ProjectSidebarItem> = useMemo(
    () =>
      documents.map((doc) => ({
        id: doc.type,
        label: DOCUMENT_TYPE_LABELS[doc.type],
        meta: formatDocumentMeta(doc),
        updatedAt: doc.updatedAt || doc.createdAt,
        active: activeDocumentType === doc.type,
        onSelect: () => onSelectDocument?.(doc.type),
      })),
    [documents, activeDocumentType, onSelectDocument],
  )

  return {
    documents,
    sidebarDocuments,
    isLoading: documentsQuery.isLoading,
  }
}

export function readDocumentSelection(
  editor: Editor,
  containerEl: HTMLElement | null,
): { quote: string; anchorRect: SelectionAnchorRect | null } | null {
  if (typeof window !== "undefined" && containerEl) {
    const activeEl = document.activeElement
    if (
      (activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement) &&
      containerEl.contains(activeEl)
    ) {
      const start = activeEl.selectionStart
      const end = activeEl.selectionEnd
      if (typeof start === "number" && typeof end === "number" && start < end) {
        const quote = activeEl.value.slice(start, end).trim()
        if (quote) {
          const rect = activeEl.getBoundingClientRect()
          return {
            quote,
            anchorRect: {
              top: rect.top,
              bottom: rect.bottom,
              centerX: (rect.left + rect.right) / 2,
            },
          }
        }
      }
    }

    const domSelection = window.getSelection()
    if (
      domSelection &&
      domSelection.rangeCount > 0 &&
      !domSelection.isCollapsed
    ) {
      const range = domSelection.getRangeAt(0)
      const commonNode =
        range.commonAncestorContainer instanceof Element
          ? range.commonAncestorContainer
          : range.commonAncestorContainer.parentElement
      if (commonNode && containerEl.contains(commonNode)) {
        const quote = domSelection.toString().trim()
        if (quote) {
          const clientRects = Array.from(range.getClientRects()).filter(
            (r) => r.width > 0 || r.height > 0,
          )
          const boundingRect = range.getBoundingClientRect()
          const firstRect = clientRects[0] ?? boundingRect
          return {
            quote,
            anchorRect:
              boundingRect.width > 0 || boundingRect.height > 0
                ? {
                    top: firstRect.top,
                    bottom: boundingRect.bottom,
                    centerX: (firstRect.left + firstRect.right) / 2,
                  }
                : null,
          }
        }
      }
    }
  }

  // ProseMirror keeps its selection after blur, and node selections are not text.
  const editorSelection = editor.isDestroyed ? null : editor.state.selection
  if (
    editorSelection instanceof TextSelection &&
    !editorSelection.empty &&
    editor.isFocused
  ) {
    const { from, to } = editorSelection
    const quote = editor.state.doc.textBetween(from, to, " ").trim()
    if (quote) {
      try {
        const startCoords = editor.view.coordsAtPos(from)
        const endCoords = editor.view.coordsAtPos(to)
        return {
          quote,
          anchorRect: {
            top: Math.min(startCoords.top, endCoords.top),
            bottom: Math.max(startCoords.bottom, endCoords.bottom),
            centerX: (startCoords.left + endCoords.right) / 2,
          },
        }
      } catch {
        return { quote, anchorRect: null }
      }
    }
  }

  return null
}

export function computeToolbarPosition(
  anchorRect: SelectionAnchorRect | null,
  containerRect: DOMRect,
  toolbarWidth: number,
  moreOffsetLeft: number,
): FloatingToolbarPosition {
  const rawCenterX = anchorRect
    ? anchorRect.centerX - containerRect.left
    : containerRect.width / 2
  const maxLeft = Math.max(
    CONTAINER_EDGE_PADDING_PX,
    containerRect.width - toolbarWidth - CONTAINER_EDGE_PADDING_PX,
  )
  const left = Math.min(
    Math.max(CONTAINER_EDGE_PADDING_PX, rawCenterX - toolbarWidth / 2),
    maxLeft,
  )

  let top = CONTAINER_EDGE_PADDING_PX
  if (anchorRect) {
    const aboveTop =
      anchorRect.top - containerRect.top - TOOLBAR_HEIGHT_PX - SELECTION_GAP_PX
    const belowTop = anchorRect.bottom - containerRect.top + SELECTION_GAP_PX
    top =
      aboveTop >= CONTAINER_EDGE_PADDING_PX
        ? aboveTop
        : Math.min(
            belowTop,
            Math.max(
              CONTAINER_EDGE_PADDING_PX,
              containerRect.height -
                TOOLBAR_HEIGHT_PX -
                CONTAINER_EDGE_PADDING_PX,
            ),
          )
  }

  const maxMenuLeft = Math.max(
    0,
    containerRect.width -
      left -
      PRESETS_MENU_WIDTH_PX -
      CONTAINER_EDGE_PADDING_PX,
  )
  const menuLeft = Math.min(Math.max(0, moreOffsetLeft), maxMenuLeft)
  const menuPlacement: "above" | "below" =
    top >= PRESETS_MENU_HEIGHT_PX + SELECTION_GAP_PX ? "above" : "below"

  return {
    top: Math.round(top),
    left: Math.round(left),
    menuLeft: Math.round(menuLeft),
    menuPlacement,
  }
}
