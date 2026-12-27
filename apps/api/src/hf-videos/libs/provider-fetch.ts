import { InternalServerError, TooManyRequests } from "@/features/error"

const TIMEOUT_MS = 12_000

/**
 * Calls a third-party API. Some providers take their key in the URL, so errors
 * thrown from here never include the URL or the original error.
 */
export async function fetchProviderJson<T>(
  provider: string,
  url: string,
  headers: Record<string, string> = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new InternalServerError(`${provider} didn't respond.`)
  }
  if (response.status === 429) {
    throw new TooManyRequests(
      `${provider} is getting too many requests. Try again in a minute.`,
      60_000,
    )
  }
  if (!response.ok) {
    throw new InternalServerError(
      `${provider} returned an error (${response.status}).`,
    )
  }
  try {
    return (await response.json()) as T
  } catch {
    throw new InternalServerError(`${provider} sent an unreadable response.`)
  }
}
