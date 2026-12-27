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
  serial,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { relations, sql } from "drizzle-orm"
import { organization, user } from "./auth"
import type { MsgContent } from "@/type"
import type {
  HfCamera2DRig,
  HfClipSpec,
  HfCompositionVariable,
  HfLintSummary,
  HfShaderTransition,
  HfStyleTokens,
} from "@/hf-videos/libs/composition-spec"
import type { HfAgentCheckpointState } from "@/hf-videos/features/agent-harness/model"
import type { HfArtifactMetadata } from "@/hf-videos/features/artifacts/model"
import type {
  HfAssistantRunMetadata,
  HfConversationMetadata,
} from "@/hf-videos/features/conversations/model"
import type {
  HfProjectBrief,
  HfTemplateMetadata,
} from "@/hf-videos/features/projects/model"
import type { HfAssetAttribution } from "@/hf-videos/features/assets/model"
import type { HfFontFile, HfFontSource } from "@/hf-videos/features/fonts/model"
import type {
  HfAssetAiAnalysisMetadata,
  HfAssetMetadata,
  HfRequestPayload,
} from "@/hf-videos/features/requests/model"
import type {
  HfMediaJobKind,
  HfMediaJobResult,
  HfMediaJobStatus,
  StyleMeasurements,
} from "@/hf-videos/features/media-analysis/model"
import type { StyleBlueprint } from "@/hf-videos/features/media-analysis/style/types"
import type { HfReferenceAttributes } from "@/hf-videos/features/references/model"
import type { HfVideoRevisionSnapshot } from "@/hf-videos/features/revisions/model"

export type {
  HfAgentCheckpointState,
  HfAgentJob,
} from "@/hf-videos/features/agent-harness/model"
export type { HfArtifactMetadata } from "@/hf-videos/features/artifacts/model"
export type {
  HfAssistantRunMetadata,
  HfConversationMetadata,
  HfConversationStatus,
  HfVideoMessageRole,
} from "@/hf-videos/features/conversations/model"
export type {
  HfProjectBrief,
  HfTemplateMetadata,
  HfTemplateStatus,
  HfVideoProjectStatus,
} from "@/hf-videos/features/projects/model"
export type {
  HfAiGenerationRequestPayload,
  HfAssetAiAnalysisMetadata,
  HfAssetMetadata,
  HfAssetSource,
  HfAssetType,
  HfAssetUsage,
  HfAudioAiAnalysisMetadata,
  HfAudioAssetMetadata,
  HfFontAssetMetadata,
  HfGenericAiAnalysisMetadata,
  HfGifAssetMetadata,
  HfGltfAssetMetadata,
  HfImageAiAnalysisMetadata,
  HfImageAssetMetadata,
  HfLottieAssetMetadata,
  HfLutAssetMetadata,
  HfReferenceSource,
  HfReferenceType,
  HfRequestPayload,
  HfRequestStatus,
  HfStockRequestPayload,
  HfVideoAiAnalysisMetadata,
  HfVideoAssetMetadata,
} from "@/hf-videos/features/requests/model"
export type { HfVideoRevisionSnapshot } from "@/hf-videos/features/revisions/model"
export type {
  HfBrandAttributes,
  HfCharacterAttributes,
  HfFontAttributes,
  HfLocationAttributes,
  HfObjectAttributes,
  HfReferenceAttributes,
  HfVoiceAttributes,
} from "@/hf-videos/features/references/model"
export type { HfDocumentType } from "@/hf-videos/features/documents/model"
export type {
  HfVideoClipType,
  HfVideoTrackType,
} from "@/hf-videos/features/timeline/model"

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
}

// ======================== ENUMS =========================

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

export const hfTemplateStatusEnum = pgEnum("hf_template_status", [
  "draft",
  "published",
  "archived",
])

export const hfAssetTypeEnum = pgEnum("hf_asset_type", [
  "video",
  "image",
  "audio",
  "lottie",
  "gif",
  "gltf",
  "lut",
  "font",
])

export const hfAssetSourceEnum = pgEnum("hf_asset_source", [
  "user_uploaded",
  "ai_generated",
  "stock",
])

export const hfAssetUsageEnum = pgEnum("hf_asset_usage", [
  "main_footage",
  "b_roll",
  "voiceover",
  "music",
  "sfx",
  "background",
  "overlay",
  "character_ref",
  "location_ref",
  "prop_ref",
  "sticker",
  "transition",
  "color_lut",
  "typography",
  "model_3d",
  "thumbnail",
  "other",
])

export const hfRequestStatusEnum = pgEnum("hf_request_status", [
  "pending",
  "processing",
  "completed",
  "failed",
  "cancelled",
])

