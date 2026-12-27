import { MIN_PASSWORD_LENGTH, useSignIn } from "@sohizi/account"
import { Button, Input } from "@sohizi/ui-v2"
import { Link, useNavigate } from "@tanstack/react-router"
import { AuthLayout } from "./auth-layout"
import {
  CodeForm,
  EmailDivider,
  FooterLine,
  FormError,
  GoogleButton,
  LINK_CLASS,
  PromoNote,
} from "./auth-form-parts"
import type { SignInStep } from "@sohizi/account"

const TITLES: Record<SignInStep, string> = {
  form: "Welcome back",
  "verify-otp": "Check your email",
  "forgot-email": "Forgot password?",
  "forgot-otp": "Check your email",
  "forgot-new-password": "Set a new password",
}

export function SignInPage() {
  const navigate = useNavigate()
  const form = useSignIn({ onSignedIn: () => void navigate({ to: "/" }) })
  const codeSent = `We sent a 6-digit code to ${form.email}.`
  const descriptions: Record<SignInStep, string> = {
    form: "Pick up where you left off.",
    "verify-otp": codeSent,
    "forgot-email": "Enter your email and we’ll send you a reset code.",
    "forgot-otp": codeSent,
    "forgot-new-password": `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  }

  return (
    <AuthLayout title={TITLES[form.step]} description={descriptions[form.step]}>
      {form.step === "form" ? (
        <>
          <PromoNote credits={form.promoInfo?.credits} />
          <GoogleButton onClick={() => void form.signInWithGoogle()} />
          <EmailDivider />
          <form
            onSubmit={(event) => void form.submitEmailSignIn(event)}
            className="flex flex-col gap-4"
          >
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              placeholder="you@studio.com"
              required
              wrapperClassName="w-full"
              value={form.email}
              onChange={(event) => form.setEmail(event.target.value)}
            />
            <div className="flex flex-col gap-2">
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••"
                required
                wrapperClassName="w-full"
                value={form.password}
                onChange={(event) => form.setPassword(event.target.value)}
              />
              <button
                type="button"
                className={`${LINK_CLASS} self-end`}
                onClick={form.startPasswordReset}
              >
                Forgot password?
              </button>
            </div>
            <FormError>{form.error}</FormError>
            <Button
              type="submit"
              size="L"
              className="w-full"
              disabled={form.loading}
              label={form.loading ? "Signing in…" : "Sign in"}
            />
          </form>
          <FooterLine>
            New to Sohizi Lab?
            <Link to="/sign-up" className={LINK_CLASS}>
              Create an account
            </Link>
          </FooterLine>
        </>
      ) : null}

      {form.step === "verify-otp" || form.step === "forgot-otp" ? (
        <CodeForm
          code={form.otp}
          onCodeChange={form.setOtp}
          onSubmit={(code) => void form.verifyCode(code)}
          onResend={() => void form.resendCode()}
          onBack={form.goBack}
          error={form.error}
          loading={form.loading}
          resending={form.resending}
          resent={form.resent}
        />
      ) : null}

      {form.step === "forgot-email" ? (
        <form
          onSubmit={(event) => void form.sendResetCode(event)}
          className="flex flex-col gap-4"
        >
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            placeholder="you@studio.com"
            required
            autoFocus
            wrapperClassName="w-full"
            value={form.email}
            onChange={(event) => form.setEmail(event.target.value)}
          />
          <FormError>{form.error}</FormError>
          <Button
            type="submit"
            size="L"
            className="w-full"
            disabled={form.loading}
            label={form.loading ? "Sending…" : "Send reset code"}
          />
          <FooterLine>
            <button type="button" className={LINK_CLASS} onClick={form.goBack}>
              Back to sign in
            </button>
          </FooterLine>
        </form>
      ) : null}

      {form.step === "forgot-new-password" ? (
        <form
          onSubmit={(event) => void form.submitNewPassword(event)}
          className="flex flex-col gap-4"
        >
          <Input
            label="New password"
            name="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoFocus
            wrapperClassName="w-full"
            value={form.newPassword}
            onChange={(event) => form.setNewPassword(event.target.value)}
          />
          <Input
            label="Confirm password"
            name="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            wrapperClassName="w-full"
            value={form.confirmPassword}
            onChange={(event) => form.setConfirmPassword(event.target.value)}
          />
          <FormError>{form.error}</FormError>
          <Button
            type="submit"
            size="L"
            className="w-full"
            disabled={form.loading}
            label={form.loading ? "Saving…" : "Save password"}
          />
        </form>
      ) : null}
    </AuthLayout>
  )
}
