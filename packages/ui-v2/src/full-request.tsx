import { Button } from "./button"
import { IconButton } from "./icon-button"
import { ProjectPlaceholder } from "./illustrations"
import { cn } from "./lib/utils"

export interface FullRequestProps {
  className?: string
  kind?: "Picture" | "Narration"
  onClose?: () => void
}

export function FullRequest({
  className,
  kind = "Picture",
  onClose,
}: FullRequestProps) {
  const isNarration = kind === "Narration"
  const rawJson = isNarration
    ? `{\n  "type": "narration",\n  "model": "voice-model",\n  "words": "The houses were timber, sealed with\\n    pitch, close enough to touch.",\n  "direction": "Faster, tense. No pause before\\n    'close enough'.",\n  "voice": "deep-unhurried",\n  "seconds": 12,\n  "seed": 90617,\n  "follows": "narration/setup",\n  "used_in": ["shot-4a", "shot-4b"],\n  "credits": 2\n}`
    : `{\n  "type": "still",\n  "model": "still-model",\n  "prompt": "Roof beams of a timber house catching\\n    fire one after another, narrow lane below,\\n    night, 1666 London. Painted, firelight from\\n    below, deep blacks, smoke in the air.",\n  "avoid": ["modern buildings",\\n    "electric light", "blood or bodies"],\n  "size": [1080, 1920],\n  "seed": 48213,\n  "references": ["place/the-lane",\\n    "world/look"],\n  "used_in": "shot-4b",\n  "credits": 5\n}`

  return (
    <div
      className={cn(
        "shadow-float flex w-full max-w-220 flex-col items-start gap-5 rounded-xl border border-glass-edge bg-surface-1 p-6",
        className,
      )}
    >
      <div className="flex w-full items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem] text-text-primary">
            Full request
          </span>
          <span className="text-[0.875rem] leading-5.25 text-text-secondary">
            {isNarration
              ? "The spread. Beat 3, over shots 4A and 4B"
              : "Roof beams catch. Shot 4B, B-roll"}
          </span>
        </div>
        <IconButton
          variant="Ghost"
          size="M"
          iconName="x"
          label="Close"
          onClick={onClose}
        />
      </div>

      <div className="flex w-full gap-5">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
              {isNarration ? "Words" : "Prompt"}
            </span>
            <p className="text-[0.875rem] leading-5.25 text-text-primary">
              {isNarration
                ? "The houses were timber, sealed with pitch, close enough to touch."
                : "Roof beams of a timber house catching fire one after another, narrow lane below, night, 1666 London. Painted, firelight from below, deep blacks, smoke in the air."}
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
              {isNarration ? "Direction" : "Avoid"}
            </span>
            <p className="text-[0.875rem] leading-5.25 text-text-primary">
              {isNarration
                ? "Faster, tense. No pause before “close enough”."
                : "Modern buildings, electric light, blood or bodies"}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
              References sent with it
            </span>
            <div className="flex items-start gap-3">
              <div className="flex flex-1 items-center gap-2">
                {isNarration ? (
                  <IconButton variant="Dark" size="M" iconName="play" />
                ) : (
                  <ProjectPlaceholder
                    style="Ember"
                    className="size-10 shrink-0 rounded-sm"
                  />
                )}
                <div className="flex flex-col">
                  <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
                    {isNarration ? "Deep, unhurried" : "The lane"}
                  </span>
                  <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
                    {isNarration ? "Narrator" : "Place"}
                  </span>
                </div>
              </div>
              <div className="flex flex-1 items-center gap-2">
                {isNarration ? (
                  <IconButton variant="Dark" size="M" iconName="play" />
                ) : (
                  <ProjectPlaceholder
                    style="Gold"
                    className="size-10 shrink-0 rounded-sm"
                  />
                )}
                <div className="flex flex-col">
                  <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
                    {isNarration ? "Setup" : "Look"}
                  </span>
                  <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
                    {isNarration
                      ? "The read before this one"
                      : "From your world"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              {
                label: "Model",
                value: isNarration ? "Voice model" : "Still model",
              },
              {
                label: isNarration ? "Length" : "Size",
                value: isNarration ? "12 seconds" : "1080 x 1920",
              },
              { label: "Seed", value: isNarration ? "90617" : "48213" },
              {
                label: "Cost",
                value: isNarration ? "2 credits" : "5 credits",
              },
              {
                label: "Took",
                value: isNarration ? "4 seconds" : "11 seconds",
              },
              { label: "Made", value: "Today, 14:32" },
            ].map((fact) => (
              <div key={fact.label} className="flex flex-col gap-0.5">
                <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
                  {fact.label}
                </span>
                <span className="text-[0.875rem] leading-5.25 text-text-primary">
                  {fact.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 self-stretch rounded-md border border-border-subtle bg-surface-1 px-4 pt-3 pb-4">
          <div className="flex w-full items-center justify-between">
            <span className="text-[0.875rem] leading-5 font-medium text-text-primary">
              Raw request
            </span>
            <Button variant="Ghost" size="S" label="Copy" />
          </div>
          <pre className="w-full font-mono text-[0.6875rem] leading-4 whitespace-pre-wrap text-text-secondary">
            {rawJson}
          </pre>
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <p className="min-w-0 flex-1 text-[0.875rem] leading-5.25 text-text-secondary">
          Change the words first if you want something new.
        </p>
        <Button
          variant="Dark"
          size="M"
          label={isNarration ? "Edit the words" : "Edit the prompt"}
        />
        <Button
          variant="Fire"
          size="M"
          label={
            isNarration ? "Read it again, 2 credits" : "Make again, 5 credits"
          }
        />
      </div>
    </div>
  )
}
