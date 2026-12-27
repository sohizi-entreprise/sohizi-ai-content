import type {
  ModelMessage,
  ToolResultPart,
  UserContent,
  UserModelMessage,
} from "ai"
import type { ToolResultImage } from "@/agent/runtime"

/**
 * How an agent's model receives images from tools. Many OpenAI-style providers
 * accept only text in tool results, so a user message is the safe choice.
 */
export type ImageResultMode = "user-message" | "tool-result" | "none"

const IMAGE_MESSAGE_START = "<tool_images>"
const IMAGE_TYPE = "image/jpeg"

/** Models see the picture, not its address, so the address is also written out. */
const caption = ({ label, url }: ToolResultImage) => `${label}\nURL: ${url}`

/** One message for all images of a step, placed after its tool results. */
export function buildImageMessage(
  outcomes: ReadonlyArray<{
    toolCall: { toolName: string }
    images?: ToolResultImage[]
  }>,
): UserModelMessage | null {
  const content = outcomes.flatMap(({ toolCall, images }) =>
    (images ?? []).flatMap((image): Exclude<UserContent, string> => [
      { type: "text", text: `${toolCall.toolName}: ${caption(image)}` },
      // Not a "file" part: the shared agent state drops image files.
      { type: "image", image: new URL(image.url), mediaType: IMAGE_TYPE },
    ]),
  )
  if (content.length === 0) return null
  return {
    role: "user",
    content: [
      {
        type: "text",
        text: `${IMAGE_MESSAGE_START} Images from the tool calls above, not a message from the user.`,
      },
      ...content,
    ],
  }
}

export function buildImageToolOutput(
  output: string,
  images: readonly ToolResultImage[],
): ToolResultPart["output"] {
  return {
    type: "content",
    value: [
      { type: "text", text: output },
      ...images.flatMap((image) => [
        { type: "text" as const, text: caption(image) },
        {
          type: "file" as const,
          data: { type: "url" as const, url: new URL(image.url) },
          mediaType: IMAGE_TYPE,
        },
      ]),
    ],
  }
}

function isImageMessage(message: ModelMessage): boolean {
  if (message.role !== "user" || !Array.isArray(message.content)) return false
  const [first] = message.content
  return first?.type === "text" && first.text.startsWith(IMAGE_MESSAGE_START)
}

/**
 * Replaces all but the latest image messages with their labels and URLs. Old previews
 * show cuts that no longer exist, and each one costs over a thousand tokens.
 */
export function dropOldImages(
  messages: ModelMessage[],
  keep: number,
): ModelMessage[] {
  const withImages = messages.filter(
    (message) =>
      isImageMessage(message) &&
      Array.isArray(message.content) &&
      message.content.some((part) => part.type === "image"),
  )
  const old = new Set(
    withImages.slice(0, Math.max(0, withImages.length - keep)),
  )
  if (old.size === 0) return messages
  return messages.map((message) => {
    if (!old.has(message) || message.role !== "user") return message
    if (typeof message.content === "string") return message
    return {
      ...message,
      content: [
        ...message.content.filter((part) => part.type === "text"),
        { type: "text", text: "(These older images were removed.)" },
      ],
    }
  })
}
