import { useState } from "react"
import { Dialog, SegmentedControl } from "@sohizi/ui-v2"
import { StockSearch } from "./stock-search"
import { UploadAssetForm } from "./upload-asset-form"
import type { AssetUploadKind } from "../model/asset-upload"
import type { HfAsset } from "@/shared/api"

type AddSource = "computer" | "stock"

const SOURCE_OPTIONS: Array<{ value: AddSource; label: string }> = [
  { value: "computer", label: "From computer" },
  { value: "stock", label: "From stock" },
]

const TITLES: Record<AssetUploadKind, string> = {
  image: "Add an image",
  video: "Add a video",
  audio: "Add audio",
}

type AddAssetProps = {
  projectId: string
  kind: AssetUploadKind
  assets: ReadonlyArray<HfAsset>
  onClose: () => void
}

function AddAssetContent({ projectId, kind, assets, onClose }: AddAssetProps) {
  const [source, setSource] = useState<AddSource>("computer")
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        className="self-start"
        options={SOURCE_OPTIONS}
        value={source}
        onValueChange={setSource}
      />
      {source === "computer" ? (
        <UploadAssetForm projectId={projectId} kind={kind} onDone={onClose} />
      ) : (
        <StockSearch projectId={projectId} initialType={kind} assets={assets} />
      )}
    </div>
  )
}

export function AddAssetDialog({
  open,
  ...props
}: AddAssetProps & { open: boolean }) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) props.onClose()
      }}
      title={TITLES[props.kind]}
      className="max-w-180"
    >
      {open ? <AddAssetContent {...props} /> : null}
    </Dialog>
  )
}
