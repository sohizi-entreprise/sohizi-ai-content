-- Credits become microcredits (x 1,000,000) and one credit now pays for $0.01
-- of provider cost instead of $0.003 (x 0.3): every amount is multiplied by
-- 300,000 and keeps its buying power. The generation columns are counters.
UPDATE "organization_wallets" SET
	"balance" = "balance" * 300000,
	"payg_balance" = "payg_balance" * 300000,
	"allowance" = "allowance" * 300000;
--> statement-breakpoint
UPDATE "billing_reservations" SET
	"estimated_credits" = "estimated_credits" * 300000,
	"actual_credits" = "actual_credits" * 300000,
	"balance_reserved" = "balance_reserved" * 300000,
	"payg_reserved" = "payg_reserved" * 300000;
--> statement-breakpoint
UPDATE "billing_ledger" SET
	"delta" = "delta" * 300000,
	"balance_delta" = "balance_delta" * 300000,
	"payg_delta" = "payg_delta" * 300000,
	"balance_after" = "balance_after" * 300000;
--> statement-breakpoint
UPDATE "promo_links" SET "credits" = "credits" * 300000;
--> statement-breakpoint
UPDATE "user_and_granted_credits" SET "credits" = "credits" * 300000;
--> statement-breakpoint
UPDATE "billing_reservations" SET "metadata" = ("metadata" - 'chargedCredits') || jsonb_build_object(
	'chargedMicrocredits', ("metadata"->>'chargedCredits')::numeric * 300000,
	'usdPerCredit', 0.003
) WHERE jsonb_typeof("metadata"->'chargedCredits') = 'number';
--> statement-breakpoint
UPDATE "billing_ledger" SET "metadata" = ("metadata" - 'chargedCredits') || jsonb_build_object(
	'chargedMicrocredits', ("metadata"->>'chargedCredits')::numeric * 300000,
	'usdPerCredit', 0.003
) WHERE jsonb_typeof("metadata"->'chargedCredits') = 'number';
--> statement-breakpoint
UPDATE "billing_ledger" SET "metadata" = jsonb_set(
	"metadata", '{uncovered}', to_jsonb((("metadata"->>'uncovered')::numeric * 300000)::text)
) WHERE "kind" = 'overage_uncovered' AND "metadata"->>'uncovered' ~ '^[0-9]+$';
