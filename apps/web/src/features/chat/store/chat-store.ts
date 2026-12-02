import { create } from "zustand"
import { immer } from "zustand/middleware/immer"
import { v4 as uuidv4 } from "uuid"
import type { StateCreator } from "zustand"
import type { Conversation, LlmModel, Message } from "../types"
import type { AttachedFile } from "@/components/widgets/file-attachments"

// ============================================================================
// INITIAL STATE
// ============================================================================

type AttachedFileUpdate =
  | Partial<Omit<Extract<AttachedFile, { status: "pending" }>, "id">>
  | Omit<Extract<AttachedFile, { status: "uploaded" }>, "id">
  | Omit<Extract<AttachedFile, { status: "failed" }>, "id">

export type ActiveStreamEntry = {
  messages: Array<Message>
  requestId: string
}

export type StoreConversation = Conversation & {
  isStreaming?: boolean
  isNew?: boolean
  activeRunId?: string | null
}

type ChatState = {
  userPrompt: string
  activeConversation: StoreConversation | null
  userRequestedNewChat: boolean
  model: LlmModel | null
  reasoningEffortByModelId: Record<string, string>
  attachedFiles: Array<AttachedFile>
  cancelledRunIds: Record<string, true>
  liveRunMessages: { runId: string; messages: Array<Message> } | null
}

type ChatActions = {
  setUserPrompt: (content: string) => void
  appendUserPrompt: (content: string) => void
  setModel: (model: LlmModel) => void
  setReasoningEffort: (modelId: string, reasoningEffort: string) => void
  setActiveConversation: (conversation: StoreConversation) => void
  patchActiveConversation: (conversation: Partial<StoreConversation>) => void
  setLiveRunMessages: (
    liveRunMessages: { runId: string; messages: Array<Message> } | null,
  ) => void
  markRunCancelled: (runId: string) => void
  unmarkRunCancelled: (runId: string) => void
  clearInput: () => void
  reset: () => void
  init: (projectId: string) => void
  startNewConversation: (projectId: string) => void
  addAttachedFile: (file: AttachedFile) => void
  removeAttachedFile: (id: string) => void
  updateAttachedFile: (id: string, file: AttachedFileUpdate) => void
}

const initialState: ChatState = {
  userPrompt: "",
  activeConversation: null,
  userRequestedNewChat: false,
  model: null,
  reasoningEffortByModelId: {},
  attachedFiles: [],
  cancelledRunIds: {},
  liveRunMessages: null,
}

// ============================================================================
// STORE
// ============================================================================

function applyChatState(state: ChatState, next: ChatState) {
  state.userPrompt = next.userPrompt
  state.activeConversation = next.activeConversation
  state.userRequestedNewChat = next.userRequestedNewChat
  state.model = next.model
  state.reasoningEffortByModelId = { ...next.reasoningEffortByModelId }
  state.attachedFiles = next.attachedFiles
  state.cancelledRunIds = { ...next.cancelledRunIds }
  state.liveRunMessages = next.liveRunMessages
}

export const useChatStore = create<ChatState & ChatActions>()(
  immer((set) => ({
    ...initialState,
    setUserPrompt: (userPrompt) => set({ userPrompt }),
    appendUserPrompt: (content) =>
      set((state) => ({ userPrompt: state.userPrompt + content })),
    setModel: (model) => set({ model }),
    setReasoningEffort: (modelId, reasoningEffort) =>
      set((state) => {
        state.reasoningEffortByModelId = {
          ...state.reasoningEffortByModelId,
          [modelId]: reasoningEffort,
        }
      }),
    setActiveConversation: (conversation) =>
      set({
        activeConversation: conversation,
        userRequestedNewChat: false,
        liveRunMessages: null,
      }),
    patchActiveConversation: (conversation) =>
      set((state) => {
        if (state.activeConversation) {
          state.activeConversation = {
            ...state.activeConversation,
            ...conversation,
          }
        }
      }),
    setLiveRunMessages: (liveRunMessages) => set({ liveRunMessages }),
    markRunCancelled: (runId) =>
      set((state) => {
        state.cancelledRunIds[runId] = true
      }),
    unmarkRunCancelled: (runId) =>
      set((state) => {
        delete state.cancelledRunIds[runId]
      }),
    clearInput: () => set({ userPrompt: "", attachedFiles: [] }),
    init: (projectId) =>
      set((state) => {
        applyChatState(state, createInitialState(projectId))
      }),
    startNewConversation: (projectId) =>
      set((state) => {
        applyChatState(state, {
          ...createInitialState(projectId),
          userRequestedNewChat: true,
        })
      }),
    reset: () =>
      set((state) => {
        applyChatState(state, initialState)
      }),

    addAttachedFile: (file) =>
      set((state) => {
        const index = state.attachedFiles.findIndex((f) => f.id === file.id)

        if (index >= 0) {
          state.attachedFiles[index] = file
          return
        }
        state.attachedFiles.push(file)
      }),
    updateAttachedFile: (id, file) =>
      set((state) => {
        const index = state.attachedFiles.findIndex((f) => f.id === id)
        if (index < 0) return

        const currentFile = state.attachedFiles[index]
        state.attachedFiles[index] = { ...currentFile, ...file }
      }),
    removeAttachedFile: (id) =>
      set((state) => {
        state.attachedFiles = state.attachedFiles.filter(
          (file) => file.id !== id,
        )
      }),
  })) as StateCreator<ChatState & ChatActions>,
)

function createInitialState(projectId: string): ChatState {
  return {
    ...initialState,
    activeConversation: {
      id: uuidv4(),
      projectId,
      title: "New Chat",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isNew: true,
      isStreaming: false,
    },
  }
}

export function setChatReasoningEffort(
  modelId: string,
  reasoningEffort: string,
) {
  useChatStore.setState((state) => {
    state.reasoningEffortByModelId = {
      ...state.reasoningEffortByModelId,
      [modelId]: reasoningEffort,
    }
  })
}
