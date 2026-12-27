import { ModelMessage } from "ai"
import { encodeChat } from "gpt-tokenizer"
import { extractTextFromContent } from "./message-content"

/** Providers price images differently; this is a typical large one. */
const IMAGE_TOKENS = 1500

function countImages(messages: ModelMessage[]): number {
  let count = 0
  for (const { content } of messages) {
    if (!Array.isArray(content)) continue
    for (const part of content) {
      if (part.type === "file" || part.type === "image") count += 1
      if (part.type === "tool-result" && part.output.type === "content") {
        count += part.output.value.filter((item) => item.type !== "text").length
      }
    }
  }
  return count
}

export function estimateInputTokens(
  messages: ModelMessage[],
  overEstimateFactor: number = 1.2,
): number {
  const sanitizedMessages = sanitizeMessages(messages)
  const encoded = encodeChat(sanitizedMessages, "gpt-5")
  const tokens = encoded.length + countImages(messages) * IMAGE_TOKENS
  return Math.ceil(tokens * overEstimateFactor)
}

function sanitizeMessages(
  messages: ModelMessage[],
): { role: ModelMessage["role"]; content: string }[] {
  return messages.map((message) => ({
    role: message.role,
    content: sanitizeContent(message.content),
  }))
}

function sanitizeContent(content: ModelMessage["content"]): string {
  return extractTextFromContent(content)
}
