/**
 * Billing module tests — exercise the real Postgres database pointed to by
 * `DATABASE_URL`. Each test creates a fresh organization to avoid cross-test
 * pollution. Run with `bun test`.
 */

import { describe, expect, test, afterAll } from "bun:test"
import { randomUUID } from "node:crypto"
import { Elysia } from "elysia"
import { db } from "@/db"
import {
  organization,
  user,
  member,
  organizationWallets,
  billingLedger,
  billingReservations,
  type BillingLedgerKind,
} from "@/db/schema"
import { eq, and } from "drizzle-orm"
import {
  BillingService,
  withBilling,
  withBillingAsync,
  withBillingStream,
  InsufficientCreditsError,
  ReservationExpiredError,
  BillingTimeoutError,
  BillableConfigError,
} from "../index"
import type {
  Billable,
  BillableAsync,
  BillableStream,
  Microcredits,
} from "../types"
import { billingContext } from "../index"
import { hasPaidAccess, stripeWebhookRoutes } from "../stripe"
import Stripe from "stripe"

/** The wallet only does integer math, so small amounts keep these tests readable. */
const micro = (amount: bigint) => amount as Microcredits

const billing = new BillingService()

const createdOrgs: string[] = []
async function newOrg(): Promise<string> {
  const id = `org_${randomUUID().slice(0, 8)}`
  await db.insert(organization).values({
    id,
    name: `Test Org ${id}`,
    slug: id,
  })
  createdOrgs.push(id)
  return id
}

afterAll(async () => {
  if (createdOrgs.length > 0) {
    for (const id of createdOrgs) {
      await db.delete(organization).where(eq(organization.id, id))
    }
  }
})

async function seedBalance(orgId: string, amount: bigint): Promise<void> {
  await billing.topup({
    organizationId: orgId,
    amount: micro(amount),
    idempotencyKey: `seed:${orgId}:${randomUUID()}`,
  })
}

async function seedPayg(orgId: string, amount: bigint, key = randomUUID()) {
  return billing.grantPaygCredits({
    organizationId: orgId,
    amount: micro(amount),
    idempotencyKey: `payg:${key}`,
  })
}

async function expirePayg(orgId: string) {
  await db
    .update(organizationWallets)
    .set({ paygBalanceExpiresAt: new Date(0) })
    .where(eq(organizationWallets.organizationId, orgId))
}

async function wallet(orgId: string) {
  const [row] = await db
    .select()
    .from(organizationWallets)
    .where(eq(organizationWallets.organizationId, orgId))
  return row
}

async function ledgerTotal(orgId: string) {
  const rows = await db
    .select()
    .from(billingLedger)
    .where(eq(billingLedger.organizationId, orgId))
  return rows.reduce((sum, row) => sum + row.delta, 0n)
}

