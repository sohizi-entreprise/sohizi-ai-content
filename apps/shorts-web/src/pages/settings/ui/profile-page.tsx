import { getInitials, useProfile } from "@sohizi/account"
import { Avatar, Button, Icon } from "@sohizi/ui-v2"
import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { ConfirmDialog } from "./confirm-dialog"
import { CardHeading, SettingsCard, SettingsLayout } from "./settings-layout"
import type { AccountOrganization } from "@sohizi/account"

const DELETE_DETAILS = [
  {
    title: "What gets deleted",
    text: "Your account and any workspace where you are the only member, including its projects and subscription.",
  },
]

function WorkspaceRow({
  org,
  active,
  switching,
  disabled,
  onSwitch,
}: {
  org: AccountOrganization
  active: boolean
  switching: boolean
  disabled: boolean
  onSwitch: () => void
}) {
  return (
    <li className="flex items-center gap-3 rounded-md border border-border-subtle bg-surface-2 px-4 py-3">
      <Avatar
        initials={getInitials(org.name).charAt(0)}
        className="size-10 text-[0.9375rem] leading-5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-[0.875rem] leading-5 font-medium">
          {org.name}
        </p>
        <p className="truncate text-[0.8125rem] leading-4.5 text-text-secondary">
          {org.slug}
        </p>
      </div>
      {active ? (
        <p className="flex shrink-0 items-center gap-1.5 text-[0.875rem] leading-5 font-medium text-text-fire">
          <Icon name="check" size={16} />
          Active
        </p>
      ) : (
        <Button
          variant="Dark"
          size="S"
          label={switching ? "Switching…" : "Switch"}
          aria-label={`Switch to ${org.name}`}
          disabled={disabled}
          onClick={onSwitch}
        />
      )}
    </li>
  )
}

export function ProfilePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const profile = useProfile({
    onDeleted: () => void navigate({ to: "/sign-in" }),
  })

  const switchTo = async (organizationId: string) => {
    await profile.switchOrganization(organizationId)
    // Projects and credits belong to the organization we just left.
    queryClient.clear()
  }

  return (
    <SettingsLayout active="profile">
      <SettingsCard className="gap-0 overflow-hidden p-0">
        <img
          src="/settings/profile-banner.jpg"
          alt=""
          className="-mb-6 h-28 w-full object-cover"
        />
        <div className="relative flex flex-wrap items-end gap-4 px-6 pb-6">
          <Avatar
            initials={getInitials(profile.user?.name)}
            className="size-20 border-[0.15625rem] text-[1.875rem] leading-10"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em]">
              {profile.user?.name || "Unnamed"}
            </p>
            <p className="truncate text-[0.875rem] leading-5.25 text-text-secondary">
              {profile.user?.email}
            </p>
          </div>
          <Button
            variant="Dark"
            lead={<Icon name="log-out" />}
            label={profile.signingOut ? "Signing out…" : "Sign out"}
            disabled={profile.signingOut}
            onClick={() => void profile.signOut()}
          />
        </div>
      </SettingsCard>

      <SettingsCard>
        <CardHeading
          title="Organization"
          description="Workspaces you belong to"
        />
        {profile.loadingOrgs ? (
          <p
            role="status"
            className="text-[0.875rem] leading-5.25 text-text-secondary"
          >
            Loading organizations…
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {profile.orgs.map((org) => (
              <WorkspaceRow
                key={org.id}
                org={org}
                active={org.id === profile.activeOrganizationId}
                switching={profile.switchingId === org.id}
                disabled={profile.switchingId !== null}
                onSwitch={() => void switchTo(org.id)}
              />
            ))}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 sm:flex-nowrap">
          <CardHeading
            title="Delete account"
            description="Permanently delete your account and any workspace where you are the only member."
          />
          <Button
            variant="Danger"
            label={profile.deleting ? "Deleting…" : "Delete account"}
            disabled={profile.deleting || profile.isImpersonating}
            onClick={() => setDeleteOpen(true)}
          />
        </div>
        {profile.deleteError ? (
          <p
            role="alert"
            className="text-[0.8125rem] leading-4.5 text-status-danger"
          >
            {profile.deleteError}
          </p>
        ) : null}
      </SettingsCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete your account?"
        description="This cannot be undone."
        details={DELETE_DETAILS}
        dismissLabel="Keep account"
        confirmLabel="Delete account"
        confirmVariant="Danger"
        onDismiss={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false)
          void profile.deleteAccount({ confirmed: true })
        }}
      />
    </SettingsLayout>
  )
}
