import type { Microcredits } from "@/features/billing/types"
import { db } from "@/db"
import {
  member,
  promoLinks,
  userAndGrantedCredits,
  type PromoLink,
  type UserAndGrantedCredit,
} from "@/db/schema"
import { and, asc, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm"

class DuplicatePromoClaimRollback extends Error {
  constructor() {
    super("Promo link already claimed by user or email")
  }
}

export const listAllPromoLinks = async (): Promise<PromoLink[]> => {
  return db.select().from(promoLinks).orderBy(desc(promoLinks.createdAt))
}

export const getPromoLinkById = async (
  id: string,
): Promise<PromoLink | null> => {
  const [row] = await db
    .select()
    .from(promoLinks)
    .where(eq(promoLinks.id, id))
    .limit(1)
  return row ?? null
}

export const getPromoLinkByCode = async (
  code: string,
): Promise<PromoLink | null> => {
  const [row] = await db
    .select()
    .from(promoLinks)
    .where(eq(promoLinks.code, code))
    .limit(1)
  return row ?? null
}

export const getValidPromoLinkByCode = async (
  code: string,
  now = new Date(),
): Promise<PromoLink | null> => {
  const [row] = await db
    .select()
    .from(promoLinks)
    .where(
      and(
        eq(promoLinks.code, code),
        eq(promoLinks.enabled, true),
        or(isNull(promoLinks.expiresAt), gt(promoLinks.expiresAt, now)),
        or(
          isNull(promoLinks.maxUses),
          lt(promoLinks.usedCount, promoLinks.maxUses),
        ),
      ),
    )
    .limit(1)
  return row ?? null
}

export const createPromoLink = async (input: {
  code: string
  description: string
  credits: Microcredits
  maxUses?: number | null
  expiresAt?: Date | null
  enabled?: boolean
  createdByUserId?: string | null
}): Promise<PromoLink> => {
  const [created] = await db
    .insert(promoLinks)
    .values({
      code: input.code,
      description: input.description,
      credits: input.credits,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ?? null,
      enabled: input.enabled ?? true,
      createdByUserId: input.createdByUserId ?? null,
    })
    .returning()
  return created
}

export const updatePromoLink = async (
  id: string,
  fields: Partial<{
    description: string
    maxUses: number | null
    expiresAt: Date | null
    enabled: boolean
  }>,
): Promise<PromoLink | null> => {
  const [updated] = await db
    .update(promoLinks)
    .set(fields)
    .where(eq(promoLinks.id, id))
    .returning()
  return updated ?? null
}

export const deletePromoLink = async (id: string): Promise<boolean> => {
  const deleted = await db
    .delete(promoLinks)
    .where(eq(promoLinks.id, id))
    .returning({ id: promoLinks.id })
  return deleted.length > 0
}

export const claimPromoLinkInTransaction = async (input: {
  userId: string
  email: string
  code: string
}): Promise<UserAndGrantedCredit | null> => {
  const normalizedEmail = input.email.trim().toLowerCase()
  const trimmedCode = input.code.trim()
  if (!trimmedCode || !normalizedEmail) return null

  try {
    return await db.transaction(async (tx) => {
      const now = new Date()
      const [link] = await tx
        .update(promoLinks)
        .set({
          usedCount: sql`${promoLinks.usedCount} + 1`,
          updatedAt: now,
        })
        .where(
          and(
            eq(promoLinks.code, trimmedCode),
            eq(promoLinks.enabled, true),
            or(isNull(promoLinks.expiresAt), gt(promoLinks.expiresAt, now)),
            or(
              isNull(promoLinks.maxUses),
              lt(promoLinks.usedCount, promoLinks.maxUses),
            ),
          ),
        )
        .returning()

      if (!link) return null

      const inserted = await tx
        .insert(userAndGrantedCredits)
        .values({
          userId: input.userId,
          email: normalizedEmail,
          promoLinkId: link.id,
          credits: link.credits,
        })
        .onConflictDoNothing()
        .returning()

      if (inserted.length === 0) {
        throw new DuplicatePromoClaimRollback()
      }

      return inserted[0]
    })
  } catch (error) {
    if (error instanceof DuplicatePromoClaimRollback) {
      return null
    }
    throw error
  }
}

export const claimUngrantedCreditsForUser = async (
  userId: string,
  organizationId: string,
): Promise<UserAndGrantedCredit[]> => {
  return db
    .update(userAndGrantedCredits)
    .set({
      grantedAt: new Date(),
      organizationId,
    })
    .where(
      and(
        eq(userAndGrantedCredits.userId, userId),
        isNull(userAndGrantedCredits.grantedAt),
      ),
    )
    .returning()
}

export const revertGrantedCreditClaim = async (id: string): Promise<void> => {
  await db
    .update(userAndGrantedCredits)
    .set({
      grantedAt: null,
      organizationId: null,
    })
    .where(eq(userAndGrantedCredits.id, id))
}

export const getUserClaimForPromoLink = async (input: {
  userId: string
  email: string
  promoLinkId: string
}): Promise<UserAndGrantedCredit | null> => {
  const normalizedEmail = input.email.trim().toLowerCase()
  const [row] = await db
    .select()
    .from(userAndGrantedCredits)
    .where(
      and(
        eq(userAndGrantedCredits.promoLinkId, input.promoLinkId),
        or(
          eq(userAndGrantedCredits.userId, input.userId),
          eq(userAndGrantedCredits.email, normalizedEmail),
        ),
      ),
    )
    .limit(1)
  return row ?? null
}

export const resolveUserTargetOrganizationId = async (
  userId: string,
  preferredOrganizationId?: string | null,
): Promise<string | null> => {
  if (preferredOrganizationId) {
    const [preferred] = await db
      .select({ organizationId: member.organizationId })
      .from(member)
      .where(
        and(
          eq(member.userId, userId),
          eq(member.organizationId, preferredOrganizationId),
        ),
      )
      .limit(1)
    if (preferred) return preferred.organizationId
  }

  const [firstMembership] = await db
    .select({ organizationId: member.organizationId })
    .from(member)
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt))
    .limit(1)

  return firstMembership?.organizationId ?? null
}
