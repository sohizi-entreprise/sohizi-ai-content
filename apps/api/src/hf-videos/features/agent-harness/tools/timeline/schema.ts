import { z } from "zod"
import {
  hfAspectRatioSchema,
  hfCamera2DRigSchema,
  hfCompositionVariableSchema,
  hfShaderTransitionSchema,
  hfStyleTokensSchema,
} from "@/hf-videos/libs/composition-spec"
import { upsertHfClipInputSchema } from "@/hf-videos/features/timeline/model"

export const hfTrackTypeSchema = z.enum([
  "camera",
  "video",
  "audio",
  "motion-graphic",
  "three-scene",
  "overlay",
])

export const getProjectStateSchema = z
  .object({})
  .describe(
    "Return basic metadata for the current project only (id, title, status, thumbnailUrl, brief, fromTemplateId, createdAt, updatedAt). Does not return composition, tracks, or timeline clips.",
  )

export const getCompositionStateSchema = z
  .object({})
  .describe(
    "Inspect the current composition settings, global 2D camera rig, tracks, timeline clips summary, and HyperFrames linter status.",
  )

export const updateCompositionSettingsSchema = z
  .object({
    title: z
      .string()
      .min(1)
      .max(255)
      .optional()
      .describe("Optional project title update."),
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
  .describe(
    "Update composition duration, aspect ratio, fps, background color, motion blur, style tokens, dynamic variables, shader transitions, and the global 2D stage camera rig. Automatically recompiles and validates the composition.",
  )

export const upsertClipsSchema = z
  .object({
    clips: z.array(upsertHfClipInputSchema).min(1),
  })
  .describe(
    "Create or replace one or more timeline clips (motion-graphic, three-scene, video, audio, image, or registry-block) on the composition. Automatically compiles and validates the HyperFrames composition.",
  )

export const deleteClipsSchema = z
  .object({
    clipKeys: z.array(z.string().min(1)).min(1),
  })
  .describe(
    "Delete one or more clips from the composition timeline by their clipKey and automatically recompile and validate.",
  )

export const getClipDetailSchema = z
  .object({
    clipKey: z
      .string()
      .min(1)
      .describe("The unique clipKey of the clip to inspect."),
  })
  .describe(
    "Return the full details of a specific timeline clip, including its track metadata, start/end timestamps, zIndex, parallaxDepth, and complete spec payload.",
  )

export const queryTimelineAtTimeSchema = z
  .object({
    startTime: z
      .number()
      .min(0)
      .describe("Start time in seconds to query on the timeline."),
    endTime: z
      .number()
      .min(0)
      .optional()
      .describe(
        "Optional end time in seconds. When omitted, queries the exact instant at startTime.",
      ),
  })
  .refine((val) => val.endTime === undefined || val.endTime >= val.startTime, {
    message: "endTime must be greater than or equal to startTime",
    path: ["endTime"],
  })
  .describe(
    "Query all tracks, active/overlapping clips, active 2D camera waypoints, and shader transitions at a specific timestamp or time range [startTime, endTime].",
  )

export const patchClipFieldsSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  trackIndex: z.number().int().min(0).max(20).optional(),
  startTime: z.number().min(0).optional(),
  startAnchor: z.string().max(160).nullable().optional(),
  durationSeconds: z.number().min(0.1).max(300).optional(),
  zIndex: z.number().int().min(-10).max(1000).optional(),
  parallaxDepth: z.number().min(-2).max(3).optional(),
  specPatch: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Partial fields to deep-merge into the existing clip spec (must remain valid for the clip's spec.kind).",
    ),
})

export const patchClipSchema = patchClipFieldsSchema
  .extend({
    clipKey: z.string().min(1).describe("The clipKey of the clip to patch."),
  })
  .describe(
    "Surgically patch a single clip's timeline position, layer properties, or partial spec fields without resending the entire clip spec. Automatically recompiles and validates.",
  )

export const splitClipSchema = z
  .object({
    clipKey: z.string().min(1).describe("The clipKey of the clip to split."),
    splitTime: z
      .number()
      .positive()
      .describe(
        "Timeline timestamp in seconds where the clip should be razor-split (must be strictly between clip startTime and endTime).",
      ),
    rightClipKey: z
      .string()
      .min(1)
      .max(120)
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        "rightClipKey must be alphanumeric with - or _",
      )
      .optional()
      .describe(
        "Optional custom clipKey for the newly created right-hand clip.",
      ),
    rightClipName: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe("Optional display name for the newly created right-hand clip."),
  })
  .describe(
    "Razor-split a timeline clip at splitTime into two contiguous clips on the same track, automatically advancing mediaStart for video and audio clips.",
  )

export const rippleShiftTimelineSchema = z
  .object({
    fromTime: z
      .number()
      .min(0)
      .describe(
        "Shift all clips whose startTime is at or after this timestamp (in seconds).",
      ),
    deltaSeconds: z
      .number()
      .describe(
        "Time offset in seconds: positive shifts clips later (right), negative shifts clips earlier (left).",
      ),
    trackIndex: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "Optional trackIndex to restrict the ripple shift to a single track. Omit to shift across all tracks.",
      ),
    shiftCameraWaypoints: z
      .boolean()
      .default(true)
      .describe(
        "Whether to also shift 2D camera waypoints at or after fromTime when shifting across all tracks.",
      ),
    shiftTransitions: z
      .boolean()
      .default(true)
      .describe(
        "Whether to also shift shader transitions at or after fromTime when shifting across all tracks.",
      ),
  })
  .describe(
    "Ripple-shift all clips starting at or after fromTime by deltaSeconds across all tracks (or a single track) to preserve synchronization.",
  )