async function countLedger(
  orgId: string,
  kind?: BillingLedgerKind,
): Promise<number> {
  const rows = kind
    ? await db
        .select({ id: billingLedger.id })
        .from(billingLedger)
        .where(
          and(
            eq(billingLedger.organizationId, orgId),
            eq(billingLedger.kind, kind),
          ),
        )
    : await db
        .select({ id: billingLedger.id })
        .from(billingLedger)
        .where(eq(billingLedger.organizationId, orgId))
  return rows.length
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

// ----------------------------------------------------------------------------
// 1. balance & topup
// ----------------------------------------------------------------------------

describe("BillingService.getBalance / topup", () => {
  test("new org has zero balance", async () => {
    const org = await newOrg()
    expect(await billing.getBalance(org)).toBe(0n)
  })

  test("topup credits the wallet", async () => {
    const org = await newOrg()
    const after = await billing.topup({
      organizationId: org,
      amount: micro(1000n),
      idempotencyKey: `topup:${org}:1`,
    })
    expect(after).toBe(1000n)
    expect(await billing.getBalance(org)).toBe(1000n)
  })
})

describe("organization billing access", () => {
  test("members can view but only owners and admins can manage", async () => {
    const org = await newOrg()
    const ids = [randomUUID(), randomUUID(), randomUUID()]
    try {
      for (const [index, role] of ["owner", "admin", "member"].entries()) {
        await db.insert(user).values({
          id: ids[index],
          name: role,
          email: `${ids[index]}@example.com`,
        })
        await db.insert(member).values({
          id: randomUUID(),
          userId: ids[index],
          organizationId: org,
          role,
        })
      }
      expect(
        (await billingContext(ids[2], { activeOrganizationId: org })).canManage,
      ).toBe(false)
      expect(
        (await billingContext(ids[0], { activeOrganizationId: org }, true))
          .canManage,
      ).toBe(true)
      expect(
        (await billingContext(ids[1], { activeOrganizationId: org }, true))
          .canManage,
      ).toBe(true)
      await expect(
        billingContext(ids[2], { activeOrganizationId: org }, true),
      ).rejects.toThrow("billing manager")
      await expect(
        billingContext(ids[0], { activeOrganizationId: "another-org" }, true),
      ).rejects.toThrow("Not a member")
    } finally {
      for (const id of ids) await db.delete(user).where(eq(user.id, id))
    }
  })

  test("Free and expired organizations cannot buy packs", async () => {
    const org = await newOrg()
    expect(hasPaidAccess(await getBillingForTest(org))).toBe(false)
    await db.insert(organizationWallets).values({
      organizationId: org,
      productId: "plan",
      allowance: 100n,
      status: "active",
      periodEnd: new Date(Date.now() - 1000),
    })
    expect(hasPaidAccess(await getBillingForTest(org))).toBe(false)
    await db
      .update(organizationWallets)
      .set({
        periodEnd: new Date(Date.now() + 86_400_000),
        cancelAtPeriodEnd: true,
      })
      .where(eq(organizationWallets.organizationId, org))
    expect(hasPaidAccess(await getBillingForTest(org))).toBe(true)
  })
})

async function getBillingForTest(organizationId: string) {
  const [row] = await db
    .select()
    .from(organizationWallets)
    .where(eq(organizationWallets.organizationId, organizationId))
    .limit(1)
  return row ?? null
}

// ----------------------------------------------------------------------------
// 2. reserve
// ----------------------------------------------------------------------------

describe("BillingService.reserve", () => {
  test("debits estimate atomically", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.op",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    expect(res.status).toBe("reserved")
    expect(res.estimatedCredits).toBe(100n)
    expect(await billing.getBalance(org)).toBe(400n)
  })

  test("throws InsufficientCreditsError when balance < estimate, wallet untouched", async () => {
    const org = await newOrg()
    await seedBalance(org, 50n)
    await expect(
      billing.reserve({
        organizationId: org,
        operation: "test.op",
        estimatedCredits: micro(100n),
        ttlMs: 60_000,
        idempotencyKey: `r:${randomUUID()}`,
      }),
    ).rejects.toBeInstanceOf(InsufficientCreditsError)
    expect(await billing.getBalance(org)).toBe(50n)
  })

  test("idempotent — same key debits only once", async () => {
    const org = await newOrg()
    await seedBalance(org, 1000n)
    const key = `r:${randomUUID()}`
    const r1 = await billing.reserve({
      organizationId: org,
      operation: "test.op",
      estimatedCredits: micro(200n),
      ttlMs: 60_000,
      idempotencyKey: key,
    })
    const r2 = await billing.reserve({
      organizationId: org,
      operation: "test.op",
      estimatedCredits: micro(200n),
      ttlMs: 60_000,
      idempotencyKey: key,
    })
    expect(r1.id).toBe(r2.id)
    expect(await billing.getBalance(org)).toBe(800n)
  })

  test("50 parallel reserves on a balance of 10x estimate succeed exactly 10 times", async () => {
    const org = await newOrg()
    const estimate = micro(100n)
    await seedBalance(org, estimate * 10n)

    const results = await Promise.allSettled(
      Array.from({ length: 50 }).map((_, i) =>
        billing.reserve({
          organizationId: org,
          operation: "concurrent.test",
          estimatedCredits: estimate,
          ttlMs: 60_000,
          idempotencyKey: `concurrent:${org}:${i}`,
        }),
      ),
    )

    const succeeded = results.filter((r) => r.status === "fulfilled").length
    const failed = results.filter((r) => r.status === "rejected").length
    expect(succeeded).toBe(10)
    expect(failed).toBe(40)
    expect(await billing.getBalance(org)).toBe(0n)

    const debits = await countLedger(org, "reserve")
    // 1 topup + 10 reserves recorded; the reserve-kind count is 10.
    expect(debits).toBe(10)
  })
})

// ----------------------------------------------------------------------------
// 3. settle (under, over with cover, over uncovered)
// ----------------------------------------------------------------------------