export const hfReferenceTypeEnum = pgEnum("hf_reference_type", [
  "character",
  "location",
  "object",
  "brand",
  "voice",
  "font",
])

export const hfReferenceSourceEnum = pgEnum("hf_reference_source", [
  "user_uploaded",
  "ai_generated",
  "stock",
])

export const hfConversationStatusEnum = pgEnum("hf_conversation_status", [
  "running",
  "done",
  "need_approval",
])

export const hfVideoMessageRoleEnum = pgEnum("hf_video_message_role", [
  "user",
  "assistant",
  "system",
  "tool",
])

export const hfDocumentTypeEnum = pgEnum("hf_document_type", [
  "script",
  "storyboard",
  "plan",
  "brief",
  "research",
  "review",
])

// ======================== CATEGORIES & TEMPLATES =========================

export const hfCategories = pgTable(
  "hf_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 150 }).notNull(),
    slug: varchar("slug", { length: 150 }).notNull(),
    description: text("description"),
    ...timestamps,
  },
  (table) => [uniqueIndex("hf_categories_slug_uidx").on(table.slug)],
)

export const hfTemplates = pgTable(
  "hf_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id").references(() => hfCategories.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 150 }).notNull(),
    slug: varchar("slug", { length: 150 }).notNull(),
    description: text("description"),
    status: hfTemplateStatusEnum("status").default("draft").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    videoUrl: text("video_url"),
    metadata: jsonb("metadata").$type<HfTemplateMetadata>().notNull(),
    blueprint: jsonb("blueprint").$type<HfVideoRevisionSnapshot>().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_templates_slug_uidx").on(table.slug),
    index("hf_templates_status_idx").on(table.status),
    index("hf_templates_category_id_idx").on(table.categoryId),
  ],
)

// ======================== PROJECTS & COMPOSITIONS =========================

export const hfVideoProjects = pgTable(
  "hf_video_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    status: hfVideoProjectStatusEnum("status").default("draft").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    brief: jsonb("brief").$type<HfProjectBrief>().default({}).notNull(),
    fromTemplateId: uuid("from_template_id").references(() => hfTemplates.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    index("hf_video_projects_updated_at_idx").on(table.updatedAt),
    index("hf_video_projects_user_id_idx").on(table.userId),
    index("hf_video_projects_organization_id_idx").on(table.organizationId),
    index("hf_video_projects_from_template_id_idx").on(table.fromTemplateId),
  ],
)

export const hfCompositions = pgTable(
  "hf_compositions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .unique()
      .notNull(),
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
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_compositions_project_id_uidx").on(table.projectId),
  ],
)

// ======================== TIMELINE =========================

export const hfVideoTracks = pgTable(
  "hf_video_tracks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    compositionId: uuid("composition_id")
      .references(() => hfCompositions.id, { onDelete: "cascade" })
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
    index("hf_video_tracks_composition_track_idx").on(
      table.compositionId,
      table.trackIndex,
    ),
  ],
)

export const hfVideoClips = pgTable(
  "hf_video_clips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    compositionId: uuid("composition_id")
      .references(() => hfCompositions.id, { onDelete: "cascade" })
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
    uniqueIndex("hf_video_clips_composition_clip_key_uidx").on(
      table.compositionId,
      table.clipKey,
    ),
    index("hf_video_clips_composition_start_idx").on(
      table.compositionId,
      table.startTime,
    ),
    index("hf_video_clips_track_id_idx").on(table.trackId),
  ],
)

export const hfVideoRevisions = pgTable(
  "hf_video_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    compositionId: uuid("composition_id")
      .references(() => hfCompositions.id, { onDelete: "cascade" })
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
    uniqueIndex("hf_video_revisions_composition_rev_uidx").on(
      table.compositionId,
      table.revisionNumber,
    ),
  ],
)

// ======================== REQUESTS, ASSETS & REFERENCES =========================

export const hfRequests = pgTable(
  "hf_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id"),
    source: hfAssetSourceEnum("source").notNull(),
    assetType: hfAssetTypeEnum("asset_type").notNull(),
    status: hfRequestStatusEnum("status").default("pending").notNull(),
    request: jsonb("request").$type<HfRequestPayload>().notNull(),
    providerRequestId: text("provider_request_id"),
    result: jsonb("result").$type<Record<string, unknown>>(),
    error: text("error"),
    ...timestamps,
  },
  (table) => [
    index("hf_requests_project_created_at_idx").on(
      table.projectId,
      table.createdAt,
    ),
    index("hf_requests_status_created_at_idx").on(
      table.status,
      table.createdAt,
    ),
  ],
)

