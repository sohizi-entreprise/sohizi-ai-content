import { hfVideoRevisions } from "@/db/schema"
import type {
  HfCamera2DRig,
  HfClipSpec,
  HfCompositionVariable,
  HfShaderTransition,
  HfStyleTokens,
  HfAspectRatio,
} from "@/hf-videos/libs/composition-spec"

export type HfRevisionRow = typeof hfVideoRevisions.$inferSelect

export type HfVideoRevisionSnapshot = {
  aspectRatio: HfAspectRatio
  width: number
  height: number
  fps: number
  durationSeconds: number
  backgroundColor: string
  motionBlur: boolean
  styleTokens: HfStyleTokens
  cameraRig: HfCamera2DRig
  transitions: HfShaderTransition[]
  variables: HfCompositionVariable[]
  variableValues: Record<string, string | number | boolean>
  tracks: Array<{
    id: string
    name: string
    type: string
    trackIndex: number
    zIndex: number
    parallaxFactor: number
    muted: boolean
    hidden: boolean
    locked: boolean
  }>
  clips: Array<{
    id: string
    trackId: string
    clipKey: string
    name: string
    type: string
    startTime: number
    startAnchor: string | null
    durationSeconds: number
    zIndex: number
    parallaxDepth: number
    spec: HfClipSpec
  }>
}
