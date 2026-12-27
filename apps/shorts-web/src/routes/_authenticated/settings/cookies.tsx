import { createFileRoute } from "@tanstack/react-router"
import { StudioLayout } from "@/app/layouts"
import { CookiesPage } from "@/pages/settings"

export const Route = createFileRoute("/_authenticated/settings/cookies")({
  component: CookiesPageRoute,
})

function CookiesPageRoute() {
  return (
    <StudioLayout activeNav="Settings">
      <CookiesPage />
    </StudioLayout>
  )
}
