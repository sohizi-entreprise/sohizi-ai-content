import { getAuthErrorInfo } from "@sohizi/account"
import { Button } from "@sohizi/ui-v2"
import { useNavigate } from "@tanstack/react-router"
import { AuthLayout } from "./auth-layout"

export function AuthErrorPage({ error }: { error: string }) {
  const navigate = useNavigate()
  const info = getAuthErrorInfo(error)

  return (
    <AuthLayout title={info.title} description={info.description}>
      {error !== "unknown" ? (
        <p className="text-[0.8125rem] leading-4.5 text-text-tertiary">
          Error code: {error}
        </p>
      ) : null}
      <Button
        size="L"
        className="w-full"
        label="Try again"
        onClick={() => void navigate({ to: "/sign-in" })}
      />
    </AuthLayout>
  )
}
