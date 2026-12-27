import { createFileRoute } from "@tanstack/react-router"
import { StudioLayout } from "@/app/layouts"
import { StartProjectPage } from "@/pages/start-project"

export const Route = createFileRoute("/_authenticated/")({
  component: StartProjectRoute,
})

function StartProjectRoute() {
  return (
    <StudioLayout activeNav="Home">
      <StartProjectPage />
    </StudioLayout>
  )
}
