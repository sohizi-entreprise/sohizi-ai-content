import {
  formatCredits,
  formatDate,
  formatPrice,
  listPacks,
  useBilling,
} from "@sohizi/account"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ConfirmDialog } from "./confirm-dialog"
import { CreditPack } from "./credit-pack"
import { CreditsCard } from "./credits-card"
import { PlanPicker } from "./plan-picker"
import {
  SectionHeading,
  SettingsCard,
  SettingsLayout,
  SettingsNotice,
} from "./settings-layout"
import type { CatalogProduct } from "@sohizi/account"
import { billingSummaryKey } from "@/entities/account"

const CANCEL_DETAILS = [
  {
    title: "Until then",
    text: "Your plan and credits stay available. There is no refund for the current period. You can undo this cancellation any time before the plan ends.",
  },
  {
    title: "When the plan ends",
    text: "You won’t be charged again. Unused included credits expire; purchased credits keep their current expiration date.",
  },
]

function downgradeDetails(product: CatalogProduct | null) {
  const price = formatPrice(
    product?.priceAmount ?? 0,
    product?.currency ?? "usd",
  )
  return [
    {
      title: "Until renewal",
      text: "Your current plan and credits stay the same. Nothing is charged today.",
    },
    {
      title: "At renewal",
      text: `Unused included credits expire. You’ll be charged ${price} and receive ${formatCredits(product?.credits ?? 0)} credits.`,
    },
  ]
}

export function BillingPage() {
  const queryClient = useQueryClient()
  const billing = useBilling({
    app: "shorts",
    onChanged: () =>
      void queryClient.invalidateQueries({ queryKey: billingSummaryKey }),
  })
  const [downgrade, setDowngrade] = useState<CatalogProduct | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const { summary } = billing
  const pending = billing.pending !== null
  const renewal = formatDate(summary?.plan?.periodEnd ?? null)
  const packs = listPacks(billing.products)

  return (
    <SettingsLayout active="billing">
      {billing.error ? (
        <SettingsNotice tone="danger">{billing.error}</SettingsNotice>
      ) : null}
      {billing.notice ? (
        <SettingsNotice tone="success">{billing.notice}</SettingsNotice>
      ) : null}
      {!summary && billing.loading ? (
        <SettingsCard>
          <p
            role="status"
            className="text-[0.875rem] leading-5.25 text-text-secondary"
          >
            Loading your plan…
          </p>
        </SettingsCard>
      ) : null}

      {summary ? (
        <>
          <CreditsCard
            summary={summary}
            pending={pending}
            onOpenPortal={() => void billing.openPortal()}
            onCancel={() => setCancelOpen(true)}
            onResume={() => void billing.resumePlan()}
          />
          <PlanPicker
            products={billing.products}
            summary={summary}
            pending={pending}
            onChoose={(productId) => void billing.choosePlan(productId)}
            onDowngrade={setDowngrade}
          />
          {packs.length > 0 ? (
            <section className="flex flex-col gap-4">
              <SectionHeading
                title="Extra credits"
                description="Credit packs are available with a paid plan. Each new purchase extends the expiration of all your purchased credits to 12 months from the purchase date."
              />
              {packs.map((product) => (
                <CreditPack
                  key={product.id}
                  product={product}
                  summary={summary}
                  pending={pending}
                  onBuy={(units) => void billing.buyPack(product.id, units)}
                />
              ))}
            </section>
          ) : null}
        </>
      ) : null}

      <ConfirmDialog
        open={downgrade !== null}
        title="Confirm plan downgrade"
        description={`Switch to ${downgrade?.name ?? "this plan"} on ${renewal}?`}
        details={downgradeDetails(downgrade)}
        dismissLabel="Cancel"
        confirmLabel="Confirm downgrade"
        confirmVariant="Light"
        onDismiss={() => setDowngrade(null)}
        onConfirm={() => {
          if (downgrade) void billing.choosePlan(downgrade.id)
          setDowngrade(null)
        }}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel your subscription?"
        description={`Your plan will end on ${renewal}.`}
        details={CANCEL_DETAILS}
        dismissLabel="Keep plan"
        confirmLabel="Confirm cancellation"
        confirmVariant="Danger"
        onDismiss={() => setCancelOpen(false)}
        onConfirm={() => {
          setCancelOpen(false)
          void billing.cancelPlan()
        }}
      />
    </SettingsLayout>
  )
}
