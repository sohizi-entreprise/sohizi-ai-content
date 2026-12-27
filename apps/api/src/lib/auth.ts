import { betterAuth } from "better-auth"
import {
  APIError,
  addOAuthServerContext,
  createAuthMiddleware,
  getOAuthState,
  isAPIError,
} from "better-auth/api"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { admin, organization, emailOTP } from "better-auth/plugins"
import { and, eq } from "drizzle-orm"
import { db } from "@/db"
import {
  account,
  member,
  organization as organizationTable,
  user as userTable,
  verification,
} from "@/db/schema"
import { Resend } from "resend"
import { appOrigins, authBaseUrl } from "@/lib/app-origins"
import { prepareAccountDeletion } from "@/features/account/delete-account"
import { acceptingUsers } from "@/features/launch-gate"
import {
  claimAndFulfillPromoLinkForUser,
  claimPromoLinkForUser,
  extractPromoCodeFromHeaders,
  fulfillUserGrantedCredits,
  validatePromoLinkCode,
} from "@/features/promo-links/service"
import { captureUnexpectedError, logSentryWarning } from "@/sentry"

const resend = new Resend(process.env.RESEND_API_KEY)
const REPLY_TO = "support@sohizi.com"
const SIGN_UP_PROMO_EMAIL_PREFIX = "signup-promo:"
const SIGN_UP_PASSWORD_PREFIX = "signup-pending-password:"

const resolvePromoCodeFromAuthContext = async (ctx?: {
  headers?: Headers | null
  request?: Request | null
}): Promise<string | null> => {
  const fromHeaders = extractPromoCodeFromHeaders(
    ctx?.headers ?? ctx?.request?.headers,
  )
  if (fromHeaders) return fromHeaders

  try {
    const oauthState = await getOAuthState()
    const serverContext = oauthState?.serverContext as
      { promoCode?: unknown } | undefined
    if (
      typeof serverContext?.promoCode === "string" &&
      serverContext.promoCode.trim()
    ) {
      return serverContext.promoCode.trim()
    }
  } catch {
    // getOAuthState may return null or throw outside OAuth request state
  }

  return null
}

const stashPendingSignUpPromoForEmail = async (
  email: string,
  promoCode: string,
) => {
  const normalizedEmail = email.trim().toLowerCase()
  const identifier = `${SIGN_UP_PROMO_EMAIL_PREFIX}${normalizedEmail}`
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

  await db.delete(verification).where(eq(verification.identifier, identifier))
  await db.insert(verification).values({
    id: crypto.randomUUID(),
    identifier,
    value: promoCode.trim(),
    expiresAt,
  })
}

const consumePendingSignUpPromoForEmail = async (
  email: string,
): Promise<string | null> => {
  const normalizedEmail = email.trim().toLowerCase()
  const identifier = `${SIGN_UP_PROMO_EMAIL_PREFIX}${normalizedEmail}`
  const rows = await db
    .delete(verification)
    .where(eq(verification.identifier, identifier))
    .returning()

  const row = rows[0]
  if (!row || row.expiresAt < new Date()) return null
  return row.value.trim() || null
}

const stashPendingSignUpPasswordHash = async (
  userId: string,
  passwordHash: string,
) => {
  const identifier = `${SIGN_UP_PASSWORD_PREFIX}${userId}`
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

  await db.delete(verification).where(eq(verification.identifier, identifier))
  await db.insert(verification).values({
    id: crypto.randomUUID(),
    identifier,
    value: passwordHash,
    expiresAt,
  })
}

const consumePendingSignUpPasswordHash = async (
  userId: string,
): Promise<string | null> => {
  const identifier = `${SIGN_UP_PASSWORD_PREFIX}${userId}`
  const rows = await db
    .delete(verification)
    .where(eq(verification.identifier, identifier))
    .returning()

  const row = rows[0]
  if (!row || row.expiresAt < new Date()) return null
  return row.value
}

const buildOrganizationSlugBase = (name: string): string => {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "studio"
}

