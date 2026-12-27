import StarterKit from "@tiptap/starter-kit"
import Placeholder from "@tiptap/extension-placeholder"
import TextAlign from "@tiptap/extension-text-align"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { Image } from "@tiptap/extension-image"
import { TableKit } from "@tiptap/extension-table"
import { Highlight } from "@tiptap/extension-highlight"
import Link from "@tiptap/extension-link"
import { Markdown } from "@tiptap/markdown"
import { koliMarkdownNodes } from "../ui/koli-nodes"
import { DocumentTypographyDecorations } from "./document-typography"
import { MarkdownTextAlign } from "./markdown-text-align"
import type { JSONContent } from "@tiptap/react"

const MAX_CHARACTER_COUNT = 200_000

const EMPTY_EDITOR_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
}

export function toEditorContent(markdown: string): {
  content: string | JSONContent
  contentType?: "markdown"
} {
  const sliced = markdown.slice(0, MAX_CHARACTER_COUNT)
  if (!sliced.trim()) {
    return { content: EMPTY_EDITOR_DOC }
  }
  return {
    content: sliced,
    contentType: "markdown",
  }
}

export const documentEditorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: false,
  }),
  Link.configure({
    openOnClick: false,
    HTMLAttributes: {
      rel: "noopener noreferrer",
    },
  }),
  Placeholder.configure({
    showOnlyCurrent: true,
    includeChildren: false,
    emptyNodeClass: ({ hasAnchor }) => (hasAnchor ? "is-empty" : ""),
    placeholder: ({ node, hasAnchor }) => {
      if (!hasAnchor || node.type.name !== "paragraph") return ""
      return "Write something…"
    },
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: {
      checkboxLabel: (_node, checked) =>
        checked ? "Mark task as incomplete" : "Mark task as complete",
    },
  }),
  Image.configure({
    allowBase64: true,
    inline: false,
  }),
  TableKit.configure({
    table: {
      resizable: true,
      renderWrapper: true,
      lastColumnResizable: false,
    },
  }),
  TextAlign.configure({
    types: ["heading", "paragraph"],
  }),
  Highlight.configure({
    HTMLAttributes: {
      class: "text-highlight",
    },
  }),
  DocumentTypographyDecorations,
  MarkdownTextAlign,
  ...koliMarkdownNodes,
  Markdown.configure({
    markedOptions: {
      gfm: true,
    },
  }),
]
