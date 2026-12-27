import { resetAnalyticsUser } from "@sohizi/analytics/browser"
import { useEffect, useState } from "react"
import {
  authClient,
  exitImpersonationOrSignOut,
  organization,
  useSession,
} from "./auth-client"

export type AccountOrganization = {
  id: string
  name: string
  slug: string
}

const DELETE_WARNING =
  "Delete your account? This permanently deletes your account and any workspace where you are the only member, including its projects and subscription. This cannot be undone."

export function useProfile({ onDeleted }: { onDeleted: () => void }) {
  const { data: session, refetch } = useSession()
  const [signingOut, setSigningOut] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [orgs, setOrgs] = useState<Array<AccountOrganization>>([])
  const [loadingOrgs, setLoadingOrgs] = useState(true)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const isImpersonating = Boolean(session?.session.impersonatedBy)

  useEffect(() => {
    void organization.list().then(({ data }) => {
      setOrgs(data ?? [])
      setLoadingOrgs(false)
    })
  }, [])

  const switchOrganization = async (organizationId: string) => {
    setSwitchingId(organizationId)
    await organization.setActive({ organizationId })
    await refetch()
    setSwitchingId(null)
  }

  const signOut = async () => {
    setSigningOut(true)
    await exitImpersonationOrSignOut(isImpersonating)
  }

  /** Pass `confirmed` when the app already asked in its own dialog. */
  const deleteAccount = async ({ confirmed = false } = {}) => {
    if (!confirmed && !window.confirm(DELETE_WARNING)) return
    setDeleting(true)
    setDeleteError(null)
    const { error } = await authClient.deleteUser()
    if (error) {
      setDeleteError(error.message || "Could not delete your account.")
      setDeleting(false)
      return
    }
    resetAnalyticsUser()
    onDeleted()
  }

  return {
    user: session?.user,
    activeOrganizationId: session?.session.activeOrganizationId,
    isImpersonating,
    orgs,
    loadingOrgs,
    switchingId,
    switchOrganization,
    signingOut,
    signOut,
    deleting,
    deleteError,
    deleteAccount,
  }
}
