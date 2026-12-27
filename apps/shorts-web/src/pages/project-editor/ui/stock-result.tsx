import { AssetCard, Icon, IconButton, SoundAsset } from "@sohizi/ui-v2"
import { AssetCredit } from "./asset-credit"
import { VideoAssetCard } from "./video-asset-card"
import type { IconName } from "@sohizi/ui-v2"
import type { HfStockItem } from "@/shared/api"
import { formatClock } from "@/shared/lib"

export type StockResultStatus = "idle" | "adding" | "added"

const STATUS_ICONS: Record<StockResultStatus, IconName> = {
  idle: "plus",
  adding: "loader",
  added: "check",
}

export function StockResult({
  item,
  status,
  onAdd,
}: {
  item: HfStockItem
  status: StockResultStatus
  onAdd: () => void
}) {
  const where = <AssetCredit attribution={item.attribution} />
  const action = (
    <IconButton
      variant="Dark"
      size="S"
      iconName={STATUS_ICONS[status]}
      label={
        status === "added"
          ? `${item.title} is in your project`
          : `Add ${item.title}`
      }
      disabled={status !== "idle"}
      onClick={onAdd}
    />
  )

  if (item.type === "audio" || item.type === "sound_effect") {
    return (
      <SoundAsset
        className="w-full cursor-default"
        name={item.title}
        where={where}
        src={item.playbackUrl ?? undefined}
        length={item.duration ? formatClock(item.duration) : ""}
        action={action}
      />
    )
  }
  if (item.playbackUrl) {
    return (
      <VideoAssetCard
        name={item.title}
        where={where}
        src={item.playbackUrl}
        posterUrl={item.previewUrl}
        action={action}
      />
    )
  }
  return (
    <AssetCard
      className="cursor-default"
      name={item.title}
      where={where}
      imageUrl={item.previewUrl}
      kind={
        <Icon name={item.type === "sticker" ? "shapes" : "image"} size={14} />
      }
      action={action}
    />
  )
}