describe("BillingService.settle", () => {
  test("actual < estimated refunds the difference", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.under",
      estimatedCredits: micro(200n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    expect(await billing.getBalance(org)).toBe(300n)

    const settled = await billing.settle({
      reservationId: res.id,
      actualCredits: micro(70n),
    })
    expect(settled.status).toBe("settled")
    expect(await billing.getBalance(org)).toBe(430n)
  })

  test("actual > estimated debits the difference when balance covers it", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.over",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    // balance = 400
    await billing.settle({ reservationId: res.id, actualCredits: micro(250n) })
    // total debit = 250, balance = 250
    expect(await billing.getBalance(org)).toBe(250n)
  })

  test("actual > estimated with no remaining balance: drains to 0 and records overage_uncovered", async () => {
    const org = await newOrg()
    await seedBalance(org, 100n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.overage",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    // balance is exactly 0 after reserve
    expect(await billing.getBalance(org)).toBe(0n)

    await billing.settle({ reservationId: res.id, actualCredits: micro(250n) })
    expect(await billing.getBalance(org)).toBe(0n) // never goes negative
    expect(await countLedger(org, "overage_uncovered")).toBe(1)
  })

  test("double settle is a no-op (status guard)", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.dbl",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    await billing.settle({ reservationId: res.id, actualCredits: micro(50n) })
    const balanceAfter = await billing.getBalance(org)
    await expect(
      billing.settle({ reservationId: res.id, actualCredits: micro(50n) }),
    ).rejects.toBeInstanceOf(ReservationExpiredError)
    expect(await billing.getBalance(org)).toBe(balanceAfter)
  })

  test("persists providerCostUsd, chargedMicrocredits, and chargedCostUsd in reservation and ledger metadata across under-spend, exact-spend, and overage", async () => {
    const org = await newOrg()
    await seedBalance(org, 300n)

    // 1. Under-spend with defined providerCostUsd
    const underRes = await billing.reserve({
      organizationId: org,
      operation: "test.meta.under",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
      metadata: { requestId: "req-1" },
    })
    const settledUnder = await billing.settle({
      reservationId: underRes.id,
      actualCredits: micro(60n),
      providerCostUsd: 0.144,
      metadata: { vendor: "wavespeed" },
    })
    expect(settledUnder.metadata).toEqual({
      requestId: "req-1",
      vendor: "wavespeed",
      providerCostUsd: 0.144,
      chargedMicrocredits: 60,
      chargedCostUsd: 0.0000006,
      usdPerCredit: 0.01,
    })
    const [underLedger] = await db
      .select()
      .from(billingLedger)
      .where(
        and(
          eq(billingLedger.reservationId, underRes.id),
          eq(billingLedger.kind, "settle_diff"),
        ),
      )
    expect(underLedger.metadata).toEqual({
      vendor: "wavespeed",
      providerCostUsd: 0.144,
      chargedMicrocredits: 60,
      chargedCostUsd: 0.0000006,
      usdPerCredit: 0.01,
    })

    // 2. Exact-spend (diff === 0n) with undefined providerCostUsd
    const exactRes = await billing.reserve({
      organizationId: org,
      operation: "test.meta.exact",
      estimatedCredits: micro(50n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
      metadata: { requestId: "req-2" },
    })
    const settledExact = await billing.settle({
      reservationId: exactRes.id,
      actualCredits: micro(50n),
      providerCostUsd: undefined,
      metadata: { vendor: "replicate" },
    })
    expect(settledExact.metadata).toEqual({
      requestId: "req-2",
      vendor: "replicate",
      chargedMicrocredits: 50,
      chargedCostUsd: 0.0000005,
      usdPerCredit: 0.01,
    })
    expect("providerCostUsd" in (settledExact.metadata ?? {})).toBe(false)

    // 3. Uncovered overage (wallet has 300 - 60 - 50 = 190 left; reserve 100 -> 90 left; settle 250 -> debits 90, uncovered 60 -> chargedCredits = 190)
    const overageRes = await billing.reserve({
      organizationId: org,
      operation: "test.meta.overage",
      estimatedCredits: micro(100n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    const settledOverage = await billing.settle({
      reservationId: overageRes.id,
      actualCredits: micro(250n),
      providerCostUsd: 0.6,
      metadata: { vendor: "openrouter" },
    })
    expect(settledOverage.metadata).toEqual({
      vendor: "openrouter",
      providerCostUsd: 0.6,
      chargedMicrocredits: 190,
      chargedCostUsd: 0.0000019,
      usdPerCredit: 0.01,
    })
    const [overageLedger] = await db
      .select()
      .from(billingLedger)
      .where(
        and(
          eq(billingLedger.reservationId, overageRes.id),
          eq(billingLedger.kind, "overage_uncovered"),
        ),
      )
    expect(overageLedger.metadata).toEqual({
      vendor: "openrouter",
      providerCostUsd: 0.6,
      chargedMicrocredits: 190,
      chargedCostUsd: 0.0000019,
      usdPerCredit: 0.01,
      uncovered: "60",
    })
  })
})

// ----------------------------------------------------------------------------
// 4. refund
// ----------------------------------------------------------------------------

describe("BillingService.refund", () => {
  test("returns full estimate", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.refund",
      estimatedCredits: micro(200n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    expect(await billing.getBalance(org)).toBe(300n)
    await billing.refund(res.id)
    expect(await billing.getBalance(org)).toBe(500n)
  })

  test("second refund is a no-op", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.refund",
      estimatedCredits: micro(200n),
      ttlMs: 60_000,
      idempotencyKey: `r:${randomUUID()}`,
    })
    await billing.refund(res.id)
    await billing.refund(res.id) // no-op, no throw
    expect(await billing.getBalance(org)).toBe(500n)
    expect(await countLedger(org, "refund")).toBe(1)
  })
})

