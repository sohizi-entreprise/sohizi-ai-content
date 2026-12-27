import { createFileRoute } from "@tanstack/react-router"
import { AuthErrorPage } from "@/pages/auth"

export const Route = createFileRoute("/auth-error")({
  validateSearch: (search: Record<string, unknown>) => ({
    error: typeof search.error === "string" ? search.error : "unknown",
  }),
  component: AuthErrorRoute,
})

function AuthErrorRoute() {
  const { error } = Route.useSearch()
  return <AuthErrorPage error={error} />
}