export const ensureDefaultOrganizationForUser = async (user: {
  id: string
  name: string
  email: string
}): Promise<string> => {
  const [existingMembership] = await db
    .select({ organizationId: member.organizationId })
    .from(member)
    .where(eq(member.userId, user.id))
    .limit(1)

  if (existingMembership) {
    return existingMembership.organizationId
  }

  const orgName =
    user.name.trim() || user.email.split("@")[0]?.trim() || "My Studio"
  const baseSlug = buildOrganizationSlugBase(orgName)

  let createdOrgId: string | null = null
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidateSlug =
      attempt === 0
        ? baseSlug
        : `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
    const [existingSlug] = await db
      .select({ id: organizationTable.id })
      .from(organizationTable)
      .where(eq(organizationTable.slug, candidateSlug))
      .limit(1)
    if (existingSlug) continue

    const orgId = crypto.randomUUID()
    try {
      await db.transaction(async (tx) => {
        await tx.insert(organizationTable).values({
          id: orgId,
          name: orgName,
          slug: candidateSlug,
          createdAt: new Date(),
        })
        await tx.insert(member).values({
          id: crypto.randomUUID(),
          organizationId: orgId,
          userId: user.id,
          role: "owner",
          createdAt: new Date(),
        })
      })
      createdOrgId = orgId
      break
    } catch {
      // Retry with a random suffix if a concurrent request claimed the slug
    }
  }

  if (!createdOrgId) {
    const [fallbackMembership] = await db
      .select({ organizationId: member.organizationId })
      .from(member)
      .where(eq(member.userId, user.id))
      .limit(1)
    if (fallbackMembership) {
      return fallbackMembership.organizationId
    }
    throw new Error(`Failed to create default organization for user ${user.id}`)
  }

  try {
    await fulfillUserGrantedCredits({
      userId: user.id,
      organizationId: createdOrgId,
    })
  } catch (error) {
    captureUnexpectedError(error, {
      service: "api",
      feature: "promo_links",
      action: "default_org_create_fulfill_credits",
    })
    console.error(
      `[auth] Failed to fulfill granted credits for org ${createdOrgId}:`,
      error,
    )
  }

  return createdOrgId
}

export const auth = betterAuth({
  baseURL: authBaseUrl(),
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: appOrigins(),
  advanced: {
    // Needed to see which app a proxied request came from.
    trustedProxyHeaders: Boolean(process.env.SHORTS_WEB_URL),
    // Set here because the cookie name must not depend on the base URL's form.
    useSecureCookies: process.env.BETTER_AUTH_URL?.startsWith("https://"),
  },
  database: drizzleAdapter(db, { provider: "pg" }),
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const promoCode = extractPromoCodeFromHeaders(
        ctx.headers ?? ctx.request?.headers,
      )
      if (!promoCode) return

      if (ctx.path === "/sign-in/social") {
        await addOAuthServerContext({ promoCode })
      } else if (ctx.path === "/sign-up/email") {
        const body = ctx.body as { email?: unknown } | undefined
        if (typeof body?.email === "string" && body.email.trim()) {
          await stashPendingSignUpPromoForEmail(body.email, promoCode).catch(
            () => undefined,
          )
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      const returned = ctx.context.returned
      if (isAPIError(returned)) {
        const statusCode = returned.statusCode ?? 400
        const errorCode =
          (returned.body as { code?: string } | undefined)?.code ??
          String(returned.status)
        if (statusCode >= 500) {
          captureUnexpectedError(returned, {
            service: "api",
            feature: "auth",
            auth_path: ctx.path,
            error_code: errorCode,
          })
        } else if (statusCode !== 302) {
          logSentryWarning(`Auth endpoint returned ${statusCode}`, {
            feature: "auth",
            auth_path: ctx.path ?? "unknown",
            status_code: statusCode,
            error_code: errorCode,
            message: returned.message,
          })
        }
        return
      }

      if (ctx.path === "/email-otp/verify-email") {
        const body = ctx.body as { email?: unknown } | undefined
        const email =
          typeof body?.email === "string"
            ? body.email.trim().toLowerCase()
            : null
        if (!email) return

        const [existingUser] = await db
          .select()
          .from(userTable)
          .where(eq(userTable.email, email))
          .limit(1)

        if (!existingUser) return

        const pendingPasswordHash = await consumePendingSignUpPasswordHash(
          existingUser.id,
        ).catch(() => null)

        if (pendingPasswordHash) {
          const existingCred = await ctx.context.internalAdapter
            .findCredentialAccount(existingUser.id)
            .catch(() => null)

          if (!existingCred) {
            await ctx.context.internalAdapter.createAccount({
              userId: existingUser.id,
              providerId: "credential",
              issuer: "local:credential",
              accountId: existingUser.id,
              password: pendingPasswordHash,
            })
            logSentryWarning(
              "Linked credential password to existing social-only account after OTP verification",
              {
                feature: "auth",
                user_id: existingUser.id,
              },
            )
          }
        }

        const promoCode =
          (await resolvePromoCodeFromAuthContext(ctx)) ??
          (await consumePendingSignUpPromoForEmail(email).catch(() => null))

        if (promoCode) {
          try {
            await claimAndFulfillPromoLinkForUser({
              userId: existingUser.id,
              email: existingUser.email,
              code: promoCode,
            })
          } catch (error) {
            captureUnexpectedError(error, {
              service: "api",
              feature: "promo_links",
              action: "verify_email_promo_claim",
            })
          }
        }
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          if (!(await acceptingUsers())) {
            const promoCode = await resolvePromoCodeFromAuthContext(ctx)
            const validPromo = promoCode
              ? await validatePromoLinkCode(promoCode)
              : null
            if (!validPromo) {
              logSentryWarning(
                "Sign-up blocked by launch gate: missing or invalid promo code",
                {
                  feature: "auth",
                  has_promo_code: Boolean(promoCode),
                  promo_code: promoCode ?? "none",
                },
              )
              throw new APIError("FORBIDDEN", {
                message: "Sign-up is not open yet. Join the waitlist instead.",
              })
            }
          }
          return { data: user }
        },
        after: async (user, ctx) => {
          const promoCode =
            (await resolvePromoCodeFromAuthContext(ctx)) ??
            (await consumePendingSignUpPromoForEmail(user.email).catch(
              () => null,
            ))
          if (promoCode) {
            try {
              const claimed = await claimPromoLinkForUser({
                userId: user.id,
                email: user.email,
                code: promoCode,
              })
              if (!claimed) {
                logSentryWarning(
                  "Promo link was not claimed on user creation (already claimed, expired, or exhausted)",
                  {
                    feature: "promo_links",
                    user_id: user.id,
                    promo_code: promoCode,
                  },
                )
              }
            } catch (error) {
              captureUnexpectedError(error, {
                service: "api",
                feature: "promo_links",
                action: "user_create_claim_promo",
              })
              console.error(
                `[auth] Failed to claim promo link for user ${user.id}:`,
                error,
              )
            }
          }

          try {
            await ensureDefaultOrganizationForUser(user)
          } catch (error) {
            captureUnexpectedError(error, {
              service: "api",
              feature: "auth",
              action: "user_create_ensure_default_org",
            })
            console.error(
              `[auth] Failed to create default organization for user ${user.id}:`,
              error,
            )
          }
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (
            session.activeOrganizationId ||
            (session as { impersonatedBy?: string | null }).impersonatedBy
          ) {
            return { data: session }
          }

          try {
            const [existingUser] = await db
              .select({
                id: userTable.id,
                name: userTable.name,
                email: userTable.email,
              })
              .from(userTable)
              .where(eq(userTable.id, session.userId))
              .limit(1)
            if (!existingUser) return { data: session }

            const organizationId =
              await ensureDefaultOrganizationForUser(existingUser)
            return {
              data: {
                ...session,
                activeOrganizationId: organizationId,
              },
            }
          } catch (error) {
            captureUnexpectedError(error, {
              service: "api",
              feature: "auth",
              action: "session_create_ensure_default_org",
            })
            return { data: session }
          }
        },
        after: async (session, ctx) => {
          if ((session as { impersonatedBy?: string | null }).impersonatedBy) {
            return
          }
          const promoCode = await resolvePromoCodeFromAuthContext(ctx)
          if (!promoCode) return

          try {
            const [existingUser] = await db
              .select()
              .from(userTable)
              .where(eq(userTable.id, session.userId))
              .limit(1)
            if (!existingUser) return

            await claimAndFulfillPromoLinkForUser({
              userId: existingUser.id,
              email: existingUser.email,
              code: promoCode,
              activeOrganizationId: session.activeOrganizationId,
            })
          } catch (error) {
            captureUnexpectedError(error, {
              service: "api",
              feature: "promo_links",
              action: "session_create_claim_promo",
            })
          }
        },
      },
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: async (user) => {
        await prepareAccountDeletion(user.id)
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    onExistingUserSignUp: async ({ user }, request) => {
      try {
        const promoCode =
          extractPromoCodeFromHeaders(request?.headers) ??
          (await consumePendingSignUpPromoForEmail(user.email).catch(
            () => null,
          ))

        if (promoCode) {
          await stashPendingSignUpPromoForEmail(user.email, promoCode)
        }

        const [existingCred] = await db
          .select({ id: account.id })
          .from(account)
          .where(
            and(
              eq(account.userId, user.id),
              eq(account.providerId, "credential"),
            ),
          )
          .limit(1)

        if (!existingCred && request) {
          const body = (await request
            .clone()
            .json()
            .catch(() => null)) as { password?: unknown } | null
          if (typeof body?.password === "string" && body.password.length >= 8) {
            const authCtx = await auth.$context
            const passwordHash = await authCtx.password.hash(body.password)
            await stashPendingSignUpPasswordHash(user.id, passwordHash)
          }
        }

        logSentryWarning(
          "Sign-up attempted for existing email; dispatching verification OTP",
          {
            feature: "auth",
            user_id: user.id,
            has_credential_account: Boolean(existingCred),
            has_promo_code: Boolean(promoCode),
          },
        )

        await auth.api.sendVerificationOTP({
          body: {
            email: user.email,
            type: "email-verification",
          },
        })
      } catch (error) {
        captureUnexpectedError(error, {
          service: "api",
          feature: "auth",
          action: "on_existing_user_sign_up",
        })
      }
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  onAPIError: {
    errorURL: process.env.FRONTEND_URL + "/auth-error",
    onError: (error) => {
      if (isAPIError(error)) {
        const statusCode = error.statusCode ?? 400
        if (statusCode === 302) return
        const errorCode =
          (error.body as { code?: string } | undefined)?.code ??
          String(error.status)
        if (statusCode >= 500) {
          captureUnexpectedError(error, {
            service: "api",
            feature: "auth",
            error_code: errorCode,
          })
        } else {
          logSentryWarning(`BetterAuth APIError (${statusCode})`, {
            feature: "auth",
            status_code: statusCode,
            error_code: errorCode,
            message: error.message,
          })
        }
        return
      }
      captureUnexpectedError(error, {
        service: "api",
        feature: "auth",
      })
    },
  },
  plugins: [
    admin({
      defaultRole: "user",
      adminRoles: ["admin"],
      impersonationSessionDuration: 60 * 60,
    }),
    organization({
      organizationHooks: {
        afterCreateOrganization: async ({ organization, user }) => {
          try {
            await fulfillUserGrantedCredits({
              userId: user.id,
              organizationId: organization.id,
            })
          } catch (error) {
            captureUnexpectedError(error, {
              service: "api",
              feature: "promo_links",
              action: "after_create_organization_fulfill_credits",
            })
            console.error(
              `[auth] Failed to fulfill granted credits for org ${organization.id}:`,
              error,
            )
          }
        },
      },
    }),
    emailOTP({
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: true,
      resendStrategy: "reuse",
      allowedAttempts: 5,
      async sendVerificationOTP({ email, otp, type }) {
        if (email.endsWith("@sohizi.test")) return
        const subjectMap: Record<string, string> = {
          "sign-in": "Your sign-in code",
          "email-verification": "Verify your email address",
          "forget-password": "Reset your password",
          "change-email": "Confirm your new email address",
        }
        const { error } = await resend.emails.send({
          from: process.env.EMAIL_FROM || "noreply@sohizi.com",
          replyTo: REPLY_TO,
          to: email,
          subject: subjectMap[type] || "Your verification code",
          html: `<div style="font-family:sans-serif;max-width:400px;margin:0 auto;padding:24px;">
            <h2 style="margin:0 0 16px;">Your verification code</h2>
            <p style="font-size:32px;font-weight:bold;letter-spacing:8px;text-align:center;margin:24px 0;">${otp}</p>
            <p style="color:#666;font-size:14px;">This code expires in 5 minutes. If you didn't request this, you can safely ignore this email.</p>
          </div>`,
        })
        if (error) {
          logSentryWarning("Failed to send verification OTP email via Resend", {
            feature: "auth",
            otp_type: type,
            error_name: error.name,
            error_message: error.message,
          })
          throw new APIError("INTERNAL_SERVER_ERROR", {
            message:
              "Failed to send verification code email. Please try again.",
          })
        }
      },
    }),
  ],
})
