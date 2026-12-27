import { useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect } from "react"
import {
  disposeChatEventsConnection,
  getOrCreateChatEventsConnection,
} from "./chat-events-connection"
import type { HfConversation } from "@/shared/api"
import { useChatRunsStore } from "@/entities/chat"

export function useChatEventsConnection(input: {
  projectId: string
  chats: Array<HfConversation> | undefined
}) {
  const { projectId, chats } = input
  const queryClient = useQueryClient()
  const inFlightByConversation = useChatRunsStore(
    (s) => s.inFlightByConversation,
  )

  const ensureConnected = useCallback(() => {
    const conn = getOrCreateChatEventsConnection(projectId, queryClient)
    conn.ensureOpen()
  }, [projectId, queryClient])

  useEffect(() => {
    const hasRunningFromServer =
      chats?.some((c) => c.status === "running" || Boolean(c.activeRunId)) ??
      false
    const hasStreamingFold = Object.values(inFlightByConversation).some(
      (fold) => fold?.phase === "streaming",
    )

    if (hasRunningFromServer || hasStreamingFold) {
      ensureConnected()
    }
  }, [chats, inFlightByConversation, ensureConnected])

  useEffect(() => {
    return () => {
      disposeChatEventsConnection(projectId)
    }
  }, [projectId])

  return { ensureConnected }
}
