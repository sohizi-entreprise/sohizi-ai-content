import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { Elysia } from "elysia"
import { eq, sql } from "drizzle-orm"
import { db } from "@/db"
import {
  account,
  member,
  organization,
  promoLinks,
  user,
  userAndGrantedCredits,
  verification,
} from "@/db/schema"
import { billingService } from "@/features/billing"
import { auth } from "@/lib/auth"
import {
  claimAndFulfillPromoLinkForUser,
  claimPromoLinkForUser,
  createPromoLink,
  deletePromoLink,
  extractPromoCodeFromHeaders,
  fulfillUserGrantedCredits,
  promoLinkRoutes,
  updatePromoLink,
  validatePromoLinkCode,
} from "./index"

const createdUserIds: string[] = []
const createdOrgIds: string[] = []
const createdPromoLinkIds: string[] = []

async function createTestUser(
  emailPrefix = "promo-user",
  domain = "example.com",
) {
  const id = `user_${randomUUID().slice(0, 8)}`
  const email = `${emailPrefix}-${id}@${domain}`
  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email,
  })
  createdUserIds.push(id)
  return { id, email }
}

async function createTestOrg() {
  const id = `org_${randomUUID().slice(0, 8)}`
  await db.insert(organization).values({
    id,
    name: `Org ${id}`,
    slug: id,
  })
  createdOrgIds.push(id)
  return id
}

