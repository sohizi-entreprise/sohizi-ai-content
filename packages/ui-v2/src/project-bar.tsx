import { Button } from "./button"
import { CreditBalance } from "./feedback"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import { LogoMark } from "./logo"
import { StageStep } from "./navigation"

export type ProjectStage =
  "Script" | "Outline" | "Assets" | "Storyboard" | "Video"

const STAGE_ORDER: Array<ProjectStage> = [
  "Script",
  "Outline",
  "Assets",
  "Storyboard",
  "Video",
]

export interface ProjectBarProps {
  className?: string
  title?: string
  stage?: ProjectStage
  credits?: string | number
  onStageChange?: (stage: ProjectStage) => void
  onBack?: () => void
  onExport?: () => void
}

export function ProjectBar({
  className,
  title = "The bakery that burned London",
  stage = "Script",
  credits = "2,450",
  onStageChange,
  onBack,
  onExport,
}: ProjectBarProps) {
  const currentIndex = STAGE_ORDER.indexOf(stage)
  const isVideo = stage === "Video"

  return (
    <header
      className={cn(
        "flex h-16 w-full items-center justify-between border-b border-border-subtle bg-surface-1 px-4",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Home"
          className="shrink-0 cursor-pointer"
        >
          <LogoMark style="Fire" className="size-9" />
        </button>
        <Button
          variant="Ghost"
          size="S"
          label="Projects"
          lead={<Icon name="arrow-left" size={14} />}
          onClick={onBack}
        />
        <span className="text-[0.875rem] leading-5.25 text-text-tertiary">
          /
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5 font-medium text-text-primary">
          {title}
        </span>
      </div>

      <nav
        aria-label="Project stages"
        className="flex shrink-0 items-center gap-0.5"
      >
        {STAGE_ORDER.map((step, idx) => {
          const stepState =
            idx < currentIndex
              ? "Done"
              : idx === currentIndex
                ? "Current"
                : "Next"
          return (
            <StageStep
              key={step}
              label={step}
              number={idx + 1}
              state={stepState}
              onClick={() => onStageChange?.(step)}
            />
          )
        })}
      </nav>

      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <CreditBalance amount={credits} />
        <Button
          variant={isVideo ? "Fire" : "Dark"}
          size="M"
          label="Export"
          lead={<Icon name="download" size={16} />}
          onClick={onExport}
        />
      </div>
    </header>
  )
}
