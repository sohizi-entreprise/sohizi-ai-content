import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from "bun:test"
import { redis } from "@/lib/redis"
import * as storage from "@/features/media-engine/storage"
import * as assetsRepo from "../assets/repository"
import type { HfAssetRow } from "../requests/model"
import { mapFreesoundSound, parseFreesoundLicense } from "./freesound"
import { mapKlipyItem } from "./klipy"
import { importStockSchema, searchStockQuerySchema } from "./model"
import {
  mapPixabayImage,
  mapPixabayVideo,
  pickPixabayVideoFile,
} from "./pixabay"
import { importStockItem, searchStock } from "./service"

const PROJECT = "11111111-1111-4111-8111-111111111111"
const KEYS = ["PIXABAY_KEY", "FREESOUND_API_KEY", "KLIPY_KEY"] as const
const originalKeys = KEYS.map((key) => process.env[key])
const originalFetch = globalThis.fetch

let cache: Map<string, string>

beforeEach(() => {
  cache = new Map()
  spyOn(redis, "get").mockImplementation(
    (async (key: string) => cache.get(key) ?? null) as never,
  )
  spyOn(redis, "set").mockImplementation((async (
    key: string,
    value: string,
  ) => {
    cache.set(key, value)
    return "OK"
  }) as never)
  for (const key of KEYS) process.env[key] = "secret-key"
})

afterEach(() => {
  mock.restore()
  globalThis.fetch = originalFetch
  KEYS.forEach((key, index) => {
    const value = originalKeys[index]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  })
})

function mockFetch(respond: (url: string) => Response) {
  const calls: string[] = []
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    return respond(url)
  }) as typeof fetch
  return calls
}

const image = {
  id: 7,
  pageURL: "https://pixabay.com/photos/lake-7/",
  tags: "lake, water, sky, blue",
  user_id: 5,
  user: "Ada",
  webformatURL: "https://pixabay.com/get/7_640.jpg",
  largeImageURL: "https://pixabay.com/get/7_1280.jpg",
  imageWidth: 4000,
  imageHeight: 2000,
}

const videoFile = (width: number, url = `https://v.test/${width}.mp4`) => ({
  url,
  width,
  height: 100,
  size: 1,
  thumbnail: `https://v.test/${width}.jpg`,
})

const video = {
  id: 7,
  pageURL: "https://pixabay.com/videos/id-7/",
  tags: "waves",
  user_id: 5,
  user: "Ada",
  duration: 12,
  videos: {
    large: videoFile(3840),
    medium: videoFile(1920),
    small: videoFile(1280),
    tiny: videoFile(640),
  },
}

const hits = (...items: unknown[]) =>
  Response.json({ totalHits: items.length, hits: items })

const gif = {
  slug: "cat-1--kAbC",
  title: "Cat",
  file: {
    hd: {
      gif: { url: "https://static.klipy.com/a.gif", width: 20, height: 10 },
      webp: { url: "https://static.klipy.com/a.webp", width: 20, height: 10 },
    },
  },
}

const sound = {
  id: 9,
  name: "door.wav",
  url: "https://freesound.org/s/9/",
  username: "bob",
  license: "http://creativecommons.org/licenses/by/3.0/",
  duration: 2.5,
  previews: { "preview-hq-mp3": "https://cdn.freesound.org/9-hq.mp3" },
}

describe("provider mapping", () => {
  it("sizes Pixabay images and credits the contributor", () => {
    const item = mapPixabayImage(image)
    expect(item.fileUrl).toBe(image.largeImageURL)
    expect(item.title).toBe("Lake, water, sky")
    expect(item.metadata).toMatchObject({ width: 1280, height: 640 })
    expect(item.attribution).toMatchObject({
      provider: "pixabay",
      author: "Ada",
      authorUrl: "https://pixabay.com/users/Ada-5/",
      sourceUrl: image.pageURL,
    })
  })

  it("uses the Full HD image when the account has it", () => {
    const fullHDURL = "https://pixabay.com/get/7_1920.png"
    const item = mapPixabayImage({ ...image, fullHDURL })
    expect(item.fileUrl).toBe(fullHDURL)
    expect(item.metadata).toMatchObject({ width: 1920, mimeType: "image/png" })
  })

  it("picks the largest Full HD video, or the smallest when all are bigger", () => {
    expect(pickPixabayVideoFile(video.videos)?.width).toBe(1920)
    expect(
      pickPixabayVideoFile({ large: videoFile(4096), medium: videoFile(2560) })
        ?.width,
    ).toBe(2560)
    expect(pickPixabayVideoFile({ large: videoFile(0, "") })).toBeNull()
    expect(mapPixabayVideo(video)?.playbackUrl).toBe("https://v.test/640.mp4")
  })

  it("keeps an image and a video with the same number apart", () => {
    expect(mapPixabayImage(image).attribution.externalId).toBe("image-7")
    expect(mapPixabayVideo(video)?.attribution.externalId).toBe("video-7")
  })

  it("uses GIF for gifs, WebP for stickers and MP4 for clips", () => {
    expect(mapKlipyItem(gif, "gif")?.fileUrl).toEndWith("a.gif")
    const sticker = mapKlipyItem(gif, "sticker")
    expect(sticker?.fileUrl).toEndWith("a.webp")
    expect(sticker?.usage).toBe("sticker")
    const clip = mapKlipyItem(
      { slug: "c", file: { mp4: "https://static.klipy.com/c.mp4" } },
      "clip",
    )
    expect(clip?.metadata.type).toBe("video")
  })

  it("drops the search suffix so the same KLIPY item always has one id", () => {
    expect(mapKlipyItem(gif, "gif")?.attribution.externalId).toBe("cat-1")
  })
})

