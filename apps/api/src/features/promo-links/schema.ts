import { z } from "zod"

export const PROMO_COOKIE_NAME = "sohizi_promo_code"

export const promoCodeSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(
    /^[a-z0-9][a-z0-9-_]*$/i,
    "Code must contain only letters, numbers, - or _",
  )

export const createPromoLinkSchema = z.object({
  code: promoCodeSchema.optional(),
  description: z.string().trim().min(1).max(500),
  credits: z.number().int().positive().max(1_000_000),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.iso.datetime().nullable().optional(),
  enabled: z.boolean().optional().default(true),
})

export const updatePromoLinkSchema = z.object({
  description: z.string().trim().min(1).max(500).optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.iso.datetime().nullable().optional(),
  enabled: z.boolean().optional(),
})

export type CreatePromoLinkInput = z.infer<typeof createPromoLinkSchema>
export type UpdatePromoLinkInput = z.infer<typeof updatePromoLinkSchema>
