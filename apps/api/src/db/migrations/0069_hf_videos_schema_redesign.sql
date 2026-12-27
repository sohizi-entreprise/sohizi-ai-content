DO $$ BEGIN
 CREATE TYPE "public"."hf_template_status" AS ENUM('draft', 'published', 'archived');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_asset_type" AS ENUM('video', 'image', 'audio', 'lottie', 'gif', 'gltf', 'lut', 'font');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_asset_source" AS ENUM('user_uploaded', 'ai_generated', 'stock');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_asset_usage" AS ENUM('main_footage', 'b_roll', 'voiceover', 'music', 'sfx', 'background', 'overlay', 'character_ref', 'location_ref', 'prop_ref', 'sticker', 'transition', 'color_lut', 'typography', 'model_3d', 'thumbnail', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_request_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_reference_type" AS ENUM('character', 'location', 'props');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_reference_source" AS ENUM('user_uploaded', 'ai_generated');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_conversation_status" AS ENUM('running', 'done', 'need_approval');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_document_type" AS ENUM('script', 'storyboard', 'plan', 'brief');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(150) NOT NULL,
  "slug" varchar(150) NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_categories_slug_uidx" ON "hf_categories" ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "category_id" uuid REFERENCES "hf_categories"("id") ON DELETE SET NULL,
  "name" varchar(150) NOT NULL,
  "slug" varchar(150) NOT NULL,
  "description" text,
  "status" "hf_template_status" DEFAULT 'draft' NOT NULL,
  "thumbnail_url" text,
  "video_url" text,
  "metadata" jsonb NOT NULL,
  "blueprint" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_templates_slug_uidx" ON "hf_templates" ("slug");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_templates_status_idx" ON "hf_templates" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_templates_category_id_idx" ON "hf_templates" ("category_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_compositions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL UNIQUE REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "aspect_ratio" "hf_video_aspect_ratio" DEFAULT '16:9' NOT NULL,
  "width" integer DEFAULT 1920 NOT NULL,
  "height" integer DEFAULT 1080 NOT NULL,
  "fps" integer DEFAULT 30 NOT NULL,
  "duration_seconds" real DEFAULT 10 NOT NULL,
  "background_color" varchar(64) DEFAULT '#09090f' NOT NULL,
  "motion_blur" boolean DEFAULT false NOT NULL,
  "style_tokens" jsonb DEFAULT '{"primaryColor":"#6366f1","secondaryColor":"#22d3ee","accentColor":"#f43f5e","backgroundColor":"#09090f","surfaceColor":"rgba(255, 255, 255, 0.06)","textColor":"#f8fafc","mutedTextColor":"#94a3b8","displayFont":"Space Grotesk","bodyFont":"Inter","monoFont":"JetBrains Mono","grainOpacity":0.03,"vignetteIntensity":0.18}'::jsonb NOT NULL,
  "camera_rig" jsonb DEFAULT '{"enabled":true,"waypoints":[]}'::jsonb NOT NULL,
  "transitions" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "variables" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "variable_values" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "compiled_html" text DEFAULT '' NOT NULL,
  "lint_summary" jsonb DEFAULT '{"ok":true,"errorCount":0,"warningCount":0,"infoCount":0,"findings":[]}'::jsonb NOT NULL,
  "current_revision" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_compositions_project_id_uidx" ON "hf_compositions" ("project_id");
--> statement-breakpoint
INSERT INTO "hf_compositions" (
  "project_id",
  "aspect_ratio",
  "width",
  "height",
  "fps",
  "duration_seconds",
  "background_color",
  "motion_blur",
  "style_tokens",
  "camera_rig",
  "transitions",
  "variables",
  "variable_values",
  "compiled_html",
  "lint_summary",
  "current_revision",
  "created_at",
  "updated_at"
)
SELECT
  "id",
  "aspect_ratio",
  "width",
  "height",
  "fps",
  "duration_seconds",
  "background_color",
  "motion_blur",
  "style_tokens",
  "camera_rig",
  "transitions",
  "variables",
  "variable_values",
  "compiled_html",
  "lint_summary",
  "current_revision",
  "created_at",
  "updated_at"
