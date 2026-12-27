import type Redis from "ioredis"
import { redis } from "@/lib"
import { CANCEL_PUBSUB_CHANNEL } from "./keys"

type CancelMessage = {
  runId: string
}

const localControllers = new Map<string, AbortController>()
let sharedSubscriber: Redis | null = null
let subscriberInitPromise: Promise<Redis> | null = null

async function ensureSubscriberConnected(client: Redis): Promise<void> {
  if (client.status === "wait") {
    await client.connect()
    return
  }
  if (client.status === "ready" || client.status === "connect") {
    return
  }
  await new Promise<void>((resolve, reject) => {
    const handleReady = () => {
      off()
      resolve()
    }
    const handleError = (err: Error) => {
      off()
      reject(err)
    }
    const off = () => {
      client.off("ready", handleReady)
      client.off("connect", handleReady)
      client.off("error", handleError)
    }
    client.on("ready", handleReady)
    client.on("connect", handleReady)
    client.on("error", handleError)
  })
}

async function getOrInitSharedSubscriber(): Promise<Redis> {
  if (sharedSubscriber) return sharedSubscriber
  if (subscriberInitPromise) return subscriberInitPromise

  subscriberInitPromise = (async () => {
    const sub = redis.duplicate()
    sub.on("error", (err) => {
      console.error("[hf-chat-cancel] Redis subscriber error:", err)
    })
    await ensureSubscriberConnected(sub)
    await sub.subscribe(CANCEL_PUBSUB_CHANNEL)
    sub.on("message", (channel: string, raw: string) => {
      if (channel !== CANCEL_PUBSUB_CHANNEL) return
      try {
        const parsed = JSON.parse(raw) as CancelMessage
        if (parsed.runId) {
          localControllers.get(parsed.runId)?.abort()
        }
      } catch {
        // Ignore malformed message
      }
    })
    sharedSubscriber = sub
    return sub
  })().catch((err) => {
    subscriberInitPromise = null
    throw err
  })

  return subscriberInitPromise
}

export async function registerCancellableRun(runId: string): Promise<{
  controller: AbortController
  dispose: () => void
}> {
  const controller = new AbortController()
  localControllers.set(runId, controller)

  // Warm the shared pub/sub listener so cross-instance cancels reach this process.
  await getOrInitSharedSubscriber().catch((err) => {
    console.warn("[hf-chat-cancel] Failed to subscribe to cancel channel:", err)
  })

  const dispose = () => {
    localControllers.delete(runId)
  }

  return { controller, dispose }
}

export async function requestRunCancellation(
  runId: string,
  publishClient: Pick<Redis, "publish"> = redis,
): Promise<void> {
  const local = localControllers.get(runId)
  if (local && !local.signal.aborted) {
    local.abort()
  }
  await publishClient
    .publish(
      CANCEL_PUBSUB_CHANNEL,
      JSON.stringify({ runId } satisfies CancelMessage),
    )
    .catch((err) => {
      console.warn("[hf-chat-cancel] Failed to publish cancel event:", err)
    })
}

export function isRunCancelledLocally(runId: string): boolean {
  return localControllers.get(runId)?.signal.aborted === true
}
