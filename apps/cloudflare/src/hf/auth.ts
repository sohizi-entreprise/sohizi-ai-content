import { HttpError } from "../http"
import type { WorkerEnv } from "../env"

/** Constant-time comparison, so a check does not leak how much matched. */
function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const left = encoder.encode(a)
  const right = encoder.encode(b)
  if (left.byteLength !== right.byteLength) return false
  let mismatch = 0
  for (let i = 0; i < left.byteLength; i++) {
    mismatch |= left[i] ^ right[i]
  }
  return mismatch === 0
}

/**
 * Container routes cost money, so they are for the Sohizi API only. An
 * unconfigured deployment rejects everything instead of running open.
 */
export function requireServiceToken(request: Request, env: WorkerEnv): void {
  const expected = env.CLOUDFLARE_WORKER_TOKEN
  if (!expected) {
    throw new HttpError("unauthorized", "Service token is not configured")
  }
  const [scheme, token] = (request.headers.get("Authorization") ?? "").split(
    " ",
  )
  if (
    scheme?.toLowerCase() !== "bearer" ||
    !token ||
    !timingSafeEqual(token, expected)
  ) {
    throw new HttpError("unauthorized", "Invalid bearer token")
  }
}
