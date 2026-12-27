import { createFileRoute } from "@tanstack/react-router"
import { ProjectEditorPage } from "@/pages/project-editor"

export const Route = createFileRoute("/_authenticated/projects/$projectId")({
  ssr: false,
  component: ProjectEditorRoute,
})

function ProjectEditorRoute() {
  const { projectId } = Route.useParams()
  return <ProjectEditorPage projectId={projectId} />
}
