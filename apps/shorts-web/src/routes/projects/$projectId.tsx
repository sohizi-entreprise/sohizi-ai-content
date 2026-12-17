import { Link, createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Camera,
  CheckCircle2,
  Code2,
  Film,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react"
import { Button } from "@sohizi/ui/button"
import { Textarea } from "@sohizi/ui/textarea"
import type { HyperframesPlayerElement } from "@/types/hyperframes-player"
import type { HfToolCallRecord, HfVideoClip } from "@/lib/api"
import {
  deleteProjectClip,
  fetchProjectBundle,
  streamProjectChatMessage,
} from "@/lib/api"

export const Route = createFileRoute("/projects/$projectId")({
  ssr: false,
  component: ProjectEditorPage,
})

const QUICK_PROMPTS = [
  "Create a 3D Three.js rotating torus knot + kinetic hero title sequence with camera sweeps",
  "Add a lower-third glass card and animated counter from 0 to 100% starting at 4s",
  "Add a dramatic 2D camera zoom into the center at 2.5s with a 2s dwell",
]

function ProjectEditorPage() {
  const { projectId } = Route.useParams()
  const queryClient = useQueryClient()

  const [promptInput, setPromptInput] = useState("")
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [selectedClipKey, setSelectedClipKey] = useState<string | null>(null)
  const [showCodeModal, setShowCodeModal] = useState(false)
  const [playerBlobUrl, setPlayerBlobUrl] = useState<string | null>(null)

  const [isStreaming, setIsStreaming] = useState(false)
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(
    null,
  )
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null)
  const [streamingText, setStreamingText] = useState("")
  const [streamingToolCalls, setStreamingToolCalls] = useState<
    Array<HfToolCallRecord>
  >([])
  const [streamError, setStreamError] = useState<string | null>(null)

  const playerRef = useRef<HyperframesPlayerElement | null>(null)
  const chatScrollRef = useRef<HTMLDivElement | null>(null)
  const timelineRulerRef = useRef<HTMLDivElement | null>(null)
  const initialPromptTriggeredRef = useRef(false)

  const bundleQuery = useQuery({
    queryKey: ["hf-video-project", projectId],
    queryFn: () => fetchProjectBundle(projectId),
  })

  const runStreamingChat = useCallback(
    async (message: string) => {
      setIsStreaming(true)
      setStreamError(null)
      setPendingUserMessage(message)
      setStreamingStatus("Starting AI Director…")
      setStreamingText("")
      setStreamingToolCalls([])

      try {
        await streamProjectChatMessage({
          projectId,
          message,
          onEvent: (event) => {
            if (event.type === "status") {
              setStreamingStatus(event.message)
            } else if (event.type === "tool-call") {
              setStreamingToolCalls((prev) => [...prev, event.toolCall])
              queryClient.setQueryData(
                ["hf-video-project", projectId],
                event.bundle,
              )
            } else if (event.type === "text-delta") {
              setStreamingText((prev) => prev + event.textDelta)
            } else if (event.type === "done") {
              queryClient.setQueryData(
                ["hf-video-project", projectId],
                event.bundle,
              )
            } else if (event.type === "error") {
              setStreamError(event.message)
            }
          },
        })
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : "Connection interrupted"
        setStreamError(errMsg)
        void bundleQuery.refetch()
      } finally {
        setIsStreaming(false)
        setPendingUserMessage(null)
        setStreamingStatus(null)
        setStreamingText("")
        setStreamingToolCalls([])
      }
    },
    [bundleQuery, projectId, queryClient],
  )

  // Automatically trigger any initialPrompt saved when creating the project
  useEffect(() => {
    if (!bundleQuery.data || initialPromptTriggeredRef.current) return
    const key = `hf-initial-prompt:${projectId}`
    const initialPrompt = window.sessionStorage.getItem(key)
    if (initialPrompt) {
      window.sessionStorage.removeItem(key)
      initialPromptTriggeredRef.current = true
      void runStreamingChat(initialPrompt)
    }
  }, [bundleQuery.data, projectId, runStreamingChat])

  const deleteClipMutation = useMutation({
    mutationFn: (clipKey: string) => deleteProjectClip({ projectId, clipKey }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["hf-video-project", projectId], updated)
      setSelectedClipKey(null)
    },
  })

  const compiledHtml = bundleQuery.data?.project.compiledHtml ?? null

  useEffect(() => {
    void import("@hyperframes/player")
  }, [])

  useEffect(() => {
    if (!compiledHtml) {
      setPlayerBlobUrl(null)
      return
    }
    const url = URL.createObjectURL(
      new Blob([compiledHtml], { type: "text/html" }),
    )
    setPlayerBlobUrl(url)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [compiledHtml])

  useEffect(() => {
    let rafId = 0
    const syncLoop = () => {
      const el = playerRef.current
      if (el) {
        if (
          typeof el.currentTime === "number" &&
          !Number.isNaN(el.currentTime)
        ) {
          setCurrentTime(el.currentTime)
        }
        if (typeof el.paused === "boolean") {
          setIsPlaying(!el.paused)
        }
      }
      rafId = requestAnimationFrame(syncLoop)
    }
    rafId = requestAnimationFrame(syncLoop)
    return () => cancelAnimationFrame(rafId)
  }, [playerBlobUrl])

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [
    bundleQuery.data?.messages.length,
    isStreaming,
    streamingText,
    streamingToolCalls.length,
  ])

  const seekTo = (timeSec: number) => {
    const duration = bundleQuery.data?.project.durationSeconds ?? 10
    const clamped = Math.max(0, Math.min(duration, timeSec))
    setCurrentTime(clamped)
    const el = playerRef.current
    if (el) {
      el.currentTime = clamped
    }
  }

  const togglePlay = () => {
    const el = playerRef.current
    if (!el) return
    if (el.paused) {
      void el.play?.()
      setIsPlaying(true)
    } else {
      el.pause?.()
      setIsPlaying(false)
    }
  }

  const handleSendPrompt = (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = promptInput.trim()
    if (!trimmed || isStreaming) return
    setPromptInput("")
    void runStreamingChat(trimmed)
  }

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const duration = bundleQuery.data?.project.durationSeconds ?? 10
    seekTo(ratio * duration)
  }

  const project = bundleQuery.data?.project
  const clips = useMemo(
    () => bundleQuery.data?.clips ?? [],
    [bundleQuery.data?.clips],
  )
  const messages = bundleQuery.data?.messages ?? []
  const durationSeconds = project?.durationSeconds ?? 10

  const groupedLaneRows = useMemo(() => {
    const threeClips = clips.filter((c) => c.type === "three-scene")
    const mgClips = clips.filter(
      (c) => c.type === "motion-graphic" || c.type === "registry-block",
    )
    const videoClips = clips.filter(
      (c) => c.type === "video" || c.type === "image",
    )
    const audioClips = clips.filter((c) => c.type === "audio")

    return [
      {
        id: "three-scene",
        label: "3D Scene (Three.js)",
        icon: Box,
        accent: "border-cyan-500/50 bg-cyan-500/15 text-cyan-200",
        clips: threeClips,
      },
      {
        id: "motion-graphic",
        label: "Motion Graphics",
        icon: Sparkles,
        accent: "border-indigo-500/50 bg-indigo-500/20 text-indigo-200",
        clips: mgClips,
      },
      {
        id: "video",
        label: "Video / Image",
        icon: Film,
        accent: "border-emerald-500/50 bg-emerald-500/15 text-emerald-200",
        clips: videoClips,
      },
      {
        id: "audio",
        label: "Audio",
        icon: Volume2,
        accent: "border-amber-500/50 bg-amber-500/15 text-amber-200",
        clips: audioClips,
      },
    ]
  }, [clips])

  const selectedClip: HfVideoClip | undefined = useMemo(
    () => clips.find((c) => c.clipKey === selectedClipKey),
    [clips, selectedClipKey],
  )

  if (bundleQuery.isLoading) {
    return (
      <div className="flex h-screen items-center justify-center gap-2 bg-[#090a0f] text-sm text-slate-400">
        <Loader2 className="size-4 animate-spin text-indigo-400" />
        Loading studio workspace…
      </div>
    )
  }

  if (bundleQuery.isError || !project) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#090a0f] text-slate-300">
        <p className="text-sm text-rose-400">
          Project not found or failed to load.
        </p>
        <Link to="/projects">
          <Button variant="outline">Back to Projects</Button>
        </Link>
      </div>
    )
  }

  const timeTicks = Array.from(
    { length: Math.min(20, Math.ceil(durationSeconds) + 1) },
    (_, idx) =>
      Number(
        (
          (idx / Math.max(1, Math.min(20, Math.ceil(durationSeconds)))) *
          durationSeconds
        ).toFixed(1),
      ),
  )

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#090a0f] text-slate-100">
      {/* Top Header */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-white/10 bg-[#0d0f17] px-4">
        <div className="flex items-center gap-3">
          <Link
            to="/projects"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Projects
          </Link>
          <span className="text-white/15">/</span>
          <h1 className="text-sm font-semibold text-white">{project.title}</h1>
          <span className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
            {project.aspectRatio} • {project.width}×{project.height}
          </span>
          <span className="rounded border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">
            {project.fps}fps
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {project.lintSummary ? (
            <div
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                project.lintSummary.ok
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {project.lintSummary.ok ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <AlertTriangle className="size-3.5" />
              )}
              <span>
                {project.lintSummary.ok
                  ? `HyperFrames Verified (v${project.currentRevision})`
                  : `${project.lintSummary.errorCount} Lint Issue(s)`}
              </span>
            </div>
          ) : null}

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowCodeModal((v) => !v)}
            className="h-8 gap-1.5 border-white/15 bg-black/40 text-xs text-slate-200 hover:bg-white/10"
          >
            <Code2 className="size-3.5" />
            {showCodeModal ? "Hide HTML" : "Inspect HTML"}
          </Button>
        </div>
      </header>

      {/* Main Split Workspace: Container 1 (Chat) + Container 2 (Player & Timeline) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[24rem_minmax(0,1fr)]">
        {/* CONTAINER 1: Chat Container */}
        <aside className="flex min-h-0 flex-col border-b border-white/10 bg-[#0d0f17] lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Wand2 className="size-3.5 text-indigo-400" />
              AI Motion & 3D Director
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {clips.length} clip{clips.length === 1 ? "" : "s"}
            </span>
          </div>

          {/* Messages List */}
          <div
            ref={chatScrollRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
          >
            {messages.length === 0 && !isStreaming ? (
              <div className="rounded-xl border border-white/10 bg-[#131624] p-4 text-xs text-slate-300">
                <p className="font-medium text-white">
                  Direct your HyperFrames composition
                </p>
                <p className="mt-1 text-slate-400">
                  Ask the agent to add kinetic typography, 2D camera sweeps,
                  Three.js 3D scenes, or video/audio clips.
                </p>
                <div className="mt-3 space-y-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setPromptInput(q)
                      }}
                      className="block w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-left text-[11px] text-slate-300 transition hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-white"
                    >
                      “{q}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl p-3 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "ml-6 bg-indigo-600/25 text-indigo-100 ring-1 ring-indigo-500/30"
                      : "mr-2 border border-white/10 bg-[#131624] text-slate-200"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    <span>{msg.role === "user" ? "You" : "Director"}</span>
                  </div>
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.toolCalls.length > 0 ? (
                    <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                      {msg.toolCalls.map((tc) => (
                        <div
                          key={tc.toolCallId}
                          className="flex items-center gap-1.5 rounded bg-black/40 px-2 py-1 font-mono text-[10px] text-slate-300"
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              tc.ok ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                          />
                          <span className="text-indigo-300">{tc.toolName}</span>
                          <span className="truncate text-slate-400">
                            {tc.resultSummary}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            )}

            {/* Live Streaming Turn */}
            {isStreaming ? (
              <>
                {pendingUserMessage &&
                messages[messages.length - 1]?.content !==
                  pendingUserMessage ? (
                  <div className="ml-6 rounded-xl bg-indigo-600/25 p-3 text-xs leading-relaxed text-indigo-100 ring-1 ring-indigo-500/30">
                    <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      You
                    </div>
                    <div className="whitespace-pre-wrap">
                      {pendingUserMessage}
                    </div>
                  </div>
                ) : null}

                <div className="mr-2 rounded-xl border border-indigo-500/30 bg-[#131624] p-3 text-xs leading-relaxed text-slate-200">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-indigo-300">
                    <span>Director (Live)</span>
                    <Loader2 className="size-3 animate-spin text-indigo-400" />
                  </div>

                  {streamingToolCalls.length > 0 ? (
                    <div className="mb-2 space-y-1">
                      {streamingToolCalls.map((tc) => (
                        <div
                          key={tc.toolCallId}
                          className="flex items-center gap-1.5 rounded bg-black/40 px-2 py-1 font-mono text-[10px] text-slate-300"
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              tc.ok ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                          />
                          <span className="text-indigo-300">{tc.toolName}</span>
                          <span className="truncate text-slate-400">
                            {tc.resultSummary}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {streamingText ? (
                    <div className="whitespace-pre-wrap">{streamingText}</div>
                  ) : (
                    <div className="flex items-center gap-2 text-indigo-200/80">
                      <span>
                        {streamingStatus ??
                          "Compiling timeline & running HyperFrames linter…"}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : null}

            {streamError ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <div className="font-medium text-rose-300">
                  Director stream interrupted
                </div>
                <p className="mt-1 text-rose-200/80">{streamError}</p>
              </div>
            ) : null}
          </div>

          {/* Prompt Input Form */}
          <form
            onSubmit={handleSendPrompt}
            className="border-t border-white/10 bg-[#0b0d14] p-3"
          >
            <div className="flex flex-col gap-2">
              <Textarea
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    handleSendPrompt()
                  }
                }}
                placeholder="Ask to add scenes, 3D objects, camera moves, or kinetic text..."
                className="resize-none border-white/15 bg-black/50 text-xs text-white placeholder:text-slate-500"
              />
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500">
                  Enter to send • Shift+Enter for newline
                </span>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!promptInput.trim() || isStreaming}
                  className="h-8 gap-1.5 bg-indigo-600 text-xs text-white hover:bg-indigo-500"
                >
                  {isStreaming ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Send className="size-3.5" />
                  )}
                  Send
                </Button>
              </div>
            </div>
          </form>
        </aside>

        {/* CONTAINER 2: HyperFrames Video Player + Interactive Multi-Track Timeline */}
        <section className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_17rem] overflow-hidden bg-[#07080d]">
          {/* Top Area: HyperFrames Player Viewport (or Code Inspector) */}
          <div className="relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden p-4">
            {showCodeModal ? (
              <div className="flex size-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0f17]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-slate-300">
                  <span className="font-mono">
                    Compiled HyperFrames index.html (
                    {(compiledHtml?.length ?? 0).toLocaleString()} chars)
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowCodeModal(false)}
                    className="h-7 text-xs"
                  >
                    Close
                  </Button>
                </div>
                <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-300">
                  {compiledHtml}
                </pre>
              </div>
            ) : (
              <div
                className="relative overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl"
                style={{
                  aspectRatio: `${project.width} / ${project.height}`,
                  maxHeight: "100%",
                  maxWidth: "100%",
                  height: project.height >= project.width ? "100%" : "auto",
                  width: project.width > project.height ? "100%" : "auto",
                }}
              >
                {playerBlobUrl ? (
                  <hyperframes-player
                    ref={playerRef}
                    src={playerBlobUrl}
                    controls
                    loop
                    width={project.width}
                    height={project.height}
                    className="block size-full"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-xs text-slate-500">
                    No compiled HTML available
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Area: Transport Bar + Multi-Track Timeline */}
          <div className="flex min-h-0 flex-col border-t border-white/10 bg-[#0d0f17]">
            {/* Transport & Playhead Controls */}
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="flex size-7 items-center justify-center rounded-md bg-indigo-600 text-white transition hover:bg-indigo-500"
                  title={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="size-3.5" />
                  ) : (
                    <Play className="size-3.5 translate-x-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(0)}
                  className="flex size-7 items-center justify-center rounded-md border border-white/10 bg-black/40 text-slate-300 transition hover:bg-white/10 hover:text-white"
                  title="Restart (0.0s)"
                >
                  <RotateCcw className="size-3.5" />
                </button>
                <div className="ml-2 font-mono text-xs text-slate-200">
                  <span className="text-indigo-400">
                    {currentTime.toFixed(2)}s
                  </span>
                  <span className="mx-1 text-slate-600">/</span>
                  <span className="text-slate-400">
                    {durationSeconds.toFixed(2)}s
                  </span>
                </div>
              </div>

              {selectedClip ? (
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-mono text-slate-300">
                    Selected:{" "}
                    <strong className="text-white">{selectedClip.name}</strong>{" "}
                    ({selectedClip.startTime.toFixed(1)}s –{" "}
                    {(
                      selectedClip.startTime + selectedClip.durationSeconds
                    ).toFixed(1)}
                    s)
                  </span>
                  <button
                    type="button"
                    disabled={deleteClipMutation.isPending}
                    onClick={() =>
                      deleteClipMutation.mutate(selectedClip.clipKey)
                    }
                    className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/25"
                  >
                    <Trash2 className="size-3" />
                    Delete Clip
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <Layers className="size-3.5 text-slate-500" />
                  <span>Click ruler or any clip block to seek</span>
                </div>
              )}
            </div>

            {/* Tracks + Time Ruler */}
            <div className="min-h-0 flex-1 overflow-y-auto select-none">
              {/* Time Ruler */}
              <div className="grid grid-cols-[11rem_minmax(0,1fr)] border-b border-white/10 bg-[#090b11]">
                <div className="border-r border-white/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Timeline ({durationSeconds}s)
                </div>
                <div
                  ref={timelineRulerRef}
                  onClick={handleRulerClick}
                  className="relative h-6 cursor-pointer"
                >
                  {timeTicks.map((t) => {
                    const leftPct = (t / Math.max(durationSeconds, 0.1)) * 100
                    return (
                      <div
                        key={t}
                        className="absolute top-0 bottom-0 flex flex-col justify-between border-l border-white/10 pl-1"
                        style={{ left: `${Math.min(99.5, leftPct)}%` }}
                      >
                        <span className="font-mono text-[9px] text-slate-500">
                          {t}s
                        </span>
                      </div>
                    )
                  })}
                  {/* Playhead Marker */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-rose-500"
                    style={{
                      left: `${Math.min(
                        100,
                        (currentTime / Math.max(durationSeconds, 0.1)) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* 2D Camera Waypoints Row */}
              <div className="grid grid-cols-[11rem_minmax(0,1fr)] border-b border-white/5">
                <div className="flex items-center gap-2 border-r border-white/10 px-3 py-2 text-xs text-slate-300">
                  <Camera className="size-3.5 text-amber-400" />
                  <span className="truncate text-[11px]">2D Stage Camera</span>
                </div>
                <div
                  onClick={handleRulerClick}
                  className="relative h-8 cursor-pointer bg-black/20"
                >
                  {project.cameraRig.waypoints.map((wp, idx) => {
                    const leftPct =
                      (wp.time / Math.max(durationSeconds, 0.1)) * 100
                    const widthPct =
                      (Math.max(0.4, wp.dwellSeconds) /
                        Math.max(durationSeconds, 0.1)) *
                      100
                    return (
                      <div
                        key={`${wp.time}-${idx}`}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          seekTo(wp.time)
                        }}
                        title={`Camera Waypoint @ ${wp.time}s (scale ${wp.scale}x, dwell ${wp.dwellSeconds}s)`}
                        className="absolute top-1 bottom-1 flex items-center truncate rounded border border-amber-500/40 bg-amber-500/15 px-1.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/25"
                        style={{
                          left: `${Math.min(98, leftPct)}%`,
                          width: `${Math.max(3, Math.min(100 - leftPct, widthPct))}%`,
                        }}
                      >
                        Cam {wp.scale}x
                      </div>
                    )
                  })}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-rose-500/80"
                    style={{
                      left: `${Math.min(
                        100,
                        (currentTime / Math.max(durationSeconds, 0.1)) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Clip Track Rows */}
              {groupedLaneRows.map((row) => {
                const Icon = row.icon
                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-[11rem_minmax(0,1fr)] border-b border-white/5"
                  >
                    <div className="flex items-center gap-2 border-r border-white/10 px-3 py-2 text-xs text-slate-300">
                      <Icon className="size-3.5 text-slate-400" />
                      <span className="truncate text-[11px]">{row.label}</span>
                    </div>
                    <div
                      onClick={handleRulerClick}
                      className="relative h-9 cursor-pointer bg-black/30"
                    >
                      {row.clips.map((clip) => {
                        const leftPct =
                          (clip.startTime / Math.max(durationSeconds, 0.1)) *
                          100
                        const widthPct =
                          (clip.durationSeconds /
                            Math.max(durationSeconds, 0.1)) *
                          100
                        const isSelected = selectedClipKey === clip.clipKey
                        return (
                          <div
                            key={clip.id}
                            onClick={(ev) => {
                              ev.stopPropagation()
                              setSelectedClipKey(clip.clipKey)
                              seekTo(clip.startTime)
                            }}
                            title={`${clip.name} (${clip.startTime}s - ${clip.startTime + clip.durationSeconds}s)`}
                            className={`absolute top-1 bottom-1 flex items-center justify-between gap-1 overflow-hidden rounded border px-2 text-[11px] font-medium transition ${
                              row.accent
                            } ${
                              isSelected
                                ? "ring-2 ring-white"
                                : "hover:brightness-125"
                            }`}
                            style={{
                              left: `${Math.max(0, Math.min(98, leftPct))}%`,
                              width: `${Math.max(
                                4,
                                Math.min(100 - leftPct, widthPct),
                              )}%`,
                            }}
                          >
                            <span className="truncate">{clip.name}</span>
                            <span className="shrink-0 font-mono text-[9px] opacity-75">
                              {clip.durationSeconds.toFixed(1)}s
                            </span>
                          </div>
                        )
                      })}

                      <div
                        className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-rose-500/80"
                        style={{
                          left: `${Math.min(
                            100,
                            (currentTime / Math.max(durationSeconds, 0.1)) *
                              100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
