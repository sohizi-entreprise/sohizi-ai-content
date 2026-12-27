import { MIN_PASSWORD_LENGTH, useSignUp } from "@sohizi/account"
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

function SignInLine() {
  return (
    <FooterLine>
      Already have an account?
      <Link to="/sign-in" className={LINK_CLASS}>
        Sign in
      </Link>
    </FooterLine>
  )
}

export function SignUpPage() {
  const navigate = useNavigate()
  const form = useSignUp({ onSignedIn: () => void navigate({ to: "/" }) })

  if (form.gate === "checking") {
    return <AuthLayout title="Create an account" description="One moment…" />
  }

  if (form.gate === "waitlist") {
    return (
      <AuthLayout
        title="We’re not open yet"
        description="New accounts are closed for now. If you have a promo link, open it to sign up."
      >
        <FormError>{form.promoError}</FormError>
        <SignInLine />
      </AuthLayout>
    )
  }

  if (form.gate === "error") {
    return (
      <AuthLayout
        title="Create an account"
        description="We couldn’t check whether new accounts are open."
      >
        <Button
          size="L"
          className="w-full"
          label="Try again"
          onClick={() => void form.checkGate()}
        />
        <SignInLine />
      </AuthLayout>
    )
  }

  if (form.step === "otp") {
    return (
      <AuthLayout
        title="Check your email"
        description={`We sent a 6-digit code to ${form.email}.`}
      >
        <CodeForm
          code={form.otp}
          onCodeChange={form.setOtp}
          onSubmit={(code) => void form.verifyCode(code)}
          onResend={() => void form.resendCode()}
          error={form.error}
          loading={form.loading}
          resending={form.resending}
          resent={form.resent}
        />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create an account"
      description="Start directing your first story."
    >
      <PromoNote credits={form.promoInfo?.credits} />
      <FormError>{form.promoError}</FormError>
      <GoogleButton onClick={() => void form.signUpWithGoogle()} />
      <EmailDivider />
      <form
        onSubmit={(event) => void form.submitEmailSignUp(event)}
        className="flex flex-col gap-4"
      >
        <Input
          label="Name"
          name="name"
          autoComplete="name"
          placeholder="Your name"
          required
          wrapperClassName="w-full"
          value={form.name}
          onChange={(event) => form.setName(event.target.value)}
        />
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
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          wrapperClassName="w-full"
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
        />
        <Input
          label="Confirm password"
          name="confirm-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          state={form.passwordsMismatch ? "Error" : undefined}
          aria-invalid={form.passwordsMismatch || undefined}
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
          label={form.loading ? "Creating account…" : "Create account"}
        />
      </form>
      <SignInLine />
    </AuthLayout>
  )
}
