import * as React from "react"
import { ChatCallout } from "./chat-callout"
import { ChatImage } from "./chat-image"
import { ChatTable } from "./chat-table"
import { ChatCodeBlock } from "./chat-code-block"
import { ChatHeading } from "./chat-heading"
import { extractHastText, extractReactText } from "./chat-hast"
import { ChatInlineCode } from "./chat-inline-code"
import { ChatMarkdownListItem } from "./chat-list-item"
import { ChatLink, deriveSourceLetter, extractSourceDomain } from "./chat-link"
import type { Components, ExtraProps } from "streamdown"
import type { HastNode } from "./chat-hast"
import type {
  ChatMarkdownListItemLevel,
  ChatMarkdownListItemType,
} from "./chat-list-item"

interface MarkdownListContextValue {
  type: "ul" | "ol"
  depth: number
  index: number
}

const MarkdownListContext = React.createContext<MarkdownListContextValue>({
  type: "ul",
  depth: 0,
  index: 1,
})

function extractTableFromHast(node: HastNode | undefined): {
  headers: Array<string>
  rows: Array<Array<string>>
} | null {
  if (!node || !Array.isArray(node.children)) return null

  const headers: Array<string> = []
  const rows: Array<Array<string>> = []

  for (const section of node.children) {
    if (section.tagName === "thead" && Array.isArray(section.children)) {
      const firstRow = section.children.find((r) => r.tagName === "tr")
      if (firstRow && Array.isArray(firstRow.children)) {
        for (const cell of firstRow.children) {
          if (cell.tagName === "th" || cell.tagName === "td") {
            headers.push(extractHastText(cell).trim())
          }
        }
      }
    } else if (section.tagName === "tbody" && Array.isArray(section.children)) {
      for (const tr of section.children) {
        if (tr.tagName === "tr" && Array.isArray(tr.children)) {
          const rowCells: Array<string> = []
          for (const cell of tr.children) {
            if (cell.tagName === "td" || cell.tagName === "th") {
              rowCells.push(extractHastText(cell).trim())
            }
          }
          if (rowCells.length > 0) {
            rows.push(rowCells)
          }
        }
      }
    }
  }

  if (headers.length === 0 || rows.length === 0) return null
  return { headers, rows }
}

function findTaskCheckboxInHast(node: HastNode | undefined): {
  isTask: boolean
  checked: boolean
} {
  if (!node) return { isTask: false, checked: false }

  const classNames = node.properties?.className
  const hasTaskClass = Array.isArray(classNames)
    ? classNames.includes("task-list-item")
    : typeof classNames === "string" && classNames.includes("task-list-item")

  const searchInput = (current: HastNode): HastNode | null => {
    if (
      current.tagName === "input" &&
      current.properties?.type === "checkbox"
    ) {
      return current
    }
    if (!Array.isArray(current.children)) return null
    for (const child of current.children) {
      if (child.tagName === "ul" || child.tagName === "ol") continue
      const found = searchInput(child)
      if (found) return found
    }
    return null
  }

  const inputNode = searchInput(node)
  if (!inputNode && !hasTaskClass) {
    return { isTask: false, checked: false }
  }

  const checkedProp = inputNode?.properties?.checked
  const checked = Boolean(checkedProp)
  return { isTask: true, checked }
}

function isSourceChipLink(
  href: string | undefined,
  labelText: string,
): boolean {
  if (!href) return false
  const trimmedLabel = labelText.trim()
  if (!trimmedLabel) return false
  if (/^(https?:\/\/|www\.)/i.test(trimmedLabel)) return true
  if (trimmedLabel === href.trim()) return true
  if (/^\[?\d+\]?$/.test(trimmedLabel)) return true

  const domain = extractSourceDomain(href).toLowerCase()
  const normalizedLabel = trimmedLabel
    .replace(/^(https?:\/\/)?(www\.)?/i, "")
    .replace(/\/$/, "")
    .toLowerCase()
  return normalizedLabel === domain
}

function isNestedListElement(child: React.ReactNode): boolean {
  if (!React.isValidElement<{ node?: HastNode }>(child)) return false
  const tagName = child.props.node?.tagName
  if (tagName === "ul" || tagName === "ol") return true
  return child.type === MarkdownUl || child.type === MarkdownOl
}

function stripLeadingTaskCheckbox(children: React.ReactNode): React.ReactNode {
  const arr = React.Children.toArray(children)
  let strippedLeadingSpace = false

  return arr.map((child) => {
    if (typeof child === "string" && !strippedLeadingSpace) {
      const next = child.replace(/^\s+/, "")
      if (next !== child) strippedLeadingSpace = true
      return next
    }
    if (
      React.isValidElement<{ node?: HastNode; children?: React.ReactNode }>(
        child,
      ) &&
      child.props.node?.tagName === "p"
    ) {
      return React.cloneElement(
        child,
        undefined,
        stripLeadingTaskCheckbox(child.props.children),
      )
    }
    return child
  })
}

