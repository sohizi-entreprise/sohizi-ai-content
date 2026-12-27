import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useChatRunsStore } from "@/entities/chat"
import { getOrCreateChatEventsConnection } from "@/features/chat-events"
import { cancelChatRun, hfVideoKeys, startChatRun } from "@/shared/api"

export function useStartChatRun(projectId: string) {
  const queryClient = useQueryClient()
  const markRunOptimisticStart = useChatRunsStore(
    (s) => s.markRunOptimisticStart,
  )
  const selectConversation = useChatRunsStore((s) => s.selectConversation)

  return useMutation({
    mutationFn: async (input: {
      message: string
      conversationId?: string
      selectOnStart?: boolean
    }) => {
      const result = await startChatRun({
        projectId,
        conversationId: input.conversationId,
        message: input.message,
      })

      markRunOptimisticStart({
        projectId,
        conversationId: result.conversationId,
        runId: result.runId,
        userPrompt: input.message,
      })

      if (input.selectOnStart !== false) {
        selectConversation(projectId, result.conversationId)
      }

      const conn = getOrCreateChatEventsConnection(projectId, queryClient)
      conn.ensureOpen()

      void queryClient.invalidateQueries({
        queryKey: hfVideoKeys.chats(projectId),
      })

      return result
    },
  })
}

export function useCancelChatRun(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string) => {
      return cancelChatRun({ projectId, conversationId })
    },
    onSuccess: (_data, conversationId) => {
      void queryClient.invalidateQueries({
        queryKey: hfVideoKeys.chats(projectId),
      })
      void queryClient.invalidateQueries({
        queryKey: hfVideoKeys.chatMessages(projectId, conversationId),
      })
    },
  })
}
