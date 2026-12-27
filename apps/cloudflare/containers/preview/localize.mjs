import { createHash } from "node:crypto"
import { createWriteStream } from "node:fs"
import fs from "node:fs/promises"
import path from "node:path"
import { Readable, Transform } from "node:stream"
import { pipeline } from "node:stream/promises"

const MAX_MEDIA_BYTES = 300 * 1024 * 1024
const DOWNLOAD_TIMEOUT_MS = 40_000

/** CDN scripts the compiler emits, served from the image instead. */
const VENDORED = [
  [
    /https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@[^/"']+\/dist\/gsap\.min\.js/g,
    "vendor/gsap.min.js",
    "gsap/dist/gsap.min.js",
  ],
  [
    /https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^/"']+\/build\/three\.min\.js/g,
    "vendor/three.min.js",
    "three/build/three.min.js",
  ],
  [
    /https:\/\/cdn\.jsdelivr\.net\/npm\/@hyperframes\/core(?:@[^/"']+)?\/dist\/hyperframe\.runtime\.iife\.js/g,
    "vendor/hyperframe.runtime.iife.js",
    "@hyperframes/core/dist/hyperframe.runtime.iife.js",
  ],
]

const FULL_SIZE_GRADING = "Math.max(1,window.devicePixelRatio||1)"

/**
 * The CPU draws every pixel of a 3D scene or a graded video, so both are drawn
 * at the size of the preview instead of the size of the video.
 */
const SMALLER = {
  "vendor/three.min.js": (source) => `${source}
;(() => {
  const Renderer = THREE.WebGLRenderer
  THREE.WebGLRenderer = function (options) {
    const renderer = new Renderer(options)
    const setPixelRatio = renderer.setPixelRatio.bind(renderer)
    renderer.setPixelRatio = (ratio) =>
      setPixelRatio(ratio * Math.min(1, devicePixelRatio))
    return renderer
  }
})()`,
  "vendor/hyperframe.runtime.iife.js": (source) => {
    if (!source.includes(FULL_SIZE_GRADING)) {
      console.warn("The runtime changed: graded video is drawn at full size")
    }
    return source.replace(FULL_SIZE_GRADING, "(window.devicePixelRatio||1)")
  },
}

const ABSOLUTE_URL = /https?:\/\/[^\s"'<>\\)]+/g

export class PreviewInputError extends Error {}

function decodeHtml(value) {
  return value.replaceAll("&amp;", "&")
}

export function isAllowedHost(url, allowedHosts) {
  try {
    const parsed = new URL(url)
    return (
      parsed.protocol === "https:" &&
      allowedHosts.includes(parsed.hostname.toLowerCase())
    )
  } catch {
    return false
  }
}

/**
 * The container has no internet access. `mediaGateway` is a host the Worker
 * answers from R2, so the public URL only supplies the object key.
 */
async function openMedia(url, allowedHosts, mediaGateway) {
  if (!isAllowedHost(url, allowedHosts)) {
    throw new PreviewInputError(`Media host is not allowed: ${url}`)
  }
  const response = await fetch(
    new URL(new URL(url).pathname.replace(/^\/+/, "/"), mediaGateway),
    { redirect: "error", signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) },
  )
  if (!response.ok || !response.body) {
    throw new PreviewInputError(
      `Media returned HTTP ${response.status}: ${url}`,
    )
  }
  return response
}

const inFlight = new Map()

/** Downloads once per container; later previews reuse the file. */
export async function cacheMedia(url, cacheDir, allowedHosts, mediaGateway) {
  const extension = path.extname(new URL(url).pathname).slice(0, 8)
  const safeExtension = /^\.[a-z0-9]+$/i.test(extension) ? extension : ""
  const name = `${createHash("sha256").update(url).digest("hex").slice(0, 24)}${safeExtension}`
  const target = path.join(cacheDir, name)

  const existing = await fs.stat(target).catch(() => null)
  if (existing) return name

  const running = inFlight.get(name)
  if (running) return running

  const download = (async () => {
    const response = await openMedia(url, allowedHosts, mediaGateway)
    const partial = `${target}.part`
    let bytes = 0
    const limit = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length
        callback(
          bytes > MAX_MEDIA_BYTES
            ? new PreviewInputError(`Media is too large: ${url}`)
            : null,
          chunk,
        )
      },
    })
    try {
      await pipeline(
        Readable.fromWeb(response.body),
        limit,
        createWriteStream(partial),
      )
      await fs.rename(partial, target)
    } catch (error) {
      await fs.rm(partial, { force: true })
      throw error
    }
    return name
  })()
  inFlight.set(name, download)
  try {
    return await download
  } finally {
    inFlight.delete(name)
  }
}

/**
 * Makes the page self-contained: vendored scripts and cached media, all by
 * relative path. Media that cannot be loaded is reported, not fatal, because
 * one missing clip should not hide the rest of the cut.
 */
export async function localizeHtml({
  html,
  projectDir,
  cacheDir,
  modulesDir,
  allowedHosts,
  mediaGateway,
}) {
  let output = html
  await fs.mkdir(path.join(projectDir, "vendor"), { recursive: true })
  await fs.symlink(cacheDir, path.join(projectDir, "media")).catch(() => {})

  for (const [pattern, local, modulePath] of VENDORED) {
    const replaced = output.replace(pattern, local)
    if (replaced !== output) {
      const source = await fs.readFile(
        path.join(modulesDir, modulePath),
        "utf8",
      )
      await fs.writeFile(
        path.join(projectDir, local),
        SMALLER[local]?.(source) ?? source,
      )
    }
    output = replaced
  }

  const urls = [...new Set(output.match(ABSOLUTE_URL) ?? [])].filter(
    (url) => !url.startsWith("http://www.w3.org/"),
  )
  const missingMedia = []
  const localByUrl = new Map()
  await Promise.all(
    urls.map(async (raw) => {
      try {
        const name = await cacheMedia(
          decodeHtml(raw),
          cacheDir,
          allowedHosts,
          mediaGateway,
        )
        localByUrl.set(raw, `media/${name}`)
      } catch (error) {
        missingMedia.push({
          url: decodeHtml(raw),
          reason: error instanceof Error ? error.message : String(error),
        })
      }
    }),
  )
  output = output.replace(ABSOLUTE_URL, (raw) => localByUrl.get(raw) ?? raw)
  return { html: output, missingMedia }
}
