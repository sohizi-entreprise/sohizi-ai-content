import { describe, expect, it } from "bun:test"
import { createInitialInFlightChat, foldChatEvent } from "./fold-chat-event"

const run = { runId: "r1", conversationId: "c1" }

describe("a run that ends in an error", () => {
  it("knows when credits were the reason", () => {
    const chat = createInitialInFlightChat(run)
    const failed = foldChatEvent(chat, {
      ...run,
      event: { type: "error", message: "Agent stream failed" },
    })
    expect(failed).toMatchObject({ phase: "error", outOfCredits: false })

    const broke = foldChatEvent(chat, {
      ...run,
      event: {
        type: "error",
        code: "insufficient_credits",
        message: "You are out of credits.",
      },
    })
    expect(broke).toMatchObject({ phase: "error", outOfCredits: true })
  })
})
