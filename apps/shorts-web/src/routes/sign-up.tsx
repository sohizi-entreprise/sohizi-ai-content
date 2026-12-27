import { createFileRoute } from "@tanstack/react-router"
import { SignUpPage } from "@/pages/auth"

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
})
