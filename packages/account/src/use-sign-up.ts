import { captureAnalyticsEvent } from "@sohizi/analytics/browser"
import { useEffect, useRef, useState } from "react"
import { emailOtp, signIn, signUp } from "./auth-client"
import { GOOGLE_SIGNUP_PENDING_KEY } from "./use-account-bootstrap"
import {
  PENDING_PROMO_STORAGE_KEY,
  claimPromo,
  fetchPromo,
  promoCodeFromUrl,
  promoRequestOptions,
} from "./promo"
import { OTP_LENGTH } from "./use-sign-in"
import type { PromoInfo } from "./promo"
import type { AuthWarningHandler } from "./warning"

export type SignUpGate = "checking" | "open" | "waitlist" | "error"

const PASSWORD_MISMATCH = "Passwords do not match."

export function useSignUp({
  onSignedIn,
  onWaitlist,
  onWarning,
}: {
  onSignedIn: () => void
  /** Called when new accounts are closed. */
  onWaitlist?: () => void
  onWarning?: AuthWarningHandler
}) {
  const [gate, setGate] = useState<SignUpGate>("checking")
  const [promoInfo, setPromoInfo] = useState<PromoInfo | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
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
  const otpSubmittingRef = useRef(false)

  const warn = (message: string, code: string | undefined, extra = {}) =>
    onWarning?.(message, {
      feature: "auth",
      error_code: code ?? "unknown",
      ...extra,
    })

  const checkGate = async () => {
    setGate("checking")
    try {
      const promoCode = promoCodeFromUrl()
      if (promoCode) {
        const result = await fetchPromo(promoCode)
        if (result.promo) {
          setPromoInfo(result.promo)
          setPromoError(null)
          setGate("open")
          return
        }
        sessionStorage.removeItem(PENDING_PROMO_STORAGE_KEY)
        setPromoInfo(null)
        setPromoError("This promo link is invalid or has expired.")
        onWarning?.("Invalid or expired promo link on sign-up", {
          feature: "promo_links",
          promo_code: promoCode,
          status: result.status,
        })
      }

      const response = await fetch("/api/feature-flags/ACCEPT_USERS")
      if (!response.ok) throw new Error("Unable to check launch status")
      const result = (await response.json()) as { enable: boolean }
      if (result.enable) {
        setGate("open")
        return
      }
      setGate("waitlist")
      onWaitlist?.()
    } catch {
      setGate("error")
    }
  }

  useEffect(() => {
    void checkGate()
  }, [])

  const requestOptions = promoRequestOptions(promoInfo)
  const hasPromo = { has_promo: Boolean(promoInfo) }

  const submitEmailSignUp = async (e: { preventDefault: () => void }) => {
    e.preventDefault()
    setError("")
    if (password !== confirmPassword) {
      setError(PASSWORD_MISMATCH)
      return
    }

    setLoading(true)
    captureAnalyticsEvent("signup_started", { method: "email" })
    const { error: signUpError } = await signUp.email(
      { name, email, password },
      requestOptions,
    )
    if (signUpError) {
      warn("Email sign-up failed", signUpError.code, hasPromo)
      setError(signUpError.message || "Failed to create account")
      setLoading(false)
      return
    }

    setStep("otp")
    setLoading(false)
  }

  const verifyCode = async (code = otp) => {
    if (code.length !== OTP_LENGTH || otpSubmittingRef.current) return
    otpSubmittingRef.current = true
    setError("")
    setLoading(true)

    try {
      const { error: verifyError } = await emailOtp.verifyEmail(
        { email, otp: code },
        requestOptions,
      )
      if (verifyError) {
        warn("Sign-up OTP verification failed", verifyError.code, hasPromo)
        setError(verifyError.message || "Invalid code. Please try again.")
        return
      }

      const { error: signInError } = await signIn.email(
        { email, password },
        requestOptions,
      )
      if (signInError) {
        warn(
          "Sign-in after email verification failed",
          signInError.code,
          hasPromo,
        )
        setError(
          signInError.message ||
            "Your email is verified, but we couldn't sign you in with that password. If you originally joined with Google, click 'Continue with Google' or reset your password on the Sign In page.",
        )
        return
      }

      if (promoInfo) await claimPromo(promoInfo.code)
      captureAnalyticsEvent("signup_completed", { method: "email" })
      onSignedIn()
    } finally {
      otpSubmittingRef.current = false
      setLoading(false)
    }
  }

  const resendCode = async () => {
    setResending(true)
    setResent(false)
    setError("")
    const { error: resendError } = await emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    })
    if (resendError) {
      warn("Resend sign-up verification OTP failed", resendError.code)
      setError(resendError.message || "Failed to resend code.")
    } else {
      setResent(true)
    }
    setResending(false)
  }

  const signUpWithGoogle = async () => {
    captureAnalyticsEvent("signup_started", { method: "google" })
    sessionStorage.setItem(GOOGLE_SIGNUP_PENDING_KEY, "1")
    if (promoInfo) {
      sessionStorage.setItem(PENDING_PROMO_STORAGE_KEY, promoInfo.code)
    }
    await signIn.social(
      {
        provider: "google",
        callbackURL: window.location.origin + "/",
        errorCallbackURL: window.location.origin + "/auth-error",
      },
      requestOptions,
    )
  }

  const clearMismatch = (first: string, second: string) => {
    if (error === PASSWORD_MISMATCH && first === second) setError("")
  }

  return {
    gate,
    checkGate,
    promoInfo,
    promoError,
    step,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword: (next: string) => {
      setPassword(next)
      clearMismatch(next, confirmPassword)
    },
    confirmPassword,
    setConfirmPassword: (next: string) => {
      setConfirmPassword(next)
      clearMismatch(password, next)
    },
    passwordsMismatch: error === PASSWORD_MISMATCH,
    otp,
    setOtp,
    error,
    loading,
    resending,
    resent,
    submitEmailSignUp,
    verifyCode,
    resendCode,
    signUpWithGoogle,
  }
}
