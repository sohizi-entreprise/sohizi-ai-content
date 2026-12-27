import {
  comparePlan,
  formatCredits,
  formatPrice,
  listPlans,
} from "@sohizi/account"
import { Badge, Button, Icon, cn } from "@sohizi/ui-v2"
import { SectionHeading } from "./settings-layout"
import type { BillingSummary, CatalogProduct } from "@sohizi/account"
import type { ButtonVariant } from "@sohizi/ui-v2"

type PlanAction = { label: string; variant: ButtonVariant; note?: string }

function planAction(
  product: CatalogProduct,
  summary: BillingSummary,
  { isCurrent, isUpgrade, isDowngrade }: ReturnType<typeof comparePlan>,
): PlanAction {
  if (isCurrent) return { label: "Current plan", variant: "Dark" }
  if (!summary.plan) return { label: "Subscribe", variant: "Light" }
  if (isUpgrade) {
    return {
      label: "Upgrade now",
      variant: "Light",
      note: `The full new plan price is billed now. Add ${formatCredits(product.credits ?? 0)} credits and reset renewal after payment. Your final total is calculated at checkout.`,
    }
  }
  if (isDowngrade) {
    return {
      label: "Schedule downgrade",
      variant: "Dark",
      note: "Starts at your next renewal.",
    }
  }
  return { label: "Change plan", variant: "Dark" }
}

export function PlanPicker({
  products,
  summary,
  pending,
  onChoose,
  onDowngrade,
}: {
  products: Array<CatalogProduct>
  summary: BillingSummary
  pending: boolean
  onChoose: (productId: string) => void
  onDowngrade: (product: CatalogProduct) => void
}) {
  const plans = listPlans(products)
  if (plans.length === 0) return null

  return (
    <section className="flex flex-col gap-4 py-6">
      <SectionHeading
        title="Monthly plans"
        description="Upgrades charge the full new plan price, add its full credits to your remaining included credits, and start a new monthly billing period after payment. Downgrades take effect at the next renewal."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((product) => {
          const comparison = comparePlan(product, products, summary)
          const action = planAction(product, summary, comparison)
          return (
            <article
              key={product.id}
              className={cn(
                "flex flex-col gap-4 rounded-lg border p-6",
                comparison.isCurrent
                  ? "bg-fire-ember border-border-fire"
                  : "border-border-subtle bg-surface-1",
              )}
            >
              <div className="flex h-6 items-center justify-between gap-2">
                <h3 className="truncate text-[1.25rem] leading-6.5 font-medium tracking-[-0.012em]">
                  {product.name}
                </h3>
                {comparison.isCurrent ? (
                  <Badge tone="Working" dot={false} label="Current" />
                ) : null}
              </div>
              {product.description ? (
                <p className="text-[0.875rem] leading-5.25 text-text-secondary">
                  {product.description}
                </p>
              ) : null}
              <p className="flex items-baseline gap-1.5">
                <span className="text-[2.5rem] leading-11.5 tracking-[-0.025em]">
                  {formatPrice(
                    product.priceAmount ?? 0,
                    product.currency ?? "usd",
                  )}
                </span>
                <span className="text-[0.875rem] leading-5.25 text-text-secondary">
                  / month
                </span>
              </p>
              <p className="flex items-center gap-2 text-[0.875rem] leading-5 font-medium">
                <Icon name="zap" className="fill-current text-text-fire" />
                {formatCredits(product.credits ?? 0)} credits each month
              </p>
              {summary.canManage ? (
                <>
                  {action.note ? (
                    <p className="text-[0.8125rem] leading-4.5 text-text-secondary">
                      {action.note}
                    </p>
                  ) : null}
                  <div className="mt-auto pt-4">
                    <Button
                      variant={action.variant}
                      className="w-full"
                      label={action.label}
                      disabled={
                        pending ||
                        Boolean(summary.plan?.pendingProductId) ||
                        comparison.isCurrent ||
                        comparison.isSameTier
                      }
                      onClick={() =>
                        comparison.isDowngrade
                          ? onDowngrade(product)
                          : onChoose(product.id)
                      }
                    />
                  </div>
                </>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
