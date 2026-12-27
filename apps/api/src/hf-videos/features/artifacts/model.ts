import { hfArtifacts } from "@/db/schema"

export type HfArtifactRow = typeof hfArtifacts.$inferSelect

export type HfArtifactMetadata = {
  projectId: string
  conversationId?: string | null
  sessionId?: string
  toolName?: string
  toolCallId?: string
  assetId?: string
}
