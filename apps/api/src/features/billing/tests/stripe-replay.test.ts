/**
 * Reconciliation replays every paid invoice and top-up. Uses the real Postgres
 * database, with Stripe replaced by a fake whose prices and plan sizes change.
 */
import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { eq } from "drizzle-orm"
import type Stripe from "stripe"
import { db } from "@/db"
import { billingLedger, organization, organizationWallets } from "@/db/schema"

const orgId = `org_${randomUUID().slice(0, 8)}`
const customer = `cus_${orgId}`
const start = Math.floor(Date.now() / 1000) - 3600
const end = start + 30 * 86400

const PLANS = ["starter", "creator", "studio", "pro"]
let planCredits = 660
let packPrice = "price_pack_old"
let invoices: unknown[] = []
let sessions: unknown[] = []

async function* list(items: unknown[]) {
  yield* items
}

const subscription = {
  id: `sub_${orgId}`,
  status: "active",
  customer,
  metadata: { organizationId: orgId },
  managed_payments: { enabled: true },
  cancel_at_period_end: false,
  items: {
    data: [{ price: { id: "price_starter", product: "prod_starter" } }],
  },
}

const fakeStripe = {
  prices: {
    retrieve: async (id: string) => ({
      id,
      active: true,
      currency: "usd",
      unit_amount: id.startsWith("price_pack") ? 3 : 1900,
      recurring: id.startsWith("price_pack")
        ? null
        : { interval: "month", interval_count: 1 },
      product: id.startsWith("price_pack")
        ? "prod_pack"
        : id.replace("price_", "prod_"),
    }),
  },
  products: {
    retrieve: async (id: string) => ({
      id,
      active: true,
      name: id,
      description: null,
      tax_code: "txcd",
      metadata:
        id === "prod_pack"
          ? { minimumUnits: "150" }
          : {
              creditAmount: String(planCredits),
              planTier: String(PLANS.indexOf(id.replace("prod_", "")) + 1),
            },
    }),
  },
  subscriptions: { retrieve: async () => subscription },
  invoices: { list: () => list(invoices) },
  charges: { list: () => list([]) },
  checkout: {
    sessions: {
      list: () => list(sessions),
      listLineItems: async () => ({
        has_more: false,
        data: [{ quantity: 200, price: { id: "price_pack_old" } }],
      }),
    },
  },
} as unknown as Stripe

mock.module("../stripe-client", () => ({
  requireStripe: () => fakeStripe,
  configuredPrices: () => ({
    ...Object.fromEntries(PLANS.map((plan) => [plan, `price_${plan}`])),
    credits: packPrice,
  }),
}))

const { reconcileOrganization } = await import("../stripe")
const { billingService } = await import("../service")

beforeEach(async () => {
  await db.delete(organization).where(eq(organization.id, orgId))
  await db
    .insert(organization)
    .values({ id: orgId, name: "Replay org", slug: orgId })
  await db.insert(organizationWallets).values({
    organizationId: orgId,
    stripeCustomerId: customer,
    stripeSubscriptionId: subscription.id,
  })
  planCredits = 660
  packPrice = "price_pack_old"
  invoices = [
    {
      id: `in_${orgId}`,
      status: "paid",
      billing_reason: "subscription_create",
      customer,
      parent: { subscription_details: { subscription: subscription.id } },
      lines: {
        data: [
          {
            period: { start, end },
            pricing: { price_details: { price: "price_starter" } },
          },
        ],
      },
    },
  ]
  sessions = [
    {
      id: `cs_${orgId}`,
      mode: "payment",
      payment_status: "paid",
      customer,
      client_reference_id: orgId,
      created: start,
      metadata: { kind: "credit_top_up", organizationId: orgId },
    },
  ]
})

afterAll(async () => {
  await db.delete(organization).where(eq(organization.id, orgId))
})

describe("reconcileOrganization", () => {
  test("grants plan and top-up credits as microcredits", async () => {
    await reconcileOrganization(orgId)
    const balances = await billingService.getBalances(orgId)
    expect(balances.subscriptionBalance).toBe(660_000_000n)
    expect(balances.paygBalance).toBe(200_000_000n)
  })

  test("does not fail or grant again after plan sizes and the top-up price change", async () => {
    await reconcileOrganization(orgId)
    planCredits = 700
    packPrice = "price_pack_new"
    await reconcileOrganization(orgId)

    const balances = await billingService.getBalances(orgId)
    expect(balances.subscriptionBalance).toBe(660_000_000n)
    expect(balances.paygBalance).toBe(200_000_000n)
    const grants = await db
      .select()
      .from(billingLedger)
      .where(eq(billingLedger.organizationId, orgId))
    expect(grants).toHaveLength(2)
  })

  test("still refuses a new top-up at a price that is not on sale", async () => {
    packPrice = "price_pack_new"
    await expect(reconcileOrganization(orgId)).rejects.toThrow(
      "Invalid Stripe credit checkout",
    )
  })
})
