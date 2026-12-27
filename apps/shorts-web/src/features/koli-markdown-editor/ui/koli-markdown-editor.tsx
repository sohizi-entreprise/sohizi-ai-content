import { EditorContent, useEditor } from "@tiptap/react"
import { useState } from "react"
import {
  documentEditorExtensions,
  toEditorContent,
} from "../model/editor-extensions"
import "./document-editor.css"

/** A standalone Koli markdown editor; the project editor builds its own. */
export function KoliMarkdownEditor({
  markdown,
  editable = true,
  onMarkdownChange,
  className,
}: {
  markdown: string
  editable?: boolean
  onMarkdownChange?: (markdown: string) => void
  className?: string
}) {
  const [initialContent] = useState(() => toEditorContent(markdown))
  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: documentEditorExtensions,
    content: initialContent.content,
    contentType: initialContent.contentType,
    editorProps: {
      attributes: {
        class: "tiptap-editor-content focus:outline-none",
      },
    },
    onUpdate: ({ editor: updated }) => {
      onMarkdownChange?.(updated.getMarkdown())
    },
  })

  return <EditorContent editor={editor} className={className} />
}
