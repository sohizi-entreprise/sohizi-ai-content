import { randomBytes } from "node:crypto"
import type { PromoLink } from "@/db/schema"
import {
  creditsToMicrocredits,
  microcreditsToCredits,
} from "@/features/billing/credits"
import { billingService } from "@/features/billing/service"
import { BadRequest, Conflict, NotFound } from "@/features/error"
import { captureUnexpectedError, logSentryWarning } from "@/sentry"
import * as repo from "./repo"
import {
  PROMO_COOKIE_NAME,
  type CreatePromoLinkInput,
  type UpdatePromoLinkInput,
} from "./schema"

export type PromoLinkDto = {
  id: string
  code: string
  description: string
  credits: number
  maxUses: number | null
  usedCount: number
  expiresAt: string | null
  enabled: boolean
  createdByUserId: string | null
  createdAt: string
  updatedAt: string
}

export const serializePromoLink = (link: PromoLink): PromoLinkDto => ({
  id: link.id,
  code: link.code,
  description: link.description,
  credits: microcreditsToCredits(link.credits),
  maxUses: link.maxUses,
  usedCount: link.usedCount,
  expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null,
  enabled: link.enabled,
  createdByUserId: link.createdByUserId,
  createdAt: link.createdAt.toISOString(),
  updatedAt: link.updatedAt.toISOString(),
})

const generatePromoCode = (): string => {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  const bytes = randomBytes(10)
  let code = ""
  for (let i = 0; i < 10; i++) {
    code += alphabet[bytes[i]! % alphabet.length]
  }
  return code
}

const isUniqueViolation = (error: unknown): boolean => {
  let current: unknown = error
  while (current && typeof current === "object") {
    if ("code" in current && current.code === "23505") return true
    if (
      current instanceof Error &&
      (current.message.toLowerCase().includes("duplicate key") ||
        current.message.toLowerCase().includes("unique constraint"))
    ) {
      return true
    }
    current = "cause" in current ? current.cause : undefined
  }
  return false
}

const isForeignKeyViolation = (error: unknown): boolean => {
  let current: unknown = error
  while (current && typeof current === "object") {
    if ("code" in current && current.code === "23503") return true
    if (
      current instanceof Error &&
      current.message.toLowerCase().includes("foreign key")
    ) {
      return true
    }
    current = "cause" in current ? current.cause : undefined
  }
  return false
}

export const listPromoLinks = async (): Promise<PromoLinkDto[]> => {
  const rows = await repo.listAllPromoLinks()
  return rows.map(serializePromoLink)
}

export const createPromoLink = async (
  input: CreatePromoLinkInput,
  createdByUserId?: string | null,
): Promise<PromoLinkDto> => {
  const code = input.code?.trim() || generatePromoCode()
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null
  if (expiresAt && Number.isNaN(expiresAt.getTime())) {
    throw new BadRequest("Invalid expiration date")
  }

  try {
    const created = await repo.createPromoLink({
      code,
      description: input.description,
      credits: creditsToMicrocredits(input.credits),
      maxUses: input.maxUses ?? null,
      expiresAt,
      enabled: input.enabled ?? true,
      createdByUserId: createdByUserId ?? null,
    })
    return serializePromoLink(created)
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new Conflict("Promo link with this code already exists")
    }
    throw error
  }
}

export const updatePromoLink = async (
  id: string,
  input: UpdatePromoLinkInput,
): Promise<PromoLinkDto> => {
  const existing = await repo.getPromoLinkById(id)
  if (!existing) {
    throw new NotFound("Promo link not found")
  }

  const fields: Partial<{
    description: string
    maxUses: number | null
    expiresAt: Date | null
    enabled: boolean
  }> = {}

  if (input.description !== undefined) {
    fields.description = input.description
  }
  if (input.maxUses !== undefined) {
    if (input.maxUses !== null && input.maxUses < existing.usedCount) {
      throw new BadRequest(
        `Max uses cannot be less than already used count (${existing.usedCount})`,
      )
    }
    fields.maxUses = input.maxUses
  }
  if (input.expiresAt !== undefined) {
    fields.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null
  }
  if (input.enabled !== undefined) {
    fields.enabled = input.enabled
  }

  if (Object.keys(fields).length === 0) {
    return serializePromoLink(existing)
  }

  const updated = await repo.updatePromoLink(id, fields)
  if (!updated) {
    throw new NotFound("Promo link not found")
  }
  return serializePromoLink(updated)
}

export const deletePromoLink = async (id: string): Promise<{ ok: true }> => {
  const existing = await repo.getPromoLinkById(id)
  if (!existing) {
    throw new NotFound("Promo link not found")
  }
  try {
    await repo.deletePromoLink(id)
    return { ok: true }
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new Conflict(
        "Cannot delete a promo link that has already been claimed by users. Disable it instead.",
      )
    }
    throw error
  }
}

