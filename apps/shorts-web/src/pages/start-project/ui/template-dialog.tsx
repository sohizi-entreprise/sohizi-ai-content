import { useEffect, useId, useRef, useState } from "react"
import { Button, Chip, ChipMenu, Dialog, Icon, IconButton } from "@sohizi/ui-v2"
import {
  APPROVAL_MODES,
  ASPECT_RATIOS,
  DEFAULT_TEMPLATE_KEEP,
  DURATIONS,
  TEMPLATE_KEEP_OPTIONS,
} from "../model/story-presets"
import type { StoryBeatTone, StoryTemplate } from "../model/story-presets"
import type {
  HfApprovalMode,
  HfAspectRatio,
  HfTemplateKeep,
} from "@/shared/api"
import { formatClock } from "@/shared/lib"

const BEAT_TONE_CLASS: Record<StoryBeatTone, string> = {
  video: "bg-visual-video",
  still: "bg-visual-still",
  stock: "bg-visual-stock",
  motion: "bg-visual-motion",
}

export interface TemplateDialogValues {
  story: string
  keep: Array<HfTemplateKeep>
  durationSeconds: number
  aspectRatio: HfAspectRatio
  approvalMode: HfApprovalMode
}

export function TemplateDialog({
  template,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: {
  template: StoryTemplate
  isSubmitting: boolean
  errorMessage: string | null
  onClose: () => void
  onSubmit: (values: TemplateDialogValues) => void
}) {
  const titleId = useId()
  const descriptionId = useId()
  const storyRef = useRef<HTMLTextAreaElement>(null)
  const [story, setStory] = useState("")
  const [keep, setKeep] = useState<Array<HfTemplateKeep>>([
    ...DEFAULT_TEMPLATE_KEEP,
  ])
  const [durationSeconds, setDurationSeconds] = useState(
    template.durationSeconds,
  )
  const [aspectRatio, setAspectRatio] = useState<HfAspectRatio>("9:16")
  const [approvalMode, setApprovalMode] = useState<HfApprovalMode>("every-step")
  const [isWatching, setIsWatching] = useState(false)

  // Runs after the Dialog's showModal(), which would otherwise focus the first control.
  useEffect(() => {
    storyRef.current?.focus()
  }, [])

  const toggleKeep = (value: HfTemplateKeep) => {
    setKeep((prev) =>
      prev.includes(value)
        ? prev.filter((item) => item !== value)
        : TEMPLATE_KEEP_OPTIONS.map((option) => option.value).filter(
            (item) => item === value || prev.includes(item),
          ),
    )
  }

  const durationOptions = (
    DURATIONS.some((value) => value === durationSeconds)
      ? [...DURATIONS]
      : [...DURATIONS, durationSeconds].sort((a, b) => a - b)
  ).map((value) => ({ value: String(value), label: `${value} seconds` }))

  const approvalLabel =
    APPROVAL_MODES.find((mode) => mode.value === approvalMode)?.label ??
    approvalMode

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    onSubmit({
      story: story.trim() || template.idea,
      keep,
      durationSeconds,
      aspectRatio,
      approvalMode,
    })
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="h-160 max-w-240 overflow-hidden border-border-strong p-0 backdrop:bg-bg-void/74 backdrop:backdrop-blur-none"
    >
      <div className="flex size-full gap-7 py-5 pr-7 pl-5">
        <div className="relative flex h-full w-80 shrink-0 flex-col justify-between overflow-hidden rounded-lg p-3">
          {isWatching && template.videoUrl ? (
            <video
              src={template.videoUrl}
              poster={template.imageUrl}
              autoPlay
              controls
              onEnded={() => setIsWatching(false)}
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <img
              src={template.imageUrl}
              alt=""
              className="pointer-events-none absolute inset-0 size-full object-cover"
            />
          )}
          <span className="relative self-start rounded-full bg-surface-glass-strong px-2 py-1 font-mono text-[0.6875rem] leading-4 text-text-primary">
            {formatClock(template.durationSeconds)}
          </span>
          {isWatching ? null : (
            <div className="relative flex w-full items-center gap-2.5 rounded-full bg-surface-glass-strong py-1.5 pr-3.5 pl-1.5">
              <IconButton
                variant="Light"
                size="M"
                iconName="play"
                label="Watch the original"
                disabled={!template.videoUrl}
                onClick={() => setIsWatching(true)}
              />
              <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
                Watch the original
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex h-full min-w-0 flex-1 flex-col justify-between"
        >
          <div className="flex w-full flex-col gap-5.5">
            <div className="flex w-full items-start justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1">
                <h2
                  id={titleId}
                  className="text-[1.75rem] leading-8.5 font-normal tracking-[-0.035rem] text-text-primary"
                >
                  {template.title}
                </h2>
                <p
                  id={descriptionId}
                  className="text-[0.875rem] leading-5.25 text-text-secondary"
                >
                  {`${template.format}, ${template.beats.length} scenes. ${template.goodFor}`}
                </p>
              </div>
              <IconButton
                variant="Ghost"
                size="M"
                iconName="x"
                label="Close"
                onClick={onClose}
              />
            </div>

            <ol aria-label="Structure" className="flex w-full gap-1">
              {template.beats.map((beat) => (
                <li
                  key={beat.label}
                  style={{ flexGrow: beat.seconds, flexBasis: 0 }}
                  className="flex min-w-0 flex-col gap-2"
                >
                  <span
                    aria-hidden
                    className={`h-2 w-full rounded-full ${BEAT_TONE_CLASS[beat.tone]}`}
                  />
                  <span className="truncate text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-primary">
                    {beat.label}
                  </span>
                  <span className="font-mono text-[0.6875rem] leading-4 text-text-secondary">
                    {beat.seconds}s
                  </span>
                </li>
              ))}
            </ol>

            <div className="flex w-full flex-col gap-2">
              <label
                htmlFor={`${titleId}-story`}
                className="text-[0.875rem] leading-5 font-medium text-text-primary"
              >
                Your story
              </label>
              <div className="flex h-28 w-full flex-col justify-between rounded-md border border-border-subtle bg-surface-2 p-3.5 transition-colors focus-within:border-border-fire">
                <textarea
                  ref={storyRef}
                  id={`${titleId}-story`}
                  value={story}
                  onChange={(event) => setStory(event.target.value)}
                  placeholder={template.idea}
                  rows={2}
                  className="w-full flex-1 resize-none bg-transparent text-[0.875rem] leading-5.25 text-text-primary outline-none placeholder:text-text-tertiary"
                />
                <div className="flex items-center gap-2">
                  <IconButton
                    variant="Dark"
                    size="S"
                    iconName="plus"
                    label="Add files or a link"
                  />
                  <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
                    Add files or a link
                  </span>
                </div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2.5">
              <span
                id={`${titleId}-keep`}
                className="text-[0.875rem] leading-5 font-medium text-text-primary"
              >
                Keep from the original
              </span>
              <div
                role="group"
                aria-labelledby={`${titleId}-keep`}
                className="flex items-center gap-2"
              >
                {TEMPLATE_KEEP_OPTIONS.map((option) => {
                  const selected = keep.includes(option.value)
                  return (
                    <Chip
                      key={option.value}
                      label={option.label}
                      selected={selected}
                      aria-pressed={selected}
                      icon={selected ? <Icon name="check" size={14} /> : null}
                      onClick={() => toggleKeep(option.value)}
                    />
                  )
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ChipMenu
                iconName="clock"
                label={`${durationSeconds} seconds`}
                menuLabel="Length"
                value={String(durationSeconds)}
                options={durationOptions}
                onValueChange={(value) => setDurationSeconds(Number(value))}
              />
              <ChipMenu
                iconName="monitor"
                label={aspectRatio}
                menuLabel="Shape"
                value={aspectRatio}
                options={ASPECT_RATIOS.map((item) => ({
                  value: item.value,
                  label: item.value,
                  helper: item.helper,
                }))}
                onValueChange={setAspectRatio}
              />
              <ChipMenu
                iconName="circle-check"
                label={approvalLabel}
                menuLabel="How Koli works"
                value={approvalMode}
                options={APPROVAL_MODES.map((mode) => ({
                  value: mode.value,
                  label: mode.label,
                  helper: mode.helper,
                }))}
                onValueChange={setApprovalMode}
              />
            </div>
          </div>

          <div className="flex w-full items-center justify-between gap-4">
            {errorMessage ? (
              <p
                role="alert"
                className="text-[0.8125rem] leading-4.5 text-status-danger"
              >
                {errorMessage}
              </p>
            ) : (
              <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
                Writing the outline is free.
              </p>
            )}
            <Button
              type="submit"
              variant="Fire"
              size="M"
              label={isSubmitting ? "Starting…" : "Adapt to my story"}
              trail={<Icon name="arrow-right" size={16} />}
              disabled={isSubmitting}
            />
          </div>
        </form>
      </div>
    </Dialog>
  )
}
