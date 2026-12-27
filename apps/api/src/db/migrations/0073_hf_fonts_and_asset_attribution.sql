ALTER TYPE "public"."hf_reference_source" ADD VALUE IF NOT EXISTS 'stock';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hf_fonts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(32) NOT NULL,
	"family" varchar(200) NOT NULL,
	"version" varchar(32) NOT NULL,
	"category" varchar(64),
	"files" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_fonts_source_family_version_uidx" ON "hf_fonts" ("source", "family", "version");
--> statement-breakpoint
ALTER TABLE "hf_assets" ADD COLUMN "font_id" uuid;
--> statement-breakpoint
ALTER TABLE "hf_assets" ADD COLUMN "attribution" jsonb;
--> statement-breakpoint
ALTER TABLE "hf_assets" ADD CONSTRAINT "hf_assets_font_id_hf_fonts_id_fk" FOREIGN KEY ("font_id") REFERENCES "public"."hf_fonts"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_assets_project_font_uidx" ON "hf_assets" ("project_id", "font_id");
