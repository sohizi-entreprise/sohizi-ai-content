import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { useEffect, useState } from "react"
import { authClient, organization, useSession } from "./auth-client"

export const GOOGLE_SIGNUP_PENDING_KEY = "sohizi_google_signup_pending"
const NEW_ACCOUNT_WINDOW_MS = 120_000

/** Google leaves the page during sign-up, so its completion is recorded here. */
export function captureGoogleSignUpCompleted(createdAt: Date | string): void {
  if (sessionStorage.getItem(GOOGLE_SIGNUP_PENDING_KEY) !== "1") return
  sessionStorage.removeItem(GOOGLE_SIGNUP_PENDING_KEY)
  if (Date.now() - new Date(createdAt).getTime() < NEW_ACCOUNT_WINDOW_MS) {
    captureAnalyticsEvent("signup_completed", { method: "google" })
  }
}

/**
 * Guard for signed-in pages: sends signed-out visitors away, and makes sure an
 * organization is active before anything that needs one is shown.
 */
export function useAccountBootstrap({
  onSignedOut,
}: {
  onSignedOut: () => void
}) {
  const { data: session, isPending, refetch } = useSession()
  const [orgReady, setOrgReady] = useState(false)
  const [needsOrganization, setNeedsOrganization] = useState(false)
  const userId = session?.user.id

  useEffect(() => {
    if (isPending) return

    let cancelled = false
    if (!session) {
      // The hook can still hold "signed out" from before the sign-in page, so
      // ask the server before sending anyone away.
      void authClient.getSession().then(({ data }) => {
        if (cancelled) return
        if (data) void refetch()
        else onSignedOut()
      })
      return () => {
        cancelled = true
      }
    }

    void authClient.organization.list().then(async ({ data }) => {
      if (cancelled) return
      if (!data || data.length === 0) {
        setNeedsOrganization(true)
      } else if (!session.session.activeOrganizationId) {
        await organization.setActive({ organizationId: data[0].id })
        await refetch()
      }
      setOrgReady(true)
    })
    return () => {
      cancelled = true
    }
    // session and onSignedOut are left out: this runs once per user, not on
    // every session refetch.
  }, [userId, isPending, refetch])

  return {
    session,
    isPending,
    isImpersonating: Boolean(session?.session.impersonatedBy),
    orgReady,
    needsOrganization,
    setNeedsOrganization,
    onOrganizationCreated: async () => {
      await refetch()
      setNeedsOrganization(false)
    },
  }
}
