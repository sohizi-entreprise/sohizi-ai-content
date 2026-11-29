import * as Sentry from "@sentry/tanstackstart-react"

export function reportBrowserError(error: unknown): void {
  if (typeof window !== "undefined" && Sentry.isInitialized()) {
    Sentry.captureException(error)
  }
}

export function reportServerBoundaryError(error: unknown): void {
  if (typeof window === "undefined" && Sentry.isInitialized()) {
    Sentry.captureException(error)
  }
}

export function logBrowserSentryWarning(
  message: string,
  attributes: Record<string, string | number | boolean> = {},
): void {
  if (typeof window === "undefined" || !Sentry.isInitialized()) return
  Sentry.withScope((scope) => {
    for (const [key, value] of Object.entries(attributes)) {
      const strValue = String(value)
      if (strValue.length <= 128 && /^[\w./:{}-]+$/.test(strValue)) {
        scope.setTag(key, strValue)
      }
    }
    scope.setContext("attributes", attributes)
    Sentry.captureMessage(message, "warning")
  })
}
