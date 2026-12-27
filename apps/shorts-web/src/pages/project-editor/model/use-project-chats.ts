import { useQuery } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ProjectSidebarItem } from "@sohizi/ui-v2"
import type {
  HfProjectBundle,
  HfTodoItem,
  HfToolCallRecord,
  HfVideoMessage,
} from "@/shared/api"
import type { InFlightSubAgent } from "@/entities/chat"
import { listOrderedSubAgents, useChatRunsStore } from "@/entities/chat"
import { useChatEventsConnection } from "@/features/chat-events"
import { useCancelChatRun, useStartChatRun } from "@/features/chat-run"
import {
  getChatMessagesQueryOptions,
  isOutOfCreditsError,
  listProjectChatsQueryOptions,
} from "@/shared/api"
import { formatRelativeTime } from "@/shared/lib"

export const QUICK_PROMPTS = [
  {
    label: "Add a 3D title sequence",
    prompt:
      "Create a 3D Three.js rotating torus knot + kinetic hero title sequence with camera sweeps",
  },
  {
    label: "Add a lower third",
    prompt:
      "Add a lower-third glass card and animated counter from 0 to 100% starting at 4s",
  },
  {
    label: "Zoom in at 2.5s",
    prompt:
      "Add a dramatic 2D camera zoom into the center at 2.5s with a 2s dwell",
  },
]

export const CHAT_WIDTH = { default: 400, min: 320, max: 640 }

const EMPTY_TOOL_CALLS: Array<HfToolCallRecord> = []
const EMPTY_SUB_AGENTS: Array<InFlightSubAgent> = []
const EMPTY_TODOS: Array<HfTodoItem> = []
const EMPTY_MESSAGES: Array<HfVideoMessage> = []

export type ChatError = { message: string; outOfCredits: boolean }

