import { Outlet, createFileRoute } from "@tanstack/react-router"
import { AuthenticatedLayout } from "@/app/layouts"

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedRoute,
})

function AuthenticatedRoute() {
  return (
    <AuthenticatedLayout>
      <Outlet />
    </AuthenticatedLayout>
  )
}