/** Font families copied to our storage once and shared by every project. */
export const hfFonts = pgTable(
  "hf_fonts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: varchar("source", { length: 32 }).$type<HfFontSource>().notNull(),
    family: varchar("family", { length: 200 }).notNull(),
    version: varchar("version", { length: 32 }).notNull(),
    category: varchar("category", { length: 64 }),
    files: jsonb("files").$type<HfFontFile[]>().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_fonts_source_family_version_uidx").on(
      table.source,
      table.family,
      table.version,
    ),
  ],
)

export const hfAssets = pgTable(
  "hf_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    requestId: uuid("request_id").references(() => hfRequests.id, {
      onDelete: "set null",
    }),
    fontId: uuid("font_id").references(() => hfFonts.id, {
      onDelete: "restrict",
    }),
    name: varchar("name", { length: 255 }).notNull(),
    type: hfAssetTypeEnum("type").notNull(),
    source: hfAssetSourceEnum("source").notNull(),
    usage: hfAssetUsageEnum("usage").default("other").notNull(),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    metadata: jsonb("metadata").$type<HfAssetMetadata>().notNull(),
    attribution: jsonb("attribution").$type<HfAssetAttribution>(),
    aiAnalysisMetadata: jsonb(
      "ai_analysis_metadata",
    ).$type<HfAssetAiAnalysisMetadata>(),
    ...timestamps,
  },
  (table) => [
    index("hf_assets_project_id_idx").on(table.projectId),
    index("hf_assets_project_type_idx").on(table.projectId, table.type),
    index("hf_assets_request_id_idx").on(table.requestId),
    uniqueIndex("hf_assets_project_font_uidx").on(
      table.projectId,
      table.fontId,
    ),
  ],
)

/** Background measuring of media. The unique hash makes each row a cache too. */
export const hfMediaJobs = pgTable(
  "hf_media_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    assetId: uuid("asset_id").references(() => hfAssets.id, {
      onDelete: "cascade",
    }),
    kind: varchar("kind", { length: 32 }).$type<HfMediaJobKind>().notNull(),
    status: varchar("status", { length: 16 })
      .$type<HfMediaJobStatus>()
      .default("pending")
      .notNull(),
    stage: varchar("stage", { length: 120 }),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    result: jsonb("result").$type<HfMediaJobResult>(),
    error: text("error"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_media_jobs_project_kind_hash_uidx").on(
      table.projectId,
      table.kind,
      table.inputHash,
    ),
    index("hf_media_jobs_asset_idx").on(table.assetId),
  ],
)

/** Style read from a source video. Not `hf_templates.blueprint`, a snapshot. */
export const hfStyleBlueprints = pgTable(
  "hf_style_blueprints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    assetId: uuid("asset_id")
      .references(() => hfAssets.id, { onDelete: "cascade" })
      .notNull(),
    blueprint: jsonb("blueprint").$type<StyleBlueprint>().notNull(),
    measurements: jsonb("measurements").$type<StyleMeasurements>().notNull(),
    analyzerVersion: integer("analyzer_version").notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("hf_style_blueprints_asset_uidx").on(table.assetId)],
)

export const hfReferences = pgTable(
  "hf_references",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    assetId: uuid("asset_id")
      .references(() => hfAssets.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull(),
    description: text("description"),
    type: hfReferenceTypeEnum("type").notNull(),
    source: hfReferenceSourceEnum("source").notNull(),
    attributes: jsonb("attributes")
      .$type<HfReferenceAttributes>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_references_project_id_slug_uidx").on(
      table.projectId,
      table.slug,
    ),
    index("hf_references_project_id_idx").on(table.projectId),
    index("hf_references_project_type_idx").on(table.projectId, table.type),
    index("hf_references_asset_id_idx").on(table.assetId),
  ],
)

// ======================== AGENT (CONVERSATIONS, CHECKPOINTS, MESSAGES) =========================

export const hfConversations = pgTable(
  "hf_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    userId: text("user_id"),
    title: varchar("title", { length: 255 }).default("New Chat").notNull(),
    status: hfConversationStatusEnum("status").default("done").notNull(),
    metadata: jsonb("metadata").$type<HfConversationMetadata>(),
    ...timestamps,
  },
  (table) => [
    index("hf_conversations_project_id_idx").on(table.projectId),
    index("hf_conversations_user_id_idx").on(table.userId),
  ],
)

