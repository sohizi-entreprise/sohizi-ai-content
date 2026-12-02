import { IconPlus } from "@tabler/icons-react"
import { Button } from "@sohizi/ui/button"
import CreateProject from "../components/create-project"
import NewProjectInput from "../components/new-project-input"
import StepMarker from "../components/step-marker"

export default function StartProject() {
  return (
    <section
      className="mx-auto max-w-4xl space-y-6"
      aria-label="Create project"
    >
      <StepMarker
        step="New Project"
        align="center"
        title={
          <>
            Turn your idea into a{" "}
            <span className="text-primary">video story</span>
          </>
        }
        description="Pick a format, write or generate a concept, and dial in your production presets — or jump straight into a blank canvas."
      />

      <NewProjectInput />

      <div className="flex items-center gap-4 px-2">
        <div className="h-px flex-1 bg-white/8" />
        <span className="font-mono text-xs font-medium uppercase tracking-widest text-muted-foreground/70">
          or
        </span>
        <div className="h-px flex-1 bg-white/8" />
      </div>

      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/10 bg-[#0b0d13]/80 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-white">
            Start from scratch
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Open an empty workspace and build your brief, scripts, and
            storyboards step by step.
          </p>
        </div>

        <CreateProject
          trigger={
            <Button
              variant="outline"
              className="w-full shrink-0 cursor-pointer rounded-full border-white/15 bg-white/[0.03] px-4 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-white/10 sm:w-auto"
            >
              <IconPlus className="size-4" />
              Start from scratch
            </Button>
          }
        />
      </div>
    </section>
  )
}
