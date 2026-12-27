import { Icon, cn } from "@sohizi/ui-v2"
import { useCookieConsent } from "../model/use-cookie-consent"
import { CardHeading, SettingsCard, SettingsLayout } from "./settings-layout"
import type { CookieChoice } from "../model/use-cookie-consent"
import type { IconName } from "@sohizi/ui-v2"

const PRIVACY_URL = "https://www.sohizi.com/privacy"

const OPTIONS: ReadonlyArray<{
  value: CookieChoice
  icon: IconName
  title: string
  text: string
}> = [
  {
    value: "accepted",
    icon: "trending-up",
    title: "Accept analytics cookies",
    text: "Help us improve Sohizi by sharing anonymous product usage and performance data.",
  },
  {
    value: "rejected",
    icon: "lock",
    title: "Reject analytics cookies",
    text: "Only strictly necessary cookies required to run the app will be used.",
  },
]

function CookieOption({
  option,
  selected,
  disabled,
  onSelect,
}: {
  option: (typeof OPTIONS)[number]
  selected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "flex cursor-pointer flex-col gap-4 rounded-md border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire disabled:cursor-not-allowed",
        selected
          ? "bg-fire-ember border-border-fire"
          : "border-border-subtle bg-surface-2 hover:border-border-strong",
      )}
    >
      <span className="flex w-full items-center justify-between">
        <Icon
          name={option.icon}
          size={20}
          className={selected ? "text-text-primary" : "text-text-secondary"}
        />
        <span
          className={cn(
            "flex size-5 items-center justify-center rounded-full",
            selected
              ? "bg-(image:--gradient-fire-action) text-text-on-fire"
              : "border border-border-strong",
          )}
        >
          {selected ? <Icon name="check" size={12} strokeWidth={3} /> : null}
        </span>
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[0.875rem] leading-5 font-medium">
          {option.title}
        </span>
        <span className="text-[0.8125rem] leading-4.5 text-text-secondary">
          {option.text}
        </span>
      </span>
    </button>
  )
}

function statusText({
  loading,
  saving,
  saved,
}: {
  loading: boolean
  saving: boolean
  saved: boolean
}): string {
  if (loading) return "Loading your preference…"
  if (saving) return "Saving your choice…"
  return saved ? "Your preference is saved." : "No preference saved yet."
}

export function CookiesPage() {
  const { choice, loading, saving, error, choose } = useCookieConsent()
  const busy = loading || saving

  return (
    <SettingsLayout active="cookies">
      <SettingsCard>
        <CardHeading
          title="Cookie preferences"
          description="Choose how we use cookies on Sohizi. You can change this at any time."
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((option) => (
            <CookieOption
              key={option.value}
              option={option}
              selected={choice === option.value}
              disabled={busy}
              onSelect={() => choose(option.value)}
            />
          ))}
        </div>
        {error ? (
          <p
            role="alert"
            className="text-[0.8125rem] leading-4.5 text-status-danger"
          >
            {error}
          </p>
        ) : (
          <p
            role="status"
            className="flex items-center gap-2 text-[0.8125rem] leading-4.5 text-text-secondary"
          >
            {busy ? <Icon name="loader" size={16} /> : null}
            {!busy && choice ? (
              <Icon name="check" size={16} className="text-text-fire" />
            ) : null}
            {statusText({ loading, saving, saved: choice !== null })}
          </p>
        )}
        <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
          Read our{" "}
          <a
            href={PRIVACY_URL}
            target="_blank"
            rel="noreferrer"
            className="text-text-fire hover:underline"
          >
            privacy policy
          </a>{" "}
          to learn more.
        </p>
      </SettingsCard>
    </SettingsLayout>
  )
}
