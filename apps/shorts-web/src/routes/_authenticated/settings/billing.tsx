import { createFileRoute } from "@tanstack/react-router"
import { StudioLayout } from "@/app/layouts"
import { BillingPage } from "@/pages/settings"

export const Route = createFileRoute("/_authenticated/settings/billing")({
  component: BillingPageRoute,
})

function BillingPageRoute() {
  return (
    <StudioLayout activeNav="Settings">
      <BillingPage />
    </StudioLayout>
  )
}
