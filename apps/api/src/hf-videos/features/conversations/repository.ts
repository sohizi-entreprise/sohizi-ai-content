import { db } from "@/db"
import { hfConversations, hfMessages } from "@/db/schema"
import { and, asc, desc, eq } from "drizzle-orm"
import type { MsgContent } from "@/type"
import type {
  HfAssistantRunMetadata,
  HfConversationMetadata,
  HfConversationRow,
  HfConversationStatus,
  HfMessageRow,
  HfVideoMessageRole,
} from "./model"

export async function getProjectConversation(
  projectId: string,
  conversationId?: string | null,
): Promise<HfConversationRow | null> {
  const [conversation] = await db
    .select()
    .from(hfConversations)
    .where(
      conversationId
        ? and(
            eq(hfConversations.projectId, projectId),
            eq(hfConversations.id, conversationId),
          )
        : eq(hfConversations.projectId, projectId),
    )
    .orderBy(desc(hfConversations.updatedAt))
    .limit(1)
  return conversation ?? null
}

export async function listProjectConversations(
  projectId: string,
  userId?: string | null,
): Promise<HfConversationRow[]> {
  return db
    .select()
    .from(hfConversations)
    .where(
      userId
        ? and(
            eq(hfConversations.projectId, projectId),
            eq(hfConversations.userId, userId),
          )
        : eq(hfConversations.projectId, projectId),
    )
    .orderBy(desc(hfConversations.updatedAt))
}

export async function createConversation(input: {
  projectId: string
  userId?: string | null
  title?: string
}): Promise<HfConversationRow> {
  const [conversation] = await db
    .insert(hfConversations)
    .values({
      projectId: input.projectId,
      userId: input.userId ?? null,
      ...(input.title ? { title: input.title } : {}),
    })
    .returning()
  if (!conversation) throw new Error("Failed to insert hf_conversations row")
  return conversation
}

export async function updateConversation(
  conversationId: string,
  patch: Partial<{
    title: string
    status: HfConversationStatus
    metadata: HfConversationMetadata | null
  }>,
): Promise<HfConversationRow | null> {
  const [updated] = await db
    .update(hfConversations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(hfConversations.id, conversationId))
    .returning()
  return updated ?? null
}

export async function listMessages(
  conversationId: string,
): Promise<HfMessageRow[]> {
  return db
    .select()
    .from(hfMessages)
    .where(eq(hfMessages.conversationId, conversationId))
    .orderBy(asc(hfMessages.position))
}

export async function insertMessageRow(input: {
  conversationId: string
  role: HfVideoMessageRole
  content: MsgContent
  runMetadata?: HfAssistantRunMetadata | null
}): Promise<HfMessageRow> {
  const [msg] = await db
    .insert(hfMessages)
    .values({
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      runMetadata: input.runMetadata ?? null,
    })
    .returning()
  if (!msg) throw new Error("Failed to insert message")
  return msg
}
