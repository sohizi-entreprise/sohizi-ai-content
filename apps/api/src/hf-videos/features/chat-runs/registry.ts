import type Redis from "ioredis"
import { redis } from "@/lib"
import { activeRunsHashKey, channelSignalStreamKey } from "./keys"
import {
  ACTIVE_HASH_TTL_SECONDS,
  SIGNAL_STREAM_MAX_LEN,
  SIGNAL_STREAM_TTL_SECONDS,
  type ActiveRunRecord,
  type ChannelSignalEntry,
} from "./model"

export type RedisRegistryClient = Pick<
  Redis,
  | "hlen"
  | "hgetall"
  | "hset"
  | "hdel"
  | "expire"
  | "xadd"
  | "xrevrange"
  | "pipeline"
>

export async function countActiveRuns(
  userId: string,
  projectId: string,
  client: RedisRegistryClient = redis,
): Promise<number> {
  return client.hlen(activeRunsHashKey(userId, projectId))
}

export async function listActiveRuns(
  userId: string,
  projectId: string,
  client: RedisRegistryClient = redis,
): Promise<ActiveRunRecord[]> {
  const hash = await client.hgetall(activeRunsHashKey(userId, projectId))
  return Object.entries(hash).map(([runId, conversationId]) => ({
    runId,
    conversationId,
  }))
}

export async function findActiveRunByConversation(
  userId: string,
  projectId: string,
  conversationId: string,
  client: RedisRegistryClient = redis,
): Promise<ActiveRunRecord | null> {
  const runs = await listActiveRuns(userId, projectId, client)
  return runs.find((r) => r.conversationId === conversationId) ?? null
}

export async function registerActiveRun(
  input: {
    userId: string
    projectId: string
    runId: string
    conversationId: string
  },
  client: RedisRegistryClient = redis,
): Promise<void> {
  const hashKey = activeRunsHashKey(input.userId, input.projectId)
  const signalKey = channelSignalStreamKey(input.userId, input.projectId)
  const signalPayload: ChannelSignalEntry = {
    type: "run-started",
    runId: input.runId,
    conversationId: input.conversationId,
  }

  const pipe = client.pipeline()
  pipe.hset(hashKey, input.runId, input.conversationId)
  pipe.expire(hashKey, ACTIVE_HASH_TTL_SECONDS)
  pipe.xadd(
    signalKey,
    "MAXLEN",
    "~",
    String(SIGNAL_STREAM_MAX_LEN),
    "*",
    "data",
    JSON.stringify(signalPayload),
  )
  pipe.expire(signalKey, SIGNAL_STREAM_TTL_SECONDS)
  await pipe.exec()
}

export async function unregisterActiveRun(
  input: {
    userId: string
    projectId: string
    runId: string
  },
  client: RedisRegistryClient = redis,
): Promise<void> {
  await client.hdel(
    activeRunsHashKey(input.userId, input.projectId),
    input.runId,
  )
}

export async function getLastSignalId(
  userId: string,
  projectId: string,
  client: RedisRegistryClient = redis,
): Promise<string> {
  const key = channelSignalStreamKey(userId, projectId)
  const entries = await client.xrevrange(key, "+", "-", "COUNT", 1)
  if (!entries || entries.length === 0) {
    return "0-0"
  }
  return entries[0]![0]
}

/**
 * Snapshot active runs along with the current signal stream tail ID.
 * Reading the signal tail ID *before* HGETALL guarantees that any run registered
 * concurrently is either present in `activeRuns` or has a signal entry strictly
 * after `signalCursor`.
 */
export async function snapshotChannelState(
  userId: string,
  projectId: string,
  client: RedisRegistryClient = redis,
): Promise<{ signalCursor: string; activeRuns: ActiveRunRecord[] }> {
  const signalCursor = await getLastSignalId(userId, projectId, client)
  const activeRuns = await listActiveRuns(userId, projectId, client)
  return { signalCursor, activeRuns }
}
