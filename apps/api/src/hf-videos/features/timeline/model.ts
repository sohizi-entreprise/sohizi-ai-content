import { z } from "zod"
import { hfCompositions, hfVideoClips, hfVideoTracks } from "@/db/schema"
import {
  hfAspectRatioSchema,
  hfCamera2DRigSchema,
  hfClipSpecSchema,
  hfCompositionVariableSchema,
  hfShaderTransitionSchema,
  hfStyleTokensSchema,
  type HfCamera2DRig,
  type HfClipSpec,
} from "@/hf-videos/libs/composition-spec"

export type HfVideoTrackType =
  "camera" | "video" | "audio" | "motion-graphic" | "three-scene" | "overlay"

export type HfVideoClipType =
  | "video"
  | "audio"
  | "image"
  | "motion-graphic"
  | "three-scene"
  | "registry-block"

export type HfCompositionRow = typeof hfCompositions.$inferSelect
export type HfTrackRow = typeof hfVideoTracks.$inferSelect
export type HfClipRow = typeof hfVideoClips.$inferSelect
export type NewComposition = typeof hfCompositions.$inferInsert

export type HfCompositionPatch = Partial<
  Omit<NewComposition, "id" | "projectId" | "createdAt" | "updatedAt">
>

export const DEFAULT_TRACKS = [
  {
    name: "2D Stage Camera",
    type: "camera" as const,
    trackIndex: 0,
    zIndex: 100,
  },
  {
    name: "Motion Graphics & Titles",
    type: "motion-graphic" as const,
    trackIndex: 1,
    zIndex: 30,
  },
  {
    name: "3D Scenes (Three.js)",
    type: "three-scene" as const,
    trackIndex: 2,
    zIndex: 20,
  },
  {
    name: "Video & B-Roll",
    type: "video" as const,
    trackIndex: 3,
    zIndex: 10,
  },
  {
    name: "Audio & Soundtracks",
    type: "audio" as const,
    trackIndex: 4,
    zIndex: 1,
  },
]

export function trackTypeForClip(clipType: HfVideoClipType): HfVideoTrackType {
  if (clipType === "three-scene") return "three-scene"
  if (clipType === "video" || clipType === "image") return "video"
  if (clipType === "audio") return "audio"
  return "motion-graphic"
}

export function rescaleCameraRigForDimensions(
  rig: HfCamera2DRig,
  scaleX: number,
  scaleY: number,
): HfCamera2DRig {
  if (!rig.waypoints || rig.waypoints.length === 0) return rig
  return {
    ...rig,
    ...(rig.worldWidth
      ? { worldWidth: Math.round(rig.worldWidth * scaleX) }
      : {}),
    ...(rig.worldHeight
      ? { worldHeight: Math.round(rig.worldHeight * scaleY) }
      : {}),
    waypoints: rig.waypoints.map((wp) => ({
      ...wp,
      focusX: Math.round(wp.focusX * scaleX),
      focusY: Math.round(wp.focusY * scaleY),
    })),
  }
}

export function rescaleClipSpecForDimensions(
  spec: HfClipSpec,
  scaleX: number,
  scaleY: number,
): HfClipSpec {
  if (spec.kind === "video" || spec.kind === "image") {
    if (!spec.layout) return spec
    return {
      ...spec,
      layout: {
        x: Math.round(spec.layout.x * scaleX),
        y: Math.round(spec.layout.y * scaleY),
        width: Math.max(1, Math.round(spec.layout.width * scaleX)),
        height: Math.max(1, Math.round(spec.layout.height * scaleY)),
      },
    }
  }

  if (spec.kind === "motion-graphic") {
    return {
      ...spec,
      background: spec.background
        ? {
            ...spec.background,
            glowOrbs: spec.background.glowOrbs?.map((orb) => ({
              ...orb,
              x: Math.round(orb.x * scaleX),
              y: Math.round(orb.y * scaleY),
              size: Math.max(
                16,
                Math.round(orb.size * ((scaleX + scaleY) / 2)),
              ),
            })),
          }
        : undefined,
      elements: spec.elements.map((el) => ({
        ...el,
        x: Math.round(el.x * scaleX),
        y: Math.round(el.y * scaleY),
        ...(el.width != null
          ? { width: Math.max(1, Math.round(el.width * scaleX)) }
          : {}),
        ...(el.height != null
          ? { height: Math.max(1, Math.round(el.height * scaleY)) }
          : {}),
      })),
    }
  }

  return spec
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function deepMergeRecord(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }
  for (const [key, patchVal] of Object.entries(patch)) {
    if (patchVal === undefined) continue
    const baseVal = result[key]
    if (isPlainObject(baseVal) && isPlainObject(patchVal)) {
      result[key] = deepMergeRecord(baseVal, patchVal)
    } else {
      result[key] = patchVal
    }
  }
  return result
}

