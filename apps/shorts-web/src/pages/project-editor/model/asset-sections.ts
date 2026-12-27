import type { HfAsset, HfAssetType, HfReference } from "@/shared/api"

type AssetOnlyKind = "images" | "audio" | "video" | "font"

export type AssetSectionKind = "references" | AssetOnlyKind

export type AssetFilter = "all" | AssetSectionKind

export type AssetSection =
  | { kind: "references"; label: string; items: Array<HfReference> }
  | { kind: AssetOnlyKind; label: string; items: Array<HfAsset> }

const ASSET_SECTIONS: Array<{
  kind: AssetOnlyKind
  label: string
  types: ReadonlyArray<HfAssetType>
}> = [
  { kind: "images", label: "Images", types: ["image", "gif", "lottie"] },
  { kind: "audio", label: "Audio", types: ["audio"] },
  { kind: "video", label: "Video", types: ["video"] },
  { kind: "font", label: "Font", types: ["font"] },
]

export function buildAssetSections(
  assets: ReadonlyArray<HfAsset>,
  references: ReadonlyArray<HfReference>,
): Array<AssetSection> {
  return [
    { kind: "references", label: "References", items: [...references] },
    ...ASSET_SECTIONS.map(({ kind, label, types }) => ({
      kind,
      label,
      items: assets.filter((asset) => types.includes(asset.type)),
    })),
  ]
}

export function countAssets(sections: ReadonlyArray<AssetSection>): number {
  return sections.reduce((total, section) => total + section.items.length, 0)
}

/** Empty sections are left out, so a filter with nothing in it returns no sections. */
export function getVisibleSections(
  sections: ReadonlyArray<AssetSection>,
  filter: AssetFilter,
): Array<AssetSection> {
  return sections.filter(
    (section) =>
      section.items.length > 0 && (filter === "all" || section.kind === filter),
  )
}
