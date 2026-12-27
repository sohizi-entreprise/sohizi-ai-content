CREATE TABLE IF NOT EXISTS "hf_media_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"asset_id" uuid,
	"kind" varchar(32) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"stage" varchar(120),
	"input_hash" varchar(64) NOT NULL,
	"result" jsonb,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hf_media_jobs" ADD CONSTRAINT "hf_media_jobs_project_id_hf_video_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."hf_video_projects"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "hf_media_jobs" ADD CONSTRAINT "hf_media_jobs_asset_id_hf_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."hf_assets"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_media_jobs_project_kind_hash_uidx" ON "hf_media_jobs" ("project_id", "kind", "input_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_media_jobs_asset_idx" ON "hf_media_jobs" ("asset_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_style_blueprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"blueprint" jsonb NOT NULL,
	"measurements" jsonb NOT NULL,
	"analyzer_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hf_style_blueprints" ADD CONSTRAINT "hf_style_blueprints_project_id_hf_video_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."hf_video_projects"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "hf_style_blueprints" ADD CONSTRAINT "hf_style_blueprints_asset_id_hf_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."hf_assets"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_style_blueprints_asset_uidx" ON "hf_style_blueprints" ("asset_id");
