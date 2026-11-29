import { betterAuth } from "better-auth"
import { APIError } from "better-auth/api"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { organization, emailOTP } from "better-auth/plugins"
import { db } from "@/db"
import { Resend } from "resend"
import { prepareAccountDeletion } from "@/features/account/delete-account"
import { acceptingUsers } from "@/features/launch-gate"
import {
  claimPromoLinkForUser,
  extractPromoCodeFromHeaders,
  fulfillUserGrantedCredits,
  validatePromoLinkCode,
} from "@/features/promo-links"

const resend = new Resend(process.env.RESEND_API_KEY)
const REPLY_TO = "support@sohizi.com"

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.FRONTEND_URL!],
  database: drizzleAdapter(db, { provider: "pg" }),
  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          if (!(await acceptingUsers())) {
            const promoCode = extractPromoCodeFromHeaders(
              ctx?.headers ?? ctx?.request?.headers,
            )
            const validPromo = promoCode
              ? await validatePromoLinkCode(promoCode)
              : null
            if (!validPromo) {
              throw new APIError("FORBIDDEN", {
                message: "Sign-up is not open yet. Join the waitlist instead.",
              })
            }
          }
          return { data: user }
        },
        after: async (user, ctx) => {
          const promoCode = extractPromoCodeFromHeaders(
            ctx?.headers ?? ctx?.request?.headers,
          )
          if (!promoCode) return
          try {
            await claimPromoLinkForUser({
              userId: user.id,
              email: user.email,
              code: promoCode,
            })
          } catch (error) {
            console.error(
              `[auth] Failed to claim promo link for user ${user.id}:`,
              error,
            )
          }
        },
      },
    },
  },
  user: {
    additionalFields: {
      type: {
        type: "string",
        required: true,
        defaultValue: "user",
        input: false,
      },
    },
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
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  onAPIError: {
    errorURL: process.env.FRONTEND_URL + "/auth-error",
  },
  plugins: [
    organization({
      organizationHooks: {
        afterCreateOrganization: async ({ organization, user }) => {
          try {
            await fulfillUserGrantedCredits({
              userId: user.id,
              organizationId: organization.id,
            })
          } catch (error) {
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
      async sendVerificationOTP({ email, otp, type }) {
        const subjectMap: Record<string, string> = {
          "sign-in": "Your sign-in code",
          "email-verification": "Verify your email address",
          "forget-password": "Reset your password",
          "change-email": "Confirm your new email address",
        }
        await resend.emails.send({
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
      },
    }),
  ],
})
