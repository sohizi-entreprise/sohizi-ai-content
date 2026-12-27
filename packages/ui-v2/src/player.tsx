import { Button } from "./button"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { Koli } from "./koli"
import { cn } from "./lib/utils"
import { ProgressBar } from "./progress-bar"

export interface PlayerControlsProps {
  className?: string
  playing?: boolean
  muted?: boolean
  currentTime?: string
  duration?: string
  progress?: number
  onPlayToggle?: () => void
  onSkipBack?: () => void
  onSkipForward?: () => void
  onSeek?: (progress: number) => void
  onMuteToggle?: () => void
  onCaptionsToggle?: () => void
  onFullscreen?: () => void
}

const PLAYER_BUTTON_CLASS =
  "bg-surface-selected text-text-primary hover:bg-surface-4"

export function PlayerControls({
  className,
  playing = false,
  muted = false,
  currentTime = "0:21",
  duration = "1:30",
  progress = 20,
  onPlayToggle,
  onSkipBack,
  onSkipForward,
  onSeek,
  onMuteToggle,
  onCaptionsToggle,
  onFullscreen,
}: PlayerControlsProps) {
  return (
    <div
      className={cn(
        "flex h-16 w-full items-center gap-3 rounded-full border border-glass-edge bg-surface-glass pr-3.5 pl-3 shadow-(--shadow-glass-thin) backdrop-blur-xl",
        className,
      )}
    >
      <IconButton
        variant="Light"
        size="M"
        iconName={playing ? "pause" : "play"}
        label={playing ? "Pause" : "Play"}
        onClick={onPlayToggle}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="skip-back"
        label="Back 5 seconds"
        className={PLAYER_BUTTON_CLASS}
        onClick={onSkipBack}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="skip-forward"
        label="Forward 5 seconds"
        className={PLAYER_BUTTON_CLASS}
        onClick={onSkipForward}
      />
      <span className="shrink-0 font-mono text-[0.8125rem] leading-4.5 text-text-primary tabular-nums">
        {currentTime}
      </span>
      <div className="relative flex h-6 min-w-0 flex-1 items-center">
        <ProgressBar value={progress} className="w-full" />
        {onSeek ? (
          <input
            type="range"
            min={0}
            max={100}
            step={0.1}
            value={progress}
            aria-label="Seek"
            aria-valuetext={`${currentTime} of ${duration}`}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        ) : null}
      </div>
      <span className="shrink-0 font-mono text-[0.8125rem] leading-4.5 text-text-secondary tabular-nums">
        {duration}
      </span>
      <IconButton
        variant="Ghost"
        size="S"
        iconName={muted ? "volume-x" : "volume"}
        label={muted ? "Unmute" : "Mute"}
        aria-pressed={muted}
        className={PLAYER_BUTTON_CLASS}
        onClick={onMuteToggle}
      />
      {onCaptionsToggle ? (
        <IconButton
          variant="Ghost"
          size="S"
          iconName="captions"
          label="Captions"
          className={PLAYER_BUTTON_CLASS}
          onClick={onCaptionsToggle}
        />
      ) : null}
      <IconButton
        variant="Ghost"
        size="S"
        iconName="maximize"
        label="Fullscreen"
        className={PLAYER_BUTTON_CLASS}
        onClick={onFullscreen}
      />
    </div>
  )
}

export interface ApprovalDockProps {
  className?: string
  title?: string
  subtitle?: string
  credits?: string | number
  onRequestChanges?: () => void
  onApprove?: () => void
}

export function ApprovalDock({
  className,
  title = "8 scenes, 1:28",
  subtitle = "2 AI video, 3 stills, 2 motion, 1 stock",
  credits = "240",
  onRequestChanges,
  onApprove,
}: ApprovalDockProps) {
  return (
    <div
      className={cn(
        "glass-thick flex h-16 w-full max-w-160 items-center gap-4 rounded-full border border-glass-edge pr-2.5 pl-4",
        className,
      )}
    >
      <Koli state="Happy" className="size-8" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <span className="truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {subtitle}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-3 px-3 py-1.5">
        <Icon name="zap" size={14} className="text-text-fire" />
        <span className="font-mono text-[0.8125rem] leading-4.5 text-text-primary">
          {credits}
        </span>
      </div>
      <Button
        variant="Dark"
        size="M"
        label="Ask for changes"
        onClick={onRequestChanges}
      />
      <Button
        variant="Fire"
        size="M"
        label="Approve and generate"
        trail={<Icon name="arrow-right" size={16} />}
        onClick={onApprove}
      />
    </div>
  )
}

export interface ApprovalGuardProps {
  className?: string
  title?: string
  description?: string
  summary?: string
  credits?: string | number
  actionLabel?: string
  onRevise?: () => void
  onApprove?: () => void
}

export function ApprovalGuard({
  className,
  title = "Approve script to write the outline",
  description = "Check the narration and voice tags above. Once you approve, Koli breaks the script into beats, shots and assets.",
  summary = "8 scenes  ·  1:28  ·  Free step",
  credits,
  actionLabel = "Approve script",
  onRevise,
  onApprove,
}: ApprovalGuardProps) {
  return (
    <div
      className={cn(
        "shadow-float flex w-full max-w-170 items-center gap-4 rounded-lg border border-border-koli bg-surface-2 px-5 py-4",
        className,
      )}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-koli">
        <Koli state="Asking" className="size-7.5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
        <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {description}
        </p>
        <div className="flex items-center gap-2 pt-0.5">
          <span className="font-mono text-[0.6875rem] leading-4 text-text-tertiary">
            {summary}
          </span>
          {credits !== undefined ? (
            <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] leading-4 text-text-fire">
              <Icon name="zap" size={11} />
              {credits} credits
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="Dark"
          size="M"
          label="Ask for changes"
          onClick={onRevise}
        />
        <Button
          variant="Fire"
          size="M"
          label={actionLabel}
          trail={<Icon name="arrow-right" size={16} />}
          onClick={onApprove}
        />
      </div>
    </div>
  )
}
