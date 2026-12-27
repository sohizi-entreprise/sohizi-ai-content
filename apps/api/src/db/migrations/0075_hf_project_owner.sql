ALTER TABLE "hf_video_projects" ALTER COLUMN "organization_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ADD CONSTRAINT "hf_video_projects_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "hf_video_projects" ADD CONSTRAINT "hf_video_projects_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_video_projects_organization_id_idx" ON "hf_video_projects" ("organization_id");
