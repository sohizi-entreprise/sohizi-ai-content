import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import {
  IconArrowRight,
  IconPlayerStopFilled,
  IconSparkles,
} from "@tabler/icons-react"
import { toast } from "sonner"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { DotsLoader } from "@sohizi/ui/loaders"
import { Button } from "@sohizi/ui/button"
import { useEffect, useRef, useState } from "react"
import {
  createProjectMutationOptions,
  getProjectOptionsQueryOptions,
} from "../query-mutation"
import { streamProjectIdea } from "../request"
import { DEFAULT_PROJECT_TITLE, createProjectSchema } from "../schema"
import {
  isAdditionalSettingKey,
  useNewProjectStore,
} from "../store/new-project-store"
import NewProjectSettings from "./new-project-settings"
import StoryIdeaEditor from "./story-idea-editor"
import type { Editor } from "@tiptap/core"
import type { SettingOption } from "../store/new-project-store"
import { useChatStore } from "@/features/chat/store/chat-store"
import { cn } from "@/lib/utils"

export default function NewProjectInput() {
  const {
    storyIdea,
    setStoryIdea,
    additionalSettings,
    setAdditionalSetting,
    clearAdditionalSetting,
    modelId,
    commandId,
    validate,
    reset,
  } = useNewProjectStore()

  const { mutate: createProject, isPending } = useMutation(
    createProjectMutationOptions,
  )
  const { data: projectOptions } = useQuery(
    getProjectOptionsQueryOptions("project"),
  )
  const navigate = useNavigate()

  const editorRef = useRef<Editor | null>(null)
  const ideaAbortRef = useRef<AbortController | null>(null)
  const [isStreamingIdea, setIsStreamingIdea] = useState(false)

  useEffect(() => {
    return () => {
      ideaAbortRef.current?.abort()
    }
  }, [])

  const formatPreset = (projectOptions?.presets ?? []).find(
    (preset) => preset.key === "format",
  )
  const selectedFormat = additionalSettings.format

  const canSubmit =
    !isStreamingIdea &&
    (Boolean(storyIdea.trim()) ||
      Object.values(additionalSettings).some((value) => value !== null))

  const handleFormatSelect = (option: SettingOption) => {
    if (selectedFormat?.value === option.value) {
      clearAdditionalSetting("format")
    } else {
      setAdditionalSetting("format", option)
    }
  }

  const updateEditorMarkdown = (markdown: string) => {
    setStoryIdea(markdown)
    const editor = editorRef.current
    if (editor) {
      editor.commands.setContent(markdown, {
        contentType: "markdown",
        emitUpdate: false,
      })
    }
  }

  const handleSparkIdea = async () => {
    if (isStreamingIdea) {
      ideaAbortRef.current?.abort()
      ideaAbortRef.current = null
      setIsStreamingIdea(false)
      return
    }

    const controller = new AbortController()
    ideaAbortRef.current = controller
    setIsStreamingIdea(true)

    const presets = (projectOptions?.presets ?? []).flatMap((preset) => {
      if (!isAdditionalSettingKey(preset.key)) return []
      const selected = additionalSettings[preset.key]
      if (!selected) return []
      return [{ id: preset.id, value: selected.value }]
    })

    try {
      updateEditorMarkdown("")
      await streamProjectIdea({
        format: selectedFormat?.value,
        presets,
        signal: controller.signal,
        onChunk: (text) => {
          updateEditorMarkdown(text)
        },
      })
      editorRef.current?.commands.focus("end")
    } catch (error) {
      if (controller.signal.aborted) {
        return
      }
      toast.error(
        error instanceof Error ? error.message : "Failed to generate idea",
      )
    } finally {
      if (ideaAbortRef.current === controller) {
        ideaAbortRef.current = null
        setIsStreamingIdea(false)
      }
    }
  }

  const onSubmit = () => {
    if (isPending || isStreamingIdea) return

    const { valid, errors } = validate()
    if (!valid) {
      errors.forEach((error) => {
        toast.error(error)
      })
      return
    }

    const presets = (projectOptions?.presets ?? []).flatMap((preset) => {
      if (!isAdditionalSettingKey(preset.key)) return []
      const selected = additionalSettings[preset.key]
      if (!selected) return []
      return [{ id: preset.id, value: selected.value }]
    })
    const trimmedBrief = storyIdea.trim()
    const payload = {
      title: DEFAULT_PROJECT_TITLE,
      ...(trimmedBrief ? { brief: trimmedBrief } : {}),
      presets,
      ...(modelId ? { modelId } : {}),
      ...(commandId ? { commandId } : {}),
    }
    const output = createProjectSchema.safeParse(payload)
    if (!output.success) {
      toast.error(output.error.issues[0]?.message ?? "Invalid project")
      return
    }

    createProject(output.data, {
      onSuccess: async (response) => {
        captureAnalyticsEvent("project_created", {
          project_id: response.id,
          mode: "guided",
        })
        reset()
        editorRef.current?.commands.clearContent()
        if (response.initialChat) {
          useChatStore.getState().setActiveConversation({
            ...response.initialChat.conversation,
            isStreaming: true,
            isNew: false,
            activeRunId: response.initialChat.run.id,
          })
        }
        await navigate({
          to: "/projects/$projectId/editor",
          params: {
            projectId: response.id,
          },
        })
      },
    })
  }

  const handleCardMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (
      target.closest(
        "button, a, input, [role='menuitem'], [data-slot='dropdown-menu-trigger']",
      )
    ) {
      return
    }

    const editor = editorRef.current
    if (!editor || editor.view.dom.contains(target)) {
      return
    }

    editor.commands.focus("end")
  }

  return (
    <div className="space-y-3">
      {/* Movie Clapperboard / Slate Container */}
      <div
        className="relative overflow-hidden rounded-2xl border border-white/22 bg-[#0c0e14] shadow-2xl transition-colors focus-within:border-white/28"
        onMouseDown={handleCardMouseDown}
      >
        {/* Top Clapperboard Diagonal Stripes */}
        <div
          aria-hidden="true"
          className="h-3 w-full border-b border-white/10"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, rgba(255, 255, 255, 0.09) 0px, rgba(255, 255, 255, 0.09) 14px, rgba(0, 0, 0, 0.65) 14px, rgba(0, 0, 0, 0.65) 28px)",
          }}
        />

        <div className="border-b border-white/10 bg-background px-5 py-3">
          <p className="font-mono text-xs font-bold uppercase tracking-[0.22em] text-white/95">
            Creative brief
          </p>
        </div>

        {/* Top Bar: Horizontal Format Selector */}
        <div
          className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-background px-5 py-3.5"
          role="group"
          aria-label="Project format"
        >
          <span className="mr-1 font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground/75">
            FORMAT:
          </span>

          {(formatPreset?.options ?? []).map((option) => {
            const isSelected = selectedFormat?.value === option.value

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  handleFormatSelect({
                    label: option.label,
                    value: option.value,
                  })
                }
                className={cn(
                  "group relative isolate inline-flex h-8 cursor-pointer items-center overflow-hidden rounded-full px-4 font-mono text-xs uppercase tracking-[0.1em] outline-none backdrop-blur-md backdrop-saturate-150 transition-[color,background-color,box-shadow,transform] duration-200 ease-out select-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px motion-reduce:transition-none",
                  isSelected
                    ? "bg-primary/12 font-semibold text-primary shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.28),0_0_16px_-8px_var(--primary),0_10px_18px_-14px_rgba(0,0,0,0.9)]"
                    : "bg-white/[0.05] text-foreground/80 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.12),0_10px_18px_-14px_rgba(0,0,0,0.9)] hover:bg-white/[0.08] hover:text-white",
                )}
              >
                {/* Corner glints only — the long edges stay a clean hairline, not a dim stroke */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 rounded-full p-[0.5px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]",
                    isSelected
                      ? "bg-[linear-gradient(135deg,rgba(255,255,255,0.45)_0%,transparent_20%,transparent_80%,rgba(255,255,255,0.28)_100%)]"
                      : "bg-[linear-gradient(135deg,rgba(255,255,255,0.4)_0%,transparent_20%,transparent_80%,rgba(255,255,255,0.2)_100%)] opacity-80 group-hover:opacity-100",
                  )}
                />
                {/* Specular highlight fading off the top, with no hard edge across the middle */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-x-0 top-0 h-3/5 transition-opacity duration-200",
                    isSelected
                      ? "bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.34),transparent_70%)]"
                      : "bg-[radial-gradient(120%_100%_at_50%_0%,rgba(255,255,255,0.22),transparent_70%)] opacity-80 group-hover:opacity-100",
                  )}
                />
                <span className="relative [text-shadow:0_1px_1px_rgba(0,0,0,0.35)]">
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Middle: Director Input Area */}
        <div className="bg-white/10 px-5 py-5">
          <div className="max-h-56 min-h-32 min-w-0 w-full flex-1 overflow-y-auto text-white scrollbar-thin">
            <StoryIdeaEditor
              onChange={setStoryIdea}
              onSubmit={onSubmit}
              placeholder="Describe your concept, hook, visual aesthetic, or camera rhythm... E.g., A moody neon-lit cyberpunk market where a robotic artisan crafts memories for rogue androids. Pacing should start intimate, then escalate."
              ref={(editor) => {
                editorRef.current = editor
              }}
            />
          </div>
        </div>

        {/* Slate Inspiration Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-background px-5 py-2.5 select-none">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground/75">
            {isStreamingIdea ? (
              <span className="inline-flex items-center gap-2 text-primary">
                <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                WRITING FILM CONCEPT...
              </span>
            ) : (
              <span>NEED INSPIRATION? LET AI PITCH A CONCEPT</span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSparkIdea}
            className={cn(
              "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 select-none",
              isStreamingIdea
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-white/15 bg-white/[0.04] text-white hover:border-white/25 hover:bg-white/[0.08]",
            )}
            title="Generate a film concept"
          >
            {isStreamingIdea ? (
              <>
                <IconPlayerStopFilled className="size-3 animate-pulse" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <IconSparkles className="size-3.5" />
                <span>Generate concept</span>
              </>
            )}
          </button>
        </div>

        {/* Bottom Bar: Rest of Presets + Primary Action Button */}
        <div className="flex flex-col gap-3 border-t border-white/10 bg-background px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <NewProjectSettings />
          </div>

          <Button
            variant="default"
            className="h-9 w-full shrink-0 cursor-pointer gap-2 self-start rounded-xl px-4 font-bold transition-transform duration-200 hover:scale-105 active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 sm:w-auto"
            onClick={onSubmit}
            disabled={!canSubmit}
          >
            Start creating
            <IconArrowRight className="size-4" />
          </Button>
        </div>

        <LoaderOverlay isLoading={isPending} />
      </div>
    </div>
  )
}

function LoaderOverlay({ isLoading }: { isLoading: boolean }) {
  if (!isLoading) return null
  return (
    <div className="fixed inset-0 z-50 flex h-screen w-screen items-center justify-center bg-background/10 backdrop-blur-xs">
      <DotsLoader />
    </div>
  )
}
