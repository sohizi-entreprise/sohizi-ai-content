import * as React from "react"
import { Button } from "./button"
import { Chip } from "./chip"
import { Icon } from "./icon"
import { IconButton } from "./icon-button"
import { Koli } from "./koli"
import { cn } from "./lib/utils"

export interface StoryComposerProps {
  className?: string
  idea?: string
  value?: string
  onValueChange?: (value: string) => void
  onSubmit?: (idea: string) => void
  durationLabel?: string
  formatLabel?: string
  audienceLabel?: string
  approvalLabel?: string
  onAttachClick?: () => void
  onDurationClick?: () => void
  onFormatClick?: () => void
  onAudienceClick?: () => void
  onApprovalClick?: () => void
  controls?: React.ReactNode
  trailingControls?: React.ReactNode
  placeholder?: string
  submitLabel?: string
  submitDisabled?: boolean
}

export function StoryComposer({
  className,
  idea = "Tell the story of the London bakery that started the Great Fire. Dark, tense, true.",
  value,
  onValueChange,
  onSubmit,
  durationLabel = "90 seconds",
  formatLabel = "9:16",
  audienceLabel = "History fans",
  approvalLabel = "Approve every step",
  onAttachClick,
  onDurationClick,
  onFormatClick,
  onAudienceClick,
  onApprovalClick,
  controls,
  trailingControls,
  placeholder = "Tell Koli your idea, or paste a script",
  submitLabel = "Create project",
  submitDisabled,
}: StoryComposerProps) {
  const [internalVal, setInternalVal] = React.useState(idea)
  const currentVal = value ?? internalVal
  const isEditable = Boolean(onValueChange || onSubmit)
  const canSubmit = !submitDisabled && currentVal.trim().length > 0

  const submit = () => {
    if (canSubmit) onSubmit?.(currentVal)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className={cn(
        "relative flex w-full max-w-225 flex-col items-start gap-10 rounded-xl border border-glass-edge bg-surface-2 pt-6 pr-4 pb-4 pl-6 shadow-(--shadow-glass-thick) backdrop-blur-xl",
        className,
      )}
    >
      {isEditable ? (
        <textarea
          rows={1}
          value={currentVal}
          aria-label="Your story idea"
          onChange={(e) => {
            setInternalVal(e.target.value)
            onValueChange?.(e.target.value)
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder={placeholder}
          className="field-sizing-content max-h-52 min-h-6.5 w-full resize-none bg-transparent pr-2 text-[1.25rem] leading-6.5 font-medium text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
      ) : (
        <p className="w-full text-[1.25rem] leading-6.5 font-medium text-text-primary">
          {idea}
        </p>
      )}

      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {controls ?? (
            <>
              <IconButton
                variant="Dark"
                size="M"
                iconName="plus"
                label="Attach"
                onClick={onAttachClick}
              />
              <Chip
                label={durationLabel}
                icon={<Icon name="clock" size={14} />}
                opensMenu
                onClick={onDurationClick}
              />
              <Chip
                label={formatLabel}
                icon={<Icon name="monitor" size={14} />}
                opensMenu
                onClick={onFormatClick}
              />
              <Chip
                label={audienceLabel}
                icon={<Icon name="users" size={14} />}
                opensMenu
                onClick={onAudienceClick}
              />
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {trailingControls ??
            (controls ? null : (
              <Chip
                label={approvalLabel}
                icon={<Icon name="shield-check" size={14} />}
                opensMenu
                onClick={onApprovalClick}
              />
            ))}
          <IconButton
            type="submit"
            variant="Fire"
            size="M"
            iconName="arrow-up"
            label={submitLabel}
            disabled={isEditable && !canSubmit}
          />
        </div>
      </div>
    </form>
  )
}

export interface FormattingToolbarActions {
  activeFormats?: {
    textStyle?: boolean
    bold?: boolean
    italic?: boolean
    list?: boolean
    link?: boolean
  }
  onTextStyle?: () => void
  onBold?: () => void
  onItalic?: () => void
  onList?: () => void
  onLink?: () => void
}

export interface DocumentToolbarProps extends FormattingToolbarActions {
  className?: string
  onShorter?: () => void
  onPunchier?: () => void
  onAskKoli?: () => void
}

export function DocumentToolbar({
  className,
  activeFormats,
  onTextStyle,
  onBold,
  onItalic,
  onList,
  onLink,
  onShorter,
  onPunchier,
  onAskKoli,
}: DocumentToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Document formatting and Koli actions"
      className={cn(
        "inline-flex h-12 items-center gap-1 rounded-full border border-glass-edge bg-surface-glass-strong px-2 shadow-(--shadow-glass-thin) backdrop-blur-md",
        className,
      )}
    >
      <IconButton
        variant="Ghost"
        size="S"
        iconName="type"
        label="Text style"
        state={activeFormats?.textStyle ? "Hover" : "Default"}
        aria-pressed={activeFormats?.textStyle}
        onClick={onTextStyle}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="bold"
        label="Bold"
        state={activeFormats?.bold ? "Hover" : "Default"}
        aria-pressed={activeFormats?.bold}
        onClick={onBold}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="italic"
        label="Italic"
        state={activeFormats?.italic ? "Hover" : "Default"}
        aria-pressed={activeFormats?.italic}
        onClick={onItalic}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="list"
        label="List"
        state={activeFormats?.list ? "Hover" : "Default"}
        aria-pressed={activeFormats?.list}
        onClick={onList}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="link"
        label="Link"
        state={activeFormats?.link ? "Hover" : "Default"}
        aria-pressed={activeFormats?.link}
        onClick={onLink}
      />
      <div aria-hidden className="h-5 w-px shrink-0 bg-surface-selected" />
      <Button variant="Ghost" size="S" label="Shorter" onClick={onShorter} />
      <Button variant="Ghost" size="S" label="Punchier" onClick={onPunchier} />
      <button
        type="button"
        onClick={onAskKoli}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface-koli pr-3 pl-1 transition-opacity hover:opacity-90"
      >
        <Koli state="Idle" className="size-6" />
        <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-koli">
          Ask Koli
        </span>
      </button>
    </div>
  )
}

export interface SelectionBarProps extends FormattingToolbarActions {
  className?: string
  presetsOpen?: boolean
  moreButtonRef?: React.Ref<HTMLButtonElement>
  onShorter?: () => void
  onPunchier?: () => void
  onMorePresets?: () => void
  onAskKoli?: () => void
}

export function SelectionBar({
  className,
  presetsOpen = false,
  moreButtonRef,
  activeFormats,
  onTextStyle,
  onBold,
  onItalic,
  onList,
  onLink,
  onShorter,
  onPunchier,
  onMorePresets,
  onAskKoli,
}: SelectionBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Text selection formatting and Koli actions"
      className={cn(
        "inline-flex h-12 items-center gap-1 rounded-full border border-glass-edge bg-surface-glass-strong px-2 shadow-(--shadow-glass-thin) backdrop-blur-md",
        className,
      )}
    >
      <IconButton
        variant="Ghost"
        size="S"
        iconName="type"
        label="Text style"
        state={activeFormats?.textStyle ? "Hover" : "Default"}
        aria-pressed={activeFormats?.textStyle}
        onClick={onTextStyle}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="bold"
        label="Bold"
        state={activeFormats?.bold ? "Hover" : "Default"}
        aria-pressed={activeFormats?.bold}
        onClick={onBold}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="italic"
        label="Italic"
        state={activeFormats?.italic ? "Hover" : "Default"}
        aria-pressed={activeFormats?.italic}
        onClick={onItalic}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="list"
        label="List"
        state={activeFormats?.list ? "Hover" : "Default"}
        aria-pressed={activeFormats?.list}
        onClick={onList}
      />
      <IconButton
        variant="Ghost"
        size="S"
        iconName="link"
        label="Link"
        state={activeFormats?.link ? "Hover" : "Default"}
        aria-pressed={activeFormats?.link}
        onClick={onLink}
      />
      <div aria-hidden className="h-5 w-px shrink-0 bg-surface-selected" />
      <Button variant="Ghost" size="S" label="Shorter" onClick={onShorter} />
      <Button variant="Ghost" size="S" label="Punchier" onClick={onPunchier} />
      <Button
        ref={moreButtonRef}
        variant="Ghost"
        size="S"
        state={presetsOpen ? "Hover" : "Default"}
        label="More"
        trail={<Icon name="chevron-down" size={14} />}
        aria-haspopup="menu"
        aria-expanded={presetsOpen}
        onClick={onMorePresets}
      />
      <button
        type="button"
        onClick={onAskKoli}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface-koli pr-3 pl-1 transition-opacity hover:opacity-90"
      >
        <Koli state="Idle" className="size-6" />
        <span className="text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-koli">
          Ask Koli
        </span>
      </button>
    </div>
  )
}

export interface PresetsMenuProps {
  className?: string
  activePreset?: string | null
  onSelectPreset?: (preset: string) => void
}

export const PRESET_MENU_ITEMS = [
  { label: "Simpler words", icon: "type" as const },
  { label: "More tension", icon: "wand-sparkles" as const },
  { label: "Easier to say aloud", icon: "volume-2" as const },
  { label: "Check this fact", icon: "search" as const },
  { label: "Suggest a picture", icon: "image" as const },
] as const

export function PresetsMenu({
  className,
  activePreset = "More tension",
  onSelectPreset,
}: PresetsMenuProps) {
  const [hoveredPreset, setHoveredPreset] = React.useState<string | null>(null)
  const highlightedPreset = hoveredPreset ?? activePreset

  return (
    <div
      role="menu"
      aria-label="Koli presets"
      onMouseLeave={() => setHoveredPreset(null)}
      className={cn(
        "shadow-float flex w-62 flex-col items-start gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5",
        className,
      )}
    >
      {PRESET_MENU_ITEMS.map((item) => {
        const isActive = highlightedPreset === item.label
        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onMouseEnter={() => setHoveredPreset(item.label)}
            onFocus={() => setHoveredPreset(item.label)}
            onClick={() => onSelectPreset?.(item.label)}
            className={cn(
              "group flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left text-[0.875rem] leading-5.25 text-text-primary transition-colors select-none",
              isActive ? "bg-surface-selected" : "hover:bg-surface-selected",
            )}
          >
            <Icon
              name={item.icon}
              size={16}
              className={cn(
                "transition-colors",
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary group-hover:text-text-primary",
              )}
            />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
          </button>
        )
      })}
      <div aria-hidden className="h-px w-full bg-border-subtle" />
      <button
        type="button"
        role="menuitem"
        onMouseEnter={() => setHoveredPreset("Save your own preset")}
        onFocus={() => setHoveredPreset("Save your own preset")}
        onClick={() => onSelectPreset?.("Save your own preset")}
        className={cn(
          "group flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 text-left text-[0.875rem] leading-5.25 text-text-primary transition-colors select-none",
          highlightedPreset === "Save your own preset"
            ? "bg-surface-selected"
            : "hover:bg-surface-selected",
        )}
      >
        <Icon
          name="plus"
          size={16}
          className={cn(
            "transition-colors",
            highlightedPreset === "Save your own preset"
              ? "text-text-primary"
              : "text-text-secondary group-hover:text-text-primary",
          )}
        />
        <span className="min-w-0 flex-1 truncate">Save your own preset</span>
      </button>
    </div>
  )
}

export interface SelectedTextProps {
  className?: string
  part?: string
  quote?: string
  onRemove?: () => void
}

export function SelectedText({
  className,
  part = "The spread, 0:32",
  quote = "The houses were timber, sealed with pitch, close enough to touch.",
  onRemove,
}: SelectedTextProps) {
  return (
    <div
      className={cn(
        "flex w-74 items-start gap-2 rounded-md bg-surface-koli py-2 pr-1 pl-3",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
        <span className="truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-koli">
          {part}
        </span>
        <p className="line-clamp-2 text-[0.8125rem] leading-4.5 wrap-break-word text-text-primary">
          {quote}
        </p>
      </div>
      {onRemove ? (
        <IconButton
          variant="Ghost"
          size="S"
          iconName="x"
          label="Remove"
          onClick={onRemove}
        />
      ) : null}
    </div>
  )
}
