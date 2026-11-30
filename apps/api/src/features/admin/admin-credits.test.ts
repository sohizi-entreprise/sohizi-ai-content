import { afterAll, describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { eq } from "drizzle-orm"
import { db } from "@/db"
import { member, organization, user } from "@/db/schema"
import { billingService } from "@/features/billing"
import { grantAdminCredits } from "./service"

const createdUserIds: string[] = []
const createdOrgIds: string[] = []

async function createTestUser(prefix = "admin-credit-user") {
  const id = `user_${randomUUID().slice(0, 8)}`
  const email = `${prefix}-${id}@example.com`
  await db.insert(user).values({
    id,
    name: `Test ${id}`,
    email,
  })
  createdUserIds.push(id)
  return { id, email }
}

async function createTestOrg(prefix = "Org") {
  const id = `org_${randomUUID().slice(0, 8)}`
  const name = `${prefix} ${id}`
  await db.insert(organization).values({
    id,
    name,
    slug: id,
  })
  createdOrgIds.push(id)
  return { id, name }
}

afterAll(async () => {
  for (const orgId of createdOrgIds) {
    await db.delete(organization).where(eq(organization.id, orgId))
  }
  for (const userId of createdUserIds) {
    await db.delete(user).where(eq(user.id, userId))
  }
})

describe("admin grantAdminCredits", () => {
  test("grants balance and payg credits by user email (case-insensitive)", async () => {
    const testUser = await createTestUser("email-target")
    const org = await createTestOrg("Email Target")
    await db.insert(member).values({
      id: `mem_${randomUUID().slice(0, 8)}`,
      organizationId: org.id,
      userId: testUser.id,
      role: "owner",
    })

    const balanceResult = await grantAdminCredits(
      {
        targetType: "email",
        targetValue: testUser.email.toUpperCase(),
        creditType: "balance",
        amount: 400,
        reason: "Support bonus",
      },
      "admin_1",
    )

    expect(balanceResult).toEqual({
      organizationId: org.id,
      organizationName: org.name,
      userId: testUser.id,
      userEmail: testUser.email,
      creditType: "balance",
      grantedAmount: 400,
      balance: 400,
      subscriptionBalance: 400,
      paygBalance: 0,
    })

    const paygResult = await grantAdminCredits(
      {
        targetType: "email",
        targetValue: testUser.email,
        creditType: "payg",
        amount: 600,
      },
      "admin_1",
    )

    expect(paygResult).toEqual({
      organizationId: org.id,
      organizationName: org.name,
      userId: testUser.id,
      userEmail: testUser.email,
      creditType: "payg",
      grantedAmount: 600,
      balance: 1000,
      subscriptionBalance: 400,
      paygBalance: 600,
    })

    const walletBalances = await billingService.getBalances(org.id)
    expect(walletBalances.balanceExpiresAt).toBeNull()
    expect(walletBalances.paygBalanceExpiresAt).toBeNull()
  })

  test("grants credits by userId and prefers owner organization when user has multiple memberships", async () => {
    const testUser = await createTestUser("userid-target")
    const memberOrg = await createTestOrg("Member Org")
    const ownerOrg = await createTestOrg("Owner Org")

    await db.insert(member).values({
      id: `mem_${randomUUID().slice(0, 8)}`,
      organizationId: memberOrg.id,
      userId: testUser.id,
      role: "member",
      createdAt: new Date(Date.now() - 60_000),
    })

    await db.insert(member).values({
      id: `mem_${randomUUID().slice(0, 8)}`,
      organizationId: ownerOrg.id,
      userId: testUser.id,
      role: "owner",
      createdAt: new Date(),
    })

    const result = await grantAdminCredits({
      targetType: "userId",
      targetValue: testUser.id,
      creditType: "payg",
      amount: 750,
    })

    expect(result.organizationId).toBe(ownerOrg.id)
    expect(result.organizationName).toBe(ownerOrg.name)
    expect(result.paygBalance).toBe(750)
    expect((await billingService.getBalances(memberOrg.id)).balance).toBe(0n)
  })

  test("grants credits directly by organizationId", async () => {
    const org = await createTestOrg("Direct Org")

    const result = await grantAdminCredits({
      targetType: "organizationId",
      targetValue: org.id,
      creditType: "balance",
      amount: 1250,
    })

    expect(result).toEqual({
      organizationId: org.id,
      organizationName: org.name,
      userId: null,
      userEmail: null,
      creditType: "balance",
      grantedAmount: 1250,
      balance: 1250,
      subscriptionBalance: 1250,
      paygBalance: 0,
    })
  })

  test("throws NotFound when user, organization, or user membership does not exist", async () => {
    await expect(
      grantAdminCredits({
        targetType: "email",
        targetValue: "nobody@example.com",
        creditType: "payg",
        amount: 100,
      }),
    ).rejects.toThrow("User not found")

    await expect(
      grantAdminCredits({
        targetType: "organizationId",
        targetValue: "org_nonexistent",
        creditType: "balance",
        amount: 100,
      }),
    ).rejects.toThrow("Organization not found")

    const orphanUser = await createTestUser("orphan")
    await expect(
      grantAdminCredits({
        targetType: "userId",
        targetValue: orphanUser.id,
        creditType: "payg",
        amount: 100,
      }),
    ).rejects.toThrow("User does not belong to any organization")
  })
})
