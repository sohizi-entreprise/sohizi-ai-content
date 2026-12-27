import * as React from "react"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"

const DEFAULT_SHORT_CODE = `// Scene timing for the bakery video
const scenes = [
  { start: 0, end: 18, title: "The oven" },
  { start: 18, end: 36, title: "The spread" },
  { start: 36, end: 54, title: "The escape" },
];

export default scenes;`

const DEFAULT_LONG_CODE = `// Scene timing for the bakery video
const scenes = [
  { start: 0, end: 18, title: "The oven" },
  { start: 18, end: 36, title: "The spread" },
  { start: 36, end: 54, title: "The escape" },
];

export default scenes;

export function sceneAt(seconds) {
  return scenes.find((s) => seconds < s.end);
}`

const CODE_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "export",
  "default",
  "import",
  "from",
  "as",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "break",
  "continue",
  "new",
  "class",
  "extends",
  "async",
  "await",
  "try",
  "catch",
  "finally",
  "throw",
  "typeof",
  "instanceof",
  "in",
  "of",
  "type",
  "interface",
  "true",
  "false",
  "null",
  "undefined",
  "def",
  "fn",
  "pub",
  "struct",
  "enum",
  "impl",
  "match",
])

const CODE_TOKEN_REGEX =
  /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b(?=\s*\()|\b[A-Za-z_$][\w$]*\b)/gm

function highlightCodeLine(line: string): React.ReactNode {
  if (!line) return "\u200B"
  const trimmed = line.trimStart()
  if (trimmed.startsWith("//") || trimmed.startsWith("#")) {
    return <span className="text-text-tertiary">{line}</span>
  }

  const parts: Array<React.ReactNode> = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  CODE_TOKEN_REGEX.lastIndex = 0
  while ((match = CODE_TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index))
    }

    const token = match[0]
    const nextChar = line[match.index + token.length]
    const key = `${match.index}-${token}`

    if (token.startsWith("//") || token.startsWith("#")) {
      parts.push(
        <span key={key} className="text-text-tertiary">
          {token}
        </span>,
      )
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith("`")
    ) {
      parts.push(
        <span key={key} className="text-visual-still">
          {token}
        </span>,
      )
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={key} className="text-fire-400">
          {token}
        </span>,
      )
    } else if (CODE_KEYWORDS.has(token)) {
      parts.push(
        <span key={key} className="text-fire-300">
          {token}
        </span>,
      )
    } else if (nextChar === "(") {
      parts.push(
        <span key={key} className="text-text-primary">
          {token}
        </span>,
      )
    } else {
      parts.push(token)
    }

    lastIndex = match.index + token.length
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex))
  }

  return parts
}

export type ChatCodeBlockState = "Default" | "Copied" | "Long"

export interface ChatCodeBlockProps extends React.HTMLAttributes<HTMLDivElement> {
  language?: string
  state?: ChatCodeBlockState
  code?: string
  foldThreshold?: number
  showAllLabel?: string
  onCopy?: () => void
}

export function ChatCodeBlock({
  className,
  language = "javascript",
  state = "Default",
  code,
  foldThreshold = 8,
  showAllLabel,
  onCopy,
  ...props
}: ChatCodeBlockProps) {
  const [copied, setCopied] = React.useState(false)
  const [expanded, setExpanded] = React.useState(false)

  const resolvedCode =
    code ?? (state === "Long" ? DEFAULT_LONG_CODE : DEFAULT_SHORT_CODE)
  const normalizedCode = resolvedCode.replace(/\n$/, "")
  const lines = React.useMemo(
    () => normalizedCode.split("\n"),
    [normalizedCode],
  )

  const hasOverflow = state === "Long" || lines.length > foldThreshold
  const isFolded = hasOverflow && !expanded
  const isCopied = state === "Copied" || copied

  const resolvedShowAllLabel =
    showAllLabel ??
    (state === "Long" && code === undefined
      ? "Show all 13 lines"
      : `Show all ${lines.length} lines`)

  const handleCopy = () => {
    onCopy?.()
    if (typeof navigator !== "undefined") {
      void navigator.clipboard.writeText(normalizedCode)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div
      className={cn(
        "flex w-full max-w-85 min-w-0 flex-col items-start overflow-hidden rounded-[0.75rem] border border-border-subtle bg-bg-void",
        className,
      )}
      {...props}
    >
      <div className="flex w-full shrink-0 items-center border-b border-border-subtle bg-surface-hover py-0.5 pr-1 pl-3">
        <span className="min-w-0 flex-1 truncate font-mono text-[0.6875rem] leading-4 font-normal text-text-tertiary">
          {language || "text"}
        </span>
        {isCopied ? (
          <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap text-text-secondary">
            Copied
          </span>
        ) : null}
        <IconButton
          variant="Ghost"
          size="S"
          iconName={isCopied ? "check" : "copy"}
          label={isCopied ? "Copied" : "Copy code"}
          onClick={handleCopy}
        />
      </div>

      <div className="relative w-full min-w-0">
        <div
          className={cn(
            "flex w-full min-w-0 items-start overflow-x-auto pt-3",
            isFolded ? "h-44 overflow-y-hidden" : "pb-3.5",
          )}
        >
          <pre className="m-0 min-w-full shrink-0 px-3.5 font-mono text-[0.78125rem] leading-5 font-normal whitespace-pre text-text-secondary">
            <code>
              {lines.map((line, idx) => (
                <div key={idx} className="leading-5 whitespace-pre">
                  {highlightCodeLine(line)}
                </div>
              ))}
            </code>
          </pre>
        </div>

        {isFolded ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-b from-bg-void/0 to-bg-void"
          />
        ) : null}
      </div>

      {hasOverflow ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full cursor-pointer items-center gap-1 pt-1.5 pr-3.5 pb-2.5 pl-3.5 text-left text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary transition-colors hover:text-text-primary"
        >
          <span className="truncate">
            {expanded ? "Show less" : resolvedShowAllLabel}
          </span>
          <Icon
            name={expanded ? "chevron-up" : "chevron-down"}
            size={12}
            className="shrink-0 text-text-secondary"
          />
        </button>
      ) : null}
    </div>
  )
}
