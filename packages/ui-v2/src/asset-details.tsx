import { Button } from "./button"
import { IconButton } from "./icon-button"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"
import { VisualType } from "./visual-type"
import { RollTag } from "./outline"

export type AssetDetailsKind = "Character" | "Picture" | "Narration" | "Stock"

export interface AssetDetailsProps {
  className?: string
  kind?: AssetDetailsKind
  onClose?: () => void
  onOpenFullRequest?: () => void
}

export function AssetDetails({
  className,
  kind = "Character",
  onClose,
  onOpenFullRequest,
}: AssetDetailsProps) {
  const isStock = kind === "Stock"
  const isNarration = kind === "Narration"
  const isPicture = kind === "Picture"

  const title = isStock
    ? "Ruins at dawn"
    : isNarration
      ? "The spread"
      : isPicture
        ? "Roof beams catch"
        : "The runner"

  const subtitle = isStock
    ? "Stock footage"
    : isNarration
      ? "Narration"
      : isPicture
        ? "B-roll picture"
        : "Character"

  return (
    <div
      className={cn(
        "flex h-178 w-80 flex-col items-start justify-between overflow-hidden rounded-lg bg-bg-canvas p-5",
        className,
      )}
    >
      <div className="flex w-full flex-col items-start gap-4">
        <div className="flex w-full items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span className="text-[1rem] leading-5.5 font-medium tracking-[-0.005rem] text-text-primary">
              {title}
            </span>
            <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
              {subtitle}
            </span>
          </div>
          <IconButton
            variant="Ghost"
            size="S"
            iconName="x"
            label="Close details"
            onClick={onClose}
          />
        </div>

        {!isNarration ? (
          <div className="relative flex h-32 w-full items-end overflow-hidden rounded-md p-2">
            <ProjectPlaceholder
              style={isStock ? "Tide" : "Ember"}
              className="pointer-events-none absolute inset-0 size-full"
            />
            <VisualType
              type={isStock ? "Stock" : "AI still"}
              size="Full"
              className="relative z-10"
            />
          </div>
        ) : (
          <div className="flex w-full items-center gap-3 rounded-md bg-surface-2 p-3">
            <IconButton variant="Dark" size="S" iconName="play" label="Play" />
            <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden">
              {[
                6, 24, 9, 11, 7, 15, 18, 22, 12, 14, 6, 15, 8, 25, 13, 21, 12,
                8, 11, 13, 23, 12, 24, 7,
              ].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h / 16}rem` }}
                  className={cn(
                    "w-0.5 shrink-0 rounded-[0.0625rem]",
                    i < 12 ? "bg-track-voice" : "bg-text-disabled",
                  )}
                />
              ))}
            </div>
            <span className="font-mono text-[0.6875rem] leading-4 text-text-secondary">
              0:12
            </span>
          </div>
        )}

        <div className="flex w-full flex-col gap-1.5">
          <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
            Where it goes
          </span>
          <div className="flex w-full items-center gap-2 rounded-md border border-border-subtle bg-surface-1 px-3 py-2.5">
            <span className="min-w-0 flex-1 text-[0.875rem] leading-5.25 text-text-primary">
              {isStock
                ? "Shot 7A, The ending"
                : isNarration
                  ? "Beat 3, shots 4A and 4B"
                  : isPicture
                    ? "Shot 4B, The spread"
                    : "Shot 4A, The spread"}
            </span>
            {!isNarration ? (
              <RollTag role={isPicture ? "B-roll" : "A-roll"} />
            ) : null}
            <span className="font-mono text-[0.6875rem] leading-4 text-text-secondary">
              {isStock ? "1:06" : isPicture ? "0:36" : "0:28"}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-col gap-1.5">
          <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
            Why it is here
          </span>
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            {isStock
              ? "After a minute of fire, the first daylight. It shows the cost without another number."
              : isNarration
                ? "This is where the fire gets away. The read speeds up so the danger arrives before the facts do."
                : isPicture
                  ? "Covers the cut after the runner. The voice says the houses were close enough to touch, and this shows the fire crossing that gap."
                  : "One person gives the fire a speed. Without a body in the lane, it is only a burning street."}
          </p>
        </div>

        {!isStock ? (
          <div className="flex w-full flex-col gap-1.5">
            <div className="flex w-full items-center justify-between text-[0.875rem] leading-5 font-medium">
              <span className="text-text-primary">
                {isNarration ? "Words and direction" : "Prompt"}
              </span>
              <button
                type="button"
                onClick={onOpenFullRequest}
                className="cursor-pointer text-text-fire"
              >
                Full request
              </button>
            </div>
            <div className="rounded-md bg-surface-2 px-3 py-2.5">
              <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
                {isNarration
                  ? 'The houses were timber, sealed with pitch, close enough to touch. Read faster, tense, with no pause before "close enough".'
                  : isPicture
                    ? "Roof beams of a timber house catching fire one after another, narrow lane below, night, 1666 London. Painted, firelight from below, deep blacks, smoke in the air."
                    : "Man in a long coat and wide hat, seen from behind, running. 1666 London, firelight in front of him. Same coat and hat in every shot."}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col gap-1.5">
            <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
              Where it came from
            </span>
            <div className="flex w-full flex-col gap-1 text-[0.875rem] leading-5.25">
              <div className="flex justify-between">
                <span className="text-text-secondary">Search used</span>
                <span className="text-text-primary">
                  “burned stone ruins, dawn”
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Length used</span>
                <span className="text-text-primary">7s of 18s</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Licence</span>
                <span className="text-text-primary">Cleared for social</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex w-full flex-col gap-2">
        <Button
          variant="Light"
          size="M"
          label={
            isStock
              ? "Find another clip"
              : isNarration
                ? "Read it again, 2 credits"
                : "Make again, 5 credits"
          }
          className="w-full"
        />
        <Button
          variant="Ghost"
          size="M"
          label={
            isStock
              ? "Draw it instead, 5 credits"
              : isNarration
                ? "Change the voice"
                : isPicture
                  ? "Use my own picture"
                  : "Use a photo"
          }
          className="w-full"
        />
      </div>
    </div>
  )
}
