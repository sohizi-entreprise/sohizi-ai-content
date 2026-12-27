import { describe, expect, it } from "bun:test"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { AssetsView } from "./assets-view"
import { StockResult } from "./stock-result"
import { StockSearch } from "./stock-search"
import type { HfAsset, HfStockItem } from "@/shared/api"
import { hfVideoKeys } from "@/shared/api"

function render(node: React.ReactNode, assets: Array<HfAsset> = []) {
  const client = new QueryClient()
  client.setQueryData(hfVideoKeys.assets("p"), assets)
  client.setQueryData(hfVideoKeys.references("p"), [])
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>{node}</QueryClientProvider>,
  )
}

const song: HfAsset = {
  id: "song",
  name: "Door creak",
  type: "audio",
  source: "stock",
  usage: "sfx",
  url: "https://cdn/door.mp3",
  metadata: { duration: 12 },
  attribution: {
    provider: "freesound",
    externalId: "9",
    author: "bob",
    authorUrl: "https://freesound.org/people/bob/",
    sourceUrl: "https://freesound.org/s/9/",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
  createdAt: "2026-01-01T00:00:00.000Z",
}

describe("AssetsView", () => {
  it("offers a first asset and a reference when the project is empty", () => {
    const html = render(<AssetsView projectId="p" />)
    expect(html).toContain("No assets yet")
    expect(html).toContain("Create reference")
    expect(html).not.toContain("Filter assets")
  })

  it("lists sections that have something, with the credit on the card", () => {
    const html = render(<AssetsView projectId="p" />, [song])
    expect(html).toContain("1 asset, sorted by type")
    expect(html).toContain('id="assets-audio"')
    expect(html).not.toContain('id="assets-images"')
    expect(html).toContain("https://creativecommons.org/licenses/by/4.0/")
    expect(html).toContain('aria-label="Play Door creak"')
  })
})

describe("stock search", () => {
  const item: HfStockItem = {
    id: "7",
    type: "image",
    title: "A lake",
    previewUrl: "https://pixabay.com/get/7_640.jpg",
    playbackUrl: null,
    attribution: {
      provider: "pixabay",
      externalId: "image-7",
      author: "Ada",
      authorUrl: "https://pixabay.com/users/Ada-5/",
      sourceUrl: "https://pixabay.com/photos/lake-7/",
    },
  }

  it("shows all seven types and names the provider", () => {
    const html = render(
      <StockSearch projectId="p" initialType="gif" assets={[]} />,
    )
    for (const label of [
      "Sound effect",
      "Audio",
      "Video",
      "Image",
      "GIF",
      "Stickers",
      "Clips",
    ]) {
      expect(html).toContain(`<span>${label}</span>`)
    }
    expect(html).toContain('placeholder="Search KLIPY"')
    expect(html).toContain("Powered by KLIPY")
  })

  it("shows filters only for types that have them", () => {
    const search = (type: "image" | "video" | "gif") =>
      render(<StockSearch projectId="p" initialType={type} assets={[]} />)
    expect(search("image")).toContain("<span>Illustrations</span>")
    expect(search("video")).toContain("<span>Animation</span>")
    expect(search("video")).not.toContain("<span>Vectors</span>")
    expect(search("gif")).not.toContain("<span>All</span>")
  })

  it("credits a result and marks one that was already added", () => {
    const html = render(
      <StockResult item={item} status="added" onAdd={() => {}} />,
    )
    expect(html).toContain("https://pixabay.com/users/Ada-5/")
    expect(html).toContain("A lake is in your project")
    expect(html).toContain("disabled")
  })
})
