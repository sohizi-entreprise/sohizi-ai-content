import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { Badge } from "@sohizi/ui/badge"
import { Button } from "@sohizi/ui/button"
import { Spinner } from "@sohizi/ui/spinner"
import { Input } from "@sohizi/ui/input"
import { Label } from "@sohizi/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@sohizi/ui/card"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@sohizi/ui/input-otp"
import { emailOtp, signIn, signUp } from "@/lib/auth-client"
import { getPublicEnv } from "@/lib/public-env"

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
})

type PromoInfo = {
  code: string
  credits: number
  description: string
}

function SignUpPage() {
  const [acceptingUsers, setAcceptingUsers] = useState(false)
  const [gateError, setGateError] = useState(false)
  const [promoInfo, setPromoInfo] = useState<PromoInfo | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)

  const checkLaunchGate = async () => {
    setGateError(false)
    try {
      const searchParams = new URLSearchParams(window.location.search)
      const promoCode = searchParams.get("promo")?.trim() || null

      if (promoCode) {
        const promoRes = await fetch(
          `/api/promo-links/${encodeURIComponent(promoCode)}`,
          { credentials: "include" },
        )
        if (promoRes.ok) {
          const data = (await promoRes.json()) as PromoInfo
          setPromoInfo(data)
          setPromoError(null)
          setAcceptingUsers(true)
          return
        }
        setPromoInfo(null)
        setPromoError("This promo link is invalid or has expired.")
      }

      const response = await fetch("/api/feature-flags/ACCEPT_USERS")
      if (!response.ok) throw new Error("Unable to check launch status")
      const result = (await response.json()) as { enable: boolean }
      if (result.enable === true) {
        setAcceptingUsers(true)
      } else {
        window.location.replace(
          `${getPublicEnv().siteUrl.replace(/\/$/, "")}/?waitlist=1`,
        )
      }
    } catch {
      setGateError(true)
    }
  }

  useEffect(() => {
    void checkLaunchGate()
  }, [])

  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [otp, setOtp] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<"form" | "otp">("form")
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setLoading(true)

    captureAnalyticsEvent("signup_started", { method: "email" })
    const { error: signUpError } = await signUp.email(
      {
        name,
        email,
        password,
        type: "user",
      },
      promoInfo
        ? {
            headers: {
              "x-promo-code": promoInfo.code,
            },
          }
        : undefined,
    )

    if (signUpError) {
      setError(signUpError.message || "Failed to create account")
      setLoading(false)
      return
    }

    setStep("otp")
    setLoading(false)
  }

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return
    setError("")
    setLoading(true)

    const { error: verifyError } = await emailOtp.verifyEmail({ email, otp })

    if (verifyError) {
      setError(verifyError.message || "Invalid code. Please try again.")
      setLoading(false)
      return
    }

    const { error: signInError } = await signIn.email({ email, password })

    if (signInError) {
      setError(
        signInError.message || "Verification succeeded but sign-in failed.",
      )
      setLoading(false)
      return
    }

    captureAnalyticsEvent("signup_completed", { method: "email" })
    navigate({ to: "/" })
  }

  const handleResend = async () => {
    setResending(true)
    setResent(false)
    setError("")

    const { error: resendError } = await emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    })

    if (resendError) {
      setError(resendError.message || "Failed to resend code.")
    } else {
      setResent(true)
    }

    setResending(false)
  }

  const handleGoogleSignUp = async () => {
    captureAnalyticsEvent("signup_started", { method: "google" })
    sessionStorage.setItem("sohizi_google_signup_pending", "1")
    await signIn.social({
      provider: "google",
      callbackURL: window.location.origin + "/",
      errorCallbackURL: window.location.origin + "/auth-error",
    })
  }

  if (!acceptingUsers) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        {gateError ? (
          <div className="space-y-3 text-center">
            <p>We couldn’t check launch status. Please try again.</p>
            <Button onClick={() => void checkLaunchGate()}>Retry</Button>
          </div>
        ) : (
          <p>Checking launch status…</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          {promoInfo && (
            <div className="mb-2 flex justify-center">
              <Badge variant="secondary">
                Includes {promoInfo.credits.toLocaleString()} free credits
              </Badge>
            </div>
          )}
          <CardTitle className="text-2xl">
            {step === "form" ? "Create Account" : "Verify your email"}
          </CardTitle>
          <CardDescription>
            {step === "form" ? (
              "Get started with Sohizi"
            ) : (
              <>
                We sent a 6-digit code to{" "}
                <span className="font-medium text-foreground">{email}</span>
              </>
            )}
          </CardDescription>
          {promoError && step === "form" && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {promoError}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {step === "form" ? (
            <>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleGoogleSignUp}
              >
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                Continue with Google
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    or continue with email
                  </span>
                </div>
              </div>

              <form onSubmit={handleEmailSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      const next = e.target.value
                      setPassword(next)
                      if (
                        error === "Passwords do not match." &&
                        next === confirmPassword
                      ) {
                        setError("")
                      }
                    }}
                    required
                    minLength={8}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm Password</Label>
                  <Input
                    id="confirm-password"
                    name="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => {
                      const next = e.target.value
                      setConfirmPassword(next)
                      if (
                        error === "Passwords do not match." &&
                        password === next
                      ) {
                        setError("")
                      }
                    }}
                    aria-invalid={
                      error === "Passwords do not match." ? true : undefined
                    }
                    aria-describedby={error ? "sign-up-form-error" : undefined}
                    required
                    minLength={8}
                  />
                </div>

                {error && (
                  <p
                    id="sign-up-form-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Spinner />}
                  {loading ? "Creating account..." : "Create Account"}
                </Button>
              </form>
            </>
          ) : (
            <div className="space-y-6">
              <div className="flex justify-center">
                <InputOTP
                  maxLength={6}
                  value={otp}
                  onChange={setOtp}
                  onComplete={handleVerifyOtp}
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>

              {error && (
                <p className="text-sm text-destructive text-center">{error}</p>
              )}

              {resent && (
                <p className="text-sm text-muted-foreground text-center">
                  A new code has been sent to your email.
                </p>
              )}

              <Button
                className="w-full"
                onClick={handleVerifyOtp}
                disabled={otp.length !== 6 || loading}
              >
                {loading && <Spinner />}
                {loading ? "Verifying..." : "Verify Email"}
              </Button>

              <div className="text-center">
                <Button
                  variant="link"
                  className="text-sm"
                  onClick={handleResend}
                  disabled={resending}
                >
                  {resending ? "Sending..." : "Didn't receive a code? Resend"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              to="/sign-in"
              className="text-primary underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}
