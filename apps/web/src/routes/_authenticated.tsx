import {
  captureGoogleSignUpCompleted,
  useAccountBootstrap,
} from "@sohizi/account"
import { identifyAnalyticsUser } from "@sohizi/analytics/browser"
import { useAnalyticsConsent } from "@sohizi/analytics/consent"
import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"
import {
  reportBrowserError,
  reportServerBoundaryError,
} from "@/lib/sentry-client"
import { ImpersonationBanner } from "@/components/layout/impersonation-banner"
import { RoutePending } from "@/components/layout/route-pending"
import { OrgSetupModal } from "@/features/account/components/org-setup-modal"

export const Route = createFileRoute("/_authenticated")({
  component: RouteComponent,
  errorComponent: ({ error }) => <DashboardError error={error} />,
})

function DashboardError({ error }: { error: Error }) {
  reportServerBoundaryError(error)
  useEffect(() => reportBrowserError(error), [error])
  return <div>Error loading dashboard: {error.message}</div>
}

function RouteComponent() {
  const navigate = useNavigate()
  const {
    session,
    isPending,
    isImpersonating,
    orgReady,
    needsOrganization,
    setNeedsOrganization,
    onOrganizationCreated,
  } = useAccountBootstrap({
    onSignedOut: () => void navigate({ to: "/sign-in" }),
  })
  const userId = session?.user.id
  const { choice } = useAnalyticsConsent()

  useEffect(() => {
    if (!userId || choice !== "accepted" || isImpersonating) return
    identifyAnalyticsUser(userId)
    captureGoogleSignUpCompleted(session.user.createdAt)
  }, [userId, choice, isImpersonating, session?.user.createdAt])

  if (isPending && !session) {
    return <RoutePending />
  }

  if (!session) {
    return null
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <ImpersonationBanner />
      <div className="relative min-h-0 flex-1">
        <Outlet />
        {!orgReady && <RoutePending />}
      </div>
      <OrgSetupModal
        open={needsOrganization}
        showCloseButton={isImpersonating}
        onOpenChange={isImpersonating ? setNeedsOrganization : undefined}
        onCreated={onOrganizationCreated}
      />
    </div>
  )
}