describe("Freesound licences", () => {
  it("accepts CC0 and Attribution", () => {
    for (const license of [
      "Creative Commons 0",
      "Attribution",
      "http://creativecommons.org/publicdomain/zero/1.0/",
      "https://creativecommons.org/licenses/by/4.0/",
    ]) {
      expect(parseFreesoundLicense(license)).not.toBeNull()
    }
    expect(mapFreesoundSound(sound, "sound_effect")?.attribution).toMatchObject(
      {
        author: "bob",
        license: "CC BY 3.0",
      },
    )
  })

  it("rejects NonCommercial and anything it doesn't know", () => {
    for (const license of [
      "Attribution NonCommercial",
      "http://creativecommons.org/licenses/by-nc/3.0/",
      "http://creativecommons.org/licenses/sampling+/1.0/",
      "",
    ]) {
      expect(parseFreesoundLicense(license)).toBeNull()
      expect(mapFreesoundSound({ ...sound, license }, "audio")).toBeNull()
    }
  })
})

describe("searching", () => {
  it("requires a query and turns the page into a number", () => {
    expect(
      searchStockQuerySchema.safeParse({ type: "gif", q: " " }).success,
    ).toBe(false)
    expect(
      searchStockQuerySchema.parse({ type: "gif", q: "cat", page: "2" }).page,
    ).toBe(2)
  })

  it("reports a provider without a key as unavailable", async () => {
    delete process.env.PIXABAY_KEY
    const calls = mockFetch(() => Response.json({}))
    const result = await searchStock({ type: "image", q: "a", page: 1 }, "u")
    expect(result).toMatchObject({ available: false, items: [] })
    expect(calls).toHaveLength(0)
  })

  it("accepts only filters that fit the type", () => {
    const accepts = (type: string, filter: string) =>
      searchStockQuerySchema.safeParse({ type, filter, q: "a" }).success
    expect(accepts("image", "vector")).toBe(true)
    expect(accepts("video", "film")).toBe(true)
    expect(accepts("image", "film")).toBe(false)
    expect(accepts("video", "photo")).toBe(false)
    expect(accepts("gif", "all")).toBe(false)
  })

  it("sends the filter to the matching Pixabay endpoint", async () => {
    const calls = mockFetch((url) =>
      url.includes("/videos/") ? hits(video) : hits(image),
    )
    await searchStock({ type: "image", filter: "vector", q: "a", page: 1 }, "u")
    await searchStock({ type: "video", filter: "film", q: "a", page: 1 }, "u")
    expect(calls[0]).toContain("image_type=vector")
    expect(calls[1]).toContain("/api/videos/")
    expect(calls[1]).toContain("video_type=film")
  })

  it("stops at the 500 results Pixabay allows", async () => {
    mockFetch(() => Response.json({ totalHits: 9000, hits: [image] }))
    const hasMore = async (page: number) =>
      (await searchStock({ type: "image", q: "a", page }, "u")).hasMore
    expect(await hasMore(20)).toBe(true)
    expect(await hasMore(21)).toBe(false)
  })

  it("asks Pixabay once for the same search and keeps the key out of the cache", async () => {
    const calls = mockFetch(() => hits(image))
    const search = (q: string, filter: "all" | "photo" = "all") =>
      searchStock({ type: "image", filter, q, page: 1 }, "u")
    await Promise.all([search("Blue  Lake"), search("blue lake")])
    const cached = await search("blue lake")
    expect(cached.items).toHaveLength(1)
    expect(calls).toHaveLength(1)
    expect(JSON.stringify([...cache])).not.toContain("secret-key")
    await search("blue lake", "photo")
    expect(calls).toHaveLength(2)
  })

  it("keeps results for 24 hours", async () => {
    mockFetch(() => hits(image))
    await searchStock({ type: "image", q: "a", page: 1 }, "u")
    expect(redis.set).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      "EX",
      86_400,
    )
  })

  it("doesn't cache errors", async () => {
    mockFetch(() => new Response("no", { status: 500 }))
    const input = { type: "image", q: "a", page: 1 } as const
    await searchStock(input, "u").catch(() => null)
    expect(cache.size).toBe(0)
    mockFetch(() => hits(image))
    expect((await searchStock(input, "u")).items).toHaveLength(1)
  })

  it("still searches when Redis is down", async () => {
    spyOn(console, "error").mockImplementation(() => {})
    spyOn(redis, "get").mockRejectedValue(new Error("down"))
    spyOn(redis, "set").mockRejectedValue(new Error("down"))
    mockFetch(() => hits(image))
    const result = await searchStock({ type: "image", q: "a", page: 1 }, "u")
    expect(result.items).toHaveLength(1)
  })

  it("never puts the key in an error", async () => {
    mockFetch(() => new Response("no", { status: 500 }))
    const error = await searchStock(
      { type: "gif", q: "a", page: 1 },
      "u",
    ).catch((reason: Error) => reason)
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).not.toContain("secret-key")
  })
})

