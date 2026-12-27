import { OTP_LENGTH } from "@sohizi/account"
import { Button, Input } from "@sohizi/ui-v2"

export const LINK_CLASS =
  "cursor-pointer rounded-xs text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-fire outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-fire disabled:cursor-default disabled:text-text-disabled disabled:no-underline"

export function GoogleButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border border-border-subtle bg-surface-2 text-[0.875rem] leading-5 font-medium text-text-primary transition-colors hover:border-border-strong hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire"
    >
      <img src="/auth/google.svg" alt="" width={18} height={18} />
      Continue with Google
    </button>
  )
}

export function EmailDivider() {
  return (
    <div className="flex items-center gap-3 text-[0.8125rem] leading-4.5 text-text-tertiary">
      <span className="h-px flex-1 bg-surface-selected" />
      or use email
      <span className="h-px flex-1 bg-surface-selected" />
    </div>
  )
}

export function FormError({ children }: { children?: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="text-[0.8125rem] leading-4.5 text-status-danger">
      {children}
    </p>
  )
}

export function FooterLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] leading-4.5 text-text-secondary">
      {children}
    </p>
  )
}

export function PromoNote({ credits }: { credits: number | undefined }) {
  if (credits === undefined) return null
  return (
    <p className="rounded-md bg-surface-fire px-3.5 py-2.5 text-[0.8125rem] leading-4.5 text-text-fire">
      Includes {credits.toLocaleString("en-US")} free credits
    </p>
  )
}

/** The six-digit email code, used to confirm an email or reset a password. */
export function CodeForm({
  code,
  onCodeChange,
  onSubmit,
  onResend,
  onBack,
  error,
  loading,
  resending,
  resent,
}: {
  code: string
  onCodeChange: (code: string) => void
  onSubmit: (code: string) => void
  onResend: () => void
  onBack?: () => void
  error: string
  loading: boolean
  resending: boolean
  resent: boolean
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(code)
      }}
    >
      <Input
        label="Code"
        name="one-time-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        maxLength={OTP_LENGTH}
        value={code}
        autoFocus
        state={error ? "Error" : undefined}
        wrapperClassName="w-full"
        onChange={(event) => {
          const next = event.target.value.replace(/\D/g, "")
          onCodeChange(next)
          if (next.length === OTP_LENGTH) onSubmit(next)
        }}
      />
      <FormError>{error}</FormError>
      {resent ? (
        <p
          role="status"
          className="text-[0.8125rem] leading-4.5 text-text-secondary"
        >
          A new code has been sent to your email.
        </p>
      ) : null}
      <Button
        type="submit"
        size="L"
        className="w-full"
        disabled={code.length !== OTP_LENGTH || loading}
        label={loading ? "Checking…" : "Verify code"}
      />
      <FooterLine>
        No code?
        <button
          type="button"
          className={LINK_CLASS}
          disabled={resending}
          onClick={onResend}
        >
          {resending ? "Sending…" : "Send a new one"}
        </button>
        {onBack ? (
          <>
            <span aria-hidden>·</span>
            <button type="button" className={LINK_CLASS} onClick={onBack}>
              Back to sign in
            </button>
          </>
        ) : null}
      </FooterLine>
    </form>
  )
}
