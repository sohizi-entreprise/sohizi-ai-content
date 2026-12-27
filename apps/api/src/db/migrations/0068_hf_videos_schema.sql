DO $$ BEGIN
 CREATE TYPE "public"."hf_video_project_status" AS ENUM('draft', 'generating', 'ready', 'failed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_video_aspect_ratio" AS ENUM('16:9', '9:16', '1:1', '4:5');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_video_track_type" AS ENUM('camera', 'video', 'audio', 'motion-graphic', 'three-scene', 'overlay');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_video_clip_type" AS ENUM('video', 'audio', 'image', 'motion-graphic', 'three-scene', 'registry-block');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_video_asset_type" AS ENUM('video', 'audio', 'image', 'gltf', 'lottie', 'font', 'lut');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."hf_video_message_role" AS ENUM('user', 'assistant', 'system', 'tool');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_projects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" varchar(255) NOT NULL,
  "description" text,
  "status" "hf_video_project_status" DEFAULT 'draft' NOT NULL,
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
  "user_id" uuid,
  "organization_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_tracks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "name" varchar(120) NOT NULL,
  "type" "hf_video_track_type" NOT NULL,
  "track_index" integer DEFAULT 0 NOT NULL,
  "z_index" integer DEFAULT 1 NOT NULL,
  "parallax_factor" real DEFAULT 1 NOT NULL,
  "muted" boolean DEFAULT false NOT NULL,
  "hidden" boolean DEFAULT false NOT NULL,
  "locked" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_clips" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "track_id" uuid NOT NULL REFERENCES "hf_video_tracks"("id") ON DELETE CASCADE,
  "clip_key" varchar(120) NOT NULL,
  "name" varchar(200) NOT NULL,
  "type" "hf_video_clip_type" NOT NULL,
  "start_time" real DEFAULT 0 NOT NULL,
  "start_anchor" varchar(160),
  "duration_seconds" real DEFAULT 3 NOT NULL,
  "z_index" integer DEFAULT 10 NOT NULL,
  "parallax_depth" real DEFAULT 0 NOT NULL,
  "spec" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "name" varchar(255) NOT NULL,
  "type" "hf_video_asset_type" NOT NULL,
  "url" text NOT NULL,
  "duration_seconds" real,
  "width" integer,
  "height" integer,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_revisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "revision_number" integer NOT NULL,
  "label" varchar(255) DEFAULT 'Auto snapshot' NOT NULL,
  "spec_snapshot" jsonb NOT NULL,
  "compiled_html" text NOT NULL,
  "lint_summary" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_video_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "project_id" uuid NOT NULL REFERENCES "hf_video_projects"("id") ON DELETE CASCADE,
  "role" "hf_video_message_role" NOT NULL,
  "content" text DEFAULT '' NOT NULL,
  "tool_calls" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_projects_updated_at_idx" ON "hf_video_projects" ("updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_projects_user_id_idx" ON "hf_video_projects" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_tracks_project_track_idx" ON "hf_video_tracks" ("project_id", "track_index");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_video_clips_project_clip_key_uidx" ON "hf_video_clips" ("project_id", "clip_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_clips_project_start_idx" ON "hf_video_clips" ("project_id", "start_time");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_clips_track_id_idx" ON "hf_video_clips" ("track_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_assets_project_id_idx" ON "hf_video_assets" ("project_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_video_revisions_project_rev_uidx" ON "hf_video_revisions" ("project_id", "revision_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_messages_project_created_idx" ON "hf_video_messages" ("project_id", "created_at");
