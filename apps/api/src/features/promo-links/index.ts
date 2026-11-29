import { Elysia } from "elysia"
import { z } from "zod"
import { BadRequest, NotFound } from "@/features/error"
import { authMiddleware } from "@/lib/auth-middleware"
import { logSentryWarning } from "@/sentry"
import {
  buildPromoCodeCookie,
  claimAndFulfillPromoLinkForUser,
  validatePromoLinkCode,
} from "./service"

export const promoLinkRoutes = new Elysia({ prefix: "/promo-links" })
  .get(
    "/:code",
    async ({ params, set }) => {
      const link = await validatePromoLinkCode(params.code)
      if (!link) {
        logSentryWarning("Invalid or expired promo link visited", {
          feature: "promo_links",
          promo_code: params.code.trim(),
        })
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
  .use(authMiddleware)
  .post(
    "/:code/claim",
    async ({ params, user, session, set }) => {
      const result = await claimAndFulfillPromoLinkForUser({
        userId: user.id,
        email: user.email,
        code: params.code,
        activeOrganizationId: session.activeOrganizationId,
      })

      set.headers["Set-Cookie"] = buildPromoCodeCookie("", 0)

      if (!result) {
        throw new BadRequest("This promo link is invalid or has expired.")
      }

      return {
        ok: true as const,
        ...result,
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
