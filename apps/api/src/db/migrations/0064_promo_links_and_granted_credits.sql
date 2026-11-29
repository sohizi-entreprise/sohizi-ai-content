CREATE TABLE IF NOT EXISTS "promo_links" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" varchar(64) NOT NULL,
  "description" text NOT NULL,
  "credits" bigint NOT NULL,
  "max_uses" integer,
  "used_count" integer DEFAULT 0 NOT NULL,
  "expires_at" timestamp with time zone,
  "enabled" boolean DEFAULT true NOT NULL,
  "created_by_user_id" text REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "promo_links_credits_positive" CHECK ("credits" > 0),
  CONSTRAINT "promo_links_used_count_nonnegative" CHECK ("used_count" >= 0),
  CONSTRAINT "promo_links_max_uses_positive" CHECK ("max_uses" is null or "max_uses" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "promo_links_code_unique" ON "promo_links" USING btree ("code");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_and_granted_credits" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action,
  "email" text NOT NULL,
  "promo_link_id" uuid NOT NULL REFERENCES "public"."promo_links"("id") ON DELETE restrict ON UPDATE no action,
  "credits" bigint NOT NULL,
  "organization_id" text REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action,
  "claimed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "granted_at" timestamp with time zone,
  CONSTRAINT "user_and_granted_credits_credits_positive" CHECK ("credits" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_and_granted_credits_user_id_promo_link_id_unique" ON "user_and_granted_credits" USING btree ("user_id","promo_link_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_and_granted_credits_email_promo_link_id_unique" ON "user_and_granted_credits" USING btree ("email","promo_link_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_and_granted_credits_user_id_granted_at_idx" ON "user_and_granted_credits" USING btree ("user_id","granted_at");
