import { useNavigate } from "@tanstack/react-router"
import {
  Button,
  ChatComposer,
  Chip,
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  IconButton,
  Koli,
  KoliMessage,
  UserMessage,
} from "@sohizi/ui-v2"
import { useChatConversationScroll } from "../model/use-chat-conversation-scroll"
import { QUICK_PROMPTS } from "../model/use-project-chats"
import {
  buildAskKoliSelectionPrompt,
  parseSelectionPrompt,
} from "../model/document-selection-prompt"
import { ChatActivityBlock } from "./chat-activity-block"
import { ChatAgentsBlock } from "./chat-agents-block"
import type { ChatError } from "../model/use-project-chats"
import type { DocumentSelectionContext } from "./editor-document-view"
import type { InFlightSubAgent } from "@/entities/chat"
import type { HfTodoItem, HfToolCallRecord, HfVideoMessage } from "@/shared/api"

function ChatUserMessage({ content }: { content: string }) {
  const parsed = parseSelectionPrompt(content)
  if (!parsed) return <UserMessage message={content} />
  return <UserMessage message={parsed.request} selection={parsed.selection} />
}

export function EditorChatPanel({
  panelOpen,
  chatWidth,
  conversationId,
  chatTitle,
  chatStatus,
  compiledHtml,
  messages,
  isStreaming,
  pendingUserMessage,
  streamingToolCalls,
  streamingSubAgents = [],
  streamingTodos = [],
  streamingStatus,
  streamingText,
  chatError,
  promptInput,
  attachedSelection,
  onPromptInputChange,
  onClearAttachedSelection,
  onSubmitPrompt,
  onStopStreaming,
  onOpenPanel,
}: {
  panelOpen: boolean
  chatWidth: number
  conversationId: string | null
  chatTitle: string
  chatStatus: string
  compiledHtml: string | null
  messages: ReadonlyArray<HfVideoMessage>
  isStreaming: boolean
  pendingUserMessage: string | null
  streamingToolCalls: ReadonlyArray<HfToolCallRecord>
  streamingSubAgents?: ReadonlyArray<InFlightSubAgent>
  streamingTodos?: ReadonlyArray<HfTodoItem>
  streamingStatus: string | null
  streamingText: string
  chatError: ChatError | null
  promptInput: string
  attachedSelection?: DocumentSelectionContext | null
  onPromptInputChange: (value: string) => void
  onClearAttachedSelection?: () => void
  onSubmitPrompt: (message: string) => void
  onStopStreaming: () => void
  onOpenPanel: () => void
}) {
  const navigate = useNavigate()
  const hasThread = messages.length > 0 || isStreaming
  const { conversationViewKey, initialScroll, resizeScroll } =
    useChatConversationScroll({
      conversationId,
      isStreaming,
      messageCount: messages.length,
    })

  const composer = (
    <ChatComposer
      state={isStreaming ? "Working" : promptInput.trim() ? "Typing" : "Empty"}
      value={promptInput}
      onValueChange={onPromptInputChange}
      selectedText={Boolean(attachedSelection)}
      selectedTextTitle={attachedSelection?.title}
      selectedTextQuote={attachedSelection?.quote}
      onClearSelectedText={onClearAttachedSelection}
      onSubmit={(val) => {
        const trimmed = val.trim()
        if (!trimmed || isStreaming) return
        const fullMessage = attachedSelection
          ? buildAskKoliSelectionPrompt(attachedSelection, trimmed)
          : trimmed
        onPromptInputChange("")
        onClearAttachedSelection?.()
        onSubmitPrompt(fullMessage)
      }}
      onStop={onStopStreaming}
      text={
        attachedSelection
          ? "Tell Koli what to change in this part"
          : compiledHtml
            ? "Ask Koli to change anything"
            : "Tell Koli your idea"
      }
      className="max-w-none"
    />
  )

  return (
    <section
      aria-label="Chat with Koli"
      className={
        panelOpen
          ? "flex h-full shrink-0 flex-col overflow-hidden rounded-lg bg-surface-1"
          : "flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-surface-1"
      }
      style={panelOpen ? { width: `${chatWidth / 16}rem` } : undefined}
    >
      <header className="flex h-16 shrink-0 items-center gap-2.5 pr-3 pl-4">
        <Koli state={isStreaming ? "Working" : "Idle"} size={36} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[0.875rem] leading-5 font-medium text-text-primary">
            {chatTitle}
          </span>
          <span
            aria-live="polite"
            className="truncate text-[0.8125rem] leading-4.5 text-text-secondary"
          >
            {chatStatus}
          </span>
        </div>
        {!panelOpen ? (
          <IconButton
            variant="Ghost"
            size="S"
            iconName="panel-right"
            label="Open panel"
            onClick={onOpenPanel}
          />
        ) : null}
      </header>

      {hasThread || chatError || !compiledHtml ? (
        <Conversation
          key={conversationViewKey}
          initial={initialScroll}
          resize={resizeScroll}
        >
          <ConversationContent
            className={
              panelOpen
                ? "flex w-full min-w-0 flex-col gap-5 px-4 pt-2 pb-4"
                : "mx-auto flex w-full max-w-180 min-w-0 flex-col gap-5 px-4 pt-2 pb-4"
            }
          >
            {!hasThread && !chatError ? (
              <KoliMessage message="What is the story? One sentence is enough. I will ask if I need more." />
            ) : null}

            {messages.map((msg, index) => {
              if (msg.role === "user") {
                return <ChatUserMessage key={msg.id} content={msg.content} />
              }

              const prevMsg = index > 0 ? messages[index - 1] : null
              const turnStartedAt =
                prevMsg?.role === "user" ? prevMsg.createdAt : null
              const directorToolCalls =
                msg.subAgents && msg.subAgents.length > 0
                  ? msg.toolCalls.filter((tc) => !tc.taskId)
                  : msg.toolCalls

              return (
                <div key={msg.id} className="flex min-w-0 flex-col gap-2">
                  {directorToolCalls.length > 0 ? (
                    <ChatActivityBlock
                      toolCalls={directorToolCalls}
                      startedAt={turnStartedAt}
                      completedAt={msg.createdAt}
                    />
                  ) : null}
                  <ChatAgentsBlock
                    persistedSubAgents={msg.subAgents}
                    todos={msg.todos}
                  />
                  {msg.content ? (
                    <KoliMessage
                      message={msg.content}
                      showActions
                      onRetryMessage={
                        !isStreaming && prevMsg?.role === "user"
                          ? () => onSubmitPrompt(prevMsg.content)
                          : undefined
                      }
                    />
                  ) : null}
                </div>
              )
            })}

            {isStreaming ? (
              <div className="flex min-w-0 flex-col gap-2.5">
                {pendingUserMessage &&
                messages[messages.length - 1]?.content !==
                  pendingUserMessage ? (
                  <ChatUserMessage content={pendingUserMessage} />
                ) : null}

                <div className="flex min-w-0 flex-col gap-2">
                  <ChatActivityBlock
                    toolCalls={streamingToolCalls}
                    streamingStatus={streamingStatus}
                    isStreaming
                    hasStreamingText={
                      Boolean(streamingText) ||
                      streamingSubAgents.some((a) => a.status === "running")
                    }
                    startedAt={
                      messages[messages.length - 1]?.role === "user"
                        ? messages[messages.length - 1]?.createdAt
                        : null
                    }
                  />
                  <ChatAgentsBlock
                    subAgents={streamingSubAgents}
                    todos={streamingTodos}
                  />
                  {streamingText ? (
                    <KoliMessage message={streamingText} isAnimating />
                  ) : null}
                </div>
              </div>
            ) : null}

            {chatError ? (
              <div
                role="alert"
                className="flex flex-col items-start gap-3 rounded-md border border-status-danger bg-status-danger-bg p-3 text-[0.8125rem] wrap-break-word text-status-danger"
              >
                {chatError.message}
                {chatError.outOfCredits ? (
                  <Button
                    size="S"
                    onClick={() => void navigate({ to: "/settings/billing" })}
                  >
                    Add credits
                  </Button>
                ) : null}
              </div>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-6 py-8 text-center">
          <Koli size={64} />
          <div className="flex flex-col items-center gap-2">
            <h2 className="text-[1.75rem] leading-8.5 font-medium tracking-[-0.035rem] text-text-primary">
              What's next for this film?
            </h2>
            <p className="max-w-110 text-[0.875rem] leading-5.25 text-text-secondary">
              Ask for a new scene, a different ending or a sharper opening. Koli
              changes the video in this project.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {QUICK_PROMPTS.map((item) => (
              <Chip
                key={item.label}
                label={item.label}
                onClick={() => onPromptInputChange(item.prompt)}
              />
            ))}
          </div>
        </div>
      )}

      <div
        className={
          panelOpen
            ? "shrink-0 px-3 pb-3"
            : "mx-auto w-full max-w-180 shrink-0 px-3 pb-3"
        }
      >
        {composer}
      </div>
    </section>
  )
}