beforeAll(async () => {
  await db.execute(sql`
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
  `)
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "promo_links_code_unique" ON "promo_links" USING btree ("code");
  `)
  await db.execute(sql`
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
  `)
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "user_and_granted_credits_user_id_promo_link_id_unique" ON "user_and_granted_credits" USING btree ("user_id","promo_link_id");
  `)
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "user_and_granted_credits_email_promo_link_id_unique" ON "user_and_granted_credits" USING btree ("email","promo_link_id");
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "user_and_granted_credits_user_id_granted_at_idx" ON "user_and_granted_credits" USING btree ("user_id","granted_at");
  `)
})

afterAll(async () => {
  for (const promoId of createdPromoLinkIds) {
    await db
      .delete(userAndGrantedCredits)
      .where(eq(userAndGrantedCredits.promoLinkId, promoId))
    await db.delete(promoLinks).where(eq(promoLinks.id, promoId))
  }
  for (const orgId of createdOrgIds) {
    await db.delete(organization).where(eq(organization.id, orgId))
  }
  for (const userId of createdUserIds) {
    await db.delete(user).where(eq(user.id, userId))
  }
})

describe("promo-links feature", () => {
  test("creates, validates, and serves promo link via GET /promo-links/:code with cookie", async () => {
    const code = `pack_${randomUUID().slice(0, 8)}`
    const created = await createPromoLink({
      code,
      description: "Early creator beta pack",
      credits: 750,
      maxUses: 5,
      enabled: true,
    })
    createdPromoLinkIds.push(created.id)

    expect(created.code).toBe(code)
    expect(created.credits).toBe(750)
    expect(created.description).toBe("Early creator beta pack")

    const app = new Elysia().use(promoLinkRoutes)
    const res = await app.handle(
      new Request(`http://localhost/promo-links/${code}`),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get("set-cookie")).toContain(`sohizi_promo_code=${code}`)
    const body = await res.json()
    expect(body).toEqual({
      valid: true,
      code,
      credits: 750,
      description: "Early creator beta pack",
    })
  })

  test("rejects disabled, expired, or exhausted promo links", async () => {
    const code = `limit_${randomUUID().slice(0, 8)}`
    const link = await createPromoLink({
      code,
      description: "Single use link",
      credits: 300,
      maxUses: 1,
      enabled: true,
    })
    createdPromoLinkIds.push(link.id)

    await updatePromoLink(link.id, { enabled: false })
    expect(await validatePromoLinkCode(code)).toBeNull()

    await updatePromoLink(link.id, {
      enabled: true,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    })
    expect(await validatePromoLinkCode(code)).toBeNull()

    await updatePromoLink(link.id, {
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    })
    expect(await validatePromoLinkCode(code)).not.toBeNull()

    const u1 = await createTestUser("u1")
    const u2 = await createTestUser("u2")
    const claim1 = await claimPromoLinkForUser({
      userId: u1.id,
      email: u1.email,
      code,
    })
    expect(claim1).not.toBeNull()
    expect(await validatePromoLinkCode(code)).toBeNull()

    const claim2 = await claimPromoLinkForUser({
      userId: u2.id,
      email: u2.email,
      code,
    })
    expect(claim2).toBeNull()
  })

  test("enforces (userId, promoLinkId) and (email, promoLinkId) uniqueness without inflating usedCount", async () => {
    const codeA = `codeA_${randomUUID().slice(0, 8)}`
    const codeB = `codeB_${randomUUID().slice(0, 8)}`
    const linkA = await createPromoLink({
      code: codeA,
      description: "Campaign A",
      credits: 400,
      maxUses: 10,
      enabled: true,
    })
    const linkB = await createPromoLink({
      code: codeB,
      description: "Campaign B",
      credits: 600,
      maxUses: 10,
      enabled: true,
    })
    createdPromoLinkIds.push(linkA.id, linkB.id)

    const u1 = await createTestUser("dup")
    const firstClaim = await claimPromoLinkForUser({
      userId: u1.id,
      email: u1.email,
      code: codeA,
    })
    expect(firstClaim).not.toBeNull()

    // Duplicate claim by same user on same promo link returns null and does not increment usedCount
    const duplicateUserClaim = await claimPromoLinkForUser({
      userId: u1.id,
      email: `another-${u1.email}`,
      code: codeA,
    })
    expect(duplicateUserClaim).toBeNull()

    // Simulate user deleting account and re-registering with the same email (case-insensitive)
    await db.delete(user).where(eq(user.id, u1.id))
    const u1Recreated = await createTestUser("recreated")
    const duplicateEmailClaim = await claimPromoLinkForUser({
      userId: u1Recreated.id,
      email: u1.email.toUpperCase(),
      code: codeA,
    })
    expect(duplicateEmailClaim).toBeNull()

    const [reloadedLinkA] = await db
      .select()
      .from(promoLinks)
      .where(eq(promoLinks.id, linkA.id))
    expect(reloadedLinkA.usedCount).toBe(1)

    // Same user CAN claim a different promo link (linkB)
    const secondPromoClaim = await claimPromoLinkForUser({
      userId: u1Recreated.id,
      email: u1.email,
      code: codeB,
    })
    expect(secondPromoClaim).not.toBeNull()
    expect(Number(secondPromoClaim?.credits)).toBe(600_000_000)

    // Cannot delete a promo link that has already been claimed
    await expect(deletePromoLink(linkB.id)).rejects.toThrow(
      "already been claimed",
    )
  })

  test("fulfills granted credits into PAYG pool on first organization creation and does not double-grant on second organization", async () => {
    const code = `fulfill_${randomUUID().slice(0, 8)}`
    const link = await createPromoLink({
      code,
      description: "Onboarding 1000 pack",
      credits: 1000,
      enabled: true,
    })
    createdPromoLinkIds.push(link.id)

    const testUser = await createTestUser("orgfulfill")
    const claimed = await claimPromoLinkForUser({
      userId: testUser.id,
      email: testUser.email,
      code,
    })
    expect(claimed).not.toBeNull()
    expect(claimed?.grantedAt).toBeNull()

    const firstOrgId = await createTestOrg()
    const secondOrgId = await createTestOrg()

    const count1 = await fulfillUserGrantedCredits({
      userId: testUser.id,
      organizationId: firstOrgId,
    })
    expect(count1).toBe(1)

    const firstOrgBalances = await billingService.getBalances(firstOrgId)
    expect(firstOrgBalances.paygBalance).toBe(1_000_000_000n)
    expect(firstOrgBalances.balance).toBe(1_000_000_000n)

    // Creating a second organization must not grant the credits again
    const count2 = await fulfillUserGrantedCredits({
      userId: testUser.id,
      organizationId: secondOrgId,
    })
    expect(count2).toBe(0)
    expect((await billingService.getBalances(secondOrgId)).balance).toBe(0n)
  })

  test("extracts promo code from x-promo-code header or sohizi_promo_code cookie", () => {
    const headersWithCookie = new Headers({
      cookie: "foo=bar; sohizi_promo_code=beta_2026; theme=dark",
    })
    expect(extractPromoCodeFromHeaders(headersWithCookie)).toBe("beta_2026")

    const headersWithCustomHeader = new Headers({
      "x-promo-code": "header_code",
      cookie: "sohizi_promo_code=cookie_code",
    })
    expect(extractPromoCodeFromHeaders(headersWithCustomHeader)).toBe(
      "header_code",
    )
  })

  test("claimAndFulfillPromoLinkForUser claims and fulfills for existing Google/social user with an organization and is idempotent", async () => {
    const code = `google_${randomUUID().slice(0, 8)}`
    const link = await createPromoLink({
      code,
      description: "Existing Google user promo pack",
      credits: 1500,
      maxUses: 5,
      enabled: true,
    })
    createdPromoLinkIds.push(link.id)

    const existingUser = await createTestUser("googleuser")
    const orgId = await createTestOrg()
    await db.insert(member).values({
      id: `mem_${randomUUID().slice(0, 8)}`,
      organizationId: orgId,
      userId: existingUser.id,
      role: "owner",
    })

    // First claim + fulfillment for existing user with an existing org
    const firstResult = await claimAndFulfillPromoLinkForUser({
      userId: existingUser.id,
      email: existingUser.email,
      code,
      activeOrganizationId: orgId,
    })
    expect(firstResult).toEqual({
      claimed: true,
      alreadyClaimed: false,
      fulfilledCount: 1,
      credits: 1500,
      organizationId: orgId,
    })

    const balancesAfterFirst = await billingService.getBalances(orgId)
    expect(balancesAfterFirst.paygBalance).toBe(1_500_000_000n)

    // Repeat call (e.g. session hook + client /claim fallback) is idempotent
    const secondResult = await claimAndFulfillPromoLinkForUser({
      userId: existingUser.id,
      email: existingUser.email,
      code,
      activeOrganizationId: orgId,
    })
    expect(secondResult).toEqual({
      claimed: false,
      alreadyClaimed: true,
      fulfilledCount: 0,
      credits: 1500,
      organizationId: orgId,
    })

    const balancesAfterSecond = await billingService.getBalances(orgId)
    expect(balancesAfterSecond.paygBalance).toBe(1_500_000_000n)
  })

  test("existing Google-only user signing up with email/password + promo link receives OTP, sets password, and claims promo credits", async () => {
    const code = `google2email_${randomUUID().slice(0, 8)}`
    const link = await createPromoLink({
      code,
      description: "Google-to-Email promo pack",
      credits: 2000,
      maxUses: 5,
      enabled: true,
    })
    createdPromoLinkIds.push(link.id)

    // 1. Simulate a user who originally joined via Google OAuth (has user row + org, no credential account)
    const googleUser = await createTestUser("google-existing", "sohizi.test")
    await db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, googleUser.id))
    const orgId = await createTestOrg()
    await db.insert(member).values({
      id: `mem_${randomUUID().slice(0, 8)}`,
      organizationId: orgId,
      userId: googleUser.id,
      role: "owner",
    })
    await db.insert(account).values({
      id: `acc_${randomUUID().slice(0, 8)}`,
      userId: googleUser.id,
      providerId: "google",
      issuer: "https://accounts.google.com",
      accountId: `google_${randomUUID().slice(0, 8)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const newPassword = "NewSecurePassword123!"

    // 2. User visits /sign-up?promo=... and submits Email Sign-Up form with their Google email
    const signUpReq = new Request(
      "http://localhost:3030/api/auth/sign-up/email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: process.env.FRONTEND_URL || "http://localhost:3000",
          "x-promo-code": code,
        },
        body: JSON.stringify({
          name: "Google User",
          email: googleUser.email,
          password: newPassword,
        }),
      },
    )
    const signUpRes = await auth.handler(signUpReq)
    expect(signUpRes.status).toBe(200)

    // Wait briefly for background onExistingUserSignUp hook to store OTP and pending password hash
    await new Promise((r) => setTimeout(r, 100))

    const otpData = await auth.api.getVerificationOTP({
      query: {
        email: googleUser.email,
        type: "email-verification",
      },
    })
    expect(otpData.otp).toBeString()
    expect(otpData.otp?.length).toBe(6)

    // 3. User enters the 6-digit OTP on the sign-up verification step
    const verifyReq = new Request(
      "http://localhost:3030/api/auth/email-otp/verify-email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: process.env.FRONTEND_URL || "http://localhost:3000",
          "x-promo-code": code,
        },
        body: JSON.stringify({
          email: googleUser.email,
          otp: otpData.otp,
        }),
      },
    )
    const verifyRes = await auth.handler(verifyReq)
    expect(verifyRes.status).toBe(200)

    // 4. Subsequent signIn.email with the newly set password succeeds and promo credits are granted!
    const signInReq = new Request(
      "http://localhost:3030/api/auth/sign-in/email",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: process.env.FRONTEND_URL || "http://localhost:3000",
          "x-promo-code": code,
        },
        body: JSON.stringify({
          email: googleUser.email,
          password: newPassword,
        }),
      },
    )
    const signInRes = await auth.handler(signInReq)
    expect(signInRes.status).toBe(200)

    const balances = await billingService.getBalances(orgId)
    expect(balances.paygBalance).toBe(2_000_000_000n)

    // Cleanup verification rows for this test email
    await db
      .delete(verification)
      .where(
        eq(
          verification.identifier,
          `email-verification-otp-${googleUser.email}`,
        ),
      )
  })
})