describe("importing", () => {
  it("only accepts ids, never URLs or paths", () => {
    for (const id of ["https://evil.test/a.png", "../x", "1/2", "1?x=1"]) {
      expect(importStockSchema.safeParse({ type: "image", id }).success).toBe(
        false,
      )
      expect(importStockSchema.safeParse({ type: "gif", id }).success).toBe(
        false,
      )
    }
  })

  function mockProject(existing: HfAssetRow | null = null) {
    spyOn(assetsRepo, "findAssetByExternalId").mockResolvedValue(existing)
    return spyOn(assetsRepo, "insertAsset").mockImplementation(
      async (values) => ({ id: "new", ...values }) as unknown as HfAssetRow,
    )
  }

  function mockUpload(contentType = "image/jpeg") {
    return spyOn(storage, "uploadFromUrl").mockImplementation(
      async (_source, storageKey) => ({
        url: `https://cdn/${storageKey}`,
        storageKey,
        size: 500,
        contentType,
      }),
    )
  }

  it("copies Pixabay files to our storage", async () => {
    mockProject()
    mockFetch(() => hits(image))
    const upload = mockUpload()
    const asset = await importStockItem(PROJECT, { type: "image", id: "7" })
    expect(upload).toHaveBeenCalledTimes(1)
    expect(asset.url).toStartWith("https://cdn/")
    expect(asset.storageKey).toEndWith(".jpg")
    expect(asset.source).toBe("stock")
  })

  it("saves a PNG as a PNG", async () => {
    mockProject()
    const largeImageURL = "https://pixabay.com/get/7_1280.png"
    mockFetch(() => hits({ ...image, largeImageURL }))
    mockUpload("image/png")
    const asset = await importStockItem(PROJECT, { type: "image", id: "7" })
    expect(asset.storageKey).toEndWith(".png")
    expect(asset.metadata).toMatchObject({ mimeType: "image/png" })
  })

  it("gets a new link when the cached one has expired", async () => {
    mockProject()
    const input = { type: "image", id: "7" } as const
    mockFetch(() => hits(image))
    mockUpload()
    await importStockItem(PROJECT, input)

    const largeImageURL = "https://pixabay.com/get/new_1280.jpg"
    const calls = mockFetch(() => hits({ ...image, largeImageURL }))
    const upload = mockUpload().mockRejectedValueOnce(new Error("expired"))
    upload.mockClear()
    await importStockItem(PROJECT, input)
    expect(calls).toHaveLength(1)
    expect(upload.mock.calls.map(([source]) => source)).toEqual([
      image.largeImageURL,
      largeImageURL,
    ])
  })

  it("removes a file that isn't the expected kind", async () => {
    const insert = mockProject()
    mockFetch(() => hits(image))
    mockUpload("text/html")
    const remove = spyOn(storage, "deleteFile").mockResolvedValue()
    const error = await importStockItem(PROJECT, {
      type: "image",
      id: "7",
    }).catch((reason: Error) => reason)
    expect(error).toBeInstanceOf(Error)
    expect(remove).toHaveBeenCalled()
    expect(insert).not.toHaveBeenCalled()
  })

  it("keeps only the link for KLIPY", async () => {
    mockProject()
    mockFetch(() => Response.json({ data: { data: [gif] } }))
    const upload = spyOn(storage, "uploadFromUrl")
    const asset = await importStockItem(PROJECT, { type: "gif", id: "cat-1" })
    expect(upload).not.toHaveBeenCalled()
    expect(asset.storageKey).toBeNull()
    expect(asset.url).toBe("https://static.klipy.com/a.gif")
    expect(asset.attribution?.provider).toBe("klipy")
  })

  it("returns the asset the project already has", async () => {
    const insert = mockProject({ id: "old" } as HfAssetRow)
    mockFetch(() => hits(image))
    const upload = spyOn(storage, "uploadFromUrl")
    const asset = await importStockItem(PROJECT, { type: "image", id: "7" })
    expect(asset.id).toBe("old")
    expect(upload).not.toHaveBeenCalled()
    expect(insert).not.toHaveBeenCalled()
  })
})
