import { useEffect, useRef, useState } from "react"

export function useChatConversationScroll(input: {
  conversationId: string | null
  isStreaming: boolean
  messageCount: number
}) {
  const { conversationId, isStreaming, messageCount } = input

  const draftSeqRef = useRef(0)
  const conversationViewKeyRef = useRef(conversationId ?? "new-0")
  const previousConversationIdRef = useRef(conversationId)
  if (conversationId !== previousConversationIdRef.current) {
    const previousConversationId = previousConversationIdRef.current
    previousConversationIdRef.current = conversationId
    const createdFromOpenDraft =
      previousConversationId == null && conversationId != null
    if (!createdFromOpenDraft) {
      if (conversationId == null) {
        draftSeqRef.current += 1
        conversationViewKeyRef.current = `new-${draftSeqRef.current}`
      } else {
        conversationViewKeyRef.current = conversationId
      }
    }
  }
  const conversationViewKey = conversationViewKeyRef.current

  const canFollowStreaming =
    isStreaming && (messageCount > 0 || conversationId == null)
  const [followStreaming, setFollowStreaming] = useState(false)
  const followConversationKeyRef = useRef(conversationViewKey)
  const conversationViewChanged =
    followConversationKeyRef.current !== conversationViewKey
  if (conversationViewChanged) {
    followConversationKeyRef.current = conversationViewKey
    if (followStreaming) {
      setFollowStreaming(false)
    }
  }
  const followStreamingNow = conversationViewChanged ? false : followStreaming

  useEffect(() => {
    setFollowStreaming(false)
    if (!canFollowStreaming) return
    const frame = window.requestAnimationFrame(() => {
      setFollowStreaming(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [canFollowStreaming, conversationViewKey])

  return {
    conversationViewKey,
    initialScroll: "instant" as const,
    resizeScroll:
      canFollowStreaming && followStreamingNow
        ? ("smooth" as const)
        : ("instant" as const),
  }
}
