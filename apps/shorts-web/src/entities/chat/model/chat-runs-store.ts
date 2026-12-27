import { create } from "zustand"
import { createInitialInFlightChat, foldChatEvent } from "./fold-chat-event"
import type { InFlightChat } from "./fold-chat-event"
import type { HfActiveRunRecord, HfChatRunEnvelope } from "@/shared/api"

interface ChatRunsState {
  selectedConversationByProject: Record<string, string | null | undefined>
  inFlightByConversation: Record<string, InFlightChat | undefined>
  unreadConversations: Record<string, boolean | undefined>

  selectConversation: (projectId: string, conversationId: string | null) => void
  markRunOptimisticStart: (input: {
    projectId: string
    conversationId: string
    runId: string
    userPrompt: string
  }) => void
  resetForReplay: (activeRuns: Array<HfActiveRunRecord>) => void
  applyEnvelope: (projectId: string, envelope: HfChatRunEnvelope) => void
  clearFinishedFold: (conversationId: string) => void
  clearUnread: (conversationId: string) => void
}

export const useChatRunsStore = create<ChatRunsState>((set) => ({
  selectedConversationByProject: {},
  inFlightByConversation: {},
  unreadConversations: {},

  selectConversation: (projectId, conversationId) =>
    set((state) => {
      const nextUnread = { ...state.unreadConversations }
      if (conversationId) {
        delete nextUnread[conversationId]
      }
      return {
        selectedConversationByProject: {
          ...state.selectedConversationByProject,
          [projectId]: conversationId,
        },
        unreadConversations: nextUnread,
      }
    }),

  markRunOptimisticStart: ({ projectId, conversationId, runId, userPrompt }) =>
    set((state) => {
      const nextUnread = { ...state.unreadConversations }
      delete nextUnread[conversationId]
      return {
        selectedConversationByProject: {
          ...state.selectedConversationByProject,
          [projectId]:
            state.selectedConversationByProject[projectId] ?? conversationId,
        },
        inFlightByConversation: {
          ...state.inFlightByConversation,
          [conversationId]: createInitialInFlightChat({
            runId,
            conversationId,
            pendingUserMessage: userPrompt,
          }),
        },
        unreadConversations: nextUnread,
      }
    }),

  resetForReplay: (activeRuns) =>
    set((state) => {
      const nextInFlight = { ...state.inFlightByConversation }
      for (const run of activeRuns) {
        nextInFlight[run.conversationId] = createInitialInFlightChat({
          runId: run.runId,
          conversationId: run.conversationId,
        })
      }
      return { inFlightByConversation: nextInFlight }
    }),

  applyEnvelope: (projectId, envelope) =>
    set((state) => {
      const { conversationId, runId } = envelope
      const current = state.inFlightByConversation[conversationId]
      const folded = foldChatEvent(current, {
        runId,
        conversationId,
        event: envelope,
      })

      const isTerminal =
        envelope.type === "done" ||
        envelope.type === "error" ||
        envelope.type === "cancelled"
      const selectedId = state.selectedConversationByProject[projectId] ?? null

      const nextUnread = { ...state.unreadConversations }
      if (isTerminal && selectedId !== conversationId) {
        nextUnread[conversationId] = true
      }

      return {
        inFlightByConversation: {
          ...state.inFlightByConversation,
          [conversationId]: folded,
        },
        unreadConversations: nextUnread,
      }
    }),

  clearFinishedFold: (conversationId) =>
    set((state) => {
      const existing = state.inFlightByConversation[conversationId]
      if (!existing || existing.phase === "streaming") return state
      const next = { ...state.inFlightByConversation }
      delete next[conversationId]
      return { inFlightByConversation: next }
    }),

  clearUnread: (conversationId) =>
    set((state) => {
      if (!state.unreadConversations[conversationId]) return state
      const next = { ...state.unreadConversations }
      delete next[conversationId]
      return { unreadConversations: next }
    }),
}))
