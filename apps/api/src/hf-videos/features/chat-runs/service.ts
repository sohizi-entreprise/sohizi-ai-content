import { v4 as uuidv4 } from "uuid"
import { billingService, creditsToMicrocredits } from "@/features/billing"
import { InsufficientCreditsError } from "@/features/billing/errors"
import * as errors from "@/features/error"
import {
  assertChatModel,
  executeHfVideoChatTurn,
  type HfPayer,
} from "../agent-harness"
import {
  createConversation,
  getProjectConversation,
  insertMessage,
  listMessages,
  listProjectConversations,
  toChatMessages,
  updateConversation,
} from "../conversations/service"
import type { HfChatMessage } from "../conversations/model"
import { requireProject, requireProjectBundle } from "../projects/service"
import { registerCancellableRun, requestRunCancellation } from "./cancellation"
import {
  MAX_CONCURRENT_RUNS_PER_CHANNEL,
  type HfConversationListItem,
  type StartChatRunInput,
  type StartChatRunResult,
} from "./model"
import { ChatRunPublisher } from "./publisher"
import {
  findActiveRunByConversation,
  listActiveRuns,
  registerActiveRun,
  unregisterActiveRun,
} from "./registry"

const MAX_CONVERSATION_TITLE_LENGTH = 80
const MIN_BALANCE_TO_START = creditsToMicrocredits(1)

const activeRunPromises = new Set<Promise<void>>()

export async function drainChatRuns(): Promise<void> {
  if (activeRunPromises.size === 0) return
  await Promise.allSettled(Array.from(activeRunPromises))
}

export async function listProjectChats(input: {
  projectId: string
  userId: string
}): Promise<HfConversationListItem[]> {
  await requireProject(input.projectId)

  const [conversations, activeRuns] = await Promise.all([
    listProjectConversations(input.projectId),
    listActiveRuns(input.userId, input.projectId),
  ])

  const activeByConversationId = new Map<string, string>()
  for (const run of activeRuns) {
    activeByConversationId.set(run.conversationId, run.runId)
  }

  return conversations.map((conv) => {
    const activeRunId = activeByConversationId.get(conv.id) ?? null
    const derivedStatus = activeRunId
      ? "running"
      : conv.status === "running"
        ? "done"
        : conv.status

    return {
      id: conv.id,
      projectId: conv.projectId,
      title: conv.title || "New chat",
      status: derivedStatus,
      activeRunId,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    }
  })
}

export async function getChatMessages(input: {
  projectId: string
  conversationId: string
}): Promise<{
  conversation: HfConversationListItem
  messages: HfChatMessage[]
  activeRunId: string | null
}> {
  await requireProject(input.projectId)

  const conversation = await getProjectConversation(
    input.projectId,
    input.conversationId,
  )
  if (!conversation || conversation.id !== input.conversationId) {
    throw new errors.NotFound(`Conversation not found: ${input.conversationId}`)
  }

  const rows = await listMessages(conversation.id)
  const messages = toChatMessages(rows)

  return {
    conversation: {
      id: conversation.id,
      projectId: conversation.projectId,
      title: conversation.title || "New chat",
      status: conversation.status,
      activeRunId: null,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    },
    messages,
    activeRunId: null,
  }
}