export const hfCheckpoints = pgTable(
  "hf_checkpoints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    conversationId: uuid("conversation_id")
      .references(() => hfConversations.id, { onDelete: "cascade" })
      .notNull(),
    state: jsonb("state").$type<HfAgentCheckpointState>(),
    ...timestamps,
  },
  (table) => [
    index("hf_checkpoints_conversation_id_idx").on(table.conversationId),
    uniqueIndex("hf_checkpoints_project_id_conversation_id_uidx").on(
      table.projectId,
      table.conversationId,
    ),
  ],
)

export const hfMessages = pgTable(
  "hf_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .references(() => hfConversations.id, { onDelete: "cascade" })
      .notNull(),
    role: hfVideoMessageRoleEnum("role").notNull(),
    content: jsonb("content").$type<MsgContent>().notNull(),
    runMetadata: jsonb("run_metadata").$type<HfAssistantRunMetadata>(),
    position: serial("position").notNull(),
    ...timestamps,
  },
  (table) => [
    index("hf_messages_conversation_id_idx").on(table.conversationId),
  ],
)

// ======================== DOCUMENTS & ARTIFACTS =========================

export const hfDocuments = pgTable(
  "hf_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    type: hfDocumentTypeEnum("type").notNull(),
    content: text("content").default("").notNull(),
    revision: integer("revision").default(1).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("hf_documents_project_id_type_uidx").on(
      table.projectId,
      table.type,
    ),
  ],
)

export const hfDocumentVersions = pgTable(
  "hf_document_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .references(() => hfDocuments.id, { onDelete: "cascade" })
      .notNull(),
    revision: integer("revision").notNull(),
    content: text("content").default("").notNull(),
    author: varchar("author", { length: 16 })
      .$type<"user" | "koli">()
      .notNull(),
    source: varchar("source", { length: 16 })
      .$type<"edit" | "restore">()
      .default("edit")
      .notNull(),
    ...timestamps,
  },
  (table) => [
    index("hf_document_versions_document_updated_idx").on(
      table.documentId,
      table.updatedAt,
    ),
  ],
)

export const hfArtifacts = pgTable(
  "hf_artifacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => hfVideoProjects.id, { onDelete: "cascade" })
      .notNull(),
    conversationId: uuid("conversation_id").references(
      () => hfConversations.id,
      { onDelete: "cascade" },
    ),
    type: varchar("type", { length: 100 }).notNull(),
    metadata: jsonb("metadata").$type<HfArtifactMetadata>().notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    expireAt: timestamp("expire_at", { withTimezone: true })
      .default(sql`now() + interval '24 hours'`)
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("hf_artifacts_project_type_idx").on(table.projectId, table.type),
    index("hf_artifacts_expire_at_idx").on(table.expireAt),
  ],
)

// ======================== RELATIONS =========================

export const hfCategoriesRelations = relations(hfCategories, ({ many }) => ({
  templates: many(hfTemplates),
}))

export const hfTemplatesRelations = relations(hfTemplates, ({ one, many }) => ({
  category: one(hfCategories, {
    fields: [hfTemplates.categoryId],
    references: [hfCategories.id],
  }),
  projects: many(hfVideoProjects),
}))

export const hfVideoProjectsRelations = relations(
  hfVideoProjects,
  ({ one, many }) => ({
    template: one(hfTemplates, {
      fields: [hfVideoProjects.fromTemplateId],
      references: [hfTemplates.id],
    }),
    composition: one(hfCompositions, {
      fields: [hfVideoProjects.id],
      references: [hfCompositions.projectId],
    }),
    requests: many(hfRequests),
    assets: many(hfAssets),
    references: many(hfReferences),
    conversations: many(hfConversations),
    checkpoints: many(hfCheckpoints),
    documents: many(hfDocuments),
    artifacts: many(hfArtifacts),
  }),
)

export const hfCompositionsRelations = relations(
  hfCompositions,
  ({ one, many }) => ({
    project: one(hfVideoProjects, {
      fields: [hfCompositions.projectId],
      references: [hfVideoProjects.id],
    }),
    tracks: many(hfVideoTracks),
    clips: many(hfVideoClips),
    revisions: many(hfVideoRevisions),
  }),
)

export const hfVideoTracksRelations = relations(
  hfVideoTracks,
  ({ one, many }) => ({
    composition: one(hfCompositions, {
      fields: [hfVideoTracks.compositionId],
      references: [hfCompositions.id],
    }),
    clips: many(hfVideoClips),
  }),
)

export const hfVideoClipsRelations = relations(hfVideoClips, ({ one }) => ({
  composition: one(hfCompositions, {
    fields: [hfVideoClips.compositionId],
    references: [hfCompositions.id],
  }),
  track: one(hfVideoTracks, {
    fields: [hfVideoClips.trackId],
    references: [hfVideoTracks.id],
  }),
}))

