import { formatCredits, formatDate } from "@sohizi/account"
import { Badge, Button, Icon, Tooltip, cn } from "@sohizi/ui-v2"
import { SettingsCard } from "./settings-layout"
import type { BillingSummary } from "@sohizi/account"
import type { BadgeTone } from "@sohizi/ui-v2"

type Plan = NonNullable<BillingSummary["plan"]>

const HEALTHY_STATUSES = new Set(["active", "trialing"])

function planTone(plan: Plan): BadgeTone {
  if (!HEALTHY_STATUSES.has(plan.status)) return "Failed"
  return plan.cancelAtPeriodEnd ? "Neutral" : "Ready"
}

/** "past_due" → "Past due" */
function statusLabel(status: string): string {
  const words = status.replaceAll("_", " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function includedNote({ plan, includedExpiresAt }: BillingSummary): string {
  if (!plan) return "Comes with a monthly plan"
  const verb = plan.cancelAtPeriodEnd ? "Expires" : "Renews"
  return `${verb} on ${formatDate(includedExpiresAt ?? plan.periodEnd)}`
}

function planDate(plan: Plan | null): string {
  if (!plan) return "Current plan"
  const verb = plan.cancelAtPeriodEnd ? "Ends" : "Renews"
  return `${verb} ${formatDate(plan.periodEnd)}`
}

/** How the total splits between included and purchased credits. */
function BalanceBar({
  included,
  purchased,
}: {
  included: number
  purchased: number
}) {
  const total = included + purchased
  return (
    <div aria-hidden className="flex h-2 w-full gap-1">
      {included > 0 ? (
        <div
          className="min-w-2 rounded-full bg-linear-to-r from-fire-700 to-fire-500"
          style={{ flex: `${(included / total) * 100} 1 0` }}
        />
      ) : null}
      {purchased > 0 ? (
        <div
          className="min-w-2 rounded-full bg-fire-100"
          style={{ flex: `${(purchased / total) * 100} 1 0` }}
        />
      ) : null}
      {total === 0 ? (
        <div className="flex-1 rounded-full bg-surface-4" />
      ) : null}
    </div>
  )
}

function CreditSource({
  label,
  value,
  note,
  help,
  dotClassName,
}: {
  label: string
  value: string
  note: string
  help: string
  dotClassName: string
}) {
  const helpId = `credits-help-${label.toLowerCase()}`
  return (
    <div className="relative flex flex-wrap items-center gap-x-2 text-[0.875rem]">
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full", dotClassName)}
      />
      <p className="leading-5 font-medium">{label}</p>
      <div className="group flex shrink-0 sm:relative">
        <button
          type="button"
          aria-label={`About ${label.toLowerCase()} credits`}
          aria-describedby={helpId}
          className="cursor-pointer rounded-full text-text-tertiary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-fire"
        >
          <Icon name="circle-help" />
        </button>
        <div
          id={helpId}
          className="pointer-events-none invisible absolute inset-x-0 bottom-full z-10 sm:right-auto sm:-left-4 pb-2 group-focus-within:visible group-hover:visible"
        >
          <Tooltip className="block h-auto py-1.5 sm:w-56 whitespace-normal">
            {help}
          </Tooltip>
        </div>
      </div>
      <p className="order-last w-full pl-4 leading-5.25 text-text-secondary sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:pl-0 sm:text-right">
        {note}
      </p>
      <p className="ml-auto min-w-16 shrink-0 text-right sm:ml-0 leading-5 font-medium">
        {value}
      </p>
    </div>
  )
}

/** Plan and credit balance (Figma "Current plan card"). */
export function CreditsCard({
  summary,
  pending,
  onOpenPortal,
  onCancel,
  onResume,
}: {
  summary: BillingSummary
  pending: boolean
  onOpenPortal: () => void
  onCancel: () => void
  onResume: () => void
}) {
  const { plan, canManage } = summary

  return (
    <SettingsCard className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-6 bg-[radial-gradient(55.56%_66.67%_at_50%_0%,rgba(255,106,20,0.14),rgba(255,106,20,0))] p-6">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="flex min-w-0 items-center gap-3">
              <h2 className="truncate text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em]">
                {plan ? (plan.name ?? "Current") : "Free"}
              </h2>
              {plan ? (
                <Badge tone={planTone(plan)} label={statusLabel(plan.status)} />
              ) : null}
            </div>
            <p className="text-[0.875rem] leading-5.25 text-text-secondary">
              {planDate(plan)}
            </p>
          </div>
          {plan?.pendingProductId ? (
            <p className="text-[0.875rem] leading-5.25 text-text-secondary">
              Your plan change is waiting for payment confirmation.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="text-[3.5rem] leading-15 tracking-[-0.03em]">
              {formatCredits(summary.balance)}
            </span>
            <span className="text-[1.0625rem] leading-6.75 text-text-secondary">
              total credits
            </span>
          </p>
          <BalanceBar
            included={Math.max(0, Number(summary.includedBalance))}
            purchased={Math.max(0, Number(summary.purchasedBalance))}
          />
        </div>

        <div className="flex flex-col gap-3">
          <CreditSource
            label="Included"
            value={formatCredits(summary.includedBalance)}
            note={includedNote(summary)}
            help="Credits included with your monthly plan. Unused credits expire at the end of each billing period."
            dotClassName="bg-fire-500"
          />
          <CreditSource
            label="Purchased"
            value={formatCredits(summary.purchasedBalance)}
            note={
              summary.purchasedExpiresAt
                ? `Expires on ${formatDate(summary.purchasedExpiresAt)}`
                : "No extra credits yet"
            }
            help="Credits bought separately from your plan. They remain available until the expiration date shown here."
            dotClassName="bg-fire-100"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-2 px-6 py-4">
        {canManage ? (
          <>
            <Button
              variant="Dark"
              // Without a plan the button has no visible edge, so line up its icon.
              className={plan ? undefined : "-ml-4"}
              lead={<Icon name="card" />}
              label="View payment details"
              disabled={pending || !plan}
              onClick={onOpenPortal}
            />
            {plan ? (
              <Button
                variant={plan.cancelAtPeriodEnd ? "Light" : "Dark"}
                label={
                  plan.cancelAtPeriodEnd
                    ? "Resume subscription"
                    : "Cancel at period end"
                }
                disabled={pending}
                onClick={plan.cancelAtPeriodEnd ? onResume : onCancel}
              />
            ) : null}
          </>
        ) : (
          <p className="flex items-center gap-2 text-[0.8125rem] leading-4.5 text-text-secondary">
            <Icon name="lock" className="shrink-0 text-text-tertiary" />
            Ask an organization owner or admin to manage purchases.
          </p>
        )}
      </div>
    </SettingsCard>
  )
}
