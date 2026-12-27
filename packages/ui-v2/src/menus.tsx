import * as React from "react"
import { Button } from "./button"
import { Chip } from "./chip"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export interface MenuRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title?: string
  helper?: string
  icon?: React.ReactNode
  iconName?: IconName
  state?: "Default" | "Hover" | "Selected"
  selected?: boolean
}

export function MenuRow({
  className,
  title = "Title",
  helper = "Helper",
  icon,
  iconName = "upload",
  state = "Default",
  selected = false,
  type = "button",
  ...props
}: MenuRowProps) {
  const isSelected = state === "Selected" || selected
  const isHover = state === "Hover"

  return (
    <button
      type={type}
      className={cn(
        "flex w-full max-w-95 cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors",
        isSelected
          ? "bg-surface-selected"
          : isHover
            ? "bg-surface-hover"
            : "hover:bg-surface-hover",
        className,
      )}
      {...props}
    >
      <span className="inline-flex shrink-0 text-text-secondary [&_svg]:size-4.5">
        {icon ?? <Icon name={iconName} size={18} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="w-full truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {helper}
        </span>
      </div>
      {isSelected ? (
        <Icon name="check" size={16} className="shrink-0 text-text-fire" />
      ) : null}
    </button>
  )
}

export interface AttachMenuProps {
  className?: string
  onSelect?: (option: string) => void
}

export function AttachMenu({ className, onSelect }: AttachMenuProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-85 flex-col items-start gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      <MenuRow
        title="Upload files"
        helper="Images, video, audio or PDF"
        iconName="upload"
        state="Hover"
        onClick={() => onSelect?.("upload")}
      />
      <MenuRow
        title="Paste a link"
        helper="An article, a video or your product page"
        iconName="link"
        onClick={() => onSelect?.("link")}
      />
      <MenuRow
        title="Choose from Library"
        helper="Characters, clips and brand files"
        iconName="layers"
        onClick={() => onSelect?.("library")}
      />
      <MenuRow
        title="Record your voice"
        helper="Talk the story through"
        iconName="mic"
        onClick={() => onSelect?.("voice")}
      />
    </div>
  )
}

export interface ApprovalMenuProps {
  className?: string
  selected?: "every" | "large" | "never"
  onSelect?: (mode: "every" | "large" | "never") => void
}

export function ApprovalMenu({
  className,
  selected = "every",
  onSelect,
}: ApprovalMenuProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-95 flex-col items-start gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      <MenuRow
        title="Approval on every main step"
        helper="Koli checks with you after the script, outline and assets"
        iconName="shield-check"
        selected={selected === "every"}
        onClick={() => onSelect?.("every")}
      />
      <MenuRow
        title="Approve large cost generation only"
        helper="Koli asks above 50 credits"
        iconName="zap"
        selected={selected === "large"}
        onClick={() => onSelect?.("large")}
      />
      <MenuRow
        title="Never ask approval"
        helper="Koli spends credits without checking"
        iconName="play"
        selected={selected === "never"}
        onClick={() => onSelect?.("never")}
      />
    </div>
  )
}

export interface VoiceTagMenuProps {
  className?: string
  selectedTags?: Array<string>
  onToggleTag?: (tag: string) => void
}

export function VoiceTagMenu({
  className,
  selectedTags = ["faster", "tense"],
  onToggleTag,
}: VoiceTagMenuProps) {
  const tags = [
    "faster",
    "tense",
    "quiet",
    "warm",
    "slow, heavy",
    "pause first",
    "matter-of-fact",
  ]

  return (
    <div
      className={cn(
        "shadow-float flex w-95 flex-col items-start gap-3 rounded-lg border border-border-strong bg-surface-3 p-4",
        className,
      )}
    >
      <p className="text-[0.875rem] leading-5 font-medium text-text-primary">
        How should this part be read?
      </p>
      <div className="flex w-full flex-wrap items-center gap-2">
        {tags.map((tag) => (
          <Chip
            key={tag}
            label={tag}
            selected={selectedTags.includes(tag)}
            onClick={() => onToggleTag?.(tag)}
          />
        ))}
      </div>
      <div className="flex w-full items-center rounded-md border border-border-subtle bg-surface-1 px-3 py-2.5">
        <input
          type="text"
          placeholder="Or describe it in your own words"
          className="w-full bg-transparent text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="Dark"
          size="S"
          label="Hear it"
          lead={<Icon name="play" size={14} />}
        />
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          5 second sample, free
        </span>
      </div>
    </div>
  )
}

export interface MusicMenuProps {
  className?: string
}

export function MusicMenu({ className }: MusicMenuProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-95 flex-col items-start gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      <div className="w-full p-1.5">
        <div className="flex w-full items-center rounded-md border border-border-subtle bg-surface-1 px-3 py-2.5">
          <input
            type="text"
            placeholder="Describe the music you want"
            className="w-full bg-transparent text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none"
          />
        </div>
      </div>
      <MenuRow
        title="Embers"
        helper="Slow strings, low drums"
        iconName="volume-2"
        selected
      />
      <MenuRow
        title="Night watch"
        helper="One piano, room noise"
        iconName="play"
      />
      <MenuRow
        title="Bells at dawn"
        helper="Church bells, long echoes"
        iconName="play"
      />
      <MenuRow title="Use my own track" helper="MP3 or WAV" iconName="upload" />
    </div>
  )
}

export interface VoiceMenuProps {
  className?: string
}

export function VoiceMenu({ className }: VoiceMenuProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-95 flex-col items-start gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      <div className="w-full p-1.5">
        <div className="flex w-full items-center rounded-md border border-border-subtle bg-surface-1 px-3 py-2.5">
          <input
            type="text"
            placeholder="Describe the voice you want"
            className="w-full bg-transparent text-[0.875rem] leading-5.25 text-text-primary placeholder:text-text-tertiary focus:outline-none"
          />
        </div>
      </div>
      <MenuRow
        title="Deep, unhurried"
        helper="The voice you hear now"
        iconName="volume-2"
        selected
      />
      <MenuRow
        title="Bright, quick"
        helper="Good for fast facts"
        iconName="play"
      />
      <MenuRow title="Soft, close" helper="Like a secret" iconName="play" />
      <MenuRow
        title="Read it again"
        helper="Same voice, new take"
        iconName="refresh-cw"
      />
      <MenuRow
        title="Use my own voice"
        helper="Record or upload"
        iconName="mic"
      />
    </div>
  )
}

export interface AccountMenuProps {
  className?: string
  onSettings?: () => void
  onSignOut?: () => void
}

export function AccountMenu({
  className,
  onSettings,
  onSignOut,
}: AccountMenuProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-55 flex-col items-start gap-1 rounded-[1rem] border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={onSettings}
        className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left text-[0.875rem] leading-5.25 text-text-primary transition-colors select-none hover:bg-surface-selected"
      >
        <Icon name="settings" size={16} />
        <span className="min-w-0 flex-1 truncate">Settings</span>
      </button>
      <div aria-hidden className="h-px w-full bg-border-strong" />
      <button
        type="button"
        onClick={onSignOut}
        className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left text-[0.875rem] leading-5.25 text-text-primary transition-colors select-none hover:bg-surface-selected"
      >
        <Icon name="log-out" size={16} />
        <span className="min-w-0 flex-1 truncate">Sign out</span>
      </button>
    </div>
  )
}
