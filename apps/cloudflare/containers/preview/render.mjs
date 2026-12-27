import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { getBrowser, killBrowser } from "./browser.mjs"
import { findLowContrast, needsPixels } from "./contrast.mjs"
import { serveFolder } from "./static-server.mjs"
import { extractStills } from "./stills.mjs"

const READY_TIMEOUT_MS = 20_000
const SHEET_EDGE = 1920
const GAP = 8
const LABEL_HEIGHT = 30

const VIDEO_STILLS = await fs.readFile(
  new URL("./video-stills.browser.js", import.meta.url),
  "utf8",
)

/** The composition itself is at fault, so trying again will not help. */
export class CompositionError extends Error {}

async function loadAuditScripts(modulesDir) {
  const folder = path.join(modulesDir, "hyperframes/dist/commands")
  return Promise.all(
    ["layout-audit.browser.js", "contrast-audit.browser.js"].map((name) =>
      fs.readFile(path.join(folder, name), "utf8"),
    ),
  )
}

/** Runs in the page: waits until every video knows its size and length. */
async function videosReadyInPage() {
  await Promise.all(
    [...document.querySelectorAll("video")].map((video) => {
      if (video.error || video.readyState >= 2) return null
      return new Promise((resolve) => {
        video.addEventListener("loadeddata", resolve, { once: true })
        video.addEventListener("error", resolve, { once: true })
        setTimeout(resolve, 4000)
      })
    }),
  )
}

/** Runs in the page: the frames that the visible videos need at each time. */
function wantedStillsInPage(times) {
  return times.map((time) => {
    window.__player.renderSeek(time)
    return window.__stills.wanted()
  })
}

/** Runs in the page: seeks, then shows each video's frame. */
async function seekInPage(time, stills) {
  window.__player.renderSeek(time)
  await window.__stills.show(stills)
  // Only videos without a still are seeked by the browser.
  await Promise.all(
    [...document.querySelectorAll("video")].map((video) => {
      if (video.__still || getComputedStyle(video).visibility !== "visible") {
        return null
      }
      if (video.error || (!video.seeking && video.readyState >= 2)) return null
      return new Promise((resolve) => {
        for (const name of ["seeked", "loadeddata", "error"]) {
          video.addEventListener(name, resolve, { once: true })
        }
        setTimeout(resolve, 4000)
      })
    }),
  )
  // The runtime copies a new video frame to its canvas on the next frame.
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  )
}

/**
 * One frame per video per time, or none for a video the browser must play.
 * A video that fails once is left to the browser at every time.
 */
async function prepareStills({ page, projectDir, times, maxWidth }) {
  await page.evaluate(videosReadyInPage)
  const wanted = await page.evaluate(wantedStillsInPage, times)
  const stills = await extractStills({
    projectDir,
    wanted: wanted.flat(),
    maxWidth,
  })
  const urlFor = ({ src, time }) => stills.get(`${src}|${time}`)
  const live = new Set(
    wanted
      .flat()
      .filter((item) => !urlFor(item))
      .map((item) => item.index),
  )
  await page.evaluate((indexes) => window.__stills.release(indexes), [...live])
  return wanted.map((items) =>
    items
      .filter((item) => !live.has(item.index))
      .map((item) => ({ index: item.index, url: urlFor(item) })),
  )
}

