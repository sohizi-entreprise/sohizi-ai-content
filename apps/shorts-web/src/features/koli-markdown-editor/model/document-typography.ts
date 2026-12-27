import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

const VOICE_TAG_INLINE_REGEX = /\[[^\]\r\n]{2,80}\]/g
const VOICE_TAG_LINE_REGEX = /^\[[^\]\r\n]{2,80}\]$/

const DOCUMENT_TYPOGRAPHY_PLUGIN_KEY = new PluginKey(
  "documentTypographyDecorations",
)

export const DocumentTypographyDecorations = Extension.create({
  name: "documentTypographyDecorations",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: DOCUMENT_TYPOGRAPHY_PLUGIN_KEY,
        props: {
          decorations(state) {
            const decorations: Array<Decoration> = []
            let prevNodeWasH1 = false

            state.doc.forEach((node, offset) => {
              if (node.type.name === "heading" && node.attrs.level === 1) {
                prevNodeWasH1 = true
                return
              }

              if (node.type.name === "paragraph") {
                const text = node.textContent.trim()

                if (
                  prevNodeWasH1 &&
                  text.length > 0 &&
                  text.length <= 140 &&
                  text.includes("·")
                ) {
                  decorations.push(
                    Decoration.node(offset, offset + node.nodeSize, {
                      class: "tiptap-doc-subtitle",
                    }),
                  )
                }

                if (VOICE_TAG_LINE_REGEX.test(text)) {
                  decorations.push(
                    Decoration.node(offset, offset + node.nodeSize, {
                      class: "tiptap-voice-tag-line",
                    }),
                  )
                }
              }

              prevNodeWasH1 = false
            })

            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return
              VOICE_TAG_INLINE_REGEX.lastIndex = 0
              let match: RegExpExecArray | null
              while (
                (match = VOICE_TAG_INLINE_REGEX.exec(node.text)) !== null
              ) {
                decorations.push(
                  Decoration.inline(
                    pos + match.index,
                    pos + match.index + match[0].length,
                    { class: "tiptap-voice-tag" },
                  ),
                )
              }
            })

            return DecorationSet.create(state.doc, decorations)
          },
        },
      }),
    ]
  },
})
