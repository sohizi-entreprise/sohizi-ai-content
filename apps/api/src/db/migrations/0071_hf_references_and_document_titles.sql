ALTER TYPE "public"."hf_reference_type" RENAME VALUE 'props' TO 'object';
--> statement-breakpoint
ALTER TYPE "public"."hf_reference_type" ADD VALUE 'brand';
--> statement-breakpoint
ALTER TYPE "public"."hf_reference_type" ADD VALUE 'voice';
--> statement-breakpoint
ALTER TYPE "public"."hf_reference_type" ADD VALUE 'font';
--> statement-breakpoint
ALTER TABLE "hf_references" ADD COLUMN "slug" varchar(180);
--> statement-breakpoint
ALTER TABLE "hf_references" ADD COLUMN "attributes" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
UPDATE "hf_references"
SET "slug" = trim(both '-' from concat_ws(
	'-',
	CASE "type"::text
		WHEN 'character' THEN 'char'
		WHEN 'location' THEN 'loc'
		WHEN 'object' THEN 'obj'
		WHEN 'brand' THEN 'brand'
		WHEN 'voice' THEN 'voice'
		WHEN 'font' THEN 'font'
		ELSE "type"::text
	END,
	NULLIF(
		trim(both '-' from lower(regexp_replace("name", '[^a-zA-Z0-9]+', '-', 'g'))),
		''
	)
));
--> statement-breakpoint
UPDATE "hf_references"
SET "slug" = concat(
	CASE "type"::text
		WHEN 'character' THEN 'char'
		WHEN 'location' THEN 'loc'
		WHEN 'object' THEN 'obj'
		WHEN 'brand' THEN 'brand'
		WHEN 'voice' THEN 'voice'
		WHEN 'font' THEN 'font'
		ELSE "type"::text
	END,
	'-ref'
)
WHERE "slug" IS NULL OR "slug" = '' OR "slug" !~ '-';
--> statement-breakpoint
WITH ranked AS (
	SELECT
		"id",
		row_number() OVER (
			PARTITION BY "project_id", "slug"
			ORDER BY "created_at", "id"
		) AS rn
	FROM "hf_references"
)
UPDATE "hf_references" AS r
SET "slug" = r."slug" || '-' || ranked.rn
FROM ranked
WHERE r."id" = ranked."id" AND ranked.rn > 1;
--> statement-breakpoint
ALTER TABLE "hf_references" ALTER COLUMN "slug" SET NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hf_references_project_id_slug_uidx" ON "hf_references" ("project_id", "slug");
--> statement-breakpoint
ALTER TABLE "hf_documents" DROP COLUMN IF EXISTS "title";
--> statement-breakpoint
ALTER TABLE "hf_document_versions" DROP COLUMN IF EXISTS "title";
