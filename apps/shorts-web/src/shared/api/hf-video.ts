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
  type: "text" | "string" | "color" | "number" | "boolean" | "enum"
  label: string
  default: string | number | boolean
  min?: number
  max?: number
  step?: number
  options?: Array<{ value: string; label: string }>
}

export type HfCutTransitionName =
  "dissolve" | "fade" | "wipe" | "slide" | "zoom"

export type HfTransitionDirection =
  "left-to-right" | "right-to-left" | "top-to-bottom" | "bottom-to-top"

export type HfShaderName =
  | HfCutTransitionName
  | "whip-pan"
  | "domain-warp"
  | "ridged-burn"
  | "sdf-iris"
  | "ripple-waves"
  | "gravitational-lens"
  | "cinematic-zoom"
  | "chromatic-split"
  | "glitch"
  | "swirl-vortex"
  | "thermal-distortion"
  | "flash-through-white"
  | "cross-warp-morph"
  | "light-leak"

export interface HfShaderTransition {
  id: string
  time: number
  duration: number
  shader: HfShaderName
  ease: string
  direction?: HfTransitionDirection
  blendAudio?: boolean
}

export type HfTemplateKeep = "structure" | "pace" | "look" | "music"

export type HfApprovalMode = "every-step" | "auto"

export interface HfProjectBrief {
  prompt?: string
  format?: string
  audience?: string
  aspectRatio?: HfAspectRatio
  targetDurationSeconds?: number
  styleNotes?: string
  additionalSettings?: {
    template?: { id?: string; name: string; keep: Array<HfTemplateKeep> }
    approvalMode?: HfApprovalMode
  }
}

export interface HfVideoProject {
  id: string
  title: string
  status: "draft" | "generating" | "ready" | "failed"
  thumbnailUrl: string | null
  brief: HfProjectBrief
  fromTemplateId: string | null
  createdAt: string
  updatedAt: string
}

export interface HfComposition {
  id: string
  projectId: string
  aspectRatio: HfAspectRatio
  width: number
  height: number
  fps: number
  durationSeconds: number
  backgroundColor: string
  motionBlur: boolean
  styleTokens?: { textColor?: string }
  cameraRig: {
    enabled: boolean
    waypoints: Array<HfCameraWaypoint>
  }
  transitions: Array<HfShaderTransition>
  variables: Array<HfCompositionVariable>
  variableValues: Record<string, string | number | boolean>
  compiledHtml: string
  lintSummary: HfLintSummary
  currentRevision: number
}

export type HfCompositionSummary = Pick<
  HfComposition,
  "id" | "aspectRatio" | "durationSeconds" | "lintSummary"
>

export interface HfProjectListItem extends HfVideoProject {
  composition: HfCompositionSummary | null
  clipCount: number
}

export interface HfConversation {
  id: string
  projectId: string
  title: string
  status: "running" | "done" | "need_approval"
  activeRunId?: string | null
  createdAt: string
  updatedAt: string
}

export type HfDocumentType =
  "script" | "storyboard" | "plan" | "brief" | "research" | "review"

export type HfAgentName =
  | "director"
  | "researcher"
  | "script-writer"
  | "planner"
  | "storyboarder"
  | "asset-manager"
  | "motion-designer"
  | "video-editor"
  | "reviewer"

export type HfSubAgentStatus =
  | "queued"
  | "running"
  | "done"
  | "blocked"
  | "failed"
  | "cancelled"
  | "interrupted"

export type HfTodoStatus =
  "pending" | "in_progress" | "done" | "completed" | "failed" | "cancelled"

export interface HfTodoItem {
  id: string
  task: string
  status: HfTodoStatus
}

export interface HfWorkerReceipt {
  taskId: string
  status: "done" | "blocked" | "failed"
  changed: Array<string>
  summary: string
  needs?: Array<string>
}

export interface HfDocumentSummary {
  id: string
  projectId: string
  type: HfDocumentType
  revision: number
  createdAt?: string
  updatedAt: string
}

export interface HfDocument extends HfDocumentSummary {
  content: string
}

export type HfReferenceType =
  "character" | "location" | "object" | "brand" | "voice" | "font"

export type HfCharacterAttributes = {
  age: string | number
  gender: "male" | "female" | "neutral"
  build: string
  hair: string
  skin_tone: string
}

export type HfLocationAttributes = {
  setting: "interior" | "exterior" | "mixed"
}

export type HfObjectAttributes = {
  material: string
  scale?: string
}

export type HfBrandAttributes = {
  colors: Array<string>
}

export type HfVoiceAttributes = {
  gender: "male" | "female" | "neutral"
  age: "child" | "young_adult" | "adult" | "middle_aged" | "elderly"
  locale: string
  accent: string
  pitch: "bass" | "baritone" | "tenor" | "alto" | "mezzo" | "soprano" | "mid"
  timbre: Array<string>
  wpm: number
  cadence: string
  entity?: string
}

export type HfFontAttributes = {
  size: number
  weight: number
  width: "condensed" | "normal" | "expanded"
}

export type HfReferenceAttributes =
  | HfCharacterAttributes
  | HfLocationAttributes
  | HfObjectAttributes
  | HfBrandAttributes
  | HfVoiceAttributes
  | HfFontAttributes

export interface HfReference {
  id: string
  type: HfReferenceType
  name: string
  slug: string
  description: string | null
  attributes: HfReferenceAttributes
  assetId: string
  imageUrl: string | null
}

export interface HfCreateReferenceInput {
  type: HfReferenceType
  name: string
  description?: string
  assetId: string
  attributes: HfReferenceAttributes
}