export const hfVideoRevisionsRelations = relations(
  hfVideoRevisions,
  ({ one }) => ({
    composition: one(hfCompositions, {
      fields: [hfVideoRevisions.compositionId],
      references: [hfCompositions.id],
    }),
  }),
)

export const hfRequestsRelations = relations(hfRequests, ({ one, many }) => ({
  project: one(hfVideoProjects, {
    fields: [hfRequests.projectId],
    references: [hfVideoProjects.id],
  }),
  assets: many(hfAssets),
}))

export const hfAssetsRelations = relations(hfAssets, ({ one, many }) => ({
  project: one(hfVideoProjects, {
    fields: [hfAssets.projectId],
    references: [hfVideoProjects.id],
  }),
  request: one(hfRequests, {
    fields: [hfAssets.requestId],
    references: [hfRequests.id],
  }),
  font: one(hfFonts, {
    fields: [hfAssets.fontId],
    references: [hfFonts.id],
  }),
  references: many(hfReferences),
}))

export const hfReferencesRelations = relations(hfReferences, ({ one }) => ({
  project: one(hfVideoProjects, {
    fields: [hfReferences.projectId],
    references: [hfVideoProjects.id],
  }),
  asset: one(hfAssets, {
    fields: [hfReferences.assetId],
    references: [hfAssets.id],
  }),
}))

export const hfConversationsRelations = relations(
  hfConversations,
  ({ one, many }) => ({
    project: one(hfVideoProjects, {
      fields: [hfConversations.projectId],
      references: [hfVideoProjects.id],
    }),
    checkpoint: one(hfCheckpoints, {
      fields: [hfConversations.id],
      references: [hfCheckpoints.conversationId],
    }),
    messages: many(hfMessages),
    artifacts: many(hfArtifacts),
  }),
)

export const hfCheckpointsRelations = relations(hfCheckpoints, ({ one }) => ({
  project: one(hfVideoProjects, {
    fields: [hfCheckpoints.projectId],
    references: [hfVideoProjects.id],
  }),
  conversation: one(hfConversations, {
    fields: [hfCheckpoints.conversationId],
    references: [hfConversations.id],
  }),
}))

export const hfMessagesRelations = relations(hfMessages, ({ one }) => ({
  conversation: one(hfConversations, {
    fields: [hfMessages.conversationId],
    references: [hfConversations.id],
  }),
}))

export const hfDocumentsRelations = relations(hfDocuments, ({ one, many }) => ({
  project: one(hfVideoProjects, {
    fields: [hfDocuments.projectId],
    references: [hfVideoProjects.id],
  }),
  versions: many(hfDocumentVersions),
}))

export const hfDocumentVersionsRelations = relations(
  hfDocumentVersions,
  ({ one }) => ({
    document: one(hfDocuments, {
      fields: [hfDocumentVersions.documentId],
      references: [hfDocuments.id],
    }),
  }),
)

export const hfArtifactsRelations = relations(hfArtifacts, ({ one }) => ({
  project: one(hfVideoProjects, {
    fields: [hfArtifacts.projectId],
    references: [hfVideoProjects.id],
  }),
  conversation: one(hfConversations, {
    fields: [hfArtifacts.conversationId],
    references: [hfConversations.id],
  }),
}))

// ======================== INFERRED TYPES =========================

export type HfCategory = typeof hfCategories.$inferSelect
export type HfTemplate = typeof hfTemplates.$inferSelect
export type HfVideoProject = typeof hfVideoProjects.$inferSelect
export type HfComposition = typeof hfCompositions.$inferSelect
export type HfVideoTrack = typeof hfVideoTracks.$inferSelect
export type HfVideoClip = typeof hfVideoClips.$inferSelect
export type HfVideoRevision = typeof hfVideoRevisions.$inferSelect
export type HfRequest = typeof hfRequests.$inferSelect
export type HfAsset = typeof hfAssets.$inferSelect
export type HfFont = typeof hfFonts.$inferSelect
export type HfMediaJob = typeof hfMediaJobs.$inferSelect
export type HfStyleBlueprint = typeof hfStyleBlueprints.$inferSelect
export type HfReference = typeof hfReferences.$inferSelect
export type HfConversation = typeof hfConversations.$inferSelect
export type HfCheckpoint = typeof hfCheckpoints.$inferSelect
export type HfMessage = typeof hfMessages.$inferSelect
export type HfDocument = typeof hfDocuments.$inferSelect
export type HfArtifact = typeof hfArtifacts.$inferSelect
