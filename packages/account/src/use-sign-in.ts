import { useEffect, useRef, useState } from "react"
import { emailOtp, signIn } from "./auth-client"
import {
  fetchPromo,
  pendingPromoCode,
  promoCodeFromUrl,
  promoRequestOptions,
} from "./promo"
import type { PromoInfo } from "./promo"
import type { AuthWarningHandler } from "./warning"

export type SignInStep =
  "form" | "verify-otp" | "forgot-email" | "forgot-otp" | "forgot-new-password"

type FormEvent = { preventDefault: () => void }

export const OTP_LENGTH = 6
export const MIN_PASSWORD_LENGTH = 8

export function useSignIn({
  onSignedIn,
  onWarning,
}: {
  onSignedIn: () => void
  onWarning?: AuthWarningHandler
}) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [otp, setOtp] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<SignInStep>("form")
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [promoInfo, setPromoInfo] = useState<PromoInfo | null>(null)
  const otpSubmittingRef = useRef(false)

  useEffect(() => {
    const promoCode = promoCodeFromUrl() ?? pendingPromoCode()
    if (!promoCode) return
    void fetchPromo(promoCode)
      .then(({ promo }) => {
        if (promo) setPromoInfo(promo)
      })
      .catch(() => undefined)
  }, [])

  const requestOptions = promoRequestOptions(promoInfo)

  const warn = (message: string, code: string | undefined, extra = {}) =>
    onWarning?.(message, {
      feature: "auth",
      error_code: code ?? "unknown",
      ...extra,
    })

  const submitEmailSignIn = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const { error: signInError } = await signIn.email(
      { email, password },
      requestOptions,
    )

    if (signInError) {
      if (signInError.code === "EMAIL_NOT_VERIFIED") {
        await emailOtp.sendVerificationOtp({
          email,
          type: "email-verification",
        })
        setStep("verify-otp")
      } else {
        warn("Email sign-in failed", signInError.code)
        setError(signInError.message || "Failed to sign in")
      }
      setLoading(false)
      return
    }

    onSignedIn()
  }

  const verifyEmailCode = async (code: string) => {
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
        warn("Sign-in email verification OTP failed", verifyError.code)
        setError(verifyError.message || "Invalid code. Please try again.")
        return
      }

      const { error: signInError } = await signIn.email(
        { email, password },
        requestOptions,
      )
      if (signInError) {
        warn("Sign-in after email verification failed", signInError.code)
        setError(
          signInError.message || "Verification succeeded but sign-in failed.",
        )
        return
      }

      onSignedIn()
    } finally {
      otpSubmittingRef.current = false
      setLoading(false)
    }
  }

  const sendResetCode = async (e: FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    const { error: sendError } = await emailOtp.sendVerificationOtp({
      email,
      type: "forget-password",
    })

    if (sendError) {
      warn("Send password reset OTP failed", sendError.code)
      setError(sendError.message || "Failed to send reset code.")
      setLoading(false)
      return
    }

    setOtp("")
    setStep("forgot-otp")
    setLoading(false)
  }

  const verifyResetCode = async (code: string) => {
    if (code.length !== OTP_LENGTH || otpSubmittingRef.current) return
    otpSubmittingRef.current = true
    setError("")
    setLoading(true)

    try {
      const { error: checkError } = await emailOtp.checkVerificationOtp({
        email,
        otp: code,
        type: "forget-password",
      })
      if (checkError) {
        warn("Password reset OTP check failed", checkError.code)
        setError(checkError.message || "Invalid code. Please try again.")
        return
      }
      setOtp(code)
      setStep("forgot-new-password")
    } finally {
      otpSubmittingRef.current = false
      setLoading(false)
    }
  }

  /** The code screen is shared by both flows, so this picks the right check. */
  const verifyCode = (code = otp) =>
    step === "verify-otp" ? verifyEmailCode(code) : verifyResetCode(code)

  const submitNewPassword = async (e: FormEvent) => {
    e.preventDefault()
    setError("")

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError("Password must be at least 8 characters.")
      return
    }

    setLoading(true)

    const { error: resetError } = await emailOtp.resetPassword({
      email,
      otp,
      password: newPassword,
    })
    if (resetError) {
      warn("Password reset with OTP failed", resetError.code)
      setError(resetError.message || "Failed to reset password.")
      setLoading(false)
      return
    }

    const { error: signInError } = await signIn.email(
      { email, password: newPassword },
      requestOptions,
    )
    if (!signInError) {
      onSignedIn()
      return
    }

    setPassword("")
    setOtp("")
    setNewPassword("")
    setConfirmPassword("")
    setStep("form")
    setLoading(false)
  }

  const resendCode = async () => {
    const type =
      step === "verify-otp" ? "email-verification" : "forget-password"
    setResending(true)
    setResent(false)
    setError("")

    const { error: resendError } = await emailOtp.sendVerificationOtp({
      email,
      type,
    })
    if (resendError) {
      warn("Resend OTP on sign-in failed", resendError.code, { otp_type: type })
      setError(resendError.message || "Failed to resend code.")
    } else {
      setResent(true)
    }
    setResending(false)
  }

  const signInWithGoogle = async () => {
    await signIn.social(
      {
        provider: "google",
        callbackURL: window.location.origin + "/",
        errorCallbackURL: window.location.origin + "/auth-error",
      },
      requestOptions,
    )
  }

  const startPasswordReset = () => {
    setError("")
    setStep("forgot-email")
  }

  const goBack = () => {
    setError("")
    setResent(false)
    setOtp("")
    setNewPassword("")
    setConfirmPassword("")
    setStep("form")
  }

  return {
    step,
    email,
    setEmail,
    password,
    setPassword,
    otp,
    setOtp,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    error,
    loading,
    resending,
    resent,
    promoInfo,
    submitEmailSignIn,
    verifyCode,
    sendResetCode,
    submitNewPassword,
    resendCode,
    signInWithGoogle,
    startPasswordReset,
    goBack,
  }
}
