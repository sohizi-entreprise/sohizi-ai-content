import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
const TIMEOUT_MS = 15_000
const HDR_TRANSFERS = ["smpte2084", "arib-std-b67"]

const probes = new Map()

/**
 * What extraction needs to know, or null when the browser must draw the video:
 * HDR needs its tone mapping, and a JPEG cannot hold transparency.
 */
async function probe(file) {
  const { stdout } = await run(
    "ffprobe",
    [
      ...["-v", "error", "-select_streams", "v:0", "-of", "json"],
      ...[
        "-show_entries",
        "stream=color_transfer,color_space,pix_fmt,height,avg_frame_rate:stream_tags",
      ],
      file,
    ],
    { timeout: TIMEOUT_MS },
  )
  const stream = JSON.parse(stdout).streams?.[0]
  if (!stream) return null
  const tags = Object.entries(stream.tags ?? {})
  const hasAlpha =
    /^(yuva|rgba|bgra|argb|abgr|gbrap|ya)/.test(stream.pix_fmt ?? "") ||
    tags.some(([key, value]) => /^alpha_mode$/i.test(key) && value === "1")
  if (hasAlpha || HDR_TRANSFERS.includes(stream.color_transfer)) return null
  const [frames, seconds] = (stream.avg_frame_rate ?? "").split("/").map(Number)
  const isTagged = !["unknown", undefined].includes(stream.color_space)
  return {
    frameSeconds: frames > 0 && seconds > 0 ? seconds / frames : 1 / 30,
    // The browser reads untagged HD video as BT.709; FFmpeg assumes BT.601.
    matrix: isTagged || stream.height < 720 ? "auto" : "bt709",
  }
}

function describe(file) {
  if (!probes.has(file)) {
    probes.set(
      file,
      probe(file).catch(() => null),
    )
  }
  return probes.get(file)
}

async function extract(file, time, maxWidth, target) {
  if (await fs.stat(target).catch(() => null)) return true
  const video = await describe(file)
  if (!video) return false
  const partial = `${target}.part.jpg`
  try {
    await run(
      "ffmpeg",
      [
        ...["-v", "error", "-threads", "2"],
        // The first frame after this point is the one on screen at `time`.
        ...["-ss", Math.max(0, time - video.frameSeconds + 0.002).toFixed(4)],
        ...["-i", file, "-frames:v", "1", "-vf"],
        `scale='min(iw,${maxWidth})':-2:in_color_matrix=${video.matrix}:out_color_matrix=bt601:out_range=pc`,
        ...["-q:v", "3", "-y", partial],
      ],
      { timeout: TIMEOUT_MS },
    )
    await fs.rename(partial, target)
    return true
  } catch {
    await fs.rm(partial, { force: true })
    return false
  }
}

/**
 * Takes one frame of each video at each moment. Seeking in the browser is
 * several times slower, as it decodes from the last keyframe on every frame.
 * Returns the paths that worked; the browser draws the rest itself.
 */
export async function extractStills({ projectDir, wanted, maxWidth }) {
  const folder = path.join(projectDir, "media")
  const jobs = new Map()
  for (const { src, time } of wanted) {
    if (!src.startsWith("media/")) continue
    const name = path.basename(src)
    const key = createHash("sha256")
      .update(`${name}|${time.toFixed(3)}|${maxWidth}`)
      .digest("hex")
      .slice(0, 24)
    jobs.set(`${src}|${time}`, { name, time, still: `still-${key}.jpg` })
  }
  const stills = new Map()
  const queue = [...jobs]
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [key, { name, time, still }] = next
      const target = path.join(folder, still)
      if (await extract(path.join(folder, name), time, maxWidth, target)) {
        stills.set(key, `media/${still}`)
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.max(2, os.availableParallelism()) }, worker),
  )
  return stills
}
