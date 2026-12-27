/**
 * The single HyperFrames version used by the linter, the player, the compiled
 * HTML and the preview container. Keep it equal to `@hyperframes/*` in
 * package.json and in apps/cloudflare/containers/preview/package.json.
 */
export const HYPERFRAMES_VERSION = "0.10.75"

const RUNTIME_PATH = "dist/hyperframe.runtime.iife.js"

export const HYPERFRAMES_RUNTIME_URL = `https://cdn.jsdelivr.net/npm/@hyperframes/core@${HYPERFRAMES_VERSION}/${RUNTIME_PATH}`

/** Revisions saved before the pin load whatever version the CDN calls latest. */
export function pinHyperframesRuntime(html: string): string {
  return html.replace(
    /https:\/\/cdn\.jsdelivr\.net\/npm\/@hyperframes\/core(?:@[^/"']+)?\/dist\/hyperframe\.runtime\.iife\.js/g,
    HYPERFRAMES_RUNTIME_URL,
  )
}