export const addTrackOpSchema = z.object({
  action: z.literal("add"),
  name: z.string().min(1).max(120),
  type: hfTrackTypeSchema,
  trackIndex: z.number().int().min(0).max(50).optional(),
  zIndex: z.number().int().min(-100).max(1000).default(20),
  parallaxFactor: z.number().min(0).max(5).default(1),
  muted: z.boolean().default(false),
  hidden: z.boolean().default(false),
  locked: z.boolean().default(false),
})

export const updateTrackOpSchema = z
  .object({
    action: z.literal("update"),
    trackId: z.string().uuid().optional(),
    trackIndex: z.number().int().min(0).optional(),
    patch: z.object({
      name: z.string().min(1).max(120).optional(),
      trackIndex: z.number().int().min(0).max(50).optional(),
      zIndex: z.number().int().min(-100).max(1000).optional(),
      parallaxFactor: z.number().min(0).max(5).optional(),
      muted: z.boolean().optional(),
      hidden: z.boolean().optional(),
      locked: z.boolean().optional(),
    }),
  })
  .refine((v) => v.trackId !== undefined || v.trackIndex !== undefined, {
    message: "Either trackId or trackIndex must be provided to update a track",
  })

export const deleteTrackOpSchema = z
  .object({
    action: z.literal("delete"),
    trackId: z.string().uuid().optional(),
    trackIndex: z.number().int().min(0).optional(),
  })
  .refine((v) => v.trackId !== undefined || v.trackIndex !== undefined, {
    message: "Either trackId or trackIndex must be provided to delete a track",
  })

export const trackOperationSchema = z.discriminatedUnion("action", [
  addTrackOpSchema,
  updateTrackOpSchema,
  deleteTrackOpSchema,
])

export const manageTracksSchema = z
  .object({
    operations: z.array(trackOperationSchema).min(1).max(25),
  })
  .describe(
    "Add, update (zIndex, muted, hidden, locked, parallaxFactor, name, trackIndex), or delete timeline tracks on the composition.",
  )

export const batchTimelineOperationItemSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("update_composition"),
    patch: updateCompositionSettingsSchema.omit({ title: true }),
  }),
  z.object({
    op: z.literal("add_track"),
    data: addTrackOpSchema.omit({ action: true }),
  }),
  z.object({
    op: z.literal("update_track"),
    trackId: z.string().uuid().optional(),
    trackIndex: z.number().int().min(0).optional(),
    patch: updateTrackOpSchema.shape.patch,
  }),
  z.object({
    op: z.literal("remove_track"),
    trackId: z.string().uuid().optional(),
    trackIndex: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal("upsert_clip"),
    clip: upsertHfClipInputSchema,
  }),
  z.object({
    op: z.literal("patch_clip"),
    clipKey: z.string().min(1),
    patch: patchClipFieldsSchema,
  }),
  z.object({
    op: z.literal("remove_clip"),
    clipKey: z.string().min(1),
  }),
  z.object({
    op: z.literal("split_clip"),
    clipKey: z.string().min(1),
    splitTime: z.number().positive(),
    rightClipKey: z.string().min(1).max(120).optional(),
    rightClipName: z.string().min(1).max(200).optional(),
  }),
  z.object({
    op: z.literal("ripple_shift"),
    fromTime: z.number().min(0),
    deltaSeconds: z.number(),
    trackIndex: z.number().int().min(0).optional(),
    shiftCameraWaypoints: z.boolean().default(true),
    shiftTransitions: z.boolean().default(true),
  }),
])

export const batchTimelineOperationsSchema = z
  .object({
    operations: z
      .array(batchTimelineOperationItemSchema)
      .min(1)
      .max(50)
      .describe(
        "Ordered list of timeline operations (update_composition, add_track, update_track, remove_track, upsert_clip, patch_clip, remove_clip, split_clip, ripple_shift) executed atomically in a single transaction.",
      ),
    revisionLabel: z
      .string()
      .max(255)
      .optional()
      .describe("Optional label for the saved revision snapshot."),
  })
  .describe(
    "Execute multiple composition, track, and clip operations atomically in a single database transaction, then recompile and validate the composition once.",
  )

export type GetProjectStateInput = z.infer<typeof getProjectStateSchema>
export type GetCompositionStateInput = z.infer<typeof getCompositionStateSchema>
export type UpdateCompositionSettingsInput = z.infer<
  typeof updateCompositionSettingsSchema
>
export type UpsertClipsInput = z.infer<typeof upsertClipsSchema>
export type DeleteClipsInput = z.infer<typeof deleteClipsSchema>
export type GetClipDetailInput = z.infer<typeof getClipDetailSchema>
export type QueryTimelineAtTimeInput = z.infer<typeof queryTimelineAtTimeSchema>
export type PatchClipInput = z.infer<typeof patchClipSchema>
export type SplitClipInput = z.infer<typeof splitClipSchema>
export type RippleShiftTimelineInput = z.infer<typeof rippleShiftTimelineSchema>
export type ManageTracksInput = z.infer<typeof manageTracksSchema>
export type BatchTimelineOperationsInput = z.infer<
  typeof batchTimelineOperationsSchema
>
export type BatchTimelineOperationItem = z.infer<
  typeof batchTimelineOperationItemSchema
>