function MarkdownH1({
  children,
}: React.JSX.IntrinsicElements["h1"] & ExtraProps) {
  return (
    <ChatHeading level="H1" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownH2({
  children,
}: React.JSX.IntrinsicElements["h2"] & ExtraProps) {
  return (
    <ChatHeading level="H2" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownH3({
  children,
}: React.JSX.IntrinsicElements["h3"] & ExtraProps) {
  return (
    <ChatHeading level="H3" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownH4({
  children,
}: React.JSX.IntrinsicElements["h4"] & ExtraProps) {
  return (
    <ChatHeading level="H4" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownH5({
  children,
}: React.JSX.IntrinsicElements["h5"] & ExtraProps) {
  return (
    <ChatHeading level="H5" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownH6({
  children,
}: React.JSX.IntrinsicElements["h6"] & ExtraProps) {
  return (
    <ChatHeading level="H6" className="max-w-none">
      {children}
    </ChatHeading>
  )
}

function MarkdownParagraph({
  children,
}: React.JSX.IntrinsicElements["p"] & ExtraProps) {
  const nonEmptyChildren = React.Children.toArray(children).filter(
    (child) => !(typeof child === "string" && child.trim() === ""),
  )

  if (
    nonEmptyChildren.length === 1 &&
    React.isValidElement(nonEmptyChildren[0])
  ) {
    const onlyChild = nonEmptyChildren[0] as React.ReactElement<{
      node?: HastNode
      "data-block"?: string
    }>
    const tag = onlyChild.props.node?.tagName
    if (tag === "img" || (tag === "code" && "data-block" in onlyChild.props)) {
      return <>{children}</>
    }
  }

  // If a paragraph consists strictly of source-chip links, lay them out in a 6px-gap flex row (Figma 257:2235)
  const allSourceChips =
    nonEmptyChildren.length > 0 &&
    nonEmptyChildren.every((child) => {
      if (
        !React.isValidElement<{
          href?: string
          node?: HastNode
          children?: React.ReactNode
        }>(child)
      ) {
        return false
      }
      if (child.props.node?.tagName !== "a" && child.type !== MarkdownLink) {
        return false
      }
      const label =
        extractHastText(child.props.node) ||
        extractReactText(child.props.children)
      return isSourceChipLink(child.props.href, label)
    })

  if (allSourceChips) {
    return (
      <div className="flex w-full min-w-0 flex-wrap items-start gap-1.5">
        {nonEmptyChildren}
      </div>
    )
  }

  return <p className="m-0 w-full min-w-0 wrap-break-word">{children}</p>
}

function MarkdownLink({
  href,
  children,
  node,
}: React.JSX.IntrinsicElements["a"] & ExtraProps) {
  const labelText = extractHastText(node) || extractReactText(children)
  if (isSourceChipLink(href, labelText)) {
    const domain = extractSourceDomain(href ?? labelText)
    return (
      <ChatLink
        state="Source chip"
        href={href}
        domain={domain}
        letter={deriveSourceLetter(domain)}
      />
    )
  }

  return (
    <ChatLink state="Default" href={href}>
      {children}
    </ChatLink>
  )
}

function MarkdownCode({
  className,
  children,
  node,
  ...props
}: React.JSX.IntrinsicElements["code"] &
  ExtraProps & { "data-block"?: string }) {
  const isBlock = "data-block" in props
  if (!isBlock) {
    return <ChatInlineCode>{children}</ChatInlineCode>
  }

  const langMatch = className?.match(/language-([^\s]+)/)
  const language = langMatch?.[1] ?? "text"
  const rawCode = (extractHastText(node) || extractReactText(children)).replace(
    /\n$/,
    "",
  )

  return (
    <ChatCodeBlock language={language} code={rawCode} className="max-w-none" />
  )
}

function MarkdownUl({
  children,
}: React.JSX.IntrinsicElements["ul"] & ExtraProps) {
  const parent = React.useContext(MarkdownListContext)
  const nextDepth = parent.depth + 1
  let itemIndex = 0

  const wrappedChildren = React.Children.map(children, (child) => {
    if (typeof child === "string" && child.trim() === "") return null
    itemIndex += 1
    return (
      <MarkdownListContext.Provider
        value={{ type: "ul", depth: nextDepth, index: itemIndex }}
      >
        {child}
      </MarkdownListContext.Provider>
    )
  })

  return (
    <ul className="m-0 flex w-full min-w-0 list-none flex-col gap-1.5 p-0">
      {wrappedChildren}
    </ul>
  )
}

function MarkdownOl({
  children,
  start,
}: React.JSX.IntrinsicElements["ol"] & ExtraProps) {
  const parent = React.useContext(MarkdownListContext)
  const nextDepth = parent.depth + 1
  const startIndex =
    typeof start === "number" && Number.isFinite(start) ? start : 1
  let offset = 0

  const wrappedChildren = React.Children.map(children, (child) => {
    if (typeof child === "string" && child.trim() === "") return null
    const currentIndex = startIndex + offset
    offset += 1
    return (
      <MarkdownListContext.Provider
        value={{ type: "ol", depth: nextDepth, index: currentIndex }}
      >
        {child}
      </MarkdownListContext.Provider>
    )
  })

  return (
    <ol className="m-0 flex w-full min-w-0 list-none flex-col gap-1.5 p-0">
      {wrappedChildren}
    </ol>
  )
}

function formatOrderedListMarker(index: number, depth: number): string {
  if (depth >= 2) {
    const letterCode = 97 + ((Math.max(1, index) - 1) % 26)
    return `${String.fromCharCode(letterCode)}.`
  }
  return `${index}.`
}

function MarkdownLi({
  children,
  node,
}: React.JSX.IntrinsicElements["li"] & ExtraProps) {
  const listCtx = React.useContext(MarkdownListContext)
  const depth = Math.max(1, listCtx.depth)
  const level: ChatMarkdownListItemLevel = depth >= 2 ? "2" : "1"
  const taskInfo = findTaskCheckboxInHast(node)

  const itemType: ChatMarkdownListItemType = taskInfo.isTask
    ? taskInfo.checked
      ? "Task done"
      : "Task open"
    : listCtx.type === "ol"
      ? "Numbered"
      : "Bullet"

  const childArray = React.Children.toArray(children)
  const inlineChildren: Array<React.ReactNode> = []
  const nestedLists: Array<React.ReactNode> = []

  for (const child of childArray) {
    if (isNestedListElement(child)) {
      nestedLists.push(child)
    } else if (!(
      typeof child === "string" &&
      child.trim() === "" &&
      inlineChildren.length === 0
    )) {
      inlineChildren.push(
        typeof child === "string" ? child.replace(/\s+$/, "") : child,
      )
    }
  }

  const cleanedInline = taskInfo.isTask
    ? stripLeadingTaskCheckbox(inlineChildren)
    : inlineChildren

  return (
    <li className="flex w-full min-w-0 list-none flex-col gap-1.5">
      <ChatMarkdownListItem
        type={itemType}
        level={level}
        marker={
          itemType === "Numbered"
            ? formatOrderedListMarker(listCtx.index, depth)
            : undefined
        }
        className="max-w-none"
      >
        {cleanedInline}
      </ChatMarkdownListItem>
      {nestedLists}
    </li>
  )
}

function MarkdownInput(
  props: React.JSX.IntrinsicElements["input"] & ExtraProps,
) {
  if (props.type === "checkbox") {
    return null
  }
  return <input {...props} />
}

function MarkdownBlockquote({
  children,
}: React.JSX.IntrinsicElements["blockquote"] & ExtraProps) {
  return <ChatCallout className="max-w-none">{children}</ChatCallout>
}

function MarkdownTable({
  node,
  children,
}: React.JSX.IntrinsicElements["table"] & ExtraProps) {
  const parsed = extractTableFromHast(node)
  if (!parsed) {
    return (
      <div className="w-full min-w-0 overflow-x-auto rounded-[0.75rem] border border-border-subtle bg-surface-hover">
        <table className="w-full border-collapse text-left text-[0.8125rem] leading-4.5">
          {children}
        </table>
      </div>
    )
  }

  const columns = parsed.headers.map((header, idx) => ({
    key: `col-${idx}`,
    header,
    widthClass:
      idx === 0 && parsed.headers.length >= 3
        ? "w-14 shrink-0"
        : idx === 1 && parsed.headers.length >= 3
          ? "w-24 shrink-0"
          : idx === 0 && parsed.headers.length === 2
            ? "w-24 shrink-0"
            : "w-32 min-w-32 shrink-0 grow",
  }))

  return (
    <ChatTable columns={columns} rows={parsed.rows} className="max-w-none" />
  )
}

function MarkdownImage({
  src,
  alt,
}: React.JSX.IntrinsicElements["img"] & ExtraProps) {
  const resolvedSrc = typeof src === "string" ? src : undefined
  const resolvedCaption = alt?.trim() ?? ""
  return (
    <ChatImage
      src={resolvedSrc}
      caption={resolvedCaption}
      showCaption={resolvedCaption.length > 0}
    />
  )
}

function MarkdownStrong({
  children,
}: React.JSX.IntrinsicElements["strong"] & ExtraProps) {
  return <strong className="font-medium text-text-primary">{children}</strong>
}

function MarkdownHr() {
  return <hr className="my-1 h-px w-full border-0 bg-border-subtle" />
}

export const defaultChatMarkdownComponents: Components = {
  h1: MarkdownH1,
  h2: MarkdownH2,
  h3: MarkdownH3,
  h4: MarkdownH4,
  h5: MarkdownH5,
  h6: MarkdownH6,
  p: MarkdownParagraph,
  a: MarkdownLink,
  code: MarkdownCode,
  ul: MarkdownUl,
  ol: MarkdownOl,
  li: MarkdownLi,
  input: MarkdownInput,
  blockquote: MarkdownBlockquote,
  table: MarkdownTable,
  img: MarkdownImage,
  strong: MarkdownStrong,
  hr: MarkdownHr,
}
