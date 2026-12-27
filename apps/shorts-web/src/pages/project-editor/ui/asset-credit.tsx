import { getAssetCredit } from "../model/asset-credit"
import type { HfAssetAttribution } from "@/shared/api"

export function AssetCredit({
  attribution,
}: {
  attribution: HfAssetAttribution
}) {
  return (
    <>
      {getAssetCredit(attribution).map((part, index) => (
        <span key={part.label}>
          {index > 0 ? ", " : null}
          {part.url ? (
            <a
              href={part.url}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-2 hover:text-text-primary hover:underline"
            >
              {part.label}
            </a>
          ) : (
            part.label
          )}
        </span>
      ))}
    </>
  )
}
