import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export type VisualTypeKind =
  "Motion graphic" | "Stock" | "AI still" | "AI video"
export type VisualTypeSize = "Full" | "Icon"

export interface VisualTypeProps {
  className?: string
  type?: VisualTypeKind
  size?: VisualTypeSize
}

const VISUAL_CONFIG: Record<
  VisualTypeKind,
  { bg: string; text: string; icon: IconName }
> = {
  "Motion graphic": {
    bg: "bg-visual-motion-bg",
    text: "text-visual-motion",
    icon: "shapes",
  },
  Stock: {
    bg: "bg-visual-stock-bg",
    text: "text-visual-stock",
    icon: "film",
  },
  "AI still": {
    bg: "bg-visual-still-bg",
    text: "text-visual-still",
    icon: "image",
  },
  "AI video": {
    bg: "bg-visual-video-bg",
    text: "text-visual-video",
    icon: "clapperboard",
  },
}

export function VisualType({
  className,
  type = "Motion graphic",
  size = "Full",
}: VisualTypeProps) {
  const cfg = VISUAL_CONFIG[type]
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] whitespace-nowrap",
        size === "Icon" ? "w-6 justify-center px-1.5" : "pr-2.5 pl-2",
        cfg.bg,
        cfg.text,
        className,
      )}
    >
      <Icon name={cfg.icon} size={12} />
      {size === "Full" ? <span>{type}</span> : null}
    </span>
  )
}
