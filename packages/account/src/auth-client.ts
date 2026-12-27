import { resetAnalyticsUser } from "@sohizi/analytics/browser"
import { createAuthClient } from "better-auth/react"
import {
  adminClient,
  emailOTPClient,
  organizationClient,
} from "better-auth/client/plugins"

export const authClient = createAuthClient({
  plugins: [adminClient(), organizationClient(), emailOTPClient()],
  fetchOptions: {
    credentials: "include",
  },
})

export const { signIn, signUp, useSession, organization, emailOtp } = authClient

export type UserRole = "user" | "admin"

export async function exitImpersonationOrSignOut(
  isImpersonating: boolean,
  adminPath = "/admin/users",
) {
  if (isImpersonating) {
    try {
      const { error } = await authClient.admin.stopImpersonating()
      if (!error) {
        window.location.assign(adminPath)
        return
      }
    } catch {
      // Fall back to standard sign-out if admin session cookie expired or failed
    }
  }

  try {
    await authClient.signOut()
  } finally {
    resetAnalyticsUser()
    window.location.assign("/sign-in")
  }
}
