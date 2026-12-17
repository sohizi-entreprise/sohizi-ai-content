import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Clapperboard,
  Clock,
  Film,
  Loader2,
  Plus,
  Sparkles,
  Video,
} from "lucide-react"
import { Button } from "@sohizi/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@sohizi/ui/dialog"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import { Textarea } from "@sohizi/ui/textarea"
import type { HfAspectRatio, HfVideoProject } from "@/lib/api"
import { createProject, fetchProjects } from "@/lib/api"

export const Route = createFileRoute("/projects/")({
  component: ProjectsPage,
})

function ProjectsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [aspectRatio, setAspectRatio] = useState<HfAspectRatio>("16:9")
  const [durationSeconds, setDurationSeconds] = useState(10)
  const [initialPrompt, setInitialPrompt] = useState("")

  const projectsQuery = useQuery({
    queryKey: ["hf-video-projects"],
    queryFn: fetchProjects,
  })

  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: async (bundle) => {
      const pendingPrompt = initialPrompt.trim()
      if (pendingPrompt && typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `hf-initial-prompt:${bundle.project.id}`,
          pendingPrompt,
        )
      }
      await queryClient.invalidateQueries({ queryKey: ["hf-video-projects"] })
      setDialogOpen(false)
      setTitle("")
      setInitialPrompt("")
      await navigate({
        to: "/projects/$projectId",
        params: { projectId: bundle.project.id },
      })
    },
  })

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || createMutation.isPending) return
    createMutation.mutate({
      title: title.trim(),
      aspectRatio,
      durationSeconds: Math.max(
        1,
        Math.min(300, Number(durationSeconds) || 10),
      ),
    })
  }

  const projects = projectsQuery.data ?? []

  return (
    <div className="min-h-screen bg-[#090a0f] text-slate-100">
      <header className="border-b border-white/10 bg-[#0d0f17]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30">
              <Film className="size-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                HyperFrames Studio
              </h1>
              <p className="text-xs text-slate-400">
                2D Camera Rigs • GSAP Motion Graphics • Three.js 3D • Video
              </p>
            </div>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-indigo-600 text-white hover:bg-indigo-500">
                <Plus className="size-4" />
                New Project
              </Button>
            </DialogTrigger>
            <DialogContent className="border-white/10 bg-[#11131f] text-slate-100 sm:max-w-lg">
              <form onSubmit={handleCreateSubmit}>
                <DialogHeader>
                  <DialogTitle className="text-white">
                    Create HyperFrames Project
                  </DialogTitle>
                  <DialogDescription className="text-slate-400">
                    Configure canvas aspect ratio, duration, and an optional
                    initial creative prompt.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="project-title" className="text-slate-200">
                      Project Title
                    </Label>
                    <Input
                      id="project-title"
                      placeholder="e.g. AI Product Launch Reel"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      className="border-white/15 bg-black/40 text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label className="text-slate-200">Aspect Ratio</Label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => setAspectRatio(ratio)}
                            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                              aspectRatio === ratio
                                ? "border-indigo-500 bg-indigo-500/20 text-indigo-300"
                                : "border-white/10 bg-black/30 text-slate-400 hover:border-white/20 hover:text-slate-200"
                            }`}
                          >
                            {ratio}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <Label
                        htmlFor="project-duration"
                        className="text-slate-200"
                      >
                        Duration (seconds)
                      </Label>
                      <Input
                        id="project-duration"
                        type="number"
                        min={2}
                        max={120}
                        value={durationSeconds}
                        onChange={(e) =>
                          setDurationSeconds(Number(e.target.value) || 10)
                        }
                        className="border-white/15 bg-black/40 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="initial-prompt" className="text-slate-200">
                      Initial Prompt{" "}
                      <span className="text-xs font-normal text-slate-400">
                        (optional — streams live in the editor)
                      </span>
                    </Label>
                    <Textarea
                      id="initial-prompt"
                      rows={3}
                      placeholder="Describe the motion graphics, 3D Three.js objects, camera sweeps, or title sequence you want to generate..."
                      value={initialPrompt}
                      onChange={(e) => setInitialPrompt(e.target.value)}
                      className="border-white/15 bg-black/40 text-white placeholder:text-slate-500"
                    />
                  </div>

                  {createMutation.isError ? (
                    <p className="text-xs text-rose-400">
                      {createMutation.error instanceof Error
                        ? createMutation.error.message
                        : "Failed to create project"}
                    </p>
                  ) : null}
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setDialogOpen(false)}
                    className="text-slate-300 hover:bg-white/5 hover:text-white"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={!title.trim() || createMutation.isPending}
                    className="gap-2 bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Creating…
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4" />
                        Create Project
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {projectsQuery.isLoading ? (
          <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="size-4 animate-spin text-indigo-400" />
            Loading projects…
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0d0f17]/60 px-6 py-16 text-center">
            <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-400">
              <Clapperboard className="size-6" />
            </div>
            <h2 className="text-lg font-medium text-white">No projects yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Create your first HyperFrames project to build motion graphics,
              Three.js 3D scenes, and multi-track video timelines.
            </p>
            <Button
              onClick={() => setDialogOpen(true)}
              className="mt-6 gap-2 bg-indigo-600 text-white hover:bg-indigo-500"
            >
              <Plus className="size-4" />
              Create First Project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function ProjectCard({ project }: { project: HfVideoProject }) {
  return (
    <Link
      to="/projects/$projectId"
      params={{ projectId: project.id }}
      className="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#11131f]/80 p-5 transition hover:border-indigo-500/50 hover:bg-[#151828]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
              <Video className="size-4" />
            </div>
            <h3 className="line-clamp-1 font-medium text-white group-hover:text-indigo-300">
              {project.title}
            </h3>
          </div>
          <span className="shrink-0 rounded-md border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {project.aspectRatio}
          </span>
        </div>

        {project.description ? (
          <p className="mt-2.5 line-clamp-2 text-xs text-slate-400">
            {project.description}
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-mono">
            <Clock className="size-3.5 text-slate-500" />
            {project.durationSeconds}s
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {project.width}×{project.height}
          </span>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
            project.lintSummary?.ok !== false
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-amber-500/15 text-amber-300"
          }`}
        >
          v{project.currentRevision}
        </span>
      </div>
    </Link>
  )
}
