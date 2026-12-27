import * as React from "react"
import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { cn } from "./lib/utils"
import { Toggle } from "./toggle"

export interface ExportDialogProps {
  className?: string
  selectedPreset?: "shorts" | "youtube" | "project"
  burnCaptions?: boolean
  onPresetChange?: (preset: "shorts" | "youtube" | "project") => void
  onBurnCaptionsChange?: (burn: boolean) => void
  onClose?: () => void
  onExport?: () => void
}

export function ExportDialog({
  className,
  selectedPreset = "shorts",
  burnCaptions = true,
  onPresetChange,
  onBurnCaptionsChange,
  onClose,
  onExport,
}: ExportDialogProps) {
  const [preset, setPreset] = React.useState(selectedPreset)
  const [captions, setCaptions] = React.useState(burnCaptions)

  const presets: Array<{
    id: "shorts" | "youtube" | "project"
    title: string
    desc: string
  }> = [
    {
      id: "shorts",
      title: "Shorts, Reels, TikTok",
      desc: "9:16, 1080 by 1920, MP4",
    },
    {
      id: "youtube",
      title: "YouTube",
      desc: "16:9, 3840 by 2160, MP4",
    },
    {
      id: "project",
      title: "Editable project",
      desc: "Layers, audio and captions as a zip",
    },
  ]

  return (
    <div
      className={cn(
        "shadow-float flex w-full max-w-110 flex-col items-start gap-5 rounded-xl border border-glass-edge bg-surface-1 p-6",
        className,
      )}
    >
      <div className="flex w-full items-center justify-between">
        <h3 className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary">
          Export
        </h3>
        <IconButton
          variant="Ghost"
          size="S"
          iconName="x"
          label="Close"
          onClick={onClose}
        />
      </div>

      <div className="flex w-full flex-col gap-2">
        {presets.map((p) => {
          const isSelected = preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPreset(p.id)
                onPresetChange?.(p.id)
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 rounded-md p-3.5 text-left transition-colors",
                isSelected
                  ? "bg-fire-ember border border-border-fire"
                  : "border border-border-subtle bg-surface-2 hover:border-border-strong",
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
                  {p.title}
                </span>
                <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
                  {p.desc}
                </span>
              </div>
              {isSelected ? (
                <span className="bg-fire-action flex size-5 shrink-0 items-center justify-center rounded-full text-text-on-fire">
                  <Icon name="check" size={12} />
                </span>
              ) : (
                <span className="size-5 shrink-0 rounded-full border border-border-strong" />
              )}
            </button>
          )
        })}
      </div>

      <div className="flex w-full items-center justify-between">
        <span className="text-[0.875rem] leading-5.25 text-text-primary">
          Burn in captions
        </span>
        <Toggle
          checked={captions}
          onCheckedChange={(next) => {
            setCaptions(next)
            onBurnCaptionsChange?.(next)
          }}
        />
      </div>

      <Button
        variant="Fire"
        size="L"
        label="Export video"
        lead={<Icon name="download" size={18} />}
        className="w-full"
        onClick={onExport}
      />
    </div>
  )
}