export type HfAssetType =
  "video" | "image" | "audio" | "lottie" | "gif" | "gltf" | "lut" | "font"

export type HfAssetProvider = "pixabay" | "freesound" | "klipy" | "google_fonts"

export interface HfAssetAttribution {
  provider: HfAssetProvider
  externalId: string
  sourceUrl?: string
  author?: string
  authorUrl?: string
  license?: string
  licenseUrl?: string
}

export interface HfAsset {
  id: string
  name: string
  type: HfAssetType
  source: "user_uploaded" | "ai_generated" | "stock"
  usage: string | null
  url: string
  metadata: {
    width?: number
    height?: number
    duration?: number
    fontFamily?: string
  }
  attribution: HfAssetAttribution | null
  createdAt: string
}

export type HfStockType =
  "image" | "video" | "audio" | "sound_effect" | "gif" | "sticker" | "clip"

export type HfStockFilter =
  "all" | "photo" | "illustration" | "vector" | "film" | "animation"

export interface HfStockItem {
  id: string
  type: HfStockType
  title: string
  previewUrl: string
  playbackUrl: string | null
  attribution: HfAssetAttribution
  width?: number
  height?: number
  duration?: number
}

export interface HfStockPage {
  provider: HfAssetProvider
  available: boolean
  items: Array<HfStockItem>
  hasMore: boolean
}

export interface HfFontListItem {
  family: string
  category: string | null
  styleCount: number
  previewUrl: string | null
}

export interface HfFontPage {
  available: boolean
  fonts: Array<HfFontListItem>
  hasMore: boolean
}

export interface HfCompleteUploadInput {
  storageKey: string
  name: string
  width?: number
  height?: number
  duration?: number
}

export interface HfSaveDocumentResult {
  document: HfDocument
  /** True when someone else saved first; `document` is then their version and nothing was written. */
  conflict: boolean
}

export type HfDocumentAuthor = "user" | "koli"

export interface HfDocumentVersionSummary {
  id: string
  documentId: string
  revision: number
  author: HfDocumentAuthor
  source: "edit" | "restore"
  createdAt: string
  updatedAt: string
}

export interface HfDocumentVersion extends HfDocumentVersionSummary {
  content: string
}

export interface HfVideoTrack {
  id: string
  compositionId: string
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
  compositionId: string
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
  taskId?: string
  agent?: HfAgentName
}

export interface HfSubAgentSummary {
  taskId: string
  agent: HfAgentName
  label: string
  goal: string
  status: HfSubAgentStatus
  summary: string
  changed: Array<string>
  needs?: Array<string>
  text?: string
  toolCalls: Array<HfToolCallRecord>
  startedAt: number
  finishedAt?: number
  durationMs: number
}

export interface HfVideoMessage {
  id: string
  conversationId: string
  role: "user" | "assistant"
  content: string
  toolCalls: Array<HfToolCallRecord>
  subAgents?: Array<HfSubAgentSummary>
  todos?: Array<HfTodoItem>
  createdAt: string
}

export interface HfProjectBundle {
  project: HfVideoProject
  composition: HfComposition
  tracks: Array<HfVideoTrack>
  clips: Array<HfVideoClip>
  conversation: HfConversation | null
  messages: Array<HfVideoMessage>
  brief: HfDocument | null
  documents?: Array<HfDocumentSummary>
}

/** One change made by hand in the editor. */
export type HfProjectEdit =
  | {
      kind: "clip"
      clipKey: string
      /** Deep-merged into the clip's spec. Arrays are replaced whole. */
      specPatch: Record<string, unknown>
    }
  | {
      kind: "composition"
      patch: Partial<Pick<HfComposition, "transitions" | "variableValues">>
    }

export interface CreateProjectInput {
  title: string
  prompt?: string
  format?: string
  audience?: string
  aspectRatio: HfAspectRatio
  durationSeconds: number
  approvalMode?: HfApprovalMode
  template?: { id?: string; name: string; keep: Array<HfTemplateKeep> }
}

export interface HfActiveRunRecord {
  runId: string
  conversationId: string
}

export type HfChatRunEvent =
  | {
      type: "run-started"
      userMessage: HfVideoMessage
    }
  | {
      type: "status"
      message: string
    }
  | {
      type: "text-delta"
      textDelta: string
    }
  | {
      type: "tool-call"
      taskId?: string
      agent?: HfAgentName
      toolCall: HfToolCallRecord
    }
  | {
      type: "agent-started"
      taskId: string
      agent: HfAgentName
      label: string
      goal: string
      startedAt: number
    }
  | {
      type: "agent-status"
      taskId: string
      agent: HfAgentName
      message: string
    }
  | {
      type: "agent-text-delta"
      taskId: string
      agent: HfAgentName
      textDelta: string
    }
  | {
      type: "agent-finished"
      taskId: string
      agent: HfAgentName
      status: "done" | "blocked" | "failed" | "cancelled"
      receipt?: HfWorkerReceipt
      error?: string
      durationMs: number
    }
  | {
      type: "todos-updated"
      todos: Array<HfTodoItem>
    }
  | {
      type: "bundle-updated"
    }
  | {
      type: "done"
      assistantMessage: HfVideoMessage
    }
  | {
      type: "error"
      message: string
      code?: "insufficient_credits"
    }
  | {
      type: "cancelled"
      assistantMessage?: HfVideoMessage
    }

export type HfChatRunEnvelope = HfChatRunEvent & {
  runId: string
  conversationId: string
}

export interface HfChatMessagesResponse {
  conversation: HfConversation
  messages: Array<HfVideoMessage>
  activeRunId: string | null
}

export interface StartChatRunResponse {
  runId: string
  conversationId: string
}
