import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  jsonb,
  varchar,
  pgEnum,
  boolean,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"
import type {
  HfAspectRatio,
  HfCamera2DRig,
  HfClipSpec,
  HfCompositionVariable,
  HfLintSummary,
  HfShaderTransition,
  HfStyleTokens,
  HfToolCallRecord,
} from "@/hf-videos/schemas/composition-spec"

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
}

export const hfVideoProjectStatusEnum = pgEnum("hf_video_project_status", [
  "draft",
  "generating",
  "ready",
  "failed",
])

export const hfVideoAspectRatioEnum = pgEnum("hf_video_aspect_ratio", [
  "16:9",
  "9:16",
  "1:1",
  "4:5",
])

export const hfVideoTrackTypeEnum = pgEnum("hf_video_track_type", [
  "camera",
  "video",
  "audio",
  "motion-graphic",
  "three-scene",
  "overlay",
])

export const hfVideoClipTypeEnum = pgEnum("hf_video_clip_type", [
  "video",
  "audio",
  "image",
  "motion-graphic",
  "three-scene",
  "registry-block",
])

export const hfVideoAssetTypeEnum = pgEnum("hf_video_asset_type", [
  "video",
  "audio",
  "image",
  "gltf",
  "lottie",
  "font",
  "lut",
])

export const hfVideoMessageRoleEnum = pgEnum("hf_video_message_role", [
  "user",
  "assistant",
  "system",
  "tool",
])

export type HfVideoAssetMetadata = {
  sizeBytes?: number
  mimeType?: string
  waveformPeaks?: number[]
  beatTimestamps?: number[]
  colorSpace?: string
}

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

export const hfVideoProjects = pgTable(
  "hf_video_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    status: hfVideoProjectStatusEnum("status").default("draft").notNull(),
    aspectRatio: hfVideoAspectRatioEnum("aspect_ratio")
      .default("16:9")
      .notNull(),
    width: integer("width").default(1920).notNull(),
    height: integer("height").default(1080).notNull(),
    fps: integer("fps").default(30).notNull(),
    durationSeconds: real("duration_seconds").default(10).notNull(),
    backgroundColor: varchar("background_color", { length: 64 })
      .default("#09090f")
      .notNull(),
    motionBlur: boolean("motion_blur").default(false).notNull(),
    styleTokens: jsonb("style_tokens")
      .$type<HfStyleTokens>()
      .default({
        primaryColor: "#6366f1",
        secondaryColor: "#22d3ee",
        accentColor: "#f43f5e",
        backgroundColor: "#09090f",
        surfaceColor: "rgba(255, 255, 255, 0.06)",
        textColor: "#f8fafc",
        mutedTextColor: "#94a3b8",
        displayFont: "Space Grotesk",
        bodyFont: "Inter",
        monoFont: "JetBrains Mono",
        grainOpacity: 0.03,
        vignetteIntensity: 0.18,
      })
      .notNull(),
    cameraRig: jsonb("camera_rig")
      .$type<HfCamera2DRig>()
      .default({
        enabled: true,
        waypoints: [],
      })
      .notNull(),
    transitions: jsonb("transitions")
      .$type<HfShaderTransition[]>()
      .default([])
      .notNull(),
    variables: jsonb("variables")
      .$type<HfCompositionVariable[]>()
      .default([])
      .notNull(),
    variableValues: jsonb("variable_values")
      .$type<Record<string, string | number | boolean>>()
      .default({})
      .notNull(),
    compiledHtml: text("compiled_html").default("").notNull(),
    lintSummary: jsonb("lint_summary")
      .$type<HfLintSummary>()
      .default({
        ok: true,
        errorCount: 0,
        warningCount: 0,
        infoCount: 0,
        findings: [],
      })
      .notNull(),
    currentRevision: integer("current_revision").default(1).notNull(),
    userId: uuid("user_id"),
    organizationId: text("organization_id"),
    ...timestamps,
  },
  (table) => [
    index("hf_video_projects_updated_at_idx").on(table.updatedAt),
    index("hf_video_projects_user_id_idx").on(table.userId),
  ],
)

export const hfVideoTracks = pgTable(
  "hf_video_tracks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    type: hfVideoTrackTypeEnum("type").notNull(),
    trackIndex: integer("track_index").default(0).notNull(),
    zIndex: integer("z_index").default(1).notNull(),
    parallaxFactor: real("parallax_factor").default(1).notNull(),
    muted: boolean("muted").default(false).notNull(),
    hidden: boolean("hidden").default(false).notNull(),
    locked: boolean("locked").default(false).notNull(),
    ...timestamps,
  },
  (table) => [
    index("hf_video_tracks_project_track_idx").on(
      table.projectId,
      table.trackIndex,
    ),
  ],
)