// ----------------------------------------------------------------------------
// 5. withBilling (sync wrapper)
// ----------------------------------------------------------------------------

function makeBillable<TIn, TOut>(
  overrides: Partial<Billable<TIn, TOut>> & {
    execute: Billable<TIn, TOut>["execute"]
    estimateCost: Billable<TIn, TOut>["estimateCost"]
  },
): Billable<TIn, TOut> {
  return {
    operation: "test.billable",
    timeoutMs: 5_000,
    ttlMs: 60_000,
    idempotencyKey: () => `key:${randomUUID()}`,
    ...overrides,
  }
}

describe("withBilling", () => {
  test("happy path: estimate → execute → settle", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const billable = makeBillable<{ value: number }, string>({
      operation: "test.happy",
      estimateCost: () => micro(100n),
      execute: async (input) => ({
        output: `hello-${input.value}`,
        actualCredits: micro(80n),
      }),
    })
    const callable = withBilling(billable, billing)
    const result = await callable({ value: 42 }, { organizationId: org })
    expect(result).toBe("hello-42")
    // 500 - 100 (reserve) + 20 (refund diff on settle) = 420
    expect(await billing.getBalance(org)).toBe(420n)
  })

  test("forwards providerCostUsd and execution metadata from withBilling and withBillingStream", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)

    let syncReservationId = ""
    const syncBillable = makeBillable<void, string>({
      operation: "test.sync.meta",
      estimateCost: () => micro(50n),
      execute: async (_input, ctx) => {
        syncReservationId = ctx.reservationId
        return {
          output: "done",
          actualCredits: micro(40n),
          providerCostUsd: 0.096,
          metadata: { vendor: "openrouter", modelId: "gpt-test" },
        }
      },
    })
    const runSync = withBilling(syncBillable, billing)
    await runSync(undefined as void, {
      organizationId: org,
      metadata: { runId: "run-sync" },
    })
    const syncRes = await billing.getReservation(syncReservationId)
    expect(syncRes?.metadata).toEqual({
      runId: "run-sync",
      vendor: "openrouter",
      modelId: "gpt-test",
      providerCostUsd: 0.096,
      chargedMicrocredits: 40,
      chargedCostUsd: 0.0000004,
      usdPerCredit: 0.01,
    })

    const streamBillable: BillableStream<void, { done: boolean }> = {
      operation: "test.stream.meta",
      timeoutMs: 5_000,
      ttlMs: 60_000,
      estimateCost: () => micro(30n),
      idempotencyKey: () => `stream:${randomUUID()}`,
      async *stream() {
        yield { done: false }
        yield { done: true }
      },
      terminalCredits: (chunk) => (chunk.done ? micro(20n) : null),
      terminalSettlement: (chunk) =>
        chunk.done
          ? {
              actualCredits: micro(20n),
              providerCostUsd: undefined,
              metadata: { vendor: "vercel-gateway" },
            }
          : null,
    }
    const runStream = withBillingStream(streamBillable, billing)
    const chunks: Array<{ done: boolean }> = []
    for await (const chunk of runStream(undefined as void, {
      organizationId: org,
      metadata: { sessionId: "sess-1" },
    })) {
      chunks.push(chunk)
    }
    expect(chunks).toHaveLength(2)
    const [streamRes] = await db
      .select()
      .from(billingReservations)
      .where(
        and(
          eq(billingReservations.organizationId, org),
          eq(billingReservations.operation, "test.stream.meta"),
        ),
      )
    expect(streamRes.metadata).toEqual({
      sessionId: "sess-1",
      vendor: "vercel-gateway",
      chargedMicrocredits: 20,
      chargedCostUsd: 0.0000002,
      usdPerCredit: 0.01,
    })
    expect("providerCostUsd" in (streamRes.metadata ?? {})).toBe(false)
  })

  test("refunds and rethrows on execute error", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const boom = new Error("boom")
    const billable = makeBillable<void, void>({
      operation: "test.error",
      estimateCost: () => micro(100n),
      execute: async () => {
        throw boom
      },
    })
    const callable = withBilling(billable, billing)
    await expect(
      callable(undefined as void, { organizationId: org }),
    ).rejects.toBe(boom)
    expect(await billing.getBalance(org)).toBe(500n)
  })

  test("refunds and throws BillingTimeoutError on timeout", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const billable = makeBillable<void, void>({
      operation: "test.timeout",
      timeoutMs: 50,
      ttlMs: 60_000,
      estimateCost: () => micro(100n),
      execute: async (_input, ctx) => {
        await new Promise<void>((_, reject) => {
          const t = setTimeout(() => reject(new Error("should-not-fire")), 500)
          ctx.signal.addEventListener("abort", () => {
            clearTimeout(t)
            reject(new Error("aborted"))
          })
        })
        return { output: undefined, actualCredits: micro(0n) }
      },
    })
    const callable = withBilling(billable, billing)
    await expect(
      callable(undefined as void, { organizationId: org }),
    ).rejects.toBeInstanceOf(BillingTimeoutError)
    expect(await billing.getBalance(org)).toBe(500n)
  })
})

