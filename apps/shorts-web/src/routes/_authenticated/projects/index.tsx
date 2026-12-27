import { createFileRoute } from "@tanstack/react-router"
import { StudioLayout } from "@/app/layouts"
import { ProjectsPage } from "@/pages/projects"

export const Route = createFileRoute("/_authenticated/projects/")({
  component: ProjectsRoute,
})

function ProjectsRoute() {
  return (
    <StudioLayout activeNav="Projects">
      <ProjectsPage />
    </StudioLayout>
  )
}
