import { cjk } from "@streamdown/cjk"
import { code } from "@streamdown/code"
import { math } from "@streamdown/math"
import { mermaid } from "@streamdown/mermaid"
import * as React from "react"
import remarkDirective from "remark-directive"
import { Streamdown, defaultRemarkPlugins } from "streamdown"
import {
  KOLI_ALLOWED_TAGS,
  koliChatMarkdownComponents,
  splitKoliMarkdownBlocks,
} from "./koli-markdown/chat-components"
import {
  KoliRefResolverProvider,
  collectKoliDefinitions,
} from "./koli-markdown/ref-context"
import { remarkKoli, stripKoliFrontmatter } from "./koli-markdown/remark-koli"
import {
  DEFAULT_CHAT_MARKDOWN_SPECIMEN,
  defaultChatMarkdownComponents,
} from "./chat-markdown"
import { cn } from "./lib/utils"

export type MessageResponseProps = React.ComponentProps<typeof Streamdown>

const streamdownPlugins = { cjk, code, math, mermaid }

const koliRemarkPlugins = [
  ...Object.values(defaultRemarkPlugins),
  remarkDirective,
  remarkKoli,
]

const chatMarkdownComponents = {
  ...defaultChatMarkdownComponents,
  ...koliChatMarkdownComponents,
}

export const MessageResponse = React.memo(
  ({
    className,
    children,
    components,
    linkSafety,
    ...props
  }: MessageResponseProps) => {
    const markdown =
      typeof children === "string" ? stripKoliFrontmatter(children) : children
    const definitions = React.useMemo(
      () =>
        typeof markdown === "string" ? collectKoliDefinitions(markdown) : [],
      [markdown],
    )

    return (
      <KoliRefResolverProvider refs={definitions}>
        <Streamdown
          className={cn(
            "flex size-full min-w-0 flex-col gap-3 space-y-0 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
            className,
          )}
          linkSafety={linkSafety ?? { enabled: false }}
          components={
            components
              ? { ...chatMarkdownComponents, ...components }
              : chatMarkdownComponents
          }
          plugins={streamdownPlugins}
          remarkPlugins={koliRemarkPlugins}
          allowedTags={KOLI_ALLOWED_TAGS}
          parseMarkdownIntoBlocksFn={splitKoliMarkdownBlocks}
          {...props}
        >
          {markdown}
        </Streamdown>
      </KoliRefResolverProvider>
    )
  },
  (prevProps, nextProps) =>
    prevProps.children === nextProps.children &&
    nextProps.isAnimating === prevProps.isAnimating,
)

MessageResponse.displayName = "MessageResponse"

export interface ChatMarkdownSpecimenProps extends React.HTMLAttributes<HTMLDivElement> {
  markdown?: string
}

export function ChatMarkdownSpecimen({
  className,
  markdown = DEFAULT_CHAT_MARKDOWN_SPECIMEN,
  ...props
}: ChatMarkdownSpecimenProps) {
  return (
    <div
      className={cn(
        "flex w-full max-w-100 flex-col items-start overflow-hidden rounded-lg bg-surface-1 px-4 py-6 text-[0.875rem] leading-5.25 text-text-primary",
        className,
      )}
      {...props}
    >
      <MessageResponse>{markdown}</MessageResponse>
    </div>
  )
}
