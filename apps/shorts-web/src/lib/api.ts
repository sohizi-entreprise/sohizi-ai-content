export type HfAspectRatio = "16:9" | "9:16" | "1:1" | "4:5"

export type HfClipType =
  | "video"
  | "audio"
  | "image"
  | "motion-graphic"
  | "three-scene"
  | "registry-block"

export type HfTrackType =
  "camera" | "video" | "audio" | "motion-graphic" | "three-scene" | "overlay"

export interface HfCameraWaypoint {
  time: number
  focusX: number
  focusY: number
  scale: number
  rotation: number
  dwellSeconds: number
  ease: string
  shake?: {
    intensity: number
    frequency: number
  }
}

export interface HfLintFinding {
  code: string
  severity: "error" | "warning" | "info"
  message: string
  selector?: string
}

export interface HfLintSummary {
  ok: boolean
  errorCount: number
  warningCount: number
  findings: Array<HfLintFinding>
}

export interface HfCompositionVariable {
  id: string
  type: "text" | "string" | "color" | "number" | "boolean"
  label: string
  default: string | number | boolean
}

export interface HfVideoProject {
  id: string
  title: string
  description: string | null
  status: "draft" | "generating" | "ready" | "failed"
  aspectRatio: HfAspectRatio
  width: number
  height: number
  fps: number
  durationSeconds: number
  backgroundColor: string
  motionBlur: boolean
  cameraRig: {
    enabled: boolean
    waypoints: Array<HfCameraWaypoint>
  }
  variables: Array<HfCompositionVariable>
  variableValues: Record<string, string | number | boolean>
  compiledHtml: string | null
  lintSummary: HfLintSummary | null
  currentRevision: number
  createdAt: string
  updatedAt: string
}

export interface HfVideoTrack {
  id: string
  projectId: string
  name: string
  type: HfTrackType
  trackIndex: number
  zIndex: number
  parallaxFactor: number
  muted: boolean
  hidden: boolean
  locked: boolean
}

export interface HfVideoClip {
  id: string
  projectId: string
  trackId: string
  clipKey: string
  name: string
  type: HfClipType
  startTime: number
  startAnchor: string | null
  durationSeconds: number
  zIndex: number
  parallaxDepth: number
  spec: Record<string, unknown>
}

export interface HfToolCallRecord {
  toolCallId: string
  toolName: string
  args: Record<string, unknown>
  resultSummary: string
  ok: boolean
}

export interface HfVideoMessage {
  id: string
  projectId: string
  role: "user" | "assistant" | "system" | "tool"
  content: string
  toolCalls: Array<HfToolCallRecord>
  createdAt: string
}

export interface HfProjectBundle {
  project: HfVideoProject
  tracks: Array<HfVideoTrack>
  clips: Array<HfVideoClip>
  messages: Array<HfVideoMessage>
}

export type HfVideoStreamEvent =
  | {
      type: "ping"
      timestamp?: number
    }
  | {
      type: "status"
      message: string
    }
  | {
      type: "tool-call"
      toolCall: HfToolCallRecord
      bundle: HfProjectBundle
    }
  | {
      type: "text-delta"
      textDelta: string
    }
  | {
      type: "done"
      assistantMessage: HfVideoMessage
      bundle: HfProjectBundle
    }
  | {
      type: "error"
      message: string
    }

const API_BASE = "/api/hf-videos"

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  })

  if (!res.ok) {
    let errText = `HTTP ${res.status}`
    try {
      const json = (await res.json()) as { error?: string; message?: string }
      errText = json.error || json.message || errText
    } catch {
      // ignore json parse error
    }
    throw new Error(errText)
  }

  return (await res.json()) as T
}

export async function fetchProjects(): Promise<Array<HfVideoProject>> {
  const data = await requestJson<{ projects: Array<HfVideoProject> }>(
    "/projects",
  )
  return data.projects
}

export async function createProject(input: {
  title: string
  description?: string
  aspectRatio: HfAspectRatio
  durationSeconds: number
}): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function fetchProjectBundle(
  projectId: string,
): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(`/projects/${projectId}`)
}

export async function sendProjectChatMessage(input: {
  projectId: string
  message: string
}): Promise<HfProjectBundle & { assistantMessage: HfVideoMessage }> {
  return requestJson<HfProjectBundle & { assistantMessage: HfVideoMessage }>(
    `/projects/${input.projectId}/chat`,
    {
      method: "POST",
      body: JSON.stringify({ message: input.message }),
    },
  )
}

export async function streamProjectChatMessage(input: {
  projectId: string
  message: string
  onEvent: (event: HfVideoStreamEvent) => void
}): Promise<void> {
  const res = await fetch(
    `${API_BASE}/projects/${input.projectId}/chat/stream`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: input.message }),
    },
  )

  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split("\n")
    buffer = lines.pop() ?? ""
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        const parsed = JSON.parse(trimmed) as HfVideoStreamEvent
        input.onEvent(parsed)
      } catch {
        // skip malformed line
      }
    }
  }

  if (buffer.trim()) {
    try {
      const parsed = JSON.parse(buffer.trim()) as HfVideoStreamEvent
      input.onEvent(parsed)
    } catch {
      // skip malformed line
    }
  }
}

export async function deleteProjectClip(input: {
  projectId: string
  clipKey: string
}): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(
    `/projects/${input.projectId}/clips/${encodeURIComponent(input.clipKey)}`,
    {
      method: "DELETE",
    },
  )
}

export async function recompileProject(
  projectId: string,
): Promise<HfProjectBundle> {
  return requestJson<HfProjectBundle>(`/projects/${projectId}/compile`, {
    method: "POST",
    body: JSON.stringify({}),
  })
}
