import * as React from "react"
import { Badge } from "./badge"
import { Icon } from "./icon"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import { ProgressBar } from "./progress-bar"
import { VisualType } from "./visual-type"
import type { VisualTypeKind } from "./visual-type"

export type SceneCardState = "Planned" | "Generating" | "Ready" | "Selected"

export interface SceneCardProps extends React.HTMLAttributes<HTMLDivElement> {
  number?: string | number
  duration?: string
  line?: string
  visualType?: VisualTypeKind
  state?: SceneCardState
  progress?: number
  imageUrl?: string
}

export function SceneCard({
  className,
  number = "03",
  duration = "6.2s",
  line = "Within three hours, a warehouse of pitch and brandy caught.",
  visualType = "AI video",
  state = "Ready",
  progress = 70,
  imageUrl,
  ...props
}: SceneCardProps) {
  const isPlanned = state === "Planned"
  const isGenerating = state === "Generating"
  const isSelected = state === "Selected"

  return (
    <div
      className={cn(
        "flex w-50 shrink-0 cursor-pointer flex-col items-start gap-2.5 rounded-lg bg-surface-2 p-2.5 pb-3.5 transition-all",
        isSelected
          ? "border-[1.5px] border-border-fire shadow-(--shadow-glow-fire)"
          : "border border-border-subtle hover:border-border-strong",
        className,
      )}
      {...props}
    >
      <div className="relative h-55 w-full overflow-hidden rounded-md bg-surface-1">
        {!isPlanned && !isGenerating ? (
          imageUrl ? (
            <img
              src={imageUrl}
              alt={`Scene ${number}`}
              className="size-full object-cover"
            />
          ) : (
            <ProjectPlaceholder style="Ember" className="size-full" />
          )
        ) : null}

        {isPlanned ? (
          <div className="flex size-full items-center justify-center text-text-tertiary">
            <Icon name="clapperboard" size={28} />
          </div>
        ) : null}

        {isGenerating ? (
          <div className="flex size-full flex-col items-center justify-center gap-2.5 px-5">
            <Icon
              name="loader"
              size={24}
              className="animate-spin text-text-fire"
            />
            <ProgressBar value={progress} className="w-30" />
          </div>
        ) : null}

        <div className="glass-thin absolute top-2 left-2 flex h-5.5 items-center rounded-full px-2 font-mono text-[0.6875rem] leading-4 text-text-primary">
          {number}
        </div>
        <div className="glass-thin absolute top-2 right-2 flex h-5.5 items-center rounded-full px-2 font-mono text-[0.6875rem] leading-4 text-text-primary">
          {duration}
        </div>
      </div>

      <div className="flex w-full items-center justify-between px-0.5">
        <VisualType type={visualType} size="Full" />
        {isGenerating ? <Badge tone="Working" label="Making" /> : null}
      </div>

      <p className="line-clamp-3 w-full px-0.5 text-[0.8125rem] leading-4.5 text-text-secondary">
        {line}
      </p>
    </div>
  )
}

export type SceneRowState = "Default" | "Selected"

export interface SceneRowProps extends React.HTMLAttributes<HTMLDivElement> {
  number?: string | number
  duration?: string
  line?: string
  visualNote?: string
  visualType?: VisualTypeKind
  state?: SceneRowState
  selected?: boolean
}

export function SceneRow({
  className,
  number = "03",
  duration = "6.2s",
  line = "Within three hours, a warehouse of pitch and brandy caught.",
  visualNote = "Slow push into burning riverside warehouse, embers rising",
  visualType = "AI video",
  state,
  selected,
  ...props
}: SceneRowProps) {
  const isSelected = state === "Selected" || Boolean(selected)

  return (
    <div
      className={cn(
        "flex w-full max-w-170 cursor-pointer items-center gap-3.5 rounded-md px-4 py-3.5 transition-colors",
        isSelected
          ? "border border-border-fire bg-surface-3"
          : "border border-border-subtle bg-surface-2 hover:bg-surface-3",
        className,
      )}
      {...props}
    >
      <Icon
        name="grip-vertical"
        size={16}
        className="shrink-0 text-text-tertiary"
      />
      <span className="w-6 shrink-0 font-mono text-[0.8125rem] leading-4.5 text-text-tertiary">
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p className="w-full text-[0.875rem] leading-5.25 text-text-primary">
          {line}
        </p>
        <p className="w-full text-[0.8125rem] leading-4.5 text-text-tertiary">
          {visualNote}
        </p>
      </div>
      <VisualType type={visualType} size="Full" />
      <span className="w-10 shrink-0 text-right font-mono text-[0.8125rem] leading-4.5 text-text-secondary">
        {duration}
      </span>
    </div>
  )
}

export type AssetTileState = "Default" | "Selected"

export interface AssetTileProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string
  role?: string
  state?: AssetTileState
  selected?: boolean
  imageUrl?: string
}

export function AssetTile({
  className,
  name = "Thomas Farriner",
  role = "King's baker",
  state,
  selected,
  imageUrl,
  ...props
}: AssetTileProps) {
  const isSelected = state === "Selected" || Boolean(selected)

  return (
    <div
      className={cn(
        "flex w-37 shrink-0 cursor-pointer flex-col items-start gap-2 rounded-lg bg-surface-2 p-2 pb-3 transition-all",
        isSelected
          ? "border-[1.5px] border-border-fire"
          : "border border-border-subtle hover:border-border-strong",
        className,
      )}
      {...props}
    >
      <div className="relative size-33 overflow-hidden rounded-md bg-surface-1">
        {imageUrl ? (
          <img src={imageUrl} alt={name} className="size-full object-cover" />
        ) : (
          <ProjectPlaceholder style="Gold" className="size-full" />
        )}
      </div>
      <div className="flex w-full flex-col items-start gap-0.5 px-1">
        <p className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {name}
        </p>
        <p className="w-full truncate text-[0.8125rem] leading-4.5 text-text-tertiary">
          {role}
        </p>
      </div>
    </div>
  )
}