FROM "hf_video_projects"
ON CONFLICT ("project_id") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ADD COLUMN IF NOT EXISTS "thumbnail_url" text;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ADD COLUMN IF NOT EXISTS "brief" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ADD COLUMN IF NOT EXISTS "from_template_id" uuid REFERENCES "hf_templates"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ALTER COLUMN "user_id" TYPE text USING "user_id"::text;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "description";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "aspect_ratio";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "width";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "height";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "fps";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "duration_seconds";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "background_color";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "motion_blur";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "style_tokens";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "camera_rig";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "transitions";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "variables";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "variable_values";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "compiled_html";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "lint_summary";
--> statement-breakpoint
ALTER TABLE "hf_video_projects" DROP COLUMN IF EXISTS "current_revision";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_projects_from_template_id_idx" ON "hf_video_projects" ("from_template_id");
--> statement-breakpoint
ALTER TABLE "hf_video_tracks" ADD COLUMN IF NOT EXISTS "composition_id" uuid REFERENCES "hf_compositions"("id") ON DELETE CASCADE;
--> statement-breakpoint
UPDATE "hf_video_tracks" t
SET "composition_id" = c."id"
FROM "hf_compositions" c
WHERE t."project_id" = c."project_id";
--> statement-breakpoint
ALTER TABLE "hf_video_tracks" ALTER COLUMN "composition_id" SET NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS "hf_video_tracks_project_track_idx";
--> statement-breakpoint
ALTER TABLE "hf_video_tracks" DROP COLUMN IF EXISTS "project_id";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_tracks_composition_track_idx" ON "hf_video_tracks" ("composition_id", "track_index");
--> statement-breakpoint
ALTER TABLE "hf_video_clips" ADD COLUMN IF NOT EXISTS "composition_id" uuid REFERENCES "hf_compositions"("id") ON DELETE CASCADE;
--> statement-breakpoint
UPDATE "hf_video_clips" cl
SET "composition_id" = c."id"
FROM "hf_compositions" c
WHERE cl."project_id" = c."project_id";
--> statement-breakpoint
ALTER TABLE "hf_video_clips" ALTER COLUMN "composition_id" SET NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS "hf_video_clips_project_clip_key_uidx";
--> statement-breakpoint
DROP INDEX IF EXISTS "hf_video_clips_project_start_idx";
--> statement-breakpoint
ALTER TABLE "hf_video_clips" DROP COLUMN IF EXISTS "project_id";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_video_clips_composition_clip_key_uidx" ON "hf_video_clips" ("composition_id", "clip_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_clips_composition_start_idx" ON "hf_video_clips" ("composition_id", "start_time");
--> statement-breakpoint
ALTER TABLE "hf_video_revisions" ADD COLUMN IF NOT EXISTS "composition_id" uuid REFERENCES "hf_compositions"("id") ON DELETE CASCADE;
--> statement-breakpoint
UPDATE "hf_video_revisions" r
SET "composition_id" = c."id"
FROM "hf_compositions" c
WHERE r."project_id" = c."project_id";
--> statement-breakpoint
ALTER TABLE "hf_video_revisions" ALTER COLUMN "composition_id" SET NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS "hf_video_revisions_project_rev_uidx";
--> statement-breakpoint
ALTER TABLE "hf_video_revisions" DROP COLUMN IF EXISTS "project_id";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_video_revisions_composition_rev_uidx" ON "hf_video_revisions" ("composition_id", "revision_number");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "user_id" text,
  "source" "hf_asset_source" NOT NULL,
  "asset_type" "hf_asset_type" NOT NULL,
  "status" "hf_request_status" DEFAULT 'pending' NOT NULL,
  "request" jsonb NOT NULL,
  "provider_request_id" text,
  "result" jsonb,
  "error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_requests_project_created_at_idx" ON "hf_requests" ("project_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_requests_status_created_at_idx" ON "hf_requests" ("status", "created_at");
--> statement-breakpoint
DROP TABLE IF EXISTS "hf_video_assets" CASCADE;
--> statement-breakpoint
DROP TYPE IF EXISTS "public"."hf_video_asset_type";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "request_id" uuid REFERENCES "hf_requests"("id") ON DELETE SET NULL,
  "name" varchar(255) NOT NULL,
  "type" "hf_asset_type" NOT NULL,
  "source" "hf_asset_source" NOT NULL,
  "usage" "hf_asset_usage" DEFAULT 'other' NOT NULL,
  "url" text NOT NULL,
  "storage_key" text,
  "metadata" jsonb NOT NULL,
  "ai_analysis_metadata" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_assets_project_id_idx" ON "hf_assets" ("project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_assets_project_type_idx" ON "hf_assets" ("project_id", "type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_assets_request_id_idx" ON "hf_assets" ("request_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_references" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "asset_id" uuid NOT NULL REFERENCES "hf_assets"("id") ON DELETE CASCADE,
  "name" varchar(150) NOT NULL,
  "description" text,
  "type" "hf_reference_type" NOT NULL,
  "source" "hf_reference_source" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_references_project_id_idx" ON "hf_references" ("project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_references_project_type_idx" ON "hf_references" ("project_id", "type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_references_asset_id_idx" ON "hf_references" ("asset_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "user_id" text,
  "title" varchar(255) DEFAULT 'New Chat' NOT NULL,
  "status" "hf_conversation_status" DEFAULT 'done' NOT NULL,
  "metadata" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_conversations_project_id_idx" ON "hf_conversations" ("project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_conversations_user_id_idx" ON "hf_conversations" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_checkpoints" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "conversation_id" uuid NOT NULL REFERENCES "hf_conversations"("id") ON DELETE CASCADE,
  "state" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_checkpoints_conversation_id_idx" ON "hf_checkpoints" ("conversation_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_checkpoints_project_id_conversation_id_uidx" ON "hf_checkpoints" ("project_id", "conversation_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL REFERENCES "hf_conversations"("id") ON DELETE CASCADE,
  "role" "hf_video_message_role" NOT NULL,
  "content" jsonb NOT NULL,
  "run_metadata" jsonb,
  "position" serial NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_messages_conversation_id_idx" ON "hf_messages" ("conversation_id");
--> statement-breakpoint
DROP TABLE IF EXISTS "hf_video_messages" CASCADE;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "type" "hf_document_type" NOT NULL,
  "title" varchar(255),
  "content" text DEFAULT '' NOT NULL,
  "revision" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_documents_project_id_type_uidx" ON "hf_documents" ("project_id", "type");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_artifacts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "conversation_id" uuid REFERENCES "hf_conversations"("id") ON DELETE CASCADE,
  "type" varchar(100) NOT NULL,
  "metadata" jsonb NOT NULL,
  "data" jsonb NOT NULL,
  "expire_at" timestamp with time zone DEFAULT now() + interval '24 hours' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_artifacts_project_type_idx" ON "hf_artifacts" ("project_id", "type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_artifacts_expire_at_idx" ON "hf_artifacts" ("expire_at");
