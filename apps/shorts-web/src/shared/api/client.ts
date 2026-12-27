export const API_BASE = "/api/hf-videos"

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

const UNAUTHORIZED = 401
const PAYMENT_REQUIRED = 402

export function isOutOfCreditsError(error: unknown): boolean {
  return error instanceof ApiError && error.status === PAYMENT_REQUIRED
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })

  if (!res.ok) {
    let errText = `HTTP ${res.status}`
    try {
      const json = (await res.json()) as { error?: string; message?: string }
      errText = json.error || json.message || errText
    } catch {
      // ignore json parse error
    }
    // The session ended while the page was open.
    if (res.status === UNAUTHORIZED) window.location.assign("/sign-in")
    throw new ApiError(errText, res.status)
  }

  return (await res.json()) as T
}