export const validatePromoLinkCode = async (
  code: string,
): Promise<{
  id: string
  code: string
  description: string
  credits: number
} | null> => {
  const trimmed = code.trim()
  if (!trimmed) return null
  const link = await repo.getValidPromoLinkByCode(trimmed)
  if (!link) return null
  return {
    id: link.id,
    code: link.code,
    description: link.description,
    credits: microcreditsToCredits(link.credits),
  }
}

export const claimPromoLinkForUser = async (input: {
  userId: string
  email: string
  code: string
}) => {
  return repo.claimPromoLinkInTransaction(input)
}

export const fulfillUserGrantedCredits = async (input: {
  userId: string
  organizationId: string
}): Promise<number> => {
  const claims = await repo.claimUngrantedCreditsForUser(
    input.userId,
    input.organizationId,
  )
  let fulfilled = 0

  for (const claim of claims) {
    try {
      await billingService.grantPaygCredits({
        organizationId: input.organizationId,
        amount: claim.credits,
        idempotencyKey: `granted-credits:${claim.id}`,
        metadata: {
          reason: "promo_link",
          promoLinkId: claim.promoLinkId,
          grantedCreditId: claim.id,
          userId: input.userId,
        },
      })
      fulfilled += 1
    } catch (error) {
      await repo.revertGrantedCreditClaim(claim.id).catch(() => undefined)
      captureUnexpectedError(error, {
        service: "api",
        feature: "promo_links",
        action: "fulfill_granted_credits",
      })
      throw error
    }
  }

  return fulfilled
}

export type ClaimAndFulfillPromoResult = {
  claimed: boolean
  alreadyClaimed: boolean
  fulfilledCount: number
  credits: number
  organizationId: string | null
}

export const claimAndFulfillPromoLinkForUser = async (input: {
  userId: string
  email: string
  code: string
  activeOrganizationId?: string | null
}): Promise<ClaimAndFulfillPromoResult | null> => {
  const trimmedCode = input.code.trim()
  if (!trimmedCode) return null

  const existingLink = await repo.getPromoLinkByCode(trimmedCode)
  if (!existingLink) {
    logSentryWarning("Promo link claim failed: code not found", {
      feature: "promo_links",
      promo_code: trimmedCode,
      user_id: input.userId,
    })
    return null
  }

  const existingClaim = await repo.getUserClaimForPromoLink({
    userId: input.userId,
    email: input.email,
    promoLinkId: existingLink.id,
  })

  let claim = existingClaim
  const alreadyClaimed = Boolean(existingClaim)

  if (!claim) {
    claim = await repo.claimPromoLinkInTransaction({
      userId: input.userId,
      email: input.email,
      code: trimmedCode,
    })
    if (!claim) {
      logSentryWarning(
        "Promo link claim rejected: link disabled, expired, or exhausted",
        {
          feature: "promo_links",
          promo_code: trimmedCode,
          promo_link_id: existingLink.id,
          user_id: input.userId,
        },
      )
      return null
    }
  }

  const targetOrgId = await repo.resolveUserTargetOrganizationId(
    input.userId,
    input.activeOrganizationId,
  )

  let fulfilledCount = 0
  if (targetOrgId) {
    fulfilledCount = await fulfillUserGrantedCredits({
      userId: input.userId,
      organizationId: targetOrgId,
    })
  }

  return {
    claimed: !alreadyClaimed,
    alreadyClaimed,
    fulfilledCount,
    credits: microcreditsToCredits(claim.credits),
    organizationId: targetOrgId,
  }
}

export const extractPromoCodeFromHeaders = (
  headers?: Headers | null,
): string | null => {
  if (!headers) return null
  const headerCode = headers.get("x-promo-code")?.trim()
  if (headerCode) return headerCode

  const cookieHeader = headers.get("cookie")
  if (!cookieHeader) return null

  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=")
    if (rawName === PROMO_COOKIE_NAME) {
      const rawValue = rest.join("=").trim()
      if (!rawValue) return null
      try {
        return decodeURIComponent(rawValue)
      } catch {
        return rawValue
      }
    }
  }
  return null
}

export const buildPromoCodeCookie = (code: string, maxAgeSeconds = 3600) => {
  const isSecure = process.env.FRONTEND_URL?.startsWith("https://") ?? false
  const parts = [
    `${PROMO_COOKIE_NAME}=${encodeURIComponent(code)}`,
    "Path=/",
    `Max-Age=${maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
  ]
  if (isSecure) {
    parts.push("Secure")
  }
  return parts.join("; ")
}
