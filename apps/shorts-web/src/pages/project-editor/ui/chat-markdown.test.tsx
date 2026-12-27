import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"
import {
  ChatCodeBlock,
  ChatHeading,
  ChatInlineCode,
  ChatLink,
  ChatMarkdownListItem,
  ChatMarkdownSpecimen,
  ChatTable,
  Conversation,
  ConversationContent,
  DocumentToolbar,
  KoliMessage,
  PRESET_MENU_ITEMS,
  PresetsMenu,
  SelectionBar,
  SourceTile,
  deriveSourceLetter,
  extractSourceDomain,
} from "@sohizi/ui-v2"
import { computeToolbarPosition } from "../model/use-project-documents"

describe("Koli chat markdown components", () => {
  it("renders ChatHeading H1 through H6 with design-system typography and spacing", () => {
    const h1 = renderToStaticMarkup(
      <ChatHeading level="H1" text="Heading one" />,
    )
    const h2 = renderToStaticMarkup(
      <ChatHeading level="H2" text="Heading two" />,
    )
    const h6 = renderToStaticMarkup(<ChatHeading level="H6" text="Sources" />)

    expect(h1).toContain("<h1")
    expect(h1).toContain("pt-2")
    expect(h1).toContain("text-[1.25rem]")
    expect(h2).toContain("<h2")
    expect(h2).toContain("text-[1rem]")
    expect(h6).toContain("<h6")
    expect(h6).toContain("uppercase")
    expect(h6).toContain("font-mono")
  })

  it("extracts source domains and platform letters for SourceTile and ChatLink", () => {
    expect(extractSourceDomain("https://www.museumoflondon.org.uk/fire")).toBe(
      "museumoflondon.org.uk",
    )
    expect(deriveSourceLetter("https://www.youtube.com/watch?v=123")).toBe("YT")
    expect(deriveSourceLetter("https://www.tiktok.com/@creator")).toBe("TT")
    expect(deriveSourceLetter("https://www.instagram.com/p/123")).toBe("IG")
    expect(deriveSourceLetter("https://x.com/sohizi")).toBe("X")
    expect(deriveSourceLetter("https://www.reddit.com/r/history")).toBe("R")
    expect(deriveSourceLetter("https://britannica.com/event/fire")).toBe("B")

    const chipHtml = renderToStaticMarkup(
      <ChatLink state="Source chip" domain="museumoflondon.org.uk" />,
    )
    expect(chipHtml).toContain("museumoflondon.org.uk")
    expect(chipHtml).toContain(">M<")

    const tileHtml = renderToStaticMarkup(<SourceTile letter="YT" />)
    expect(tileHtml).toContain(">YT<")
  })

  it("renders ChatInlineCode, ChatMarkdownListItem variants, and ChatCodeBlock states", () => {
    const inlineCodeHtml = renderToStaticMarkup(
      <ChatInlineCode text="script.md" />,
    )
    expect(inlineCodeHtml).toContain("<code")
    expect(inlineCodeHtml).toContain("script.md")

    const level2Bullet = renderToStaticMarkup(
      <ChatMarkdownListItem
        type="Bullet"
        level="2"
        text="9:16 for Reels and TikTok"
      />,
    )
    expect(level2Bullet).toContain("pl-5.5")
    expect(level2Bullet).toContain('r="1.5"')

    const level2Numbered = renderToStaticMarkup(
      <ChatMarkdownListItem type="Numbered" level="2" text="Nested item" />,
    )
    expect(level2Numbered).toContain(">a.<")

    const taskDone = renderToStaticMarkup(
      <ChatMarkdownListItem
        type="Task done"
        level="1"
        task="Approve the script"
      />,
    )
    expect(taskDone).toContain("text-text-tertiary")
    expect(taskDone).toContain("Approve the script")

    const copiedBlock = renderToStaticMarkup(<ChatCodeBlock state="Copied" />)
    expect(copiedBlock).toContain("Copied")

    const longBlock = renderToStaticMarkup(<ChatCodeBlock state="Long" />)
    expect(longBlock).toContain("Show all 13 lines")
    expect(longBlock).toContain("h-44")
  })

  it("renders full markdown inside KoliMessage and ChatMarkdownSpecimen using the Figma primitives", () => {
    const specimenHtml = renderToStaticMarkup(<ChatMarkdownSpecimen />)
    expect(specimenHtml).toContain(
      "The Pudding Lane fire, told from the baker&#x27;s side",
    )
    expect(specimenHtml).toContain("museumoflondon.org.uk")
    expect(specimenHtml).toContain("britannica.com")
    expect(specimenHtml).toContain("script.md")
    expect(specimenHtml).toContain("9:16 for Reels and TikTok")
    expect(specimenHtml).toContain("Approve the script")
    expect(specimenHtml).toContain("Scene timing")

    const messageHtml = renderToStaticMarkup(
      <KoliMessage
        message={`## Plan\n\nSee [Museum of London](https://museumoflondon.org.uk) and \`timeline.json\`.\n\n- First step\n  - Sub step\n- [x] Done task\n\n1. Scene one\n   1. Shot a`}
      />,
    )
    expect(messageHtml).toContain("<h2")
    expect(messageHtml).toContain("timeline.json")
    expect(messageHtml).toContain(">1.<")
    expect(messageHtml).toContain(">a.<")
  })

  it("wraps long inline code and keeps horizontal scrolling scoped to tables and code blocks", () => {
    const inlineCodeHtml = renderToStaticMarkup(
      <ChatInlineCode text="upload.wikimedia.org/.../Masutatsu_Oyama_karate.jpg" />,
    )
    expect(inlineCodeHtml).toContain("wrap-anywhere")
    expect(inlineCodeHtml).not.toContain("whitespace-nowrap")

    const tableHtml = renderToStaticMarkup(
      <ChatTable
        columns={[
          { key: "time", header: "Time" },
          { key: "vo", header: "VO" },
          { key: "onScreen", header: "On-screen" },
          { key: "visual", header: "Visual" },
        ]}
        rows={[["0-2.5s", "Born in Korea", "1923", "Archival portrait"]]}
      />,
    )
    expect(tableHtml).toContain("overflow-x-auto")
    expect(tableHtml).toContain("min-w-max")

    const conversationHtml = renderToStaticMarkup(
      <Conversation>
        <ConversationContent>
          <KoliMessage
            message={`\`upload.wikimedia.org/.../Masutatsu_Oyama_karate.jpg\`\n\n![Portrait](https://example.com/portrait.jpg)\n\n\`\`\`js\nconst x = 1;\n\`\`\`\n\n| A | B | C | D |\n| - | - | - | - |\n| 1 | 2 | 3 | 4 |`}
          />
        </ConversationContent>
      </Conversation>,
    )
    expect(conversationHtml).toContain("overflow-x-hidden")
    expect(conversationHtml).toContain("max-w-85")
  })

  it("renders SelectionBar, DocumentToolbar, and PresetsMenu matching Figma nodes 61:1251, 61:1252, and 61:1253", () => {
    const closedBarHtml = renderToStaticMarkup(
      <SelectionBar
        presetsOpen={false}
        activeFormats={{ bold: true, italic: false }}
      />,
    )
    expect(closedBarHtml).toContain('role="toolbar"')
    expect(closedBarHtml).toContain("bg-surface-glass-strong")
    expect(closedBarHtml).toContain("backdrop-blur-md")
    expect(closedBarHtml).toContain("shadow-(--shadow-glass-thin)")
    expect(closedBarHtml).not.toContain("glass-thick")
    expect(closedBarHtml).toContain("h-12")
    expect(closedBarHtml).toContain('aria-label="Text style"')
    expect(closedBarHtml).toContain('aria-label="Bold"')
    expect(closedBarHtml).toContain('aria-label="Italic"')
    expect(closedBarHtml).toContain('aria-label="List"')
    expect(closedBarHtml).toContain('aria-label="Link"')
    expect(closedBarHtml).toContain(">Shorter<")
    expect(closedBarHtml).toContain(">Punchier<")
    expect(closedBarHtml).toContain(">More<")
    expect(closedBarHtml).toContain('aria-expanded="false"')
    expect(closedBarHtml).toContain(">Ask Koli<")

    const openBarHtml = renderToStaticMarkup(<SelectionBar presetsOpen />)
    expect(openBarHtml).toContain('aria-expanded="true"')
    expect(openBarHtml).toContain("bg-surface-selected text-text-primary")

    const docToolbarHtml = renderToStaticMarkup(<DocumentToolbar />)
    expect(docToolbarHtml).toContain('aria-label="Text style"')
    expect(docToolbarHtml).toContain('aria-label="Bold"')
    expect(docToolbarHtml).toContain('aria-label="Italic"')
    expect(docToolbarHtml).toContain('aria-label="List"')
    expect(docToolbarHtml).toContain('aria-label="Link"')
    expect(docToolbarHtml).toContain(">Shorter<")
    expect(docToolbarHtml).toContain(">Punchier<")
    expect(docToolbarHtml).toContain(">Ask Koli<")

    const presetsMenuHtml = renderToStaticMarkup(<PresetsMenu />)
    expect(presetsMenuHtml).toContain('role="menu"')
    expect(presetsMenuHtml).toContain("w-62")
    expect(presetsMenuHtml).toContain("Simpler words")
    expect(presetsMenuHtml).toContain("More tension")
    expect(presetsMenuHtml).toContain("Easier to say aloud")
    expect(presetsMenuHtml).toContain("Check this fact")
    expect(presetsMenuHtml).toContain("Suggest a picture")
    expect(presetsMenuHtml).toContain("Save your own preset")
    expect(PRESET_MENU_ITEMS.map((i) => i.icon)).toEqual([
      "type",
      "wand-sparkles",
      "volume-2",
      "search",
      "image",
    ])
  })

  it("defines Figma document typography scale in document-editor.css", () => {
    const cssPath = resolve(
      import.meta.dir,
      "../../../features/koli-markdown-editor/ui/document-editor.css",
    )
    const css = readFileSync(cssPath, "utf8")

    // body/lg: 17px (1.0625rem) / 27px (1.6875rem), weight 400
    expect(css).toContain("font-size: 1.0625rem;")
    expect(css).toContain("line-height: 1.6875rem;")
    // heading/lg: 28px (1.75rem) / 34px (2.125rem), weight 400, -0.02em
    expect(css).toContain("font-size: 1.75rem;")
    expect(css).toContain("line-height: 2.125rem;")
    expect(css).toContain("letter-spacing: -0.02em;")
    // heading/md: 20px (1.25rem) / 26px (1.625rem), weight 500, -0.012em
    expect(css).toContain("font-size: 1.25rem;")
    expect(css).toContain("line-height: 1.625rem;")
    expect(css).toContain("letter-spacing: -0.012em;")
    // heading/sm: 16px (1rem) / 22px (1.375rem), weight 500, -0.005em
    expect(css).toContain("line-height: 1.375rem;")
    expect(css).toContain("letter-spacing: -0.005em;")
    // mono/md voice tags: 13px (0.8125rem) / 18px (1.125rem), --text-fire
    expect(css).toContain(".tiptap-editor-content .tiptap-voice-tag")
    expect(css).toContain("color: var(--text-fire);")
  })

  it("positions the floating SelectionBar 8px above selected text and opens PresetsMenu upward from More", () => {
    const containerRect = {
      top: 64,
      bottom: 884,
      left: 580,
      right: 1440,
      width: 860,
      height: 820,
      x: 580,
      y: 64,
      toJSON: () => ({}),
    } as DOMRect

    // Selection at top=494 (430px inside container), centerX=1093 (513px inside container)
    const pos = computeToolbarPosition(
      { top: 494, bottom: 548, centerX: 1093 },
      containerRect,
      514,
      340,
    )
    // 430 - 48 (toolbar height) - 8 (gap) = 374
    expect(pos.top).toBe(374)
    // 513 - 514/2 = 256
    expect(pos.left).toBe(256)
    // More button offset 340 -> 256 + 340 = 596 (596 + 248 = 844 <= 860 - 16)
    expect(pos.menuLeft).toBe(340)
    expect(pos.menuPlacement).toBe("above")

    // When selection is near the very top of the container, toolbar flips 8px below selection
    const flippedPos = computeToolbarPosition(
      { top: 80, bottom: 107, centerX: 1093 },
      containerRect,
      514,
      340,
    )
    expect(flippedPos.top).toBe(107 - 64 + 8)
    expect(flippedPos.menuPlacement).toBe("below")
  })
})