export function useProjectChats(input: {
  projectId: string
  bundleData: HfProjectBundle | undefined
  /** Gives the message back when the server refuses to start on it. */
  onStartRefused: (message: string) => void
}) {
  const { projectId, bundleData, onStartRefused } = input

  const [isDraftNewChat, setIsDraftNewChat] = useState(false)
  const initialPromptTriggeredRef = useRef(false)

  const selectedConversationId = useChatRunsStore(
    (s) => s.selectedConversationByProject[projectId] ?? null,
  )
  const selectConversation = useChatRunsStore((s) => s.selectConversation)
  const inFlightByConversation = useChatRunsStore(
    (s) => s.inFlightByConversation,
  )
  const unreadConversations = useChatRunsStore((s) => s.unreadConversations)

  const chatsQuery = useQuery(listProjectChatsQueryOptions(projectId))
  const chats = chatsQuery.data

  useChatEventsConnection({ projectId, chats })

  const startMutation = useStartChatRun(projectId)
  const cancelMutation = useCancelChatRun(projectId)

  useEffect(() => {
    if (isDraftNewChat) return
    if (selectedConversationId) return
    const firstId = chats?.[0]?.id ?? bundleData?.conversation?.id ?? null
    if (firstId) {
      selectConversation(projectId, firstId)
    }
  }, [
    isDraftNewChat,
    selectedConversationId,
    chats,
    bundleData?.conversation?.id,
    projectId,
    selectConversation,
  ])

  const activeConversationId = isDraftNewChat ? null : selectedConversationId

  const messagesQuery = useQuery({
    ...getChatMessagesQueryOptions(
      projectId,
      activeConversationId ?? "__none__",
    ),
    enabled: Boolean(activeConversationId),
  })

  const messages: ReadonlyArray<HfVideoMessage> = useMemo(() => {
    if (!activeConversationId) return EMPTY_MESSAGES
    if (messagesQuery.data?.messages) return messagesQuery.data.messages
    if (bundleData?.conversation?.id === activeConversationId) {
      return bundleData.messages
    }
    return EMPTY_MESSAGES
  }, [activeConversationId, messagesQuery.data?.messages, bundleData])

  const selectedFold = activeConversationId
    ? inFlightByConversation[activeConversationId]
    : undefined
  const selectedConversationRow = chats?.find(
    (c) => c.id === activeConversationId,
  )

  const isStreaming =
    selectedFold?.phase === "streaming" ||
    (!selectedFold && selectedConversationRow?.status === "running")
  const isAnyChatStreaming = useMemo(() => {
    const foldRunning = Object.values(inFlightByConversation).some(
      (f) => f?.phase === "streaming",
    )
    const rowRunning = chats?.some((c) => c.status === "running") ?? false
    return foldRunning || rowRunning
  }, [inFlightByConversation, chats])

  const submitPrompt = useCallback(
    async (message: string) => {
      const targetConversationId = isDraftNewChat
        ? undefined
        : (activeConversationId ?? undefined)
      try {
        await startMutation.mutateAsync({
          message,
          conversationId: targetConversationId,
          selectOnStart: true,
        })
        setIsDraftNewChat(false)
      } catch {
        // The mutation keeps the error, which the chat shows.
        onStartRefused(message)
      }
    },
    [isDraftNewChat, activeConversationId, startMutation, onStartRefused],
  )

  const cancelSelectedChat = useCallback(() => {
    if (!activeConversationId) return
    cancelMutation.mutate(activeConversationId)
  }, [activeConversationId, cancelMutation])

  const startNewChat = useCallback(() => {
    setIsDraftNewChat(true)
    selectConversation(projectId, null)
  }, [projectId, selectConversation])

  useEffect(() => {
    if (!bundleData || initialPromptTriggeredRef.current) return
    const key = `hf-initial-prompt:${projectId}`
    const initialPrompt = window.sessionStorage.getItem(key)
    if (initialPrompt) {
      window.sessionStorage.removeItem(key)
      initialPromptTriggeredRef.current = true
      void submitPrompt(initialPrompt)
    }
  }, [bundleData, projectId, submitPrompt])

  const sidebarChats: Array<ProjectSidebarItem> = useMemo(() => {
    const rows =
      chats ?? (bundleData?.conversation ? [bundleData.conversation] : [])
    const items: Array<ProjectSidebarItem> = rows.map((chat) => {
      const fold = inFlightByConversation[chat.id]
      const chatStreaming =
        fold?.phase === "streaming" ||
        (!fold && (chat.status === "running" || Boolean(chat.activeRunId)))
      const isUnread = Boolean(unreadConversations[chat.id])
      const isActive = !isDraftNewChat && activeConversationId === chat.id

      const indicator = chatStreaming
        ? ("streaming" as const)
        : !isActive && isUnread
          ? ("unread" as const)
          : undefined

      return {
        id: chat.id,
        label: chat.title || "New chat",
        meta: chatStreaming
          ? "Running"
          : formatRelativeTime(chat.updatedAt || chat.createdAt),
        updatedAt: chat.updatedAt || chat.createdAt,
        active: isActive,
        indicator,
        onSelect: () => {
          setIsDraftNewChat(false)
          selectConversation(projectId, chat.id)
        },
      }
    })

    if (isDraftNewChat || items.length === 0) {
      items.unshift({
        id: "__draft__",
        label: "New chat",
        meta: "now",
        updatedAt: new Date().toISOString(),
        active: true,
        onSelect: () => {
          setIsDraftNewChat(true)
          selectConversation(projectId, null)
        },
      })
    }

    return items
  }, [
    chats,
    bundleData?.conversation,
    inFlightByConversation,
    unreadConversations,
    isDraftNewChat,
    activeConversationId,
    projectId,
    selectConversation,
  ])

  const chatTitle = useMemo(() => {
    if (isDraftNewChat) return "New chat"
    if (selectedConversationRow?.title) return selectedConversationRow.title
    const firstUserMessage = messages.find((m) => m.role === "user")
    return (
      firstUserMessage?.content.trim() ||
      selectedFold?.pendingUserMessage ||
      "New chat"
    )
  }, [
    isDraftNewChat,
    selectedConversationRow?.title,
    messages,
    selectedFold?.pendingUserMessage,
  ])

  const chatError = useMemo((): ChatError | null => {
    // A refused start is always newer than the run before it.
    if (startMutation.error) {
      const outOfCredits = isOutOfCreditsError(startMutation.error)
      return {
        message: outOfCredits
          ? "You are out of credits."
          : startMutation.error.message,
        outOfCredits,
      }
    }
    if (selectedFold?.phase !== "error") return null
    return {
      message: selectedFold.errorMessage ?? "Something went wrong.",
      outOfCredits: selectedFold.outOfCredits,
    }
  }, [startMutation.error, selectedFold])

  const streamingSubAgents = useMemo(
    () =>
      selectedFold ? listOrderedSubAgents(selectedFold) : EMPTY_SUB_AGENTS,
    [selectedFold],
  )

  return {
    activeConversationId,
    chatTitle,
    messages,
    isStreaming,
    isAnyChatStreaming,
    pendingUserMessage: selectedFold?.pendingUserMessage ?? null,
    streamingStatus: selectedFold?.streamingStatus ?? null,
    streamingText: selectedFold?.streamingText ?? "",
    streamingToolCalls: selectedFold?.streamingToolCalls ?? EMPTY_TOOL_CALLS,
    streamingSubAgents,
    streamingTodos: selectedFold?.streamingTodos ?? EMPTY_TODOS,
    chatError,
    sidebarChats,
    submitPrompt,
    cancelSelectedChat,
    startNewChat,
  }
}
