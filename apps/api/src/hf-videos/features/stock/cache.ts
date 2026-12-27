import { redis } from "@/lib/redis"

const TTL_SECONDS = 24 * 60 * 60
const REDIS_TIMEOUT_MS = 1_000
const PREFIX = "hf:stock:v1:"

const running = new Map<string, Promise<unknown>>()

/** Gives up quickly, so an unreachable Redis can't hold up a search. */
async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error("Redis timed out")),
      REDIS_TIMEOUT_MS,
    )
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function read<T>(key: string): Promise<T | null> {
  try {
    const value = await withTimeout(redis.get(key))
    return value ? (JSON.parse(value) as T) : null
  } catch (error) {
    console.error("Reading the stock cache failed", error)
    return null
  }
}

async function write(key: string, value: unknown): Promise<void> {
  try {
    await withTimeout(redis.set(key, JSON.stringify(value), "EX", TTL_SECONDS))
  } catch (error) {
    console.error("Writing the stock cache failed", error)
  }
}

/**
 * Returns the cached value for these key parts, or loads it and keeps it for 24
 * hours. Errors and null aren't kept. `refresh` skips the cached value.
 */
export async function cacheStock<T>(
  keyParts: ReadonlyArray<string | number>,
  load: () => Promise<T>,
  { refresh = false }: { refresh?: boolean } = {},
): Promise<T> {
  const key =
    PREFIX + keyParts.map((part) => encodeURIComponent(part)).join(":")
  const runningKey = refresh ? `refresh:${key}` : key
  const current = running.get(runningKey)
  if (current) return current as Promise<T>

  const request = (async () => {
    const cached = refresh ? null : await read<T>(key)
    if (cached !== null) return cached
    const value = await load()
    if (value !== null) await write(key, value)
    return value
  })().finally(() => running.delete(runningKey))
  running.set(runningKey, request)
  return request
}
