/** Each app decides where these go; `apps/web` sends them to Sentry. */
export type AuthWarningHandler = (
  message: string,
  attributes: Record<string, string | number | boolean>,
) => void
