import { Extension } from "@tiptap/core"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
import type { Editor, JSONContent } from "@tiptap/core"
import type { EditorState } from "@tiptap/pm/state"

type StreamState = {
  id: number
  from: number
  to: number
  reveal: number
  phase: "streaming" | "settling"
} | null

type StreamMeta =
  | { type: "start"; id: number; from: number; to: number }
  | { type: "advance"; reveal: number }
  | { type: "clear"; id: number }

export type StreamCursorRect = { top: number; bottom: number }

const koliStreamKey = new PluginKey<StreamState>("koliStream")

const STREAM_FRAMES = 90
const MIN_CHARS_PER_FRAME = 2
const SETTLE_MS = 1200

const EMPTY_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
}

function cursorPosition(state: EditorState, reveal: number): number {
  const $pos = state.doc.resolve(reveal)
  if ($pos.parent.inlineContent) return reveal
  return (
    TextSelection.findFrom($pos, -1, true)?.from ??
    TextSelection.findFrom($pos, 1, true)?.from ??
    reveal
  )
}

function createCursor(): HTMLElement {
  const cursor = document.createElement("span")
  cursor.className = "koli-cursor"
  cursor.setAttribute("aria-hidden", "true")
  const label = document.createElement("span")
  label.className = "koli-cursor-label"
  label.textContent = "Koli"
  cursor.append(label)
  return cursor
}

function buildDecorations(
  state: EditorState,
  stream: NonNullable<StreamState>,
) {
  const decorations: Array<Decoration> = []
  const { from, to, reveal, phase } = stream

  if (reveal > from) {
    decorations.push(
      Decoration.inline(from, reveal, {
        class:
          phase === "settling"
            ? "koli-stream-inserted is-settling"
            : "koli-stream-inserted",
      }),
    )
  }

  if (phase !== "streaming") return decorations

  if (reveal < to) {
    state.doc.nodesBetween(reveal, to, (node, pos) => {
      const end = pos + node.nodeSize
      if (node.isBlock && pos >= reveal && end <= to) {
        decorations.push(
          Decoration.node(pos, end, { class: "koli-stream-pending" }),
        )
        return false
      }
      if (node.isTextblock) {
        const start = Math.max(reveal, pos + 1)
        const stop = Math.min(to, end - 1)
        if (stop > start) {
          decorations.push(
            Decoration.inline(start, stop, { class: "koli-stream-pending" }),
          )
        }
        return false
      }
      return true
    })
  }

  decorations.push(
    Decoration.widget(cursorPosition(state, reveal), createCursor, {
      side: 1,
      key: "koli-cursor",
      ignoreSelection: true,
    }),
  )
  return decorations
}

export const KoliStream = Extension.create({
  name: "koliStream",

  addProseMirrorPlugins() {
    return [
      new Plugin<StreamState>({
        key: koliStreamKey,
        state: {
          init: () => null,
          apply(tr, value): StreamState {
            const meta = tr.getMeta(koliStreamKey) as StreamMeta | undefined
            if (meta?.type === "start") {
              return {
                id: meta.id,
                from: meta.from,
                to: meta.to,
                reveal: meta.from,
                phase: "streaming",
              }
            }
            if (!value) return null
            if (meta?.type === "clear") {
              return meta.id === value.id ? null : value
            }
            if (tr.docChanged) {
              const from = tr.mapping.map(value.from, -1)
              const to = Math.max(from, tr.mapping.map(value.to, 1))
              return { ...value, from, to, reveal: to, phase: "settling" }
            }
            if (meta?.type === "advance" && value.phase === "streaming") {
              const reveal = Math.min(
                value.to,
                Math.max(value.reveal, meta.reveal),
              )
              return {
                ...value,
                reveal,
                phase: reveal >= value.to ? "settling" : "streaming",
              }
            }
            return value
          },
        },
        props: {
          decorations(state) {
            const stream = koliStreamKey.getState(state)
            if (!stream) return null
            return DecorationSet.create(
              state.doc,
              buildDecorations(state, stream),
            )
          },
        },
      }),
    ]
  },
})

export function markdownToDocJson(
  editor: Editor,
  markdown: string,
): JSONContent {
  if (!markdown.trim() || !editor.markdown) return EMPTY_DOC
  const json = editor.markdown.parse(markdown)
  return json.content?.length ? json : EMPTY_DOC
}