// ----------------------------------------------------------------------------
// 6. withBillingAsync + G1 (TTL extension, guardrail)
// ----------------------------------------------------------------------------

describe("withBillingAsync", () => {
  test("reserve → submit → settle later transitions reserved → settled", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const billable: BillableAsync<void, { jobId: string }> = {
      operation: "test.async",
      timeoutMs: 5_000,
      ttlMs: 60_000,
      estimateCost: () => micro(100n),
      idempotencyKey: () => `async:${randomUUID()}`,
      submit: async () => ({ jobId: "job-1" }),
    }
    const start = withBillingAsync(billable, billing)
    const handle = await start(undefined as void, { organizationId: org })
    expect(handle.jobHandle.jobId).toBe("job-1")
    expect(await billing.getBalance(org)).toBe(400n)

    await billing.settle({
      reservationId: handle.reservationId,
      actualCredits: micro(75n),
    })
    expect(await billing.getBalance(org)).toBe(425n)
  })

  test("async expiry: sweepExpired refunds; subsequent settle throws ReservationExpiredError", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const res = await billing.reserve({
      organizationId: org,
      operation: "test.async.expire",
      estimatedCredits: micro(100n),
      ttlMs: 50,
      idempotencyKey: `r:${randomUUID()}`,
    })
    expect(await billing.getBalance(org)).toBe(400n)
    await sleep(120)
    const swept = await billing.sweepExpired()
    expect(swept).toBeGreaterThanOrEqual(1)
    expect(await billing.getBalance(org)).toBe(500n)

    await expect(
      billing.settle({ reservationId: res.id, actualCredits: micro(50n) }),
    ).rejects.toBeInstanceOf(ReservationExpiredError)
  })

  test("G1: renewIfNearExpiry keeps a long-running async job alive past the original TTL", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    // The wrapper requires ttlMs >= timeoutMs * 2.
    const billable: BillableAsync<void, { id: string }> = {
      operation: "test.async.renew",
      timeoutMs: 100,
      ttlMs: 300,
      estimateCost: () => micro(100n),
      idempotencyKey: () => `renew:${randomUUID()}`,
      submit: async () => ({ id: "job" }),
    }
    const start = withBillingAsync(billable, billing)
    const handle = await start(undefined as void, { organizationId: org })

    // Drive a "poll loop" past the original TTL while renewing.
    for (let i = 0; i < 8; i++) {
      await sleep(80)
      await handle.renewIfNearExpiry()
      await billing.sweepExpired().catch(() => {})
    }

    const settled = await billing.settle({
      reservationId: handle.reservationId,
      actualCredits: micro(90n),
    })
    expect(settled.status).toBe("settled")
    expect(await billing.getBalance(org)).toBe(410n)
    expect(await countLedger(org, "expire")).toBe(0)
    expect(await countLedger(org, "refund")).toBe(0)
  })

  test("G1 guardrail: ttlMs < timeoutMs * 2 throws BillableConfigError at first call", async () => {
    const org = await newOrg()
    await seedBalance(org, 500n)
    const badBillable: BillableAsync<void, void> = {
      operation: "test.bad-ttl",
      timeoutMs: 1000,
      ttlMs: 500, // less than 2x timeoutMs
      estimateCost: () => micro(10n),
      idempotencyKey: () => `bad:${randomUUID()}`,
      submit: async () => {},
    }
    expect(() => withBillingAsync(badBillable, billing)).toThrow(
      BillableConfigError,
    )
  })
})

