import fs from "node:fs/promises"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { getBrowser, killBrowser } from "./browser.mjs"
import { localizeHtml, PreviewInputError } from "./localize.mjs"
import { CompositionError, renderFrames } from "./render.mjs"

const PORT = Number(process.env.PORT ?? 8080)
const APP_DIR = path.dirname(fileURLToPath(import.meta.url))
const MODULES_DIR = path.join(APP_DIR, "node_modules")
const ALLOWED_HOSTS = (process.env.ALLOWED_MEDIA_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean)
const MEDIA_GATEWAY = process.env.MEDIA_GATEWAY ?? "http://r2.internal"
const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_FRAMES = 12
const RUN_TIMEOUT_MS = 45_000

const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "hf-preview-"))
const cacheDir = path.join(workDir, "media-cache")
await fs.mkdir(cacheDir)

function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  })
  res.end(payload)
}

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw new PreviewInputError("Preview payload is too large")
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"))
  } catch {
    throw new PreviewInputError("Body must be JSON")
  }
}

/** Past the limit the page is stuck, so its browser is replaced. */
async function withTimeout(promise) {
  let timer
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => {
      void killBrowser()
      reject(new CompositionError("The composition took too long to draw"))
    }, RUN_TIMEOUT_MS)
  })
  promise.catch(() => {})
  try {
    return await Promise.race([promise, expired])
  } finally {
    clearTimeout(timer)
  }
}

function parseInput(body) {
  const { html, times } = body ?? {}
  if (typeof html !== "string" || html.length === 0) {
    throw new PreviewInputError("html is required")
  }
  if (
    !Array.isArray(times) ||
    times.length === 0 ||
    times.length > MAX_FRAMES ||
    !times.every((time) => Number.isFinite(time) && time >= 0)
  ) {
    throw new PreviewInputError(`times must hold 1 to ${MAX_FRAMES} seconds`)
  }
  return { html, times }
}

async function renderPreview(body) {
  const { html, times } = parseInput(body)
  const projectDir = await fs.mkdtemp(path.join(workDir, "project-"))
  try {
    const started = Date.now()
    const localized = await localizeHtml({
      html,
      projectDir,
      cacheDir,
      modulesDir: MODULES_DIR,
      allowedHosts: ALLOWED_HOSTS,
      mediaGateway: MEDIA_GATEWAY,
    })
    const mediaMs = Date.now() - started
    await fs.writeFile(path.join(projectDir, "index.html"), localized.html)
    const { timings, ...drawn } = await withTimeout(
      renderFrames({
        projectDir,
        html: localized.html,
        times,
        modulesDir: MODULES_DIR,
      }),
    )
    return {
      ...drawn,
      missingMedia: localized.missingMedia,
      timings: { mediaMs, ...timings },
    }
  } finally {
    await fs.rm(projectDir, { recursive: true, force: true })
  }
}

/** Drawing one preview already fills the CPU. */
let queue = Promise.resolve()

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return sendJson(res, 200, { ok: true })
    }
    if (req.method === "POST" && req.url === "/preview") {
      const body = await readJson(req)
      const run = queue.then(() => renderPreview(body))
      queue = run.catch(() => {})
      return sendJson(res, 200, await run)
    }
    sendJson(res, 404, { error: "Not found" })
  } catch (error) {
    const status =
      error instanceof PreviewInputError
        ? 400
        : error instanceof CompositionError
          ? 422
          : 500
    if (status === 500) console.error(error)
    sendJson(res, status, {
      error: error instanceof Error ? error.message : String(error),
    })
  }
})

server.listen(PORT, "0.0.0.0", () => console.log(`preview on ${PORT}`))
// Ready before the first request, which would otherwise wait for the launch.
getBrowser().catch((error) => console.error("Chromium did not start", error))
process.on("SIGTERM", () => {
  void killBrowser()
  server.close(() => process.exit(0))
})
