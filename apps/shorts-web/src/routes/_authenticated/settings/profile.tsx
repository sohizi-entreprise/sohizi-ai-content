import { createFileRoute } from "@tanstack/react-router"
import { StudioLayout } from "@/app/layouts"
import { ProfilePage } from "@/pages/settings"

export const Route = createFileRoute("/_authenticated/settings/profile")({
  component: ProfilePageRoute,
})

function ProfilePageRoute() {
  return (
    <StudioLayout activeNav="Settings">
      <ProfilePage />
    </StudioLayout>
  )
}
