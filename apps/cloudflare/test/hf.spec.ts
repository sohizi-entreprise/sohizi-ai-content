import { describe, expect, it, vi } from "vitest"
import worker from "../src/index"
import { serveMediaFromR2 } from "../src/hf/media-gateway"
import { createTestEnv, fakeContainers } from "./fakes"
import type { TestEnv } from "./fakes"

const TOKEN = "test-token"
const MEDIA = "https://media-dev.sohizi.com/uploads/clip.mp4"

function call(
  env: TestEnv["env"],
  method: string,
  path: string,
  body?: unknown,
  token = TOKEN,
) {
  return worker.fetch(
    new Request(`https://worker.test${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
  )
}

const preview = {
  projectId: "project-1",
  hash: "a".repeat(32),
  html: "<html></html>",
  times: [0, 1.5],
}
const audioJob = {
  projectId: "project-1",
  id: "job-1",
  kind: "audio",
  url: MEDIA,
}

describe("hf routes", () => {
  it("rejects a wrong token and an unconfigured service", async () => {
    const configured = createTestEnv({ CLOUDFLARE_WORKER_TOKEN: TOKEN })
    const wrong = await call(
      configured.env,
      "POST",
      "/v1/hf/previews",
      preview,
      "wrong",
    )
    expect(wrong.status).toBe(401)

    const open = createTestEnv()
    const unset = await call(open.env, "POST", "/v1/hf/previews", preview)
    expect(unset.status).toBe(401)
  })

  it("stores preview images and returns their public URLs", async () => {
    const { env, bucket } = createTestEnv({
      CLOUDFLARE_WORKER_TOKEN: TOKEN,
      HF_PREVIEW_CONTAINER: fakeContainers((_request, name) => {
        expect(name).toBe("project-1")
        return Response.json({
          images: [
            {
              name: "sheet.jpg",
              contentType: "image/jpeg",
              base64: btoa("jpeg"),
            },
          ],
          missingMedia: [],
        })
      }),
    })
    const response = await call(env, "POST", "/v1/hf/previews", preview)
    const key = `hf-previews/project-1/${preview.hash}/sheet.jpg`
    expect(await response.json()).toEqual({
      images: [
        { name: "sheet.jpg", url: `https://media-dev.sohizi.com/${key}` },
      ],
      missingMedia: [],
    })
    expect(new TextDecoder().decode(bucket.objects.get(key))).toBe("jpeg")
  })

  it("refuses media from other hosts before starting a container", async () => {
    const handler = vi.fn(() => Response.json({}))
    const { env } = createTestEnv({
      CLOUDFLARE_WORKER_TOKEN: TOKEN,
      HF_ANALYSIS_CONTAINER: fakeContainers(handler),
    })
    for (const url of [
      "https://example.com/a.mp4",
      "http://media-dev.sohizi.com/a.mp4",
      "https://media-dev.sohizi.com.example.com/a.mp4",
    ]) {
      const response = await call(env, "POST", "/v1/hf/analysis/jobs", {
        ...audioJob,
        url,
      })
      expect(response.status).toBe(400)
    }
    expect(handler).not.toHaveBeenCalled()
  })

  it("copies finished files once and then answers from R2", async () => {
    const handler = vi.fn((request: Request) =>
      request.url.endsWith("/files/result.json")
        ? Response.json({ beats: [1] })
        : Response.json({ status: "completed", files: ["result.json"] }),
    )
    const { env, bucket } = createTestEnv({
      CLOUDFLARE_WORKER_TOKEN: TOKEN,
      HF_ANALYSIS_CONTAINER: fakeContainers(handler),
    })
    const path = "/v1/hf/analysis/jobs/job-1?projectId=project-1"
    const first = await (await call(env, "GET", path)).json()
    const key = "hf-analysis/project-1/job-1/result.json"
    expect(first).toEqual({
      status: "completed",
      files: {
        "result.json": { key, url: `https://media-dev.sohizi.com/${key}` },
      },
    })
    expect(bucket.objects.has(key)).toBe(true)

    const calls = handler.mock.calls.length
    expect(await (await call(env, "GET", path)).json()).toEqual(first)
    const restarted = await call(env, "POST", "/v1/hf/analysis/jobs", audioJob)
    expect(await restarted.json()).toEqual(first)
    expect(handler.mock.calls.length).toBe(calls)
  })

  it("reports failed jobs and unusable media", async () => {
    const failed = { status: "failed", error: "No audio", retryable: false }
    const { env } = createTestEnv({
      CLOUDFLARE_WORKER_TOKEN: TOKEN,
      HF_ANALYSIS_CONTAINER: fakeContainers((request) =>
        request.url.endsWith("/probe")
          ? Response.json({ error: "Cannot read the media" }, { status: 400 })
          : Response.json(failed),
      ),
    })
    const status = await call(
      env,
      "GET",
      "/v1/hf/analysis/jobs/job-1?projectId=project-1",
    )
    expect(await status.json()).toEqual(failed)

    const probe = await call(env, "POST", "/v1/hf/analysis/probe", {
      projectId: "project-1",
      url: MEDIA,
    })
    expect(probe.status).toBe(422)
    expect(JSON.stringify(await probe.json())).toContain(
      "Cannot read the media",
    )
  })
})

describe("media gateway", () => {
  it("only reads objects from the bucket", async () => {
    const { env, bucket } = createTestEnv()
    bucket.objects.set("a b/clip.mp4", new TextEncoder().encode("video"))
    const get = (path: string, method = "GET") =>
      serveMediaFromR2(
        new Request(`http://r2.internal${path}`, { method }),
        env,
      )

    expect(await (await get("/a%20b/clip.mp4")).text()).toBe("video")
    expect((await get("/missing.mp4")).status).toBe(404)
    expect((await get("/")).status).toBe(404)
    expect((await get("/a%20b/clip.mp4", "DELETE")).status).toBe(405)
  })
})
