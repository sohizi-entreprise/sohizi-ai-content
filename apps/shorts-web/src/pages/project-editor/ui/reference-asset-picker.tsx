import { Button, Icon } from "@sohizi/ui-v2"
import {
  REFERENCE_ASSET_TYPE,
  getReferenceAssets,
} from "../model/reference-form"
import { FontSample } from "./font-sample"
import type { HfAsset, HfReferenceType } from "@/shared/api"

type ReferenceAssetType = "image" | "audio" | "font"

const ASSET_LABELS: Record<
  ReferenceAssetType,
  { legend: string; missing: string }
> = {
  image: { legend: "Image", missing: "Add an image to this project first." },
  audio: {
    legend: "Voice sample",
    missing: "Add an audio file to this project first.",
  },
  font: { legend: "Font", missing: "Add a font to this project first." },
}

function AssetThumbnail({ asset }: { asset: HfAsset }) {
  if (asset.type === "image") {
    return (
      <img
        src={asset.url}
        alt=""
        loading="lazy"
        className="size-full object-cover"
      />
    )
  }
  if (asset.type === "font") {
    return (
      <FontSample
        url={asset.url}
        text="Aa"
        className="text-[1.5rem] text-text-primary"
      />
    )
  }
  return <Icon name="music" size={18} />
}

export function ReferenceAssetPicker({
  type,
  assets,
  value,
  onChange,
  onAddAsset,
}: {
  type: HfReferenceType
  assets: ReadonlyArray<HfAsset>
  value: string | null
  onChange: (assetId: string) => void
  onAddAsset: (kind: ReferenceAssetType) => void
}) {
  const assetType = REFERENCE_ASSET_TYPE[type]
  const { legend, missing } = ASSET_LABELS[assetType]
  const choices = getReferenceAssets(type, assets)

  return (
    <fieldset>
      <legend className="mb-2 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-secondary">
        {legend}
      </legend>
      {choices.length === 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface-2 p-3">
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            {missing}
          </p>
          <Button
            variant="Dark"
            size="S"
            label="Add one"
            onClick={() => onAddAsset(assetType)}
          />
        </div>
      ) : (
        <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto p-1">
          {choices.map((asset) => (
            <label
              key={asset.id}
              className="relative flex cursor-pointer flex-col gap-1 rounded-md border border-border-subtle bg-surface-2 p-1.5 has-checked:border-border-fire has-focus-visible:outline-2 has-focus-visible:outline-border-fire"
            >
              <input
                type="radio"
                name="assetId"
                required
                value={asset.id}
                checked={value === asset.id}
                onChange={() => onChange(asset.id)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="flex h-16 items-center justify-center overflow-hidden rounded-sm bg-surface-3 text-text-secondary">
                <AssetThumbnail asset={asset} />
              </span>
              <span className="truncate text-[0.75rem] leading-4 text-text-primary">
                {asset.name}
              </span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  )
}
