import { AssetCard, Icon, SoundAsset } from "@sohizi/ui-v2"
import { AssetCredit } from "./asset-credit"
import { FontSample } from "./font-sample"
import { VideoAssetCard } from "./video-asset-card"
import type { IconName } from "@sohizi/ui-v2"
import type { AssetSection } from "../model/asset-sections"
import type { HfAsset, HfReference, HfReferenceType } from "@/shared/api"
import { formatClock } from "@/shared/lib"

const REFERENCE_ICONS: Record<HfReferenceType, IconName> = {
  character: "user",
  location: "map-pin",
  object: "package",
  brand: "palette",
  voice: "mic",
  font: "type",
}

function describeAsset(asset: HfAsset): React.ReactNode {
  if (asset.attribution) return <AssetCredit attribution={asset.attribution} />
  return asset.source === "ai_generated" ? "Made by Koli" : "Uploaded"
}

function FontTile({ url }: { url: string }) {
  return (
    <span className="flex size-full items-center justify-center">
      <FontSample
        url={url}
        text="Aa"
        className="text-[2.5rem] leading-12 text-text-primary"
      />
    </span>
  )
}

function ReferenceCard({
  reference,
  asset,
}: {
  reference: HfReference
  asset: HfAsset | undefined
}) {
  return (
    <AssetCard
      className="cursor-default"
      name={reference.name}
      where={`@${reference.slug}`}
      imageUrl={reference.imageUrl}
      media={
        reference.type === "font" && asset ? (
          <FontTile url={asset.url} />
        ) : undefined
      }
      kind={<Icon name={REFERENCE_ICONS[reference.type]} size={14} />}
    />
  )
}

function AssetItem({ asset }: { asset: HfAsset }) {
  const where = describeAsset(asset)
  if (asset.type === "audio") {
    const { duration } = asset.metadata
    return (
      <SoundAsset
        className="cursor-default"
        name={asset.name}
        where={where}
        src={asset.url}
        length={duration ? formatClock(duration) : ""}
      />
    )
  }
  if (asset.type === "video") {
    return <VideoAssetCard name={asset.name} where={where} src={asset.url} />
  }
  if (asset.type === "font") {
    return (
      <AssetCard
        className="cursor-default"
        name={asset.name}
        where={where}
        media={<FontTile url={asset.url} />}
        kind={<Icon name="type" size={14} />}
      />
    )
  }
  return (
    <AssetCard
      className="cursor-default"
      name={asset.name}
      where={where}
      imageUrl={asset.type === "lottie" ? null : asset.url}
      kind={
        <Icon name={asset.usage === "sticker" ? "shapes" : "image"} size={14} />
      }
    />
  )
}

export function AssetSectionGrid({
  section,
  assets,
}: {
  section: AssetSection
  /** All project assets, to find the file behind a reference. */
  assets: ReadonlyArray<HfAsset>
}) {
  const headingId = `assets-${section.kind}`
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2
          id={headingId}
          className="text-[0.875rem] leading-5 font-medium text-text-primary"
        >
          {section.label}
        </h2>
        <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
          {section.items.length}
        </span>
      </div>
      <div className="flex flex-wrap gap-3">
        {section.kind === "references"
          ? section.items.map((reference) => (
              <ReferenceCard
                key={reference.id}
                reference={reference}
                asset={assets.find((asset) => asset.id === reference.assetId)}
              />
            ))
          : section.items.map((asset) => (
              <AssetItem key={asset.id} asset={asset} />
            ))}
      </div>
    </section>
  )
}