/** Runs in the page: the timed clips a viewer can see right now. */
function visibleClipsInPage() {
  const { innerWidth: width, innerHeight: height } = window
  const percent = (value, whole) => Math.round((value / whole) * 100)
  return [...document.querySelectorAll("[data-start][id]")].flatMap((node) => {
    if (node.tagName === "AUDIO" || node.dataset.compositionId) return []
    let opacity = 1
    for (let el = node; el; el = el.parentElement) {
      opacity *= Number(getComputedStyle(el).opacity)
    }
    const box = node.getBoundingClientRect()
    if (
      getComputedStyle(node.__still ?? node).visibility !== "visible" ||
      opacity < 0.05 ||
      box.right <= 0 ||
      box.bottom <= 0 ||
      box.left >= width ||
      box.top >= height
    ) {
      return []
    }
    return [
      {
        id: node.id,
        kind: node.tagName.toLowerCase(),
        text: (node.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
        opacity: Math.round(opacity * 100) / 100,
        box: [
          percent(box.left, width),
          percent(box.top, height),
          percent(box.width, width),
          percent(box.height, height),
        ],
      },
    ]
  })
}

async function auditFrame(page, time, scale) {
  const layout = await page.evaluate(
    (at) =>
      window
        .__hyperframesLayoutAudit({ time: at, faces: false })
        .map(({ code, severity, selector, text, message, fixHint }) => ({
          code,
          severity,
          selector,
          text,
          message,
          fixHint,
        })),
    time,
  )
  // Preparing hides every text's own paint, so what is left is its backdrop.
  const candidates = await page.evaluate(() => window.__contrastAuditPrepare())
  let shot = null
  try {
    if (candidates.some(needsPixels)) {
      shot = await page.screenshot({ type: "jpeg", quality: 80 })
    }
  } finally {
    await page.evaluate(() => window.__contrastAuditRestoreIfPending())
  }
  const contrast = await findLowContrast(candidates, shot, scale)
  return { layout, contrast }
}

function readCanvasSize(html) {
  const read = (name) =>
    Number(new RegExp(`data-${name}="(\\d+)"`).exec(html)?.[1])
  const width = read("width")
  const height = read("height")
  if (!(width > 0 && height > 0 && width <= 4096 && height <= 4096)) {
    throw new CompositionError("The composition has no valid canvas size")
  }
  return { width, height }
}

function gridFor(count, { width, height }) {
  const columns = Math.min(count, height > width ? 4 : count <= 4 ? 2 : 3)
  const cellWidth = Math.min(
    width,
    Math.floor((SHEET_EDGE - GAP * (columns + 1)) / columns),
  )
  return {
    columns,
    cellWidth,
    cellHeight: Math.round((cellWidth * height) / width),
  }
}

async function buildSheet(frames, grid) {
  const { columns, cellWidth, cellHeight } = grid
  const rowHeight = cellHeight + LABEL_HEIGHT + GAP
  const layers = await Promise.all(
    frames.map(async (frame, index) => {
      const left = GAP + (index % columns) * (cellWidth + GAP)
      const top = GAP + Math.floor(index / columns) * rowHeight
      const label = Buffer.from(
        `<svg width="${cellWidth}" height="${LABEL_HEIGHT}"><text x="4" y="22" font-family="Liberation Sans" font-size="20" font-weight="bold" fill="#fff">${index + 1}. ${frame.time}s</text></svg>`,
      )
      const input = await sharp(frame.shot)
        .resize(cellWidth, cellHeight, { fit: "fill" })
        .toBuffer()
      return [
        { input: label, left, top },
        { input, left, top: top + LABEL_HEIGHT },
      ]
    }),
  )
  return sharp({
    create: {
      width: GAP + columns * (cellWidth + GAP),
      height: GAP + Math.ceil(frames.length / columns) * rowHeight,
      channels: 3,
      background: "#1a1a1a",
    },
  })
    .composite(layers.flat())
    .jpeg({ quality: 82 })
    .toBuffer()
}

const image = (name, bytes) => ({
  name,
  contentType: "image/jpeg",
  base64: Buffer.from(bytes).toString("base64"),
})

/**
 * Draws the frames of a localized project. One or two frames come back at full
 * size; more are drawn at half size or less and joined into one sheet.
 */
export async function renderFrames({ projectDir, html, times, modulesDir }) {
  const size = readCanvasSize(html)
  const isSheet = times.length > 2
  const grid = gridFor(times.length, size)
  const scale = isSheet ? grid.cellWidth / size.width : 1
  const timings = {}
  let started = Date.now()
  const lap = (name) => {
    timings[name] = (timings[name] ?? 0) + Date.now() - started
    started = Date.now()
  }

  const [browser, scripts, site] = await Promise.all([
    getBrowser(),
    loadAuditScripts(modulesDir),
    serveFolder(projectDir),
  ])
  let page = null
  try {
    page = await browser.newPage()
    const errors = new Set()
    page.on("pageerror", (error) => errors.add(String(error.message ?? error)))
    page.on("response", (response) => {
      const { origin, pathname } = new URL(response.url())
      if (response.status() < 400 || origin !== site.origin) return
      if (pathname !== "/favicon.ico") errors.add(`Not found: ${pathname}`)
    })
    await page.setViewport({ ...size, deviceScaleFactor: scale })
    await page.evaluateOnNewDocument(VIDEO_STILLS)
    await page
      .goto(`${site.origin}/index.html`, {
        waitUntil: "load",
        timeout: READY_TIMEOUT_MS,
      })
      .catch(async (error) => {
        if (error.name !== "TimeoutError") throw error
        // An endless script would keep using the CPU after this preview.
        await killBrowser()
        throw new CompositionError("The composition did not finish loading")
      })
    await page
      .waitForFunction(() => Boolean(window.__player?.renderSeek), {
        timeout: READY_TIMEOUT_MS,
      })
      .catch(() => {
        throw new CompositionError(
          `The composition never became ready. ${[...errors].join("; ")}`,
        )
      })
    for (const script of scripts) await page.evaluate(script)
    if (isSheet) {
      // Too faint to see at this size, and it takes a third of the time.
      await page.addStyleTag({
        content: "#hf-ambient-grain { display: none !important; }",
      })
    }
    await page.evaluate(() => document.fonts.ready.then(() => true))
    lap("loadMs")

    const stills = await prepareStills({
      page,
      projectDir,
      times,
      maxWidth: Math.ceil(size.width * scale),
    })
    lap("videoMs")

    const frames = []
    for (const [index, time] of times.entries()) {
      await page.evaluate(seekInPage, time, stills[index])
      lap("seekMs")
      const shot = await page.screenshot({ type: "jpeg", quality: 85 })
      lap("drawMs")
      const clips = await page.evaluate(visibleClipsInPage)
      const audit = await auditFrame(page, time, scale)
      lap("auditMs")
      frames.push({ time, shot, clips, ...audit })
    }

    const images = isSheet
      ? [image("sheet.jpg", await buildSheet(frames, grid))]
      : frames.map((frame, index) =>
          image(`frame-${index + 1}.jpg`, frame.shot),
        )
    lap("sheetMs")
    return {
      images,
      frames: frames.map(({ shot: _shot, ...frame }) => frame),
      errors: [...errors].slice(0, 10),
      timings,
    }
  } finally {
    site.close()
    await page?.close().catch(() => {})
  }
}