const runningStreams = new WeakMap<
  Editor,
  { frame: number | null; settle: ReturnType<typeof setTimeout> | null }
>()

function stopRunningStream(editor: Editor) {
  const running = runningStreams.get(editor)
  if (!running) return
  if (running.frame !== null) cancelAnimationFrame(running.frame)
  if (running.settle !== null) clearTimeout(running.settle)
  runningStreams.delete(editor)
}

let nextStreamId = 1

/**
 * Replaces the editor content with `markdown`, touching only the changed range.
 * With `animate`, the new text is typed in behind a Koli cursor; `onCursorMove`
 * reports the cursor's viewport rect each frame so callers can keep it in view.
 */
export function applyKoliContent(
  editor: Editor,
  markdown: string,
  options: {
    animate: boolean
    onCursorMove?: (rect: StreamCursorRect) => void
  },
) {
  if (editor.isDestroyed) return
  const { state, view } = editor
  const nextDoc = editor.schema.nodeFromJSON(
    markdownToDocJson(editor, markdown),
  )
  const prevDoc = state.doc

  const start = prevDoc.content.findDiffStart(nextDoc.content)
  if (start === null) return
  const diffEnd = prevDoc.content.findDiffEnd(nextDoc.content)
  let endA = diffEnd?.a ?? prevDoc.content.size
  let endB = diffEnd?.b ?? nextDoc.content.size
  const overlap = start - Math.min(endA, endB)
  if (overlap > 0) {
    endA += overlap
    endB += overlap
  }

  let tr = state.tr
  let from = start
  let to = endB
  try {
    tr.replace(start, endA, nextDoc.slice(start, endB))
  } catch {
    tr = state.tr
  }
  if (!tr.doc.eq(nextDoc)) {
    tr = state.tr.replaceWith(0, prevDoc.content.size, nextDoc.content)
    from = 0
    to = tr.doc.content.size
  }

  stopRunningStream(editor)
  const animate = options.animate && to > from
  const id = nextStreamId++
  tr.setMeta("addToHistory", false)
  if (animate) {
    tr.setMeta(koliStreamKey, {
      type: "start",
      id,
      from,
      to,
    } satisfies StreamMeta)
  }
  view.dispatch(tr)

  const reportCursor = () => {
    if (!options.onCursorMove || editor.isDestroyed) return
    const stream = koliStreamKey.getState(editor.state)
    const pos = stream
      ? cursorPosition(editor.state, stream.reveal)
      : Math.min(from, editor.state.doc.content.size)
    try {
      const coords = editor.view.coordsAtPos(pos)
      options.onCursorMove({ top: coords.top, bottom: coords.bottom })
    } catch {
      // Position is not rendered yet.
    }
  }

  if (!animate) {
    reportCursor()
    return
  }

  const running: {
    frame: number | null
    settle: ReturnType<typeof setTimeout> | null
  } = {
    frame: null,
    settle: null,
  }
  runningStreams.set(editor, running)
  const charsPerFrame = Math.max(
    MIN_CHARS_PER_FRAME,
    Math.ceil((to - from) / STREAM_FRAMES),
  )

  const settle = () => {
    running.frame = null
    running.settle = setTimeout(() => {
      running.settle = null
      if (runningStreams.get(editor) === running) runningStreams.delete(editor)
      if (editor.isDestroyed) return
      editor.view.dispatch(
        editor.state.tr
          .setMeta(koliStreamKey, { type: "clear", id } satisfies StreamMeta)
          .setMeta("addToHistory", false),
      )
    }, SETTLE_MS)
  }

  const tick = () => {
    if (editor.isDestroyed) return
    const stream = koliStreamKey.getState(editor.state)
    if (!stream || stream.id !== id || stream.phase !== "streaming") {
      settle()
      return
    }
    editor.view.dispatch(
      editor.state.tr
        .setMeta(koliStreamKey, {
          type: "advance",
          reveal: stream.reveal + charsPerFrame,
        } satisfies StreamMeta)
        .setMeta("addToHistory", false),
    )
    reportCursor()
    running.frame = requestAnimationFrame(tick)
  }

  reportCursor()
  running.frame = requestAnimationFrame(tick)
}