// ----------------------------------------------------------------------------
// 7. balance endpoint
// ----------------------------------------------------------------------------

describe("GET /billing/balance", () => {
  test("returns 401 when unauthenticated", async () => {
    // Re-import to avoid the module-scoped singleton starting a sweeper.
    const { billingRoutes } = await import("../index")
    const app = new Elysia().use(billingRoutes)
    const res = await app.handle(
      new Request("http://localhost/billing/balance"),
    )
    expect(res.status).toBe(401)
    // Stop sweeper started by the module singleton if any.
  })
})

describe("POST /billing/stripe/webhook", () => {
  test("verifies valid Stripe signature asynchronously and rejects invalid signatures", async () => {
    const prevKey = process.env.STRIPE_SECRET_KEY
    const prevSecret = process.env.STRIPE_WEBHOOK_SECRET
    process.env.STRIPE_SECRET_KEY = "sk_test_webhook_verification"
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_webhook_secret"

    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
      const payload = JSON.stringify({
        id: "evt_test_webhook",
        object: "event",
        type: "ping",
        livemode: false,
      })
      const validSig = await stripe.webhooks.generateTestHeaderStringAsync({
        payload,
        secret: process.env.STRIPE_WEBHOOK_SECRET,
      })

      const app = new Elysia().use(stripeWebhookRoutes)
      const okRes = await app.handle(
        new Request("http://localhost/billing/stripe/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json; charset=utf-8",
            "stripe-signature": validSig,
          },
          body: payload,
        }),
      )
      expect(okRes.status).toBe(200)
      expect(await okRes.json()).toEqual({ received: true })

      const badRes = await app.handle(
        new Request("http://localhost/billing/stripe/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json; charset=utf-8",
            "stripe-signature": "t=123,v1=invalidsignature",
          },
          body: payload,
        }),
      )
      expect(badRes.status).toBe(400)
    } finally {
      if (prevKey === undefined) delete process.env.STRIPE_SECRET_KEY
      else process.env.STRIPE_SECRET_KEY = prevKey
      if (prevSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET
      else process.env.STRIPE_WEBHOOK_SECRET = prevSecret
    }
  })
})