export function computeSplitSpecs(
  spec: HfClipSpec,
  leftDuration: number,
): { leftSpec: HfClipSpec; rightSpec: HfClipSpec } {
  const leftSpec = structuredClone(spec)
  const rightSpec = structuredClone(spec)

  if (rightSpec.kind === "video" || rightSpec.kind === "audio") {
    const baseMediaStart = rightSpec.mediaStart ?? 0
    rightSpec.mediaStart = Number((baseMediaStart + leftDuration).toFixed(3))
    if (rightSpec.fadeIn !== undefined) {
      rightSpec.fadeIn = 0
    }
  }
  if (leftSpec.kind === "video" || leftSpec.kind === "audio") {
    if (leftSpec.fadeOut !== undefined) {
      leftSpec.fadeOut = 0
    }
  }

  return { leftSpec, rightSpec }
}

export function generateRightClipKey(
  baseKey: string,
  existingKeys: Set<string>,
  requestedKey?: string,
): string {
  if (requestedKey && !existingKeys.has(requestedKey)) {
    return requestedKey
  }
  let suffix = 2
  while (existingKeys.has(`${baseKey}-part-${suffix}`)) {
    suffix += 1
  }
  return `${baseKey}-part-${suffix}`
}

export const updateHfProjectInputSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  aspectRatio: hfAspectRatioSchema.optional(),
  durationSeconds: z.number().min(1).max(300).optional(),
  fps: z.number().int().min(12).max(120).optional(),
  backgroundColor: z.string().optional(),
  motionBlur: z.boolean().optional(),
  styleTokens: hfStyleTokensSchema.partial().optional(),
  cameraRig: hfCamera2DRigSchema.optional(),
  transitions: z.array(hfShaderTransitionSchema).optional(),
  variables: z.array(hfCompositionVariableSchema).optional(),
  variableValues: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional(),
})

export type UpdateHfProjectInput = z.infer<typeof updateHfProjectInputSchema>

export const upsertHfClipInputSchema = z.object({
  clipKey: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/, "clipKey must be alphanumeric with - or _")
    .describe("Stable unique slug for this clip within the project"),
  name: z.string().min(1).max(200),
  trackIndex: z.number().int().min(0).max(20).default(1),
  startTime: z.number().min(0).default(0),
  startAnchor: z
    .string()
    .max(160)
    .nullable()
    .optional()
    .describe(
      "Optional HyperFrames relative start expression such as 'intro-clip' or 'intro-clip - 0.4'",
    ),
  durationSeconds: z.number().min(0.1).max(300).default(3),
  zIndex: z.number().int().min(-10).max(1000).default(10),
  parallaxDepth: z
    .number()
    .min(-2)
    .max(3)
    .default(0)
    .describe(
      "0 = normal stage plane, <0 = background slower parallax, >0 = foreground faster parallax",
    ),
  spec: hfClipSpecSchema,
})

export type UpsertHfClipInput = z.infer<typeof upsertHfClipInputSchema>

export const upsertHfClipsBatchSchema = z.object({
  clips: z.array(upsertHfClipInputSchema).min(1),
})

export type UpsertHfClipsBatchInput = z.infer<typeof upsertHfClipsBatchSchema>

export { hfClipSpecSchema }