export const hfVideoClips = pgTable(
  "hf_video_clips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    trackId: uuid("track_id")
      .references(() => hfVideoTracks.id, { onDelete: "cascade" })
      .notNull(),
    clipKey: varchar("clip_key", { length: 120 }).notNull(),
    name: varchar("name", { length: 200 }).notNull(),
    type: hfVideoClipTypeEnum("type").notNull(),
    startTime: real("start_time").default(0).notNull(),
    startAnchor: varchar("start_anchor", { length: 160 }),
    durationSeconds: real("duration_seconds").default(3).notNull(),
    zIndex: integer("z_index").default(10).notNull(),
    parallaxDepth: real("parallax_depth").default(0).notNull(),
    spec: jsonb("spec").$type<HfClipSpec>().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_video_clips_project_clip_key_uidx").on(
      table.projectId,
      table.clipKey,
    ),
    index("hf_video_clips_project_start_idx").on(
      table.projectId,
      table.startTime,
    ),
    index("hf_video_clips_track_id_idx").on(table.trackId),
  ],
)

export const hfVideoAssets = pgTable(
  "hf_video_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    type: hfVideoAssetTypeEnum("type").notNull(),
    url: text("url").notNull(),
    durationSeconds: real("duration_seconds"),
    width: integer("width"),
    height: integer("height"),
    metadata: jsonb("metadata")
      .$type<HfVideoAssetMetadata>()
      .default({})
      .notNull(),
    ...timestamps,
  },
  (table) => [index("hf_video_assets_project_id_idx").on(table.projectId)],
)

export const hfVideoRevisions = pgTable(
  "hf_video_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    revisionNumber: integer("revision_number").notNull(),
    label: varchar("label", { length: 255 }).default("Auto snapshot").notNull(),
    specSnapshot: jsonb("spec_snapshot")
      .$type<HfVideoRevisionSnapshot>()
      .notNull(),
    compiledHtml: text("compiled_html").notNull(),
    lintSummary: jsonb("lint_summary").$type<HfLintSummary>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("hf_video_revisions_project_rev_uidx").on(
      table.projectId,
      table.revisionNumber,
    ),
  ],
)

export const hfVideoMessages = pgTable(
  "hf_video_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    role: hfVideoMessageRoleEnum("role").notNull(),
    content: text("content").default("").notNull(),
    toolCalls: jsonb("tool_calls")
      .$type<HfToolCallRecord[]>()
      .default([])
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("hf_video_messages_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
)

export const hfVideoProjectsRelations = relations(
  hfVideoProjects,
  ({ many }) => ({
    tracks: many(hfVideoTracks),
    clips: many(hfVideoClips),
    assets: many(hfVideoAssets),
    revisions: many(hfVideoRevisions),
    messages: many(hfVideoMessages),
  }),
)

export const hfVideoTracksRelations = relations(
  hfVideoTracks,
  ({ one, many }) => ({
    project: one(hfVideoProjects, {
      fields: [hfVideoTracks.projectId],
      references: [hfVideoProjects.id],
    }),
    clips: many(hfVideoClips),
  }),
)

export const hfVideoClipsRelations = relations(hfVideoClips, ({ one }) => ({
  project: one(hfVideoProjects, {
    fields: [hfVideoClips.projectId],
    references: [hfVideoProjects.id],
  }),
  track: one(hfVideoTracks, {
    fields: [hfVideoClips.trackId],
    references: [hfVideoTracks.id],
  }),
}))

export const hfVideoAssetsRelations = relations(hfVideoAssets, ({ one }) => ({
  project: one(hfVideoProjects, {
    fields: [hfVideoAssets.projectId],
    references: [hfVideoProjects.id],
  }),
}))

export const hfVideoRevisionsRelations = relations(
  hfVideoRevisions,
  ({ one }) => ({
    project: one(hfVideoProjects, {
      fields: [hfVideoRevisions.projectId],
      references: [hfVideoProjects.id],
    }),
  }),
)

export const hfVideoMessagesRelations = relations(
  hfVideoMessages,
  ({ one }) => ({
    project: one(hfVideoProjects, {
      fields: [hfVideoMessages.projectId],
      references: [hfVideoProjects.id],
    }),
  }),
)