describe("pooled PAYG credits", () => {
  const reserveCredits = (organizationId: string, estimatedCredits: bigint) =>
    billing.reserve({
      organizationId,
      operation: "test.payg",
      estimatedCredits: micro(estimatedCredits),
      ttlMs: 60_000,
      idempotencyKey: `payg-reservation:${randomUUID()}`,
    })

  test("grant is idempotent and renews the entire pool", async () => {
    const org = await newOrg()
    const key = randomUUID()
    await seedPayg(org, 100n, key)
    const first = await wallet(org)
    expect(first.paygBalanceExpiresAt!.getTime()).toBeGreaterThan(
      Date.now() + 364 * 86400_000,
    )
    await seedPayg(org, 100n, key)
    await seedPayg(org, 50n)
    const renewed = await wallet(org)
    expect(renewed.paygBalance).toBe(150n)
    expect(renewed.paygBalanceExpiresAt!.getTime()).toBeGreaterThanOrEqual(
      first.paygBalanceExpiresAt!.getTime(),
    )
    expect(renewed.paygGeneration).toBe(first.paygGeneration)
    expect(await ledgerTotal(org)).toBe(150n)
  })

  test("reusing a grant key for a different grant is rejected", async () => {
    const org = await newOrg()
    const key = `shared:${randomUUID()}`
    await billing.grantPaygCredits({
      organizationId: org,
      amount: micro(30n),
      idempotencyKey: key,
    })
    await expect(
      billing.grantPaygCredits({
        organizationId: org,
        amount: micro(40n),
        idempotencyKey: key,
      }),
    ).rejects.toThrow()
    await expect(
      billing.topup({
        organizationId: org,
        amount: micro(30n),
        idempotencyKey: key,
      }),
    ).rejects.toThrow()
    expect(await billing.getBalance(org)).toBe(30n)
  })

  test("reserves subscription first, then PAYG; settlement refunds PAYG first", async () => {
    const org = await newOrg()
    await seedBalance(org, 80n)
    await seedPayg(org, 100n)
    const reservation = await reserveCredits(org, 120n)
    expect(reservation.balanceReserved).toBe(80n)
    expect(reservation.paygReserved).toBe(40n)
    expect(await billing.getBalances(org)).toMatchObject({
      balance: 60n,
      subscriptionBalance: 0n,
      paygBalance: 60n,
    })
    await billing.settle({
      reservationId: reservation.id,
      actualCredits: micro(90n),
    })
    expect((await wallet(org)).paygBalance).toBe(90n)
    expect(await ledgerTotal(org)).toBe(await billing.getBalance(org))
  })

  test("insufficient combined balance rolls back; overage drains both sources", async () => {
    const org = await newOrg()
    await seedBalance(org, 20n)
    await seedPayg(org, 30n)
    await expect(reserveCredits(org, 51n)).rejects.toBeInstanceOf(
      InsufficientCreditsError,
    )
    expect(await billing.getBalance(org)).toBe(50n)
    const reservation = await reserveCredits(org, 10n)
    await billing.settle({
      reservationId: reservation.id,
      actualCredits: micro(70n),
    })
    expect(await billing.getBalance(org)).toBe(0n)
    expect(await countLedger(org, "overage_uncovered")).toBe(1)
    expect(await ledgerTotal(org)).toBe(0n)
  })

  test("expiry boundary clears a pool and prevents spending", async () => {
    const org = await newOrg()
    await seedPayg(org, 25n)
    await expirePayg(org)
    expect(await billing.getBalance(org)).toBe(0n)
    await expect(reserveCredits(org, 1n)).rejects.toBeInstanceOf(
      InsufficientCreditsError,
    )
    expect((await wallet(org)).paygBalance).toBe(0n)
    expect(await ledgerTotal(org)).toBe(0n)
  })

  test("idle wallet sweep expires due credits once", async () => {
    const org = await newOrg()
    await seedPayg(org, 25n)
    await expirePayg(org)
    expect(await billing.sweepExpiredWallets()).toBeGreaterThanOrEqual(1)
    expect(await billing.sweepExpiredWallets()).toBe(0)
    expect((await wallet(org)).paygBalance).toBe(0n)
    expect(await ledgerTotal(org)).toBe(0n)
  })

  test("a new purchase extends the expiry of the entire PAYG pool", async () => {
    const org = await newOrg()
    await billing.grantPaygCredits({
      organizationId: org,
      amount: micro(100n),
      idempotencyKey: `payg:${randomUUID()}`,
      purchasedAt: new Date(Date.now() - 30 * 86_400_000),
    })
    const firstExpiry = (await wallet(org)).paygBalanceExpiresAt!
    await billing.grantPaygCredits({
      organizationId: org,
      amount: micro(200n),
      idempotencyKey: `payg:${randomUUID()}`,
    })
    const current = await wallet(org)
    expect(current.paygBalance).toBe(300n)
    expect(current.paygBalanceExpiresAt!.getTime()).toBeGreaterThan(
      firstExpiry.getTime(),
    )
    expect(await ledgerTotal(org)).toBe(300n)
  })

  test("subscription grant expires at its paid period end", async () => {
    const org = await newOrg()
    await billing.grantSubscriptionCredits({
      organizationId: org,
      amount: micro(80n),
      periodEnd: new Date(Date.now() + 86_400_000),
      idempotencyKey: `period:${org}`,
    })
    expect(await billing.getBalance(org)).toBe(80n)
    await billing.expireSubscriptionCredits(org)
    expect(await billing.getBalance(org)).toBe(0n)
  })

  test("grant after expiry starts a new generation; old refund is discarded", async () => {
    const org = await newOrg()
    await seedPayg(org, 100n)
    const reservation = await reserveCredits(org, 40n)
    await expirePayg(org)
    await seedPayg(org, 20n)
    expect((await wallet(org)).paygGeneration).toBe(
      reservation.paygGeneration + 1n,
    )
    await billing.refund(reservation.id)
    expect((await wallet(org)).paygBalance).toBe(20n)
    expect(await ledgerTotal(org)).toBe(20n)
  })

  test("refund after renewal returns to the live PAYG pool once", async () => {
    const org = await newOrg()
    await seedPayg(org, 100n)
    const reservation = await reserveCredits(org, 40n)
    await seedPayg(org, 20n)
    await billing.refund(reservation.id)
    await billing.refund(reservation.id)
    expect((await wallet(org)).paygBalance).toBe(120n)
    expect(await countLedger(org, "refund")).toBe(1)
  })

  test("settlement after PAYG expiry discards the expired refund", async () => {
    const org = await newOrg()
    await seedPayg(org, 100n)
    const reservation = await reserveCredits(org, 80n)
    await expirePayg(org)
    await billing.settle({
      reservationId: reservation.id,
      actualCredits: micro(20n),
    })
    expect(await billing.getBalance(org)).toBe(0n)
    expect(await ledgerTotal(org)).toBe(0n)
  })

  test("expired subscription credits cannot return to a replacement generation", async () => {
    const org = await newOrg()
    await seedBalance(org, 100n)
    await db
      .update(organizationWallets)
      .set({ balanceExpiresAt: new Date(Date.now() + 60_000) })
      .where(eq(organizationWallets.organizationId, org))
    const reservation = await reserveCredits(org, 40n)
    await db
      .update(organizationWallets)
      .set({ balanceExpiresAt: new Date(0) })
      .where(eq(organizationWallets.organizationId, org))
    await billing.getBalance(org)
    await db
      .update(organizationWallets)
      .set({ balance: 50n, balanceExpiresAt: new Date(Date.now() + 60_000) })
      .where(eq(organizationWallets.organizationId, org))
    await billing.refund(reservation.id)
    expect((await wallet(org)).balance).toBe(50n)
  })

  test("reservation sweeper refunds live sources and remains idempotent", async () => {
    const org = await newOrg()
    await seedBalance(org, 20n)
    await seedPayg(org, 30n)
    const reservation = await reserveCredits(org, 40n)
    await db
      .update(billingReservations)
      .set({ expiresAt: new Date(0) })
      .where(eq(billingReservations.id, reservation.id))
    expect(await billing.sweepExpired()).toBeGreaterThanOrEqual(1)
    expect(await billing.getBalance(org)).toBe(50n)
    await expect(
      billing.settle({
        reservationId: reservation.id,
        actualCredits: micro(1n),
      }),
    ).rejects.toBeInstanceOf(ReservationExpiredError)
  })

  test("concurrent reservations and duplicate grants do not overspend", async () => {
    const org = await newOrg()
    await seedPayg(org, 100n)
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => reserveCredits(org, 20n)),
    )
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(5)
    expect(await billing.getBalance(org)).toBe(0n)
    const key = randomUUID()
    await Promise.all(Array.from({ length: 5 }, () => seedPayg(org, 20n, key)))
    expect(await billing.getBalance(org)).toBe(20n)
    expect(await ledgerTotal(org)).toBe(20n)
  })

  test("a grant racing reservations preserves the ledger and wallet total", async () => {
    const org = await newOrg()
    await seedPayg(org, 40n)
    const operations = await Promise.allSettled([
      seedPayg(org, 30n),
      reserveCredits(org, 30n),
      reserveCredits(org, 30n),
    ])
    const reservations = operations
      .slice(1)
      .filter((result) => result.status === "fulfilled").length
    expect(operations[0].status).toBe("fulfilled")
    expect(await billing.getBalance(org)).toBe(70n - BigInt(reservations * 30))
    expect(await ledgerTotal(org)).toBe(await billing.getBalance(org))
  })
})
