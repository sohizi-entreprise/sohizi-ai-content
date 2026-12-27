import { useNavigate } from "@tanstack/react-router"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import {
  ChipMenu,
  FormatCard,
  Koli,
  MediaCard,
  StoryComposer,
} from "@sohizi/ui-v2"
import {
  ASPECT_RATIOS,
  AUDIENCES,
  DURATIONS,
  STORY_TEMPLATES,
  saveInitialPrompt,
  titleFromIdea,
} from "../model/story-presets"
import { TemplateDialog } from "./template-dialog"
import type { Audience, StoryTemplate } from "../model/story-presets"
import type { TemplateDialogValues } from "./template-dialog"
import type { StoryFormat } from "@/entities/project"
import type { CreateProjectInput, HfAspectRatio } from "@/shared/api"
import { STORY_FORMATS } from "@/entities/project"
import { createProjectMutationOptions } from "@/shared/api"
import { formatClock } from "@/shared/lib"

export function StartProjectPage() {
  const navigate = useNavigate()
  const [idea, setIdea] = useState("")
  const [format, setFormat] = useState<StoryFormat>("Documentary")
  const [durationSeconds, setDurationSeconds] = useState(30)
  const [aspectRatio, setAspectRatio] = useState<HfAspectRatio>("9:16")
  const [audience, setAudience] = useState<Audience>("General audience")
  const [openTemplate, setOpenTemplate] = useState<StoryTemplate | null>(null)

  const createMutation = useMutation(createProjectMutationOptions())

  const createAndOpenProject = (
    input: CreateProjectInput & { prompt: string; format: StoryFormat },
    audienceLabel: Audience,
    templateTitle?: string,
  ) => {
    createMutation.mutate(input, {
      onSuccess: async (bundle) => {
        saveInitialPrompt({
          projectId: bundle.project.id,
          storyIdea: input.prompt,
          format: input.format,
          audience: audienceLabel,
          durationSeconds: input.durationSeconds,
          aspectRatio: input.aspectRatio,
          templateTitle,
        })
        await navigate({
          to: "/projects/$projectId",
          params: { projectId: bundle.project.id },
        })
      },
    })
  }

  const handleSubmitStory = (rawValue: string) => {
    const storyIdea = rawValue.trim()
    if (!storyIdea) return
    createAndOpenProject(
      {
        title: titleFromIdea(storyIdea),
        prompt: storyIdea,
        format,
        audience,
        aspectRatio,
        durationSeconds,
      },
      audience,
    )
  }

  const openTemplateDialog = (template: StoryTemplate) => {
    createMutation.reset()
    setOpenTemplate(template)
  }

  const handleAdaptTemplate = (
    template: StoryTemplate,
    values: TemplateDialogValues,
  ) => {
    const templateAudience: Audience = "General audience"
    createAndOpenProject(
      {
        title: titleFromIdea(values.story),
        prompt: values.story,
        format: template.format,
        audience: templateAudience,
        aspectRatio: values.aspectRatio,
        durationSeconds: values.durationSeconds,
        approvalMode: values.approvalMode,
        template: { name: template.title, keep: values.keep },
      },
      templateAudience,
      template.title,
    )
  }

  const createErrorMessage = createMutation.isError
    ? createMutation.error instanceof Error
      ? createMutation.error.message
      : "Koli couldn't start the project. Try again."
    : null

  const durationOptions = (
    DURATIONS.some((value) => value === durationSeconds)
      ? [...DURATIONS]
      : [...DURATIONS, durationSeconds].sort((a, b) => a - b)
  ).map((value) => ({ value: String(value), label: `${value} seconds` }))

  return (
    <main className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto rounded-lg bg-bg-canvas">
      <div
        aria-hidden
        className="bg-fire-stage pointer-events-none absolute -top-82.5 left-[calc(50%-1.75rem)] h-205 w-310 -translate-x-1/2 opacity-50"
      />

      <div className="relative flex flex-col items-center gap-10 px-8 pt-10 pb-12">
        <div className="flex flex-col items-center gap-3">
          <Koli size={88} />
          <h1 className="text-center text-[2.5rem] leading-11.5 font-medium tracking-[-0.0625rem] text-text-primary">
            What story are we telling?
          </h1>
        </div>

        <div className="flex w-full max-w-225 flex-col gap-3">
          <div
            role="group"
            aria-label="Story format"
            className="grid w-full grid-cols-5 gap-3"
          >
            {STORY_FORMATS.map((item) => (
              <FormatCard
                key={item.id}
                title={item.id}
                hint={item.hint}
                iconName={item.iconName}
                selected={format === item.id}
                onClick={() => setFormat(item.id)}
              />
            ))}
          </div>

          <StoryComposer
            value={idea}
            onValueChange={setIdea}
            onSubmit={handleSubmitStory}
            submitDisabled={createMutation.isPending}
            controls={
              <>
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
                  iconName="users"
                  label={audience}
                  menuLabel="Who is it for"
                  value={audience}
                  options={AUDIENCES.map((item) => ({
                    value: item,
                    label: item,
                  }))}
                  onValueChange={setAudience}
                />
              </>
            }
          />

          {createErrorMessage && !openTemplate ? (
            <p
              role="alert"
              className="px-2 text-[0.8125rem] leading-4.5 text-status-danger"
            >
              {createErrorMessage}
            </p>
          ) : null}
        </div>

        <section
          aria-labelledby="get-inspired"
          className="flex w-full max-w-280 flex-col gap-4"
        >
          <h2
            id="get-inspired"
            className="text-[1rem] leading-5.5 font-medium text-text-primary"
          >
            Get inspired
          </h2>
          <div className="grid grid-cols-3 gap-4 min-[68.75rem]:grid-cols-6">
            {STORY_TEMPLATES.map((template) => (
              <MediaCard
                key={template.id}
                kind="Template"
                title={template.title}
                subtitle={template.subtitle}
                duration={formatClock(template.durationSeconds)}
                imageUrl={template.imageUrl}
                aria-label={`Use the ${template.title} template`}
                onClick={() => openTemplateDialog(template)}
              />
            ))}
          </div>
        </section>
      </div>

      {openTemplate ? (
        <TemplateDialog
          key={openTemplate.id}
          template={openTemplate}
          isSubmitting={createMutation.isPending}
          errorMessage={createErrorMessage}
          onClose={() => setOpenTemplate(null)}
          onSubmit={(values) => handleAdaptTemplate(openTemplate, values)}
        />
      ) : null}
    </main>
  )
}