export async function startChatRun(input: {
  projectId: string
  userId: string
  body: StartChatRunInput
}): Promise<StartChatRunResult> {
  const { projectId, userId, body } = input
  const promptText = body.message.trim()
  if (!promptText) {
    throw new errors.BadRequest("Message cannot be empty")
  }

  if (body.modelId?.trim()) await assertChatModel(body.modelId.trim())

  const activeRuns = await listActiveRuns(userId, projectId)
  if (activeRuns.length >= MAX_CONCURRENT_RUNS_PER_CHANNEL) {
    throw new errors.TooManyRequests(
      `Maximum of ${MAX_CONCURRENT_RUNS_PER_CHANNEL} concurrent chats reached for this project.`,
    )
  }

  if (body.conversationId) {
    const existingActive = activeRuns.find(
      (r) => r.conversationId === body.conversationId,
    )
    if (existingActive) {
      throw new errors.Conflict("This chat already has a run in progress.")
    }
  }

  const bundle = await requireProjectBundle(projectId, {
    conversationId: body.conversationId,
  })

  if (body.conversationId && bundle.conversation?.id !== body.conversationId) {
    throw new errors.NotFound(`Conversation not found: ${body.conversationId}`)
  }

  // Each model call reserves its own credits; this only stops an empty start.
  // Less than one credit shows as 0 in the app, so it counts as empty.
  const { organizationId } = bundle.project
  const balance = await billingService.getBalance(organizationId)
  if (balance < MIN_BALANCE_TO_START) {
    throw new InsufficientCreditsError(
      organizationId,
      MIN_BALANCE_TO_START,
      balance,
    )
  }

  const conversation =
    body.conversationId && bundle.conversation
      ? bundle.conversation
      : await createConversation({
          projectId,
          userId,
          title:
            promptText.slice(0, MAX_CONVERSATION_TITLE_LENGTH) || "New chat",
        })

  await updateConversation(conversation.id, { status: "running" })
  const savedUserRow = await insertMessage({
    conversationId: conversation.id,
    role: "user",
    content: [{ type: "text", text: promptText }],
  })

  const userMessage: HfChatMessage = {
    id: savedUserRow.id,
    conversationId: conversation.id,
    role: "user",
    content: promptText,
    toolCalls: [],
    createdAt: savedUserRow.createdAt,
  }

  const runId = uuidv4()
  const publisher = new ChatRunPublisher({
    runId,
    conversationId: conversation.id,
    userId,
    projectId,
  })

  // Write the initial event before signaling subscribers so replaying from 0-0 immediately sees run-started.
  publisher.emit({
    type: "run-started",
    userMessage,
  })
  await publisher.flush()

  await registerActiveRun({
    userId,
    projectId,
    runId,
    conversationId: conversation.id,
  })

  const runPromise = runDetachedAgentTurn({
    runId,
    conversationId: conversation.id,
    projectId,
    payer: { organizationId, userId },
    userId,
    userPrompt: promptText,
    modelId: body.modelId,
    bundle: {
      ...bundle,
      conversation,
      // bundle.messages holds history prior to this turn, which buildConversationUserPrompt expects
      messages: body.conversationId ? bundle.messages : [],
    },
    publisher,
  })

  activeRunPromises.add(runPromise)
  void runPromise.finally(() => {
    activeRunPromises.delete(runPromise)
  })

  return {
    runId,
    conversationId: conversation.id,
  }
}

async function runDetachedAgentTurn(options: {
  runId: string
  conversationId: string
  projectId: string
  payer: HfPayer
  userId: string
  userPrompt: string
  modelId?: string
  bundle: Awaited<ReturnType<typeof requireProjectBundle>>
  publisher: ChatRunPublisher
}): Promise<void> {
  const {
    runId,
    conversationId,
    projectId,
    payer,
    userId,
    userPrompt,
    modelId,
    bundle,
    publisher,
  } = options

  const { controller, dispose } = await registerCancellableRun(runId)

  try {
    const outcome = await executeHfVideoChatTurn({
      input: {
        projectId,
        conversationId,
        userPrompt,
        modelId,
      },
      conversationId,
      bundle,
      payer,
      runId,
      signal: controller.signal,
      emit: (event) => {
        publisher.emit(event)
      },
    })

    if (outcome.status === "cancelled") {
      await publisher.complete({
        type: "cancelled",
        ...(outcome.assistantMessage
          ? { assistantMessage: outcome.assistantMessage }
          : {}),
      })
      return
    }

    await publisher.complete({
      type: "done",
      assistantMessage: outcome.assistantMessage,
    })
  } catch (err) {
    if (err instanceof InsufficientCreditsError) {
      await publisher.complete({
        type: "error",
        code: "insufficient_credits",
        message: "You are out of credits. Finished work is saved.",
      })
      return
    }
    await publisher.complete({
      type: "error",
      message: err instanceof Error ? err.message : "Agent stream failed",
    })
  } finally {
    dispose()
    await unregisterActiveRun({ userId, projectId, runId }).catch(() => {})
  }
}

export async function cancelChatRun(input: {
  projectId: string
  userId: string
  conversationId: string
}): Promise<{ cancelled: boolean; runId: string | null }> {
  await requireProject(input.projectId)

  const active = await findActiveRunByConversation(
    input.userId,
    input.projectId,
    input.conversationId,
  )
  if (!active) {
    return { cancelled: false, runId: null }
  }

  await requestRunCancellation(active.runId)
  return { cancelled: true, runId: active.runId }
}
