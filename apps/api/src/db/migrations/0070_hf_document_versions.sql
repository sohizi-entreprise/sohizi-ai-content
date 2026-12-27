CREATE TABLE IF NOT EXISTS "hf_document_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"title" varchar(255),
	"content" text DEFAULT '' NOT NULL,
	"author" varchar(16) NOT NULL,
	"source" varchar(16) DEFAULT 'edit' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "hf_document_versions" ADD CONSTRAINT "hf_document_versions_document_id_hf_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."hf_documents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hf_document_versions_document_updated_idx" ON "hf_document_versions" ("document_id", "updated_at");
--> statement-breakpoint
INSERT INTO "hf_document_versions" ("document_id", "revision", "title", "content", "author", "source", "created_at", "updated_at")
SELECT d."id", d."revision", d."title", d."content", 'koli', 'edit', d."updated_at", d."updated_at"
FROM "hf_documents" d
WHERE NOT EXISTS (
	SELECT 1 FROM "hf_document_versions" v WHERE v."document_id" = d."id"
);
