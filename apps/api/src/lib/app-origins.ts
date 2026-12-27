export const APP_IDS = ["web", "shorts"] as const
export type AppId = (typeof APP_IDS)[number]

const LOCAL_SHORTS_URL = "http://localhost:3002"

function isLocal(url: string | undefined): boolean {
  return url !== undefined && new URL(url).hostname === "localhost"
}

/** Where each frontend lives. Shorts is unknown until SHORTS_WEB_URL is set. */
export function appUrl(app: AppId): string | undefined {
  const web = process.env.FRONTEND_URL
  if (app === "web") return web
  return (
    process.env.SHORTS_WEB_URL || (isLocal(web) ? LOCAL_SHORTS_URL : undefined)
  )
}

export function appOrigins(): string[] {
  return APP_IDS.flatMap((app) => {
    const url = appUrl(app)
    return url ? [new URL(url).origin] : []
  })
}

/**
 * Google must return people to the app they started in, because each app keeps
 * its own sign-in cookie. Only the shorts host may change the address; every
 * other request keeps BETTER_AUTH_URL.
 */
export function authBaseUrl() {
  const fallback = process.env.BETTER_AUTH_URL
  const shorts = process.env.SHORTS_WEB_URL
  if (!shorts || !fallback) return fallback
  const { host, protocol } = new URL(shorts)
  return {
    allowedHosts: [host],
    // Fixed, because a proxy that ends HTTPS early reports "http".
    protocol: protocol === "https:" ? ("https" as const) : ("http" as const),
    fallback,
  }
}
