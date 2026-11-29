import { Elysia } from "elysia"
import { z } from "zod"
import { NotFound } from "@/features/error"
import { buildPromoCodeCookie, validatePromoLinkCode } from "./service"

export const promoLinkRoutes = new Elysia({ prefix: "/promo-links" }).get(
  "/:code",
  async ({ params, set }) => {
    const link = await validatePromoLinkCode(params.code)
    if (!link) {
      set.headers["Set-Cookie"] = buildPromoCodeCookie("", 0)
      throw new NotFound("This promo link is invalid or has expired.")
    }

    set.headers["Set-Cookie"] = buildPromoCodeCookie(link.code)
    return {
      valid: true as const,
      code: link.code,
      credits: link.credits,
      description: link.description,
    }
  },
  {
    params: z.object({
      code: z.string().min(1).max(64),
    }),
  },
)

export * from "./schema"
export * from "./service"
export * as promoLinksRepo from "./repo"
