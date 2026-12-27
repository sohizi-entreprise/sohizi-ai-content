import * as React from "react"
import { Dialog } from "./app-shell"
import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import type { ProjectPlaceholderStyle } from "./illustrations"

export type ChatImageType = "Single" | "Gallery" | "Loading" | "Failed"

export interface ChatImageItem {
  id?: string
  src?: string
  alt?: string
  placeholderStyle?: ProjectPlaceholderStyle
}

export interface ChatImageProps {
  className?: string
  type?: ChatImageType
  src?: string
  caption?: string
  showCaption?: boolean
  hover?: boolean
  items?: ReadonlyArray<ChatImageItem>
  moreCount?: number
  onDownload?: () => void
  onOpenFullSize?: () => void
  onRetry?: () => void
}

const DEFAULT_GALLERY_ITEMS: ReadonlyArray<ChatImageItem> = [
  { id: "bakery", src: "/templates/template-1.jpg", placeholderStyle: "Ember" },
  { id: "lane", src: "/templates/template-2.jpg", placeholderStyle: "Gold" },
  { id: "map", src: "/templates/template-3.jpg", placeholderStyle: "Dusk" },
  { id: "ruins", src: "/templates/template-4.jpg", placeholderStyle: "Ash" },
]

function buildDownloadFilename(url: string, caption?: string): string {
  try {
    const pathname = new URL(
      url,
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost",
    ).pathname
    const lastSegment = pathname.split("/").pop()?.trim()
    if (lastSegment && /\.[a-z0-9]{2,5}$/i.test(lastSegment)) {
      return lastSegment
    }
  } catch {
    // Ignore URL parse errors and fall back to caption slug
  }

  const slug = (caption ?? "koli-image")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return `${slug || "koli-image"}.jpg`
}

async function triggerImageDownload(
  url: string,
  caption?: string,
): Promise<void> {
  if (typeof document === "undefined") return
  const filename = buildDownloadFilename(url, caption)

  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error("Download fetch failed")
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = objectUrl
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  } catch {
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    link.target = "_blank"
    link.rel = "noreferrer"
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
}

