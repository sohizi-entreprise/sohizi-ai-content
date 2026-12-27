import { Link, createFileRoute, useSearch } from "@tanstack/react-router"
import { useEffect } from "react"
import { Button } from "@sohizi/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@sohizi/ui/card"
import { getAuthErrorInfo } from "@sohizi/account"
import { logBrowserSentryWarning } from "@/lib/sentry-client"

export const Route = createFileRoute("/auth-error")({
  validateSearch: (search: Record<string, unknown>) => ({
    error: (search.error as string) || "unknown",
  }),
  component: AuthErrorPage,
})

function AuthErrorPage() {
  const { error } = useSearch({ from: "/auth-error" })
  const errorInfo = getAuthErrorInfo(error)

  useEffect(() => {
    logBrowserSentryWarning("User redirected to /auth-error", {
      feature: "auth",
      error_code: error,
    })
  }, [error])

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{errorInfo.title}</CardTitle>
          <CardDescription>{errorInfo.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {error !== "unknown" && (
            <p className="text-center text-xs text-muted-foreground">
              Error code: {error}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          <Button asChild className="w-full">
            <Link to="/sign-in">Try Again</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/">Back to Home</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
