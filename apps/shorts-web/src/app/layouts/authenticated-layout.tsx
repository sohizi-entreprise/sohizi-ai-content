import {
  exitImpersonationOrSignOut,
  useAccountBootstrap,
  useCreateOrganization,
} from "@sohizi/account"
import { Button, Dialog, Input, LogoMark } from "@sohizi/ui-v2"
import { useNavigate } from "@tanstack/react-router"

function OrganizationDialog({
  onCreated,
}: {
  onCreated: () => void | Promise<void>
}) {
  const form = useCreateOrganization({ onCreated })
  return (
    <Dialog
      open
      closedby="none"
      aria-labelledby="organization-dialog-title"
      className="max-w-105"
    >
      <form
        onSubmit={(event) => void form.submit(event)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="organization-dialog-title"
            className="text-[1.25rem] leading-6.5 font-medium tracking-[-0.015rem]"
          >
            Name your organization
          </h2>
          <p className="text-[0.875rem] leading-5.25 text-text-secondary">
            Your projects and credits live here.
          </p>
        </div>
        <Input
          label="Organization name"
          name="organization"
          placeholder="My studio"
          required
          data-autofocus
          wrapperClassName="w-full"
          value={form.name}
          errorText={form.error || undefined}
          onChange={(event) => form.setName(event.target.value)}
        />
        <Button
          type="submit"
          className="w-full"
          disabled={form.loading || !form.name.trim()}
          label={form.loading ? "Creating…" : "Continue"}
        />
      </form>
    </Dialog>
  )
}

function LoadingScreen() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex h-screen items-center justify-center bg-bg-void"
    >
      <LogoMark style="Fire" size={40} className="animate-pulse" />
    </div>
  )
}

/** Shows its children only to signed-in people with an active organization. */
export function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const navigate = useNavigate()
  const account = useAccountBootstrap({
    onSignedOut: () => void navigate({ to: "/sign-in" }),
  })

  if (account.needsOrganization) {
    return (
      <>
        <LoadingScreen />
        <OrganizationDialog onCreated={account.onOrganizationCreated} />
      </>
    )
  }
  if (!account.session?.session.activeOrganizationId) return <LoadingScreen />

  return (
    <>
      {account.isImpersonating ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-border-fire bg-surface-fire py-1.5 pr-1.5 pl-4 text-[0.8125rem] leading-4.5 text-text-fire"
        >
          Viewing as {account.session.user.name || account.session.user.email}
          <Button
            variant="Light"
            size="S"
            label="Stop"
            onClick={() => void exitImpersonationOrSignOut(true, "/")}
          />
        </div>
      ) : null}
      {children}
    </>
  )
}