export function ChatImage({
  className,
  type,
  src,
  caption = "Scene 1: the oven on Pudding Lane, just after midnight.",
  showCaption = true,
  hover = false,
  items = DEFAULT_GALLERY_ITEMS,
  moreCount = 3,
  onDownload,
  onOpenFullSize,
  onRetry,
}: ChatImageProps) {
  const [runtimeState, setRuntimeState] = React.useState<
    "idle" | "loaded" | "failed"
  >("idle")
  const [retryKey, setRetryKey] = React.useState(0)
  const [fullSizeOpen, setFullSizeOpen] = React.useState(false)
  const [selectedGalleryIdx, setSelectedGalleryIdx] = React.useState(0)

  const effectiveType: ChatImageType =
    type ?? (runtimeState === "failed" ? "Failed" : "Single")

  const isFailed = effectiveType === "Failed"
  const isGallery = effectiveType === "Gallery"
  const isLoading = effectiveType === "Loading"
  const isSingle = effectiveType === "Single"

  const resolvedSingleSrc = src ?? "/templates/template-1.jpg"
  const resolvedCaption = isGallery
    ? caption === "Scene 1: the oven on Pudding Lane, just after midnight."
      ? "7 stills from the storyboard"
      : caption
    : caption

  const activePreviewSrc = isGallery
    ? (items[selectedGalleryIdx]?.src ?? resolvedSingleSrc)
    : resolvedSingleSrc

  const handleRetry = () => {
    setRuntimeState("idle")
    setRetryKey((k) => k + 1)
    onRetry?.()
  }

  const handleDownload = (
    event: React.MouseEvent<HTMLButtonElement>,
    targetUrl = activePreviewSrc,
  ) => {
    event.stopPropagation()
    onDownload?.()
    void triggerImageDownload(targetUrl, resolvedCaption)
  }

  const handleOpenFullSize = (
    event?: React.MouseEvent<HTMLElement>,
    galleryIdx = 0,
  ) => {
    event?.stopPropagation()
    setSelectedGalleryIdx(galleryIdx)
    if (onOpenFullSize) {
      onOpenFullSize()
      return
    }
    setFullSizeOpen(true)
  }

  return (
    <>
      <div
        className={cn(
          "flex w-full max-w-85 min-w-0 flex-col items-start gap-2",
          className,
        )}
      >
        {isSingle ? (
          <div className="group relative w-full overflow-hidden rounded-[0.75rem] border border-border-subtle bg-surface-2">
            <img
              key={retryKey}
              src={resolvedSingleSrc}
              alt={showCaption ? resolvedCaption : ""}
              loading="lazy"
              decoding="async"
              onClick={(e) => handleOpenFullSize(e, 0)}
              onLoad={() => setRuntimeState("loaded")}
              onError={() => {
                if (!type) setRuntimeState("failed")
              }}
              className="block h-auto w-full cursor-zoom-in object-contain"
            />

            <div
              className={cn(
                "absolute top-1.75 right-1.75 z-10 flex items-start gap-1 transition-opacity",
                hover
                  ? "opacity-100"
                  : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
              )}
            >
              <IconButton
                variant="Glass"
                size="S"
                iconName="download"
                label="Download"
                onClick={(e) => handleDownload(e, resolvedSingleSrc)}
              />
              <IconButton
                variant="Glass"
                size="S"
                iconName="maximize"
                label="Open full size"
                onClick={(e) => handleOpenFullSize(e, 0)}
              />
            </div>
          </div>
        ) : null}

        {isGallery ? (
          <div className="grid w-full grid-cols-2 items-start gap-1.5">
            {items.slice(0, 4).map((item, idx) => {
              const isFourthWithOverflow = idx === 3 && moreCount > 0
              return (
                <button
                  key={item.id ?? idx}
                  type="button"
                  onClick={(e) => handleOpenFullSize(e, idx)}
                  className="group relative w-full cursor-pointer overflow-hidden rounded-[0.625rem] border border-border-subtle bg-surface-2 p-0 text-left transition-colors hover:border-border-strong"
                >
                  {item.src ? (
                    <img
                      src={item.src}
                      alt={item.alt ?? ""}
                      loading="lazy"
                      decoding="async"
                      className="block h-auto w-full object-contain"
                    />
                  ) : (
                    <ProjectPlaceholder
                      style={item.placeholderStyle ?? "Ember"}
                      className="block h-auto w-full"
                    />
                  )}
                  {isFourthWithOverflow ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-surface-glass-strong">
                      <span className="text-[1rem] leading-5.5 font-medium tracking-[-0.005rem] text-text-primary">
                        +{moreCount}
                      </span>
                    </div>
                  ) : null}
                </button>
              )
            })}
          </div>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            className="bg-surface-shimmer flex h-53 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[0.75rem] border border-border-subtle"
          >
            <Icon name="image" size={20} className="text-text-tertiary" />
            <span className="text-[0.8125rem] leading-4.5 text-text-tertiary">
              Loading image
            </span>
          </div>
        ) : null}

        {isFailed ? (
          <div className="flex h-33 w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[0.75rem] border border-dashed border-border-subtle bg-surface-hover">
            <Icon
              name="circle-alert"
              size={18}
              className="text-text-tertiary"
            />
            <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
              {"Couldn't load this image"}
            </span>
            <Button
              variant="Ghost"
              size="S"
              lead={<Icon name="refresh-cw" size={14} />}
              label="Try again"
              onClick={handleRetry}
            />
          </div>
        ) : null}

        {showCaption && resolvedCaption ? (
          <p className="m-0 w-full min-w-0 text-[0.8125rem] leading-4.5 wrap-break-word text-text-tertiary">
            {resolvedCaption}
          </p>
        ) : null}
      </div>

      <Dialog
        open={fullSizeOpen}
        onOpenChange={setFullSizeOpen}
        className="max-w-200 p-4"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 min-w-0 flex-1 truncate text-[0.875rem] leading-5 font-medium text-text-primary">
              {resolvedCaption || "Image preview"}
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                variant="Dark"
                size="S"
                lead={<Icon name="download" size={14} />}
                label="Download"
                onClick={(e) => handleDownload(e, activePreviewSrc)}
              />
              <IconButton
                variant="Ghost"
                size="S"
                iconName="x"
                label="Close"
                onClick={() => setFullSizeOpen(false)}
              />
            </div>
          </div>

          <div className="flex max-h-[75vh] w-full items-center justify-center overflow-hidden rounded-[0.75rem] border border-border-subtle bg-bg-canvas">
            <img
              src={activePreviewSrc}
              alt={resolvedCaption}
              className="block max-h-[75vh] w-auto max-w-full object-contain"
            />
          </div>

          {isGallery && items.length > 1 ? (
            <div className="flex items-center justify-center gap-2 overflow-x-auto pt-1">
              {items.map((item, idx) => (
                <button
                  key={item.id ?? idx}
                  type="button"
                  onClick={() => setSelectedGalleryIdx(idx)}
                  className={cn(
                    "relative h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-sm border bg-surface-2 p-0 transition-colors",
                    selectedGalleryIdx === idx
                      ? "border-border-fire"
                      : "border-border-subtle hover:border-border-strong",
                  )}
                >
                  {item.src ? (
                    <img
                      src={item.src}
                      alt={item.alt ?? ""}
                      className="size-full object-cover"
                    />
                  ) : (
                    <ProjectPlaceholder
                      style={item.placeholderStyle ?? "Ember"}
                      className="size-full"
                    />
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </Dialog>
    </>
  )
}
